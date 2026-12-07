import { TabComponent, TabsComponent } from '@agorapulse/ui-components/tabs';
import { ToggleComponent } from '@agorapulse/ui-components/toggle';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal } from '@angular/core';
import { ComposeStateService } from '../compose-state';
import { CustomizationCardComponent } from './customization-card';
import { MediaSectionComponent } from './media-section';
import { NetworkOptionsCardComponent } from './network-options-card';
import { PostEditorComponent } from './post-editor';
import { SplitOptionComponent } from './split-option';
import { LabelsSelectComponent } from '../labels/labels-select';
import { FlagService } from '../../dev-flags/flags';
import { CUSTOMIZATION_VISIBLE } from '../destination/destination.service';
import { CustomizationReminderComponent } from '../destination/customization-reminder';
import { EditNoticeComponent } from '../destination/edit-notice';
import { labelsInHeader } from '../labels/labels-header';

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-compose-panel',
    imports: [TabsComponent, TabComponent, ToggleComponent, CustomizationCardComponent, MediaSectionComponent, NetworkOptionsCardComponent, PostEditorComponent, LabelsSelectComponent, SplitOptionComponent, CustomizationReminderComponent, EditNoticeComponent],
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
            <div class="title-row">
                <h3 class="compose-title">{{ activeTab() === 'base' ? 'Your Post' : 'Customized posts' }}</h3>
                <div class="title-actions">
                    <!-- With the labels-in-header flag on, labels live in the modal header instead. -->
                    @if (!labelsInHeader()) { <app-labels-select></app-labels-select> }
                    <app-split-option></app-split-option>
                </div>
            </div>
            @if (subtitle(); as sub) {
                <p class="compose-subtitle">{{ sub }}</p>
            }
            @if (reminderOn() && activeTab() === 'base') {
                <app-customization-reminder class="reminder"></app-customization-reminder>
            }
            <!-- Both tabs stay mounted (hidden), so collapsed cards stay collapsed across a tab switch. -->
            <div [hidden]="activeTab() !== 'base'">
                <app-post-editor
                    [text]="state.baseText()"
                    [networks]="state.selectedNetworks()"
                    (textChange)="state.baseText.set($event)">
                </app-post-editor>
                @if (reminderOn()) {
                    <app-edit-notice></app-edit-notice>
                }

                <app-media-section class="block"></app-media-section>

                @for (n of state.selectedNetworks(); track n) {
                    <app-network-options-card class="block" [network]="n"></app-network-options-card>
                }
            </div>
            <div [hidden]="activeTab() !== 'customized'">
                @for (custom of state.activeCustomizations(); track custom.profileId) {
                    <app-customization-card class="custom-block" [custom]="custom" [flashing]="flashingId() === custom.profileId"></app-customization-card>
                }
            </div>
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
        .title-actions { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .title-row { display: flex; align-items: center; justify-content: space-between; min-height: 32px; }
        .compose-title {
            margin: 0; font-size: var(--sys-text-style-h2-size); font-weight: var(--sys-text-style-h2-weight);
            line-height: var(--sys-text-style-h2-line-height); color: var(--sys-text-color-default);
        }
        .reminder { margin-top: var(--ref-spacing-sm); }
        .compose-subtitle { margin: var(--ref-spacing-xxxs) auto 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        /* Prod rhythm: 16 under the title, 24 before Media, 16 between cards. */
        app-post-editor { display: block; margin-top: var(--ref-spacing-sm); }
        .block { display: block; margin-top: var(--ref-spacing-sm); }
        /* Customized posts: one bordered group each, 16 apart. */
        .custom-block { display: block; margin-top: var(--ref-spacing-sm); }
    `],
})
export class ComposePanelComponent {
    state = inject(ComposeStateService);
    private el = inject(ElementRef);

    private labelsFlag = labelsInHeader();
    labelsInHeader = computed(() => this.labelsFlag());

    activeTab = signal<'base' | 'customized'>('base');
    flashingId = signal<string | null>(null);

    private flags = inject(FlagService);
    /** customization-visible: the reminder replaces prod's fixed subtitle on the base post. */
    reminderOn = computed(() => this.flags.isOn(CUSTOMIZATION_VISIBLE));

    subtitle = computed(() => {
        const n = this.state.activeCustomizations().length;
        if (this.activeTab() === 'base' && this.reminderOn()) return null;
        if (this.activeTab() === 'base') return n > 0 ? 'Changes made below will only be applied to non customized posts' : null;
        return n === 0 ? 'Click Customize on a preview to write a different post for that profile.' : 'Each post below replaces the base post for its profile.';
    });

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
