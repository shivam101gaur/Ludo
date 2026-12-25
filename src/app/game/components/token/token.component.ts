import { Component, computed, inject, input, InputSignal } from '@angular/core';
import { PathPosition, Token } from '../../models/token.model';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GameEngineService } from '../../services/game-engine.service';

@Component({
  selector: 'app-token',
  imports: [CommonModule, FormsModule],
  templateUrl: './token.component.html',
  styleUrl: './token.component.scss',
  host: {
    '[style.grid-column]': 'token_().posX_()',
    '[style.grid-row]': 'token_().posY_()'
  }
})
export class TokenComponent {
  public engine = inject(GameEngineService);
  token_: InputSignal<Token> = input.required<Token>({ alias: 'token' });

  private roommates_ = computed(() => {
    const visualIndex = this.token_().visualPathIndex_();
    if (visualIndex === -1) return [];
    return this.engine.sharedTokensPathMap_().get(visualIndex) ?? [];
  });

  // 2. Boolean for the CSS class (True if 2 or more tokens are here)
  public isSharing_ = computed(() => this.roommates_().length > 1);

  // 3. What is my index in the group? (0, 1, 2, or 3)
  public stackIndex_ = computed(() => {
    if (!this.isSharing_()) return 0;

    // Sort by ID to ensure all clients/renders agree on the order
    const sortedRoommates = [...this.roommates_()].sort((a, b) => a.id.localeCompare(b.id));
    return sortedRoommates.findIndex(t => t.id === this.token_().id);
  });
}
