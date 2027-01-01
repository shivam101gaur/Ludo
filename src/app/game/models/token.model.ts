import { WritableSignal, Signal } from '@angular/core';
import { PlayerIndex } from './player.model';



/**
 * The raw, immutable data that defines a token.
 */
export interface BaseToken {
  /** Unique identifier for the token. */
  readonly id: string;
  /** Color assigned to the token. */
  readonly color: PlayerColor;
  /** Index of the player who owns the token. */
  readonly playerIndex: PlayerIndex;
  /** Index of the token within the player's house. */
  readonly houseIndex: number;
}

/**
 * Represents a player token with immutable base data and reactive state signals.
 */
export interface Token extends BaseToken {
  /**
 * Represents the token's progress( Position ) along its own journey( Path ),
   * @see {@link PathPosition} -allowed positions are -1 to 55
   * Position mapping:
   * - -1: Inside the player's base.
   * - 0: Player's starting square.
   * - 1–50: Movement along the shared track.
   * - 51–55: Player-specific private home lane.
   * - 56: Final goal.
   *
   * Two tokens belonging to different players can have
   * identical path positions while occupying different
   * physical squares on the board.
   *
   * Used for movement calculation, goal detection and
   * deriving the token's physical board coordinates.
 * Represents a player token with immutable base data and reactive state signals.
 */
  readonly pathPosition_: WritableSignal<PathPosition>;
  /**
   * Represents the token's absolute position on the
   * User Visible Board (common circular track shared by all players).
   *
   * Each player starts 13 squares apart on a track
   * containing 52 physical squares.
   *
   * Returns:
   * - 0–51: Absolute shared track index.
   * - -1: Token is outside the shared track, including
   *   its base, private home lane or final goal.
   *
   * Tokens with the same non-negative visual path index
   * occupy the same physical square on the shared track.
   *
   * Used for collision detection, opponent captures
   * and grouping tokens occupying the same square.
   *
   * @example
   * Red at path position 14 and Green at path position 1
   * both occupy visual path index 14.
   */
  readonly visualPathIndex_: Signal<number>;

  /** Signal indicating whether the token has reached the goal. */
  readonly isInGoal_: Signal<boolean>;
  /** Signal indicating whether the token is on a safe space. */
  readonly isSafe_: Signal<boolean>;
  /** Signal indicating whether the token is currently in the player's base. */
  readonly isTokenInBase_: Signal<boolean>;
  /** Signal containing the token's horizontal position on the board.grid */
  readonly posX_: Signal<number>;
  /** Signal containing the token's vertical position on the board. grid */
  readonly posY_: Signal<number>;

  /**
   * Whether the token is eligible to move based on the
   * active player, available dice result and movement rules.
   */
  readonly isMoveable_: Signal<boolean>;
}

export type PathPosition = -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
  | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20
  | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 | 30
  | 31 | 32 | 33 | 34 | 35 | 36 | 37 | 38 | 39 | 40
  | 41 | 42 | 43 | 44 | 45 | 46 | 47 | 48 | 49 | 50
  | 51 | 52 | 53 | 54 | 55 | 56;

export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue' | string;
export const PLAYER_COLOR_MAP: Record<PlayerIndex, PlayerColor> = {
  0: 'red',
  1: 'green',
  2: 'yellow',
  3: 'blue'
};

