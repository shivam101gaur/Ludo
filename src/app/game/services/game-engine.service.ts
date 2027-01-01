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
  public extraTurn: number = 0; // TODO make this private

  /**
   * This signal is used to determine whether the dice should be displayed on the board or not.
   * It returns true when the dice has not been rolled yet (rolledValue_ is null), indicating that the dice should be shown.
   * It returns false when the dice has been rolled (rolledValue_ is not null), indicating that the dice should be hidden.
   */
  public isDiceRollPending_: Signal<boolean> = computed(() => !this.dice.rolledValue_());

  public dice = DEFAULT_DICE_STATE;

  public readonly playerTokensMap = new Map<PlayerIndex, Token[]>();

  public readonly tokens: readonly Token[] = initializeTokens(
    DEFAULT_TOKENS,
    this.dice,
    this.activePlayer_,
    this.playerTokensMap,
  );
  /**
   * stores snapshot of active players tokens when turn starts
   */
  // TODO make this private
  public turnSnapshot = new Map<string, PathPosition>();

  public sharedTokensPathMap_ = computed(() => {
    const map = new Map<number, Token[]>();
    for (const token of this.tokens) {
      const index = token.visualPathIndex_();
      if (index === -1) continue; // Ignore tokens sitting in home base

      const tokensAtThisTile = map.get(index) ?? [];
      tokensAtThisTile.push(token);
      map.set(index, tokensAtThisTile);
    }
    return map;
  });

  constructor() {
    this.loadGameStateFromLocalStorage();
    inject(DestroyRef).onDestroy(() => {
      this.OnDestroy();
    });
  }

  public executeTokenMove(token: Token): void {
    if (token?.isMoveable_()) {
      const rollValue = this.dice.rolledValue_();
      if (!rollValue) return;

      // ... execute the move and calculate next position
      const nextPos = getNextPathPosition(token.pathPosition_(), rollValue);
      this.moveToken(token, nextPos);
    }
  }

  public moveToken(token: Token, pathPostion: PathPosition): void {
    // TODO implement transition/animation /delay moving of token
    if (pathPostion >= -1 && pathPostion <= 56) {
      // THE LOCK: Instantly consume the roll.
      // Because rolledValue_ is now null, every other token's isMoveable_() signal
      // instantly becomes FALSE on the very next microtask.
      // The second finger's tap is perfectly ignored.
      this.dice.consumeCurrentRoll();
      token.pathPosition_.set(pathPostion);
      this.resolveBoard(token);
    }
  }

  public handleDiceRoll(rolledDiceValue: DiceValue): void {
    //#region FIXME remove after handleDiceRoll is ready
    this.handlePhase1DiceRoll(rolledDiceValue);
    return;
    //#endregion

    this.dice.registerRoll(rolledDiceValue);
    // Scenario 1: The Penalty (3 Consecutive 6s)

    if (rolledDiceValue === 6) {
      this.rewardExtraTurn();
    }

    const movabaleTokens = this.activePlayerTokens_().filter((ut) => ut.isMoveable_()) ?? [];


    //Scenario 4: Multiple Valid Moves allowed and user choice is requried
    if (movabaleTokens?.length > 1) {
    }
  }

  /**
   * @description this is phase 1 temporary dice roll method,
   * this ,method will not consider any game roll and just try to run a happy path when a user rolls a dice
   * FIXME this method has to be removed when handleDiceRoll method handles all scenerios and game rules
   * @param rolledDiceValue
   */
  private handlePhase1DiceRoll(rolledDiceValue: DiceValue) {
    this.dice.registerRoll(rolledDiceValue); //update dice state,

    // #region Scenerio 0 - Consecutive Three SIXES , Punish Player for that
    // TODO (01-January-2027): Handle this scenerio later, after all other scenerios are taken care of
    // This scenerio involves undoing of last two moves
    // For now just turn to next player after three sixes and do not reward extra turn
    if (this.dice.consecutiveSixesCount_() === 3) {
      this.punishThreeSixes();
      this.passTurnToNextPlayer();
      return;
    }
    // #endregion

    //#region
    // Scenario 1: all tokens locked (Zero Valid Moves)
    // no moves are allowed, => switch turn to next player
    const movabaleTokens = this.activePlayerTokens_().filter((ut) => ut.isMoveable_()) ?? [];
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
      this.moveToken(
        tokenToAutoMove,
        getNextPathPosition(tokenToAutoMove.pathPosition_(), this.dice.rolledValue_()),
      );
      return;
    }
    // #endregion
  }

  private rewardExtraTurn(): void {
    this.extraTurn = this.extraTurn + 1;
  }

  private punishThreeSixes(): void {
    //TODO undo all movements of current user for past two sixes
    this.activePlayerTokens_().forEach((token) => {
      const pathPostion = this.turnSnapshot.get(token.id);
      if (pathPostion) {
        this.moveToken(token, pathPostion);
      }
    });
    this.passTurnToNextPlayer();
  }

  private resolveBoard(movedToken: Token): void {
    // 1. COLLISION CHECK: Did we land on an opponent?
    const targetIndex = movedToken.visualPathIndex_();

    // Only check captures on the main track (0-51) and skip safe zones
    if (targetIndex !== -1 && targetIndex <= 51 && !movedToken.isSafe_()) {
      // Find any opponent tokens on this exact tile
      const capturedOpponents = this.tokens.filter(
        (t) => t.visualPathIndex_() === targetIndex && t.playerIndex !== movedToken.playerIndex,
      );

      if (capturedOpponents.length > 0) {
        // Send opponents back to base by setting their signal directly
        capturedOpponents.forEach((opponent) => opponent.pathPosition_.set(-1));

        this.rewardExtraTurn();
      }
    }

    // 2. GOAL CHECK: Did the token reach the center pocket?
    if (movedToken.isInGoal_()) {
      this.rewardExtraTurn();

      // Optional: Check win condition here
      // const hasWon = this.activePlayerTokens_().every(t => t.isInGoal_());
      // if (hasWon) this.handlePlayerWin();
    }

    // 3. TURN RESOLUTION
    // Your handleDiceRoll method increments extraTurn on a 6.
    // Captures and goals also increment it.
    if (this.extraTurn > 0) {
      this.extraTurn--; // Consume the extra turn credit

      // DO NOT pass the turn. The dice is already unlocked and
      // waiting for the same player to roll again.
    } else {
      // No extra turns earned. Turn is completely over.
      this.passTurnToNextPlayer();
    }
  }

  private passTurnToNextPlayer(): void {
    // 1. Fire the event to reset the dice
    this.dice.resetTurn();

    // FAILSAFE: Ensure the next player doesn't inherit stray extra turns
    this.extraTurn = 0;

    const currentIndex = this.activePlayerIndex_();
    const nextIndex = getNextPlayerIndex(currentIndex, this.players_().length);
    this.activePlayerIndex_.set(nextIndex);
    this.captureTurnSnapshots(this.activePlayerTokens_());
  }

  private captureTurnSnapshots(activePlayerTokens: Token[]): void {
    this.turnSnapshot.clear();
    for (const token of activePlayerTokens) {
      this.turnSnapshot.set(token.id, token.pathPosition_());
    }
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
