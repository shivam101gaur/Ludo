import { signal } from '@angular/core';
import { Dice } from '../models/dice.model';
import { createDice } from '../utils/dice.util';

export const DEFAULT_DICE_STATE: Dice = createDice();