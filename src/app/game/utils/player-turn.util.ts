import { PlayerIndex } from '../models/player.model';

export function getNextPlayerIndex(currentPlayerIndex: PlayerIndex, totalPlayers: number): PlayerIndex {
  // Calculate the next player index in a circular manner (0 -> 1 -> 2 -> 3 -> 0)
  return ((currentPlayerIndex + 1) % totalPlayers) as PlayerIndex;
}
