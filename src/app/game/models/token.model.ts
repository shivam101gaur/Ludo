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
  /** Writable signal containing the token's current position on its movement path. */
  readonly pathPosition_: WritableSignal<PathPosition>;
  /** Signal containing the token's position index on the visual path. */
  readonly visualPathIndex_: Signal<number>;

  /** Signal indicating whether the token has reached the goal. */
  readonly isInGoal_: Signal<boolean>;
  /** Signal indicating whether the token is on a safe space. */
  readonly isSafe_: Signal<boolean>;
  /** Signal indicating whether the token is currently in the player's base. */
  readonly isTokenInBase_: Signal<boolean>;
  /** Signal containing the token's horizontal position on the board. */
  readonly posX_: Signal<number>;
  /** Signal containing the token's vertical position on the board. */
  readonly posY_: Signal<number>;

  /** Signal indicating whether the token can currently be moved. */
  readonly isMoveable_: Signal<boolean>;
}

export type PathPosition = -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
  | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20
  | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 | 30
  | 31 | 32 | 33 | 34 | 35 | 36 | 37 | 38 | 39 | 40
  | 41 | 42 | 43 | 44 | 45 | 46 | 47 | 48 | 49 | 50
  | 51 | 52 | 53 | 54 | 55;

export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue' | string;
export const PLAYER_COLOR_MAP: Record<PlayerIndex, PlayerColor> = {
  0: 'red',
  1: 'green',
  2: 'yellow',
  3: 'blue'
};

