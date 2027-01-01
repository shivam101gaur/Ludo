import { signal, computed } from '@angular/core';
import { Dice, DiceValue } from '../models/dice.model';

/**
 * Creates an independent, reactive dice state for a game session.
 *
 * This factory encapsulates all dice-related state using Angular
 * Signals and JavaScript closures. Writable signals remain private
 * to the factory, while consumers interact with the dice through
 * the public contract defined by the {@link Dice} interface.
 *
 * Design considerations:
 *
 * - Each invocation creates an independent dice instance with
 *   its own roll history and consumption state.
 *
 * - Roll history and roll consumption are maintained separately
 *   because consuming a dice result must prevent its reuse
 *   without losing historical information required for rules
 *   such as consecutive-six detection.
 *
 * - The available dice result and consecutive sixes count are
 *   derived using computed signals to avoid maintaining redundant
 *   writable state and manually synchronizing dependent values.
 *
 * - The factory accepts externally generated dice results,
 *   keeping dice state management independent of random number
 *   generation, animations and game-specific rules.
 *
 * The game engine is responsible for managing the lifecycle of
 * the dice instance and determining when a result should be
 * registered, consumed or reset.
 *
 * @returns An independent dice instance initialized with an
 * empty roll history, zero consecutive sixes and no available
 * dice result.
 *
 * @example
 * const dice = createDice();
 *
 * dice.registerRoll(6);
 * dice.rolledValue_();           // 6
 * dice.consecutiveSixesCount_(); // 1
 *
 * dice.consumeCurrentRoll();
 * dice.rolledValue_();           // 0
 * dice.diceRollHistory_();       // [6]
 *
 * dice.registerRoll(6);
 * dice.consecutiveSixesCount_(); // 2
 *
 * dice.resetTurn();
 * dice.diceRollHistory_();       // []
 *
 * @see {@link Dice}
 */
