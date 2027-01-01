import { Dice, DiceValue } from '../models/dice.model';
import { Player, PlayerIndex } from '../models/player.model';
import { PathPosition, PlayerColor, Token } from '../models/token.model';

/**
 * Converts a token's player-relative journey progress
 * into an absolute index on the shared circular track.
 *
 * Players start 13 squares apart. Applying the player's
 * starting offset allows tokens belonging to different
 * players to be compared using a common coordinate system.
 *
 * Modulo 52 wraps the calculated index around the track.
 *
 * Private home lanes and goal positions are excluded to
 * prevent false collisions with tokens on the shared track.
 *
 * @param pathPosition Token's current journey progress (on it's own path).
 * @param playerIndex Index of the player owning the token.
 * @returns Visual Path Index, between 0 and 51 (index on User visible Board , on Shared Track),
 * or -1 when the token is outside the shared track.
 */
export function getTokenVisualPathIndex(pathPosition: PathPosition, playerIndex: PlayerIndex): number {
  if (pathPosition < 0 || pathPosition > 50) { // ignore token posiitons inside home or in private goal lane
    return -1;
  }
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
