import { Signal, WritableSignal } from '@angular/core';
import { PlayerIndex } from './player.model';

export const DICE_VALUES = [1, 2, 3, 4, 5, 6, 0] as const;
export type DiceValue = typeof DICE_VALUES[number];
/**
 * Represents the reactive state and available actions of a Ludo dice.
 *
 * Maintains dice roll history, tracks consecutive sixes and exposes
 * the current unconsumed dice result through Angular Signals.
 *
 * A player's turn may consist of multiple dice rolls. Each result
 * is preserved in the roll history until the player's turn ends,
 * even after the individual result has been consumed.
 *
 * The game engine is responsible for generating or receiving dice
 * results, enforcing game rules and determining when the dice
 * state should be updated or reset.
 */
export interface Dice {

  /**
   * The latest unconsumed dice result.
   *
   * Returns a value between 1 and 6 when a dice result is available
   * for token movement.
   *
   * Returns 0 when:
   * - No dice roll has been registered yet.
   * - The current dice result has been consumed.
   * - The player's turn has been reset.
   *
   * Use this signal to determine the currently available movement
   * value and evaluate token movement eligibility.
   *
   * @see {@link registerRoll}
   * @see {@link consumeCurrentRoll}
   */
  readonly rolledValue_: Signal<DiceValue>;

  /**
   * Chronological history of all dice results registered during
   * the current player's turn, including consumed results.
   *
   * Each newly registered result is appended to the history.
   * Duplicate results are preserved as individual rolls.
   *
   * Consuming a dice result does not remove it from history,
   * allowing rules such as consecutive-six detection to work
   * across multiple rolls within the same turn.
   *
   * The history is cleared when the player's turn is reset.
   *
   * @example
   * First roll:  [6]
   * Second roll: [6, 6]
   * Third roll:  [6, 6, 4]
   * Turn reset:  []
   *
   * @see {@link resetTurn}
   */
  readonly diceRollHistory_: Signal<DiceValue[]>;

  /**
   * Number of consecutive sixes at the end of the current
   * player's dice roll history.
   *
   * Only the latest uninterrupted sequence of sixes is counted.
   * Registering any value other than six breaks the streak.
   *
   * Consuming a dice result does not affect this count.
   * Resetting the turn resets the count to 0.
   *
   * Used by the game engine to enforce rules associated with
   * rolling consecutive sixes.
   *
   * @example
   * []           → 0
   * [6]          → 1
   * [6, 6]       → 2
   * [6, 6, 6]    → 3
   * [6, 6, 4]    → 0
   * [6, 4, 6, 6] → 2
   */
  readonly consecutiveSixesCount_: Signal<number>;

  /**
   * The most recent dice roll of the current turn,
   * regardless of whether it has been consumed.
   *
   * Returns 0 when no roll has been registered
   * or the turn has been reset.
   */
  readonly lastRolledValue_: Signal<DiceValue>;

  // Actions

  /**
   * Registers a new dice result for the current player's turn.
   *
   * Appends the supplied value to the dice roll history and
   * makes it available for token movement.
   *
   * Registering a new result updates both the currently available
   * dice value and the consecutive sixes count.
   *
   * The caller is responsible for ensuring that the previous
   * dice result has been resolved before registering a new one.
   *
   * This method does not generate a random dice result or
   * execute any game-specific movement logic.
   *
   * @param val The dice result to register. Expected to be
   * a value between 1 and 6. Zero is reserved for representing
   * the absence of an available dice result.
   *
   * @see {@link rolledValue_}
   * @see {@link diceRollHistory_}
   */
  registerRoll: (val: DiceValue) => void;

  /**
   * Resets the entire dice state in preparation for a new turn.
   *
   * Performs the following operations:
   * - Clears the dice roll history.
   * - Invalidates any unconsumed dice result.
   * - Resets the consecutive sixes count to 0.
   * - Resets the currently available dice value to 0.
   *
   * Should be invoked when the current player's turn ends or
   * when initializing a new game.
   *
   * Avoid invoking this method between bonus rolls within
   * the same turn, as doing so would discard roll history
   * required for consecutive-six detection.
   *
   * @see {@link consumeCurrentRoll}
   */
  resetTurn: () => void;

  /**
   * Marks the currently available dice result as consumed,
   * preventing it from being reused for subsequent token movements.
   *
   * Causes {@link rolledValue_} to return 0 while preserving
   * the dice roll history and consecutive sixes count.
   *
   * Should be invoked once the game engine accepts a valid
   * token movement or determines that the current dice result
   * is no longer usable.
   *
   * Consuming a dice result does not end the player's turn.
   * The player may still be eligible for additional rolls
   * depending on the game rules.
   *
   * @see {@link registerRoll}
   * @see {@link resetTurn}
   */
  consumeCurrentRoll: () => void;
}