export function createDice(): Dice {
  /**
   * The most recent dice roll of the current turn,
   * regardless of whether it has been consumed.
   *
   * Returns 0 when no roll has been registered
   * or the turn has been reset.
   */
  const lastRolledValue_ = computed<DiceValue>(() => rollHistory_().at(-1) ?? 0);

  /**
   * Stores the chronological history of dice results registered
   * during the current player's turn.
   *
   * Serves as the source of truth for deriving the latest
   * registered result and consecutive sixes count.
   *
   * An array is used instead of a single numeric signal to
   * preserve individual roll events, including consecutive
   * occurrences of the same value.
   *
   * Each registration creates a new array reference, ensuring
   * that signal dependents are invalidated even when consecutive
   * rolls produce identical values.
   *
   * The history persists across bonus rolls and is cleared
   * only when the turn is reset.
   */
  const rollHistory_ = signal<DiceValue[]>([]);

  /**
   * Tracks whether the latest registered dice result has
   * already been consumed.
   *
   * This state is maintained independently of roll history
   * to prevent a dice result from being reused while preserving
   * historical records required for consecutive-six detection.
   *
   * Possible states:
   * - true: No dice result is currently available for use.
   * - false: The latest registered dice result is awaiting
   *   consumption.
   *
   * Initialized to true because no dice result is available
   * when a new dice instance is created.
   */
  const isLastRollUsed_ = signal<boolean>(true);

  /**
   * Derives the latest unconsumed dice result from the roll
   * history and consumption state.
   *
   * Returns the most recently registered dice result only
   * when the history is non-empty and the latest result
   * has not yet been consumed.
   *
   * Returns 0 when:
   * - No dice result has been registered.
   * - The latest dice result has already been consumed.
   * - The current player's turn has been reset.
   *
   * Zero acts as a sentinel value representing the absence
   * of an available dice result.
   *
   * Deriving this value avoids maintaining a separate writable
   * signal that would otherwise require manual synchronization
   * with the roll history and consumption state.
   *
   * Dependencies:
   * - {@link rollHistory_}
   * - {@link isLastRollUsed_}
   */
  const rolledValue_ = computed(() => {
    return isLastRollUsed_() ? 0 : lastRolledValue_();
    const history = rollHistory_();
    return !isLastRollUsed_() && history.length > 0 ? history[history.length - 1] : 0;
  });

  /**
   * Derives the number of consecutive sixes from the end
   * of the current player's roll history.
   *
   * Traversal begins with the most recent dice result and
   * stops at the first occurrence of a value other than six.
   * Earlier sequences of sixes are intentionally ignored
   * because only the current uninterrupted streak is relevant.
   *
   * This computation depends exclusively on roll history.
   * Consuming a dice result does not affect the streak.
   *
   * Maintaining this as a computed signal eliminates the need
   * to manually increment, reset or synchronize a separate
   * counter whenever a dice result is registered.
   *
   * The game engine is responsible for determining the penalty
   * or action associated with consecutive sixes.
   *
   * @example
   * []           → 0
   * [6]          → 1
   * [6, 6]       → 2
   * [6, 6, 6]    → 3
   * [6, 6, 4]    → 0
   * [6, 4, 6, 6] → 2
   *
   * @see {@link rollHistory_}
   */
  const consecutiveSixesCount_ = computed(() => {
    const history = rollHistory_();
    let count = 0;

    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i] === 6) {
        count++;
      } else {
        break;
      }
    }

    return count;
  });

  /**
   * Registers a new dice result and marks it as available
   * for consumption.
   *
   * Appends the supplied result to the existing roll history
   * using an immutable array update. This preserves previous
   * results and ensures that consecutive identical rolls
   * are recorded as separate events.
   *
   * Resets the consumption flag to allow the newly registered
   * result to be used for token movement.
   *
   * The resulting changes are reflected in the rolled value
   * and consecutive sixes count through their computed signals.
   *
   * This method does not generate or validate dice results.
   * The caller is responsible for supplying a valid dice face
   * and ensuring that any previous result has been resolved.
   *
   * @param rollValue The externally generated dice result.
   * Expected to be a value between 1 and 6.
   *
   * @see {@link rolledValue_}
   * @see {@link consecutiveSixesCount_}
   * @see {@link consumeCurrentRoll}
   */
  const registerRoll = (rollValue: DiceValue) => {
    rollHistory_.update((h) => [...h, rollValue]);
    isLastRollUsed_.set(false);
  };

  /**
   * Restores the dice to its initial state in preparation
   * for a new player's turn or a new game.
   *
   * Clears the entire roll history and marks the latest
   * result as consumed, ensuring that the next player does
   * not inherit any dice result or consecutive-six streak
   * from the previous player.
   *
   * Both derived signals subsequently resolve to their
   * initial values:
   * - rolledValue_: 0
   * - consecutiveSixesCount_: 0
   *
   * This method should not be invoked between bonus rolls
   * belonging to the same player, as doing so would discard
   * the history required for consecutive-six detection.
   *
   * @see {@link consumeCurrentRoll}
   */
  const resetTurn = () => {
    rollHistory_.set([]);
    isLastRollUsed_.set(true);
  };

  /**
   * Invalidates the latest registered dice result without
   * modifying the current player's roll history.
   *
   * Setting the consumption flag to true causes the computed
   * rolled value to resolve to 0, preventing the same result
   * from being reused by consumers that check its availability.
   *
   * The game engine should consume the result as soon as
   * a valid token movement is accepted, before executing
   * movement animations or subsequent board resolution logic.
   * This helps prevent duplicate interactions from spending
   * the same dice result multiple times.
   *
   * Unlike resetTurn(), this method preserves the roll history
   * and consecutive sixes count because the current player
   * may still be entitled to additional rolls.
   *
   * Calling this method repeatedly without registering a new
   * result has no additional effect.
   *
   * @see {@link rolledValue_}
   * @see {@link registerRoll}
   * @see {@link resetTurn}
   */
  const consumeCurrentRoll = () => {
    isLastRollUsed_.set(true);
  };

  /**
   * Exposes the public dice API while keeping writable
   * signals and internal implementation details private.
   *
   * Roll history is exposed through a readonly signal to
   * prevent consumers from directly calling set() or update().
   * The underlying array itself is not deeply immutable.
   *
   * All intended state mutations are performed through
   * the actions defined by the Dice interface.
   */
  return {
    rolledValue_,
    diceRollHistory_: rollHistory_.asReadonly(),
    lastRolledValue_,
    consecutiveSixesCount_,
    registerRoll,
    resetTurn,
    consumeCurrentRoll,
  };
}
