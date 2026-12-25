import { Signal, WritableSignal } from '@angular/core';
import { PlayerIndex } from './player.model';

export const DICE_VALUES = [1, 2, 3, 4, 5, 6, 0] as const;
export type DiceValue = typeof DICE_VALUES[number];
export interface Dice {
  readonly rolledValue_: Signal<DiceValue>;
  readonly diceRollHistory_: Signal<DiceValue[]>;
  readonly consecutiveSixesCount_: Signal<number>;

  // Actions
  roll: (val: DiceValue) => void;
  resetTurn: () => void;
  consumeCurrentRoll: () => void;
}