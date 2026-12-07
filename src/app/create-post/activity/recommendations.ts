// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { SnackbarsThreadService } from '@agorapulse/ui-components/snackbars-thread';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ComposeStateService } from '../compose-state';
import { Network, NETWORK_RULES, NETWORKS, networkTips, OFFICIAL_GUIDES, TipPost } from '../network-rules';

/**
 * Recommendations tab (proto addition): per selected network, best practices checked against the post as it will
 * publish (every profile's customized text, media and options), each network collapsible, under one entry point to Archie.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-recommendations',
    imports: [ButtonComponent, SymbolComponent],
    template: `
        <section class="archie" aria-labelledby="tips-archie">
            <span class="archie-mark"><ap-symbol symbolId="feature-archie" size="md" color="white"></ap-symbol></span>
            <div class="archie-copy">
                <h3 class="archie-title" id="tips-archie">Let Archie apply these for you</h3>
                <p class="archie-text">A version of this post for each network, in your brand's voice.</p>
            </div>
            <ap-button [config]="{ style: 'primary', color: 'orange' }" symbolId="sparkles" symbolPosition="left" (click)="tryArchie()">Try Archie</ap-button>
        </section>
        @if (sections().length) {
            <div class="list">
                @for (s of sections(); track s.network) {
                    <section class="network" [attr.aria-labelledby]="'tips-' + s.network">
                        <h3 class="net-heading"><button type="button" class="net-header" [id]="'tips-' + s.network" [attr.aria-expanded]="!collapsed().has(s.network)" (click)="toggle(s.network)">
                            <ap-symbol [symbolId]="rules[s.network].symbol" size="sm" [color]="rules[s.network].color"></ap-symbol>
                            <span class="net-name">{{ rules[s.network].label }}</span>
                            <span class="score">{{ s.done }} of {{ s.checked }} done</span>
                            <ap-symbol [symbolId]="collapsed().has(s.network) ? 'chevron-down' : 'chevron-up'" size="sm" color="basic-grey"></ap-symbol>
                        </button></h3>
                        @if (!collapsed().has(s.network)) {
                            <ul class="tips">
                                @for (t of s.tips; track t.key) {
                                    @if (t.status !== 'done' || showDone().has(s.network)) {
                                    <li class="tip" [class.todo-row]="t.status === 'todo'">
                                        @switch (t.status) {
                                            @case ('done') { <ap-symbol symbolId="rounded-check" size="sm" color="green" role="img" aria-label="Done"></ap-symbol> }
                                            @case ('todo') { <span class="todo" role="img" aria-label="To do"></span> }
                                            @default { <ap-symbol symbolId="information-circle" size="sm" color="basic-grey" role="img" aria-label="Tip"></ap-symbol> }
                                        }
                                        <span class="tip-text">
                                            <span class="tip-title">{{ t.title }}</span>
                                            @if (t.status === 'todo' && t.detail) { <span class="tip-detail">{{ t.detail }}</span> }
                                        </span>
                                    </li>
                                    }
                                }
                            </ul>
                            <div class="net-footer">
                                @if (s.done) {
                                    <button type="button" class="ap-link standalone" (click)="toggleDone(s.network)">
                                        {{ showDone().has(s.network) ? 'Hide done' : 'Show ' + s.done + ' done' }}
                                    </button>
                                }
                                @if (guides[s.network]; as g) {
                                    <a class="ap-link standalone guide" [href]="g.url" target="_blank" rel="noopener">
                                        {{ g.label }}<ap-symbol symbolId="external-link" size="xs"></ap-symbol>
                                    </a>
                                }
                            </div>
                        }
                    </section>
                }
            </div>
        } @else {
            <p class="empty">Select a profile to see recommendations for its network.</p>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); container-type: inline-size; }
        :host > * { flex-shrink: 0; }
        /* Product promo, not a tip: Archie's own tinted surface (mermaid = AI only), mark and orange AI CTA. */
        .archie {
            display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: var(--ref-spacing-sm); row-gap: var(--ref-spacing-xs);
            padding: var(--ref-spacing-sm) var(--ref-spacing-md); border-radius: var(--sys-border-radius-lg);
            background:
                radial-gradient(60% 140% at 100% 0%, var(--ref-color-mermaid-gradient-to40), transparent),
                radial-gradient(50% 120% at 0% 100%, var(--ref-color-mermaid-gradient-from40), transparent),
                var(--ref-color-mermaid-10);
        }
        /* Narrow panel: the CTA drops under the copy, aligned with it rather than with the mark. */
        @container (width < 520px) {
            .archie { grid-template-columns: auto minmax(0, 1fr); align-items: start; }
            .archie ap-button { grid-column: 2; justify-self: start; }
        }
        .archie-mark {
            flex-shrink: 0; display: grid; place-items: center; width: 48px; height: 48px;
            border-radius: var(--sys-border-radius-lg); background: var(--ref-color-mermaid-gradient-background);
        }
        .archie-copy { min-width: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .archie-title { margin: 0; font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .archie-text { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); }
        .list { background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg); overflow: hidden; }
        .network + .network { border-top: 1px solid var(--ref-color-grey-20); }
        .net-header {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs); width: 100%; padding: var(--ref-spacing-xs);
            border: none; background: none; cursor: pointer; text-align: left; font-family: var(--ref-font-family);
            &:hover { background: var(--ref-color-grey-05); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: -2px; }
        }
        .net-name { flex: 1; min-width: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .score { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .tips { margin: 0; padding: 0 var(--ref-spacing-xs) var(--ref-spacing-xxs); list-style: none; }
        .tip {
            display: flex; align-items: flex-start; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xxxs) 0;
            ap-symbol { flex-shrink: 0; margin-top: 2px; }
        }
        /* Not a control: an empty ring in the 16px icon slot, so done and to-do differ by shape, not only by colour. */
        .todo { flex-shrink: 0; box-sizing: border-box; width: 16px; height: 16px; margin-top: 2px; border: 1.5px solid var(--ref-color-grey-40); border-radius: 50%; }
        .tip-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .tip-title { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-default); }
        .todo-row .tip-title { font-weight: var(--sys-text-style-caption-bold-weight); }
        .tip-detail { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .net-heading { margin: 0; }
        /* Aligned with the tip text, past the 16px icon slot. */
        .net-footer {
            display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: var(--ref-spacing-sm); row-gap: var(--ref-spacing-xs);
            padding: 0 var(--ref-spacing-xs) var(--ref-spacing-xs) calc(var(--ref-spacing-xs) + 16px + var(--ref-spacing-xxs));
            &:empty { display: none; }
            .ap-link { font-size: var(--sys-text-style-caption-size); }
        }
        .guide { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .empty { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--ref-spacing-md); color: var(--sys-text-color-default); }
    `],
})
export class RecommendationsComponent {
    private state = inject(ComposeStateService);
    private snackbars = inject(SnackbarsThreadService);
    rules = NETWORK_RULES;

    guides = OFFICIAL_GUIDES;
    collapsed = signal(new Set<Network>());
    /** Done tips stay summed up in the header count until asked for. */
    showDone = signal(new Set<Network>());

    sections = computed(() => {
        const profiles = this.state.selectedProfiles();
        return NETWORKS.filter(n => profiles.some(p => p.network === n)).map(network => {
            const tips = networkTips(network, profiles.filter(p => p.network === network).map(p => this.tipPost(network, p.id)));
            return { network, tips, done: tips.filter(t => t.status === 'done').length, checked: tips.filter(t => t.status !== 'info').length };
        });
    });

    toggle(network: Network): void { this.collapsed.update(set => flip(set, network)); }
    toggleDone(network: Network): void { this.showDone.update(set => flip(set, network)); }

    /** The post as it will publish: options in effect after prod's exclusions. */
    private tipPost(network: Network, id: string): TipPost {
        const s = this.state;
        const raw = s.getCustomization(id)?.text ?? s.baseText();
        const post: TipPost = { text: s.getDisplayText(id), media: s.getDisplayMedia(id), mentions: /@\[|@\w/.test(raw), postType: s.postTypeFor(network, id) };
        switch (network) {
            case 'instagram': {
                const o = s.optionsFor('instagram', id), e = s.instagramEffective(id);
                return {
                    ...post, firstComment: e.firstComment ? s.resolveText(o.firstCommentText, id) : '', place: !!s.placeFor('instagram', id),
                    pulseLink: e.pulseLink, pulseLinkAvailable: !e.mobileNotif && e.type !== 'story',
                };
            }
            case 'facebook': return { ...post, place: !!s.placeFor('facebook', id) };
            case 'linkedin': {
                const o = s.optionsFor('linkedin', id);
                return { ...post, firstComment: o.firstComment ? o.firstCommentText : '', poll: o.poll };
            }
            case 'twitter': return post;
        }
    }

    /** Proto: no Archie integration; the CTA only confirms the intent. */
    tryArchie(): void {
        this.snackbars.info('Archie is coming soon to the composer', { timeout: 4000 });
    }
}

function flip<T>(set: Set<T>, value: T): Set<T> {
    const next = new Set(set);
    if (next.has(value)) next.delete(value); else next.add(value);
    return next;
}
