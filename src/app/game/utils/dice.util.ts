import { signal, computed } from '@angular/core';
import { Dice, DiceValue } from '../models/dice.model';

export function createDice(): Dice {

  // 1. The Single Source of Truth
  // By updating an array, we guarantee signal propagation even on duplicate rolls.
  const history_ = signal<DiceValue[]>([]);

  const isRollConsumed_ = signal<boolean>(true);

  // 2. Derived State: Current Roll
  // Grabs the last element of the history array. O(1) performance.
  const rolledValue_ = computed(() => {

    const history = history_();
    return !isRollConsumed_() && history.length > 0 ? history[history.length - 1] : 0;
  });

  // 3. Derived State: Consecutive Sixes
  // Only counts 6s from the END of the history array (the current turn's streak)
  const consecutiveSixesCount_ = computed(() => {
    const history = history_();
    let count = 0;

    // Walk backwards from the most recent roll
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i] === 6) {
        count++;
      } else {
        break; // Streak broken
      }
    }
    return count;
  });

  // 4. Mutations
  const roll = (val: DiceValue) => {
    // Spreading into a new array ensures the reference changes and dependents update
    history_.update(h => [...h, val]);
    // Unlock the dice when a new number is rolled
    isRollConsumed_.set(false);
  };

  const resetTurn = () => {
    // Clear the history when the turn passes to the next player
    history_.set([]);
    isRollConsumed_.set(true);
  };

  const consumeCurrentRoll = () => {
    // Lock the dice instantly when a token is tapped!
    // This immediately makes rolledValue_() return null, locking the UI.
    isRollConsumed_.set(true);
  };

  return {
    rolledValue_,
    diceRollHistory_: history_.asReadonly(),
    consecutiveSixesCount_,
    roll,
    resetTurn,
    consumeCurrentRoll
  };
}