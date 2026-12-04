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
import { LabelsSelectComponent } from '../labels/labels-select';

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-compose-panel',
    imports: [TabsComponent, TabComponent, ToggleComponent, SymbolComponent, CustomizationCardComponent, MediaSectionComponent, NetworkOptionsComponent, PostEditorComponent, LabelsSelectComponent],
    template: `
        <main class="compose-panel">
            <!-- The one structural divergence from prod: customizations get their own tab. -->
            <!-- Draft is post-level: it sits in the tab bar, right-aligned, on both tabs (Matthieu, 2026-12-04). -->
            <div class="compose-tab-bar">
                <ap-tabs class="compose-tab-nav"
                    [selectedIndex]="activeTab() === 'base' ? 0 : 1"
                    (tabChange)="activeTab.set($event.index === 0 ? 'base' : 'customized')">
                    <ap-tab label="Base post"></ap-tab>
                    <ap-tab label="Customized posts" [counter]="state.activeCustomizations().length"></ap-tab>
                </ap-tabs>
                <ap-toggle name="isDraft" labelPosition="left" [checked]="state.isDraft()" (change)="typeof $event === 'boolean' && state.isDraft.set($event)">This is a draft</ap-toggle>
            </div>

            <div class="compose-content">
            @if (activeTab() === 'base') {
                <div class="title-row">
                    <h3 class="compose-title">Your Post</h3>
                    <app-labels-select></app-labels-select>
                </div>
                @if (state.activeCustomizations().length > 0) {
                    <p class="compose-subtitle">Changes made below will only be applied to non customized posts</p>
                }

                <app-post-editor
                    [text]="state.baseText()"
                    [networks]="state.selectedNetworks()"
                    (textChange)="state.baseText.set($event)">
                </app-post-editor>

                <app-media-section class="block"></app-media-section>

                @for (n of state.selectedNetworks(); track n) {
                    <div class="ap-accordion block options-card" [class.collapsed]="!expanded()[n]">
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
            } @else {
                <div class="title-row">
                    <h3 class="compose-title">Customized posts</h3>
                    <app-labels-select></app-labels-select>
                </div>
                @if (state.activeCustomizations().length === 0) {
                    <p class="compose-subtitle">Click Customize on a preview to write a different post for that profile.</p>
                } @else {
                    <p class="compose-subtitle">Each post below replaces the base post for its profile.</p>
                }
                @for (custom of state.activeCustomizations(); track custom.profileId) {
                    <app-customization-card class="block" [custom]="custom" [flashing]="flashingId() === custom.profileId"></app-customization-card>
                }
            }
            </div>
        </main>
    `,
    styles: [`
        :host { display: flex; flex: 1; min-width: 0; min-height: 0; max-width: 50%; }
        .compose-panel {
            display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0;
            background: var(--ref-color-grey-bg); /* Prod: composer body is grey-bg, the blocks are white. */
            border-right: 1px solid var(--ref-color-grey-20);
            overflow: hidden;
        }
        .compose-tab-bar {
            flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm);
            padding: 0 var(--ref-spacing-md);
            border-bottom: 1px solid var(--ref-color-grey-20);
        }
        .compose-tab-nav {
            min-width: 0;
            ::ng-deep .ap-tabs__content { display: none; }
        }
        .compose-tab-bar ap-toggle { flex-shrink: 0; }
        /* Kept from the proto (3453339): sections fill the column up to 640px, centred.
           Prod's fixed 500px is deliberately not taken. */
        .compose-content {
            flex: 1; min-height: 0; overflow-y: auto;
            padding: var(--ref-spacing-md) var(--ref-spacing-sm) var(--ref-spacing-lg);
            > * { max-width: 640px; margin-left: auto; margin-right: auto; }
        }
        .title-row { display: flex; align-items: center; justify-content: space-between; min-height: 32px; }
        .compose-title {
            margin: 0; font-size: var(--sys-text-style-h2-size); font-weight: var(--sys-text-style-h2-weight);
            line-height: var(--sys-text-style-h2-line-height); color: var(--sys-text-color-default);
        }
        .compose-subtitle { margin: var(--ref-spacing-xxxs) auto 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        /* Prod rhythm: 16 under the title, 24 before Media, 16 between cards. */
        app-post-editor { display: block; margin-top: var(--ref-spacing-sm); }
        .block { display: block; margin-top: var(--ref-spacing-sm); }
        app-media-section.block { margin-top: var(--ref-spacing-md); }
        /* Shell, border, radius and collapse come from the DS .ap-accordion. */
        /* D5: every border grey-20 (the DS accordion ships grey-10). */
        .options-card { overflow: hidden; border-color: var(--ref-color-grey-20); }
        /* The DS header is a <button> here so it is reachable and announces state. */
        button.ap-accordion-header {
            width: 100%; text-align: left; cursor: pointer;
            border: none; border-bottom: 1px solid var(--ref-color-grey-20); font-family: var(--ref-font-family);
            /* 50px header, 16px padding, divider under it; the network tint (inline) is ours, prod is white. */
            background: var(--ref-color-white); padding: var(--ref-spacing-sm);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: -2px; }
        }
        .ap-accordion.collapsed button.ap-accordion-header { border-bottom: none; }
        .ap-accordion-header .ap-accordion-title { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
    `],
})
export class ComposePanelComponent {
    state = inject(ComposeStateService);
    private el = inject(ElementRef);

    readonly rules = NETWORK_RULES;
    activeTab = signal<'base' | 'customized'>('base');
    flashingId = signal<string | null>(null);
    expanded = signal<Record<Network, boolean>>({ facebook: true, instagram: true, linkedin: true, twitter: true });

    toggle(n: Network): void {
        this.expanded.update(e => ({ ...e, [n]: !e[n] }));
    }

    constructor() {
        effect(() => {
            const targetId = this.state.focusedCustomizationId();
            if (!targetId) return;

            this.activeTab.set('customized');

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
