import { TabComponent, TabsComponent } from '@agorapulse/ui-components/tabs';
import { ToggleComponent } from '@agorapulse/ui-components/toggle';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, signal } from '@angular/core';
import { ComposeStateService } from '../compose-state';
import { Network, NETWORK_RULES } from '../network-rules';
import { CustomizationCardComponent } from './customization-card';
import { MediaSectionComponent } from './media-section';
import { NetworkOptionsComponent } from './network-options';
import { PostEditorComponent } from './post-editor';

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-compose-panel',
    imports: [TabsComponent, TabComponent, ToggleComponent, SymbolComponent, CustomizationCardComponent, MediaSectionComponent, NetworkOptionsComponent, PostEditorComponent],
    template: `
        <main class="compose-panel" [class.is-draft]="state.isDraft()">
            <div class="compose-tabs">
                <ap-tabs class="compose-tab-nav"
                    [selectedIndex]="activeTab() === 'base' ? 0 : 1"
                    (tabChange)="activeTab.set($event.index === 0 ? 'base' : 'customized')">
                    <ap-tab label="Base post"></ap-tab>
                    <ap-tab label="Customized posts" [counter]="state.activeCustomizations().length"></ap-tab>
                </ap-tabs>
                <div class="draft-toggle-tab" [class.is-on]="state.isDraft()">
                    <span class="draft-toggle-label">Draft</span>
                    <ap-toggle name="isDraft" [checked]="state.isDraft()" (change)="state.isDraft.set($event)"></ap-toggle>
                </div>
            </div>

            <div class="compose-content">
            @if (activeTab() === 'base') {
                <h3 class="section-heading">Compose your post</h3>

                <div class="section">
                    <div class="section-header">
                        <div class="section-title">
                            <ap-symbol symbolId="star" size="xs" color="blood-orange"></ap-symbol>
                            <h4>Base post</h4>
                        </div>
                        <span class="section-hint">Shared across all unless customized</span>
                    </div>
                    <app-post-editor
                        [text]="state.baseText()"
                        [networks]="state.selectedNetworks()"
                        (textChange)="state.baseText.set($event)">
                    </app-post-editor>
                </div>

                <app-media-section class="section"></app-media-section>

                <div class="section last">
                    <div class="section-header">
                        <span class="collapsible-title">Network options</span>
                    </div>
                    <p class="network-hint">Defaults applied to all profiles per network. Customize a profile to change it individually.</p>

                    @for (n of state.selectedNetworks(); track n) {
                        <div class="ap-accordion network-card" [class.collapsed]="!expanded()[n]">
                            <button type="button" class="ap-accordion-header" [attr.aria-expanded]="expanded()[n]" [style.background]="rules[n].tint" (click)="toggle(n)">
                                <ap-symbol [symbolId]="rules[n].symbol" size="sm" [color]="rules[n].color"></ap-symbol>
                                <h4 class="ap-accordion-title">{{ rules[n].label }} options</h4>
                                <ap-symbol class="ap-accordion-toggle" symbolId="chevron-up" size="xs" color="basic-grey"></ap-symbol>
                            </button>
                            @if (expanded()[n]) {
                                <app-network-options [network]="n"></app-network-options>
                            }
                        </div>
                    }

                    @if (state.selectedProfiles().length === 0) {
                        <p class="empty-hint">Select profiles to see network‑specific options.</p>
                    }
                </div>

            } @else {
                <div class="section">
                    <div class="collapsible-header" (click)="customizationsExpanded.set(!customizationsExpanded())">
                        <span class="collapsible-title">
                            Customizations
                            @if (state.activeCustomizations().length > 0) {
                                <span class="section-count">{{ state.activeCustomizations().length }} post(s)</span>
                            }
                        </span>
                        <ap-symbol [symbolId]="customizationsExpanded() ? 'chevron-up' : 'chevron-down'" size="xs" color="basic-grey"></ap-symbol>
                    </div>

                    @if (customizationsExpanded()) {
                        @if (state.activeCustomizations().length === 0) {
                            <p class="empty-hint">
                                Click <strong>Customize</strong> on any preview card to write a different post for that profile.
                            </p>
                        } @else {
                            <p class="customizations-hint">Each card below replaces the base post for that profile.</p>
                        }

                        @for (custom of state.activeCustomizations(); track custom.profileId) {
                            <app-customization-card [custom]="custom" [flashing]="flashingId() === custom.profileId"></app-customization-card>
                        }
                    }
                </div>
            }
            </div>
        </main>
    `,
    styles: [`
        :host { display: flex; flex: 1; min-width: 0; min-height: 0; max-width: 50%; }
        .compose-panel {
            display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0;
            background: var(--ref-color-white);
            border-right: 1px solid var(--sys-border-color-default);
            overflow: hidden;
        }
        .compose-tabs {
            display: flex; align-items: center;
            border-bottom: 1px solid var(--ref-color-grey-20);
            flex-shrink: 0;
            background: var(--ref-color-grey-bg);
            transition: background 0.2s, border-color 0.2s;
        }
        .compose-panel.is-draft .compose-tabs {
            background: var(--ref-color-yellow-10);
            border-bottom-color: var(--ref-color-yellow-40);
        }
        .compose-tab-nav {
            flex: 1; min-width: 0;
            ::ng-deep .ap-tabs__content { display: none; }
        }
        .draft-toggle-tab {
            flex-shrink: 0; margin-left: auto; display: flex; align-items: center; gap: var(--ref-spacing-xxs);
            cursor: pointer; padding: 0 var(--ref-spacing-sm) 0 var(--ref-spacing-xxs); border-radius: var(--sys-border-radius-md);
            transition: background 0.15s;
        }
        .draft-toggle-label {
            font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight);
            color: var(--sys-text-color-light);
            transition: color 0.15s;
        }
        .draft-toggle-tab.is-on .draft-toggle-label { color: var(--ref-color-yellow-150); }
        .section-heading {
            padding: var(--ref-spacing-sm) 0 var(--ref-spacing-xs); font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
            color: var(--sys-text-color-default);
        }
        .compose-content { flex: 1; min-height: 0; overflow-y: auto; padding: 0 var(--ref-spacing-sm) var(--ref-spacing-md); background: var(--ref-color-white); }
        .section { display: block; padding: var(--ref-spacing-sm) 0; max-width: 640px; margin: 0 auto; }
        .section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--ref-spacing-xxxs); }
        .section-title { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); font-size: var(--sys-text-style-h4-size); font-weight: var(--sys-text-style-h4-weight); line-height: var(--sys-text-style-h4-line-height); color: var(--sys-text-color-default); }
        .section-hint { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); }
        .collapsible-header {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xxs) 0 var(--ref-spacing-xs); cursor: pointer; user-select: none;
        }
        .collapsible-title { display: flex; align-items: center; gap: var(--ref-spacing-xxs); font-size: var(--sys-text-style-h4-size); font-weight: var(--sys-text-style-h4-weight); line-height: var(--sys-text-style-h4-line-height); color: var(--sys-text-color-default); }
        .section-count { font-size: var(--sys-text-style-caption-size); font-weight: var(--sys-text-style-caption-weight); color: var(--sys-text-color-light); }
        .customizations-hint { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); margin: 0 0 var(--ref-spacing-xxs); }
        .network-hint { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); margin: 0 0 var(--ref-spacing-xxs); line-height: var(--sys-text-style-caption-line-height); }
        /* Shell, border, radius and collapse come from the DS .ap-accordion; only the
           outer rhythm is ours. */
        .network-card { margin-top: var(--ref-spacing-xs); overflow: hidden; }
        /* The DS header is a <button> here so it is reachable and announces state. */
        button.ap-accordion-header {
            width: 100%; text-align: left; cursor: pointer;
            border: none; font-family: var(--ref-font-family);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: -2px; }
        }
        .ap-accordion-header .ap-accordion-title { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .empty-hint { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); margin: var(--ref-spacing-xxxs) 0 0; }
    `],
})
export class ComposePanelComponent {
    state = inject(ComposeStateService);
    private el = inject(ElementRef);

    readonly rules = NETWORK_RULES;
    activeTab = signal<'base' | 'customized'>('base');
    flashingId = signal<string | null>(null);
    customizationsExpanded = signal(true);
    expanded = signal<Record<Network, boolean>>({ facebook: true, instagram: true, linkedin: true, twitter: true });

    toggle(n: Network): void {
        this.expanded.update(e => ({ ...e, [n]: !e[n] }));
    }

    constructor() {
        effect(() => {
            const targetId = this.state.focusedCustomizationId();
            if (!targetId) return;

            this.activeTab.set('customized');
            this.customizationsExpanded.set(true);

            setTimeout(() => {
                const card = this.el.nativeElement.querySelector(`[data-custom-id="${targetId}"]`);
                if (card) {
                    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    this.flashingId.set(targetId);
                    setTimeout(() => this.flashingId.set(null), 1500);
                }
                this.state.focusedCustomizationId.set(null);
            }, 60);
        });
    }
}
