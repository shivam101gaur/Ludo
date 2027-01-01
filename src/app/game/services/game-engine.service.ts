import { computed, DestroyRef, inject, Service, Signal, signal } from '@angular/core';
import { Dice, DiceValue } from '../models/dice.model';
import { DEFAULT_PLAYERS } from '../constants/players.constants';
import { PathPosition, Token } from '../models/token.model';
import { DEFAULT_TOKENS, initializeTokens } from '../constants/tokens.constants';
import { Player, PlayerIndex } from '../models/player.model';
import { DEFAULT_DICE_STATE } from '../constants/dice.constants';
import { getNextPlayerIndex } from '../utils/player-turn.util';
import { getNextPathPosition } from '../utils/token.util';

@Service()
export class GameEngineService {
  readonly players_ = signal<readonly Player[]>(DEFAULT_PLAYERS);
  public activePlayerIndex_ = signal<PlayerIndex>(0);
  public activePlayerTokens_ = computed(
    () => this.playerTokensMap.get(this.activePlayerIndex_()) ?? [],
  );
  public activePlayer_: Signal<Player> = computed(() => this.players_()[this.activePlayerIndex_()]);

  /**
   * This signal is used to determine whether the dice should be displayed on the board or not.
   * It returns true when the dice has not been rolled yet (rolledValue_ is null), indicating that the dice should be shown.
   * It returns false when the dice has been rolled (rolledValue_ is not null), indicating that the dice should be hidden.
   */
  public isDiceRollPending_: Signal<boolean> = computed(() => !this.dice.rolledValue_());

  public dice = DEFAULT_DICE_STATE;

  /**
   * This Map Groups token references by their owning player.
   *
   * Populated during token initialization and remains
   * unchanged throughout the game as token ownership
   * is independent of token movement.
   *
   * A regular Map is sufficient because ownership is
   * static, while individual tokens maintain their
   * own reactive state.
   *
   * - Key: Player's index.
   * - Value: All tokens belonging to that player.
   */
  public readonly playerTokensMap = new Map<PlayerIndex, Token[]>();

  public readonly tokens: readonly Token[] = initializeTokens(
    DEFAULT_TOKENS,
    this.dice,
    this.activePlayer_,
    this.playerTokensMap,
  );

  /**
   * Reactive lookup of tokens currently occupying each
   * physical square on the shared track.
   *
   * where
   * - Key   : Absolute shared track index (0–51).
   * - Value : References to tokens occupying that square.
   *
   * - Map automatially gets updated whenever a token moves and token signal gets updated
   *
   * Tokens in their base, private home lane or goal are
   * excluded because they cannot participate in shared
   * track collisions.
   *
   * Derived from each token's visual path index to avoid
   * manually synchronizing occupancy after token movements.
   *
   * Used for opponent capture detection and rendering
   * multiple tokens occupying the same track square.
   * At
   * @example
   * Map {
   *   8  => [redToken2, yellowToken1],
   *   14 => [redToken1, greenToken1],
   *   21 => [greenToken2]
   * }
   */
  public sharedTokensPathMap_ = computed(() => {
    const map = new Map<number, Token[]>();
    for (const token of this.tokens) {
      const visualPathIndex = token.visualPathIndex_();

      if (visualPathIndex === -1) continue; // It means pathPosition < 0 || pathPosition > 50, ignore token sitting in home or private goal lane

      const positionOccupants = map.get(visualPathIndex); // tokens at the same visualPathIndex cell
      if (positionOccupants) {
        positionOccupants.push(token);
      } else {
        map.set(visualPathIndex, [token]);
      }
    }
    console.log({ map });
    return map;
  });

  constructor() {
    this.loadGameStateFromLocalStorage();
    inject(DestroyRef).onDestroy(() => {
      this.OnDestroy();
    });
  }

  public initiateTokenMove(token: Token): void {
    if (token?.isMoveable_()) {
      const rollValue = this.dice.rolledValue_();
      if (!rollValue) return;

      // ... execute the move and calculate next position
      const nextPos = getNextPathPosition(token.pathPosition_(), rollValue);
      this.moveTokenToPosition(token, nextPos);
    }
  }

  public moveTokenToPosition(token: Token, pathPostion: PathPosition): void {
    // TODO implement transition/animation /delay moving of token
    if (pathPostion >= -1 && pathPostion <= 56) {
      // THE LOCK: Instantly consume the roll.
      // Because rolledValue_ is now null, every other token's isMoveable_() signal
      // instantly becomes FALSE on the very next microtask.
      // The second finger's tap is perfectly ignored.
      this.dice.consumeCurrentRoll();
      token.pathPosition_.set(pathPostion);
      this.processTurnAfterMove(token);
    }
  }

