import { JsonPipe, CommonModule } from '@angular/common';
import { Component, computed, inject, input, signal, Signal, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PathPosition, Token } from '../../models/token.model';
import { GameEngineService } from '../../services/game-engine.service';

@Component({
  selector: 'app-token-test-controller',
  imports: [JsonPipe, CommonModule, FormsModule],
  templateUrl: './token-test-controller.component.html',
  styleUrl: './token-test-controller.component.scss',
})
export class TokenTestControllerComponent {
  public engine = inject(GameEngineService);

  public color_ = input.required<string>({ alias: 'color' });

  public selectedTokenId_: WritableSignal<string | null> = signal<string | null>('0');
  public selectedToken_: Signal<Token | null | undefined> = computed(() => {
    return this.engine.tokens?.find(token => (token?.id === this.selectedTokenId_()))
  });
  constructor() { }

  public updateTokenPathPosition(newPathPosition: PathPosition): void {
    if (newPathPosition >= -1) {

      const selectedToken = this.selectedToken_()
      if (selectedToken) {
        this.engine.moveTokenToPosition(selectedToken, newPathPosition)
      }
    }
  }
}
