import { signal, computed, WritableSignal, Signal } from '@angular/core';
import { BaseToken, PathPosition, Token } from '../models/token.model';
import { getTokenGridCoordinates, isTokenSafe } from '../utils/grid-path-mapper.util';
import { Dice } from '../models/dice.model';
import { Player, PlayerIndex } from '../models/player.model';
import { getTokenVisualPathIndex, isTokenMovable } from '../utils/token.util';

export const DEFAULT_TOKENS: BaseToken[] = [
  // --- Player 0 (Red) ---
  { id: 'red-1', houseIndex: 0, color: 'red', playerIndex: 0 },
  { id: 'red-2', houseIndex: 1, color: 'red', playerIndex: 0 },
  { id: 'red-3', houseIndex: 2, color: 'red', playerIndex: 0 },
  { id: 'red-4', houseIndex: 3, color: 'red', playerIndex: 0 },

  // --- Player 1 (Green) ---
  { id: 'green-1', houseIndex: 0, color: 'green', playerIndex: 1 },
  { id: 'green-2', houseIndex: 1, color: 'green', playerIndex: 1 },
  { id: 'green-3', houseIndex: 2, color: 'green', playerIndex: 1 },
  { id: 'green-4', houseIndex: 3, color: 'green', playerIndex: 1 },

  // --- Player 2 (Yellow) ---
  { id: 'yellow-1', houseIndex: 0, color: 'yellow', playerIndex: 2 },
  { id: 'yellow-2', houseIndex: 1, color: 'yellow', playerIndex: 2 },
  { id: 'yellow-3', houseIndex: 2, color: 'yellow', playerIndex: 2 },
  { id: 'yellow-4', houseIndex: 3, color: 'yellow', playerIndex: 2 },

  // --- Player 3 (Blue) ---
  { id: 'blue-1', houseIndex: 0, color: 'blue', playerIndex: 3 },
  { id: 'blue-2', houseIndex: 1, color: 'blue', playerIndex: 3 },
  { id: 'blue-3', houseIndex: 2, color: 'blue', playerIndex: 3 },
  { id: 'blue-4', houseIndex: 3, color: 'blue', playerIndex: 3 },
];

export function initializeTokens(baseTokens: readonly BaseToken[], // Pass the signals directly, not the engine!
  dice: Dice,
  currentPlayer_: Signal<Player>,
  playerTokensMap: Map<PlayerIndex, Token[]>
): Token[] {
  return baseTokens.map(baseToken => {
    const pathPosition_: WritableSignal<PathPosition> = signal(-1);

    const token: Token = {
      ...baseToken,
      pathPosition_,

      isInGoal_: computed(() => pathPosition_() > 55),
      isSafe_: computed(() => (isTokenSafe(pathPosition_()))),
      isTokenInBase_: computed(() => pathPosition_() === -1),
      posX_: computed(() => getTokenGridCoordinates(pathPosition_(), baseToken.playerIndex, baseToken.houseIndex)?.x),
      posY_: computed(() => getTokenGridCoordinates(pathPosition_(), baseToken.playerIndex, baseToken.houseIndex)?.y),

      visualPathIndex_: computed(() => getTokenVisualPathIndex(pathPosition_(), baseToken.playerIndex)),

      isMoveable_: computed(() => isTokenMovable(baseToken.playerIndex, pathPosition_(), dice, currentPlayer_()))
    };
    const playerTokens = playerTokensMap.get(token.playerIndex) ?? [];
    playerTokens.push(token)
    playerTokensMap.set(token.playerIndex, playerTokens);
    return token;
  });
}