  /**
   * @description Once the Dice component rolls dice and sends rolledDiceValue
   * @param rolledDiceValue latest rolled value
   */
  public handleDiceRoll(rolledDiceValue: DiceValue) {
    this.dice.registerRoll(rolledDiceValue); //update dice state,
    const movabaleTokens = this.activePlayerTokens_().filter((ut) => ut.isMoveable_()) ?? []; // Active Player's Tokens which can be moved

    // #region Scenerio 0 - Consecutive Three SIXES , Pass Turn without any allowed  usage
    if (this.dice.consecutiveSixesCount_() === 3) {
      this.passTurnToNextPlayer();
      return;
    }
    // #endregion

    // #endregion

    //#region
    // Scenario 1: all tokens locked (Zero Valid Moves)
    // no moves are allowed, => switch turn to next player
    if (movabaleTokens?.length === 0) {
      this.passTurnToNextPlayer();
      this.dice.consumeCurrentRoll();
      return;
    }
    //#endregion

    // #region
    // Scenario 2:
    // (Exactly One Valid Move is Allowed)
    // Engine automatically move it for them to speed up gameplay.
    if (movabaleTokens?.length === 1) {
      const tokenToAutoMove = movabaleTokens[0];
      this.moveTokenToPosition(
        tokenToAutoMove,
        getNextPathPosition(tokenToAutoMove.pathPosition_(), this.dice.rolledValue_()),
      );
      return;
    }
    // #endregion
  }

  /**
   * Captures opponent tokens occupying the same shared
   * track position as the moved token.
   *
   * Tokens on safe squares, in their base, private home
   * lane or goal are excluded from capture.
   *
   * Captured tokens are returned to their respective bases.
   *
   * @returns True if at least one opponent was captured.
   */
  private attackOpponentTokens(movedToken: Token): boolean {
    const visualPathIndex = movedToken.visualPathIndex_(); // Active Token's(Attacker's) VisualPathIndex on visual shared path

    if (visualPathIndex === -1 || movedToken.isSafe_()) {
      return false;
    }

    const positionOccupants = this.sharedTokensPathMap_().get(visualPathIndex);

    if (!positionOccupants || positionOccupants.length === 1) {
      // no occupants found other than itself in that position
      return false;
    }

    const opponentTokens = positionOccupants.filter(
      (token) => token.playerIndex !== movedToken.playerIndex, // TODO Additional logic to check if two tokens are from different teams
    );

    if (opponentTokens.length > 1) {
      // attacking token captured
      movedToken.pathPosition_.set(-1);
      return false;
    }

    // A lone opponent is captured.
    opponentTokens[0].pathPosition_.set(-1);
    return true;
  }

  /**
   * Processes the game state after a token completes its movement.
   *
   * - Captures eligible opponent tokens.
   * - Checks whether the moved token has reached its goal.
   * - Checks whether the active player has won.
   * - Determines whether the active player retains the turn.
   *
   * The player retains the turn when they roll a six,
   * capture an opponent, or reach the goal.
   *
   * @param movedToken The token that completed its movement.
   * @param lastRolledValue The original dice value before consumption.
   */
  private processTurnAfterMove(movedToken: Token): void {
    const lastRolledValue = this.dice.lastRolledValue_();
    const hasTokenReachedGoal = movedToken.pathPosition_() === 56;
    // Check if this Token movement has resulted in opponent's token capture?
    const hasTokenCapturedOpponent = this.attackOpponentTokens(movedToken); // attack and capture opponent if possible.

    const shouldPlayerRetainTurn =
      lastRolledValue === 6 || hasTokenCapturedOpponent || hasTokenReachedGoal;

    if (!shouldPlayerRetainTurn) {
      this.passTurnToNextPlayer();
    }
  }

  private passTurnToNextPlayer(): void {
    // 1. Fire the event to reset the dice
    this.dice.resetTurn();

    const currentIndex = this.activePlayerIndex_();
    const nextIndex = getNextPlayerIndex(currentIndex, this.players_().length);
    this.activePlayerIndex_.set(nextIndex);
  }

  private OnDestroy(): void {
    // logic when the service is destroyed, if needed
    //TODO: Store the game state to local storage or perform cleanup tasks
    this.saveGameStateToLocalStorage();
  }

  private loadGameStateFromLocalStorage(): void {
    return;
    // TODO : Write complete logic to load the game state from local storage
    // const savedGameState = //read from localstorage utils
    // if (savedGameState) {
    //   try {
    //     const parsedState = JSON.parse(savedGameState);
    //     if (parsedState.players && parsedState.diceState) {
    //       this.players_.set(parsedState.players);
    //       this.diceState_.set(parsedState.diceState);
    //     }
    //   } catch (error) {
    //     console.error('Failed to parse game state from local storage:', error);
    //   }
    // }
  }

  private saveGameStateToLocalStorage(): void {
    return;
    //save to localStorage utils
  }

  // public updatePlayer(playerIndex: number, updatedPlayer: Partial<Player>): void {
  //   this.players_.update(oldPlayers => {

  //     if (![0, 1, 2, 3].includes(playerIndex)) {
  //       console.warn(`Attempted to update invalid playerIndex: ${playerIndex}`);
  //       return oldPlayers; // Exit immediately, saving performance
  //     }

  //     const players = [...oldPlayers];
  //     const oldPlayerToUpdate = players[playerIndex];
  //     if (!oldPlayerToUpdate) {
  //       console.error(`Player at index ${playerIndex} does not exist.`);
  //       return oldPlayers; // Return the old players array if the player doesn't exist
  //     }
  //     const {
  //       id: playerId, // avoid player id to update
  //       playerIndex: oldPlayerIndex, // avoid player index to update
  //       ...safePlayerUpdates
  //     } = updatedPlayer; // Destructure to ensure we don't accidentally overwrite properties
  //     players[playerIndex] = { ...oldPlayerToUpdate, ...safePlayerUpdates };
  //     return players;
  //   });
  // }
}
