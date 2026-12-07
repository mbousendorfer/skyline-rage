// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { SnackbarsThreadService } from '@agorapulse/ui-components/snackbars-thread';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ComposeStateService } from '../compose-state';
import { NETWORK_RULES, NETWORKS, networkTips } from '../network-rules';

/**
 * Recommendations tab (proto addition): per selected network, best practices checked against the post as it will
 * publish (every profile's customized text and media), then one entry point to Archie.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-recommendations',
    imports: [ButtonComponent, SymbolComponent],
    template: `
        @for (s of sections(); track s.network) {
            <section class="card" [attr.aria-labelledby]="'tips-' + s.network">
                <header class="card-header">
                    <ap-symbol [symbolId]="rules[s.network].symbol" size="sm" [color]="rules[s.network].color"></ap-symbol>
                    <h3 class="net-name" [id]="'tips-' + s.network">{{ rules[s.network].label }}</h3>
                    <span class="score">{{ s.done }} of {{ s.checked }} done</span>
                </header>
                <ul class="tips">
                    @for (t of s.tips; track t.key) {
                        <li class="tip">
                            @switch (t.status) {
                                @case ('done') { <ap-symbol symbolId="rounded-check" size="sm" color="green" role="img" aria-label="Done"></ap-symbol> }
                                @case ('todo') { <span class="todo" role="img" aria-label="To do"></span> }
                                @default { <ap-symbol symbolId="information-circle" size="sm" color="basic-grey" role="img" aria-label="Tip"></ap-symbol> }
                            }
                            <div class="tip-text">
                                <span class="tip-title">{{ t.title }}</span>
                                <span class="tip-detail">{{ t.detail }}</span>
                            </div>
                        </li>
                    }
                </ul>
            </section>
        } @empty {
            <p class="empty">Select a profile to see recommendations for its network.</p>
        }
        <section class="card archie" aria-labelledby="tips-archie">
            <h3 class="archie-title" id="tips-archie">Let Archie write it for you</h3>
            <p class="archie-text">Archie drafts a version of this post for each network, following these recommendations and your brand's voice.</p>
            <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" symbolPosition="left" (click)="tryArchie()">Try Archie</ap-button>
        </section>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .card { background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg); }
        .card-header { display: flex; align-items: center; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs); border-bottom: 1px solid var(--ref-color-grey-20); }
        .net-name {
            flex: 1; margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight);
            line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default);
        }
        .score { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .tips { margin: 0; padding: 0; list-style: none; }
        .tip {
            display: flex; align-items: flex-start; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            & + .tip { border-top: 1px solid var(--ref-color-grey-20); }
            ap-symbol { flex-shrink: 0; margin-top: 2px; }
        }
        /* Not a control: an empty ring in the 16px icon slot, so done and to-do differ by shape, not only by colour. */
        .todo { flex-shrink: 0; box-sizing: border-box; width: 16px; height: 16px; margin-top: 2px; border: 1.5px solid var(--ref-color-grey-40); border-radius: 50%; }
        .tip-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .tip-title { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); color: var(--sys-text-color-default); }
        .tip-detail { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .empty { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--ref-spacing-md); color: var(--sys-text-color-default); }
        .archie { display: flex; flex-direction: column; align-items: flex-start; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-sm); }
        .archie-title { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .archie-text { margin: 0 0 var(--ref-spacing-xxs); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
    `],
})
export class RecommendationsComponent {
    private state = inject(ComposeStateService);
    private snackbars = inject(SnackbarsThreadService);
    rules = NETWORK_RULES;

    sections = computed(() => {
        const profiles = this.state.selectedProfiles();
        return NETWORKS.filter(n => profiles.some(p => p.network === n)).map(network => {
            const posts = profiles.filter(p => p.network === network)
                .map(p => ({ text: this.state.getDisplayText(p.id), media: this.state.getDisplayMedia(p.id) }));
            const tips = networkTips(network, posts);
            return { network, tips, done: tips.filter(t => t.status === 'done').length, checked: tips.filter(t => t.status !== 'info').length };
        });
    });

    /** Proto: no Archie integration; the CTA only confirms the intent. */
    tryArchie(): void {
        this.snackbars.info('Archie is coming soon to the composer', { timeout: 4000 });
    }
}
