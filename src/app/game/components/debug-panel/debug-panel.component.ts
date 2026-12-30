import { Component, computed, inject } from '@angular/core';
import { GameEngineService } from '../../services/game-engine.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-debug-panel',
  imports: [CommonModule, FormsModule],
  templateUrl: './debug-panel.component.html',
  styleUrl: './debug-panel.component.scss',
})
export class DebugPanelComponent {

  public areAllSectionClosed = false;
  public fontSize = 12
  public gameEngine = inject(GameEngineService);
  public readonly diceDebugState_ = computed(() => {
    const dice = this.gameEngine.dice;

    return {
      rolledValue: dice.rolledValue_(),
      rollHistory: dice.diceRollHistory_(),
      consecutiveSixesCount: dice.consecutiveSixesCount_()
    };
  });

  public readonly tokensDebugState_ = computed(() =>
    this.gameEngine.tokens.map(token => ({
      id: token.id,
      color: token.color,
      playerIndex: token.playerIndex,
      houseIndex: token.houseIndex,
      pathPosition: token.pathPosition_(),
      visualPathIndex: token.visualPathIndex_(),
      isMoveable: token.isMoveable_(),
      isSafe: token.isSafe_(),
      isInBase: token.isTokenInBase_(),
      isInGoal: token.isInGoal_(),
      coordinates: {
        x: token.posX_(),
        y: token.posY_()
      }
    }))
  );

  public readonly gameDebugState_ = computed(() => {
    const engine = this.gameEngine;
    const tokens = this.tokensDebugState_();

    const activePlayerTokens = tokens.filter(
      token => token.playerIndex === engine.activePlayerIndex_()
    );

    const movableTokens = tokens.filter(token => token.isMoveable);

    const tokensInBase = tokens.filter(token => token.isInBase);

    const tokensOnTrack = tokens.filter(
      token => !token.isInBase && !token.isInGoal
    );

    const tokensInGoal = tokens.filter(token => token.isInGoal);

    const safeTokens = tokens.filter(
      token => token.isSafe && !token.isInBase && !token.isInGoal
    );

    return {
      gameState: {
        activePlayerIndex: engine.activePlayerIndex_(),
        activePlayer: engine.activePlayer_().name,
        totalPlayers: engine.players_().length,
        isDiceLayerVisible: engine.isDiceRollPending_(),
        hasPendingRoll: engine.dice.rolledValue_() !== 0,
        movableTokensCount: movableTokens.length
      },

      activePlayerTokens,
      movableTokens,
      tokensInBase,
      tokensOnTrack,
      tokensInGoal,
      safeTokens,

      statistics: {
        totalTokens: tokens.length,
        inBase: tokensInBase.length,
        onTrack: tokensOnTrack.length,
        inGoal: tokensInGoal.length,
        movable: movableTokens.length,
        safe: safeTokens.length
      }
    };
  });

  public readonly sharedPositionsDebugState_ = computed(() =>
    Array.from(
      this.gameEngine.sharedTokensPathMap_().entries()
    )
      .filter(([, tokens]) => tokens.length > 1)
      .map(([position, tokens]) => ({
        position,
        count: tokens.length,
        tokens: tokens.map(token => token.id)
      }))
  );

  public readonly playerStatistics_ = computed(() => {
    const tokens = this.tokensDebugState_();

    return this.gameEngine.players_().map(player => {
      const playerTokens = tokens.filter(
        token => token.playerIndex === player.playerIndex
      );

      return {
        name: player.name,
        color: playerTokens[0]?.color,
        isActive:
          player.playerIndex ===
          this.gameEngine.activePlayerIndex_(),
        inBase: playerTokens.filter(t => t.isInBase).length,
        onTrack: playerTokens.filter(
          t => !t.isInBase && !t.isInGoal
        ).length,
        inGoal: playerTokens.filter(t => t.isInGoal).length,
        movable: playerTokens.filter(t => t.isMoveable).length
      };
    });
  });

  public readonly extraTurnDebug_ = computed(() => {
    const remaining =
      this.gameEngine.extraTurn;

    return {
      remaining,
      hasExtraTurn: remaining > 0,
      indicators: Array.from(
        { length: Math.max(3, remaining) },
        (_, index) => index < remaining
      )
    };
  });

  public readonly turnSnapshotDebug_ = computed(() => {
    const engine = this.gameEngine;
    const snapshot = engine.turnSnapshot;

    const tokens = engine.activePlayerTokens_().map(token => {
      const initial = snapshot.get(token.id);
      const current = token.pathPosition_();

      const hasChanged =
        initial !== undefined && initial !== current;

      let change = '—';

      if (initial === undefined) {
        change = 'N/A';
      } else if (initial === -1 && current >= 0) {
        change = 'OUT';
      } else if (initial >= 0 && current === -1) {
        change = 'BASE';
      } else if (hasChanged) {
        const difference = current - initial;

        change = difference > 0
          ? `+${difference}`
          : `${difference}`;
      }

      return {
        id: token.id,
        color: token.color,
        initial,
        current,
        change,
        hasChanged
      };
    });

    return {
      tokens,
      totalTokens: tokens.length,
      changedTokens: tokens.filter(t => t.hasChanged).length,
      hasSnapshot: snapshot.size > 0
    };
  });


}
