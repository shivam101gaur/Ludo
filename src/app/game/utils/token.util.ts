import { Dice, DiceValue } from '../models/dice.model';
import { Player, PlayerIndex } from '../models/player.model';
import { PathPosition, PlayerColor, Token } from '../models/token.model';

/**
 * @description Calculates the visual path index for a token.
 * all tokens share a shared visual path.
 * this index is used to determine the token's position on the shared path.
 * @param pathPosition
 * @param playerIndex
 * @returns
 */
export function getTokenVisualPathIndex(pathPosition: PathPosition, playerIndex: PlayerIndex): number {
  if (pathPosition === -1) return -1;
  // Wrap around the 52-space board based on starting offset
  return (pathPosition + (playerIndex * 13)) % 52;
}

export function isTokenMovable(tokenPlayerIndex: PlayerIndex, tokenPosition: PathPosition, dice: Dice, activePlayer: Player): boolean {

  const roll = dice.rolledValue_();
  // Rule 0: State Lock
  // If it is not this color's turn, or the dice hasn't been rolled yet, lock it.
  if (tokenPlayerIndex !== activePlayer?.playerIndex || roll === null) {
    return false;
  }

  // Rule 1: Penalty Lock (Defensive Failsafe)
  // Strictly blocks interaction even if the Engine hasn't passed the turn yet.
  if (dice.consecutiveSixesCount_() === 3) {
    return false;
  }


  // Rule 2: Base Lock
  // If the token is resting in the home base, it strictly requires a 6 to unlock.
  if (tokenPosition === -1) {
    return roll === 6;
  }

  // Rule 3: Finish Line Boundary
  // If the token is on the track, ensure the roll does not push it past the center spot.
  // (Assuming index 56 is the exact center winning pocket).
  return (tokenPosition + roll) <= 56;

}

/**
 *
 * @param currentPathPosition current path position of token
 * @param diceValue Rolled dice value
 * @returns next path position of token
 */
export function getNextPathPosition(currentPathPosition: PathPosition, diceValue: DiceValue): PathPosition {

  if (currentPathPosition === -1) {
    return diceValue === 6 ? 0: -1 as PathPosition;
  }
  // return (currentPathPosition + diceValue)>56 ? currentPathPosition : (currentPathPosition + diceValue) as PathPosition;
  const possibleNextPosition = (currentPathPosition + diceValue);
  return possibleNextPosition > 56 ? currentPathPosition : possibleNextPosition as PathPosition;
}
