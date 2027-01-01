import { Component, computed, inject, input, signal, Signal, WritableSignal } from '@angular/core';
import { TokenComponent } from '../token/token.component';
import { PathPosition, PLAYER_COLOR_MAP, Token } from '../../models/token.model';
import { GameEngineService } from '../../services/game-engine.service';
import { TokenTestControllerComponent } from '../token-test-controller/token-test-controller.component';
import { DiceRollComponent } from '../dice-roll/dice-roll.component';
import { DiceXComponent } from '../dice-x/dice-x.component';
import { PlayerIndex } from '../../models/player.model';

@Component({
  selector: 'app-game-home',
  imports: [TokenComponent, TokenTestControllerComponent, DiceRollComponent, DiceXComponent],
  templateUrl: './game-home.component.html',
  styleUrl: './game-home.component.scss',
})
export class GameHomeComponent {
  public gameEngineService = inject(GameEngineService);

  //color should not come from array of board cell and home tokens should be calculated from playerIndex
  public color_ = input.required<string>({ alias: 'color' });
  public readonly isActive_ = computed(
    () => PLAYER_COLOR_MAP[this.gameEngineService.activePlayerIndex_()] === this.color_(),
  );
  //TODO color should not come from array of board cell and home tokens should be calculated from playerIndex
  public homeColorTokens_: Signal<Token[]> = computed(() => {
    return this.gameEngineService.tokens?.filter((token) => token?.color === this.color_()) ?? [];
  });

  public homeTokensInBase_: Signal<Token[]> = computed(() =>
    this.homeColorTokens_()?.filter((token_) => token_?.isTokenInBase_()),
  );
}
