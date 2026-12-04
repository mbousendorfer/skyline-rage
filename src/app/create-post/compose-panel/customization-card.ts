import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ComposeStateService, Customization } from '../compose-state';
import { NETWORK_RULES } from '../network-rules';
import { NetworkOptionsComponent } from './network-options';
import { PostEditorComponent } from './post-editor';

const EXTRA_MEDIA = [
    { url: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=120&h=120&fit=crop', width: 5472, height: 3648, type: 'image' as const },
    { url: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=120&h=120&fit=crop', width: 3000, height: 2000, type: 'image' as const },
    { url: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=120&h=120&fit=crop', width: 4000, height: 2667, type: 'image' as const },
];

/** One customized profile: its own text, media override and network options (D3). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-customization-card',
    imports: [AvatarComponent, IconButtonComponent, TooltipDirective, SymbolComponent, NetworkOptionsComponent, PostEditorComponent],
    template: `
        @let c = custom();
        <div class="custom-card" [attr.data-custom-id]="c.profileId" [class.flash-highlight]="flashing()" [class.has-error]="hasError()">
            <div class="custom-card-header" [style.background]="rule().tint">
                <div class="profile-row">
                    <ap-avatar [username]="name()" [network]="network()" [size]="24"></ap-avatar>
                    <span class="profile-label">{{ name() }}</span>
                    @if (hasError()) {
                        <ap-symbol symbolId="error" size="xs" color="red" [apTooltip]="'Character limit exceeded for this network'" apTooltipPosition="top" [apTooltipShowDelay]="200"></ap-symbol>
                    }
                </div>
                <div class="row-gap">
                    <ap-icon-button symbolId="refresh" ariaLabel="Reset to base text" type="flat"
                        [apTooltip]="'Reset to base post content'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                        (onClick)="state.resetCustomization(c.profileId)"></ap-icon-button>
                    <ap-icon-button symbolId="close" ariaLabel="Remove customization" type="flat"
                        [apTooltip]="'Remove this customization'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                        (onClick)="state.removeCustomization(c.profileId)"></ap-icon-button>
                </div>
            </div>

            <app-post-editor class="custom-editor"
                [text]="c.text"
                [networks]="networks()"
                [placeholder]="'Customize post for ' + name() + '…'"
                (textChange)="state.updateCustomizationText(c.profileId, $event)">
            </app-post-editor>

            <div class="custom-media-section">
                <div class="custom-media-header">
                    <span class="custom-media-label">Media</span>
                    @if (c.mediaItems.length === 0) {
                        <span class="custom-media-hint">Using base media</span>
                    }
                </div>
                <div class="media-grid">
                    <button class="add-media-btn" (click)="addMedia()" [apTooltip]="'Override media for this profile'" apTooltipPosition="top" [apTooltipShowDelay]="400">
                        <ap-symbol symbolId="plus" size="xs" color="basic-grey"></ap-symbol>
                    </button>
                    @for (item of c.mediaItems; track item.id) {
                        <div class="media-thumb">
                            <img [src]="item.url" alt="Media" />
                            <div class="media-overlay">
                                <ap-icon-button type="flat" symbolId="trash" color="red" ariaLabel="Remove media" (onClick)="state.removeCustomizationMedia(c.profileId, item.id)"></ap-icon-button>
                            </div>
                        </div>
                    }
                </div>
            </div>

            <app-network-options [network]="network()" [profileId]="c.profileId"></app-network-options>
        </div>
    `,
    styles: [`
        :host { display: block; }
        .custom-card {
            border: 1px solid var(--sys-border-color-default);
            border-radius: var(--sys-border-radius-md);
            overflow: hidden; margin-bottom: var(--ref-spacing-xxs); background: var(--ref-color-white);
            transition: box-shadow 0.2s, border-color 0.2s;
            &.has-error { border-color: var(--ref-color-red-60); }
        }
        @keyframes flashHighlight {
            0%   { box-shadow: 0 0 0 3px var(--ref-color-electric-blue-40); border-color: var(--ref-color-electric-blue-60); }
            70%  { box-shadow: 0 0 0 3px var(--ref-color-electric-blue-20); border-color: var(--ref-color-electric-blue-40); }
            100% { box-shadow: none; border-color: var(--sys-border-color-default); }
        }
        .flash-highlight { animation: flashHighlight 1.4s ease-out forwards; }
        .custom-card-header {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            border-bottom: 1px solid var(--sys-border-color-default);
        }
        .profile-row { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .profile-label { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-default); }
        .row-gap { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .custom-editor { padding: var(--ref-spacing-xs); }
        .custom-media-section {
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            border-top: 1px solid var(--sys-border-color-default);
        }
        .custom-media-header { display: flex; align-items: center; gap: var(--ref-spacing-xxs); margin-bottom: var(--ref-spacing-xxs); }
        .custom-media-label { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-default); }
        .custom-media-hint { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); }
        .media-grid { display: flex; gap: var(--ref-spacing-xxs); flex-wrap: wrap; }
        .add-media-btn {
            width: 48px; height: 48px; border: 2px dashed var(--ref-color-grey-40);
            border-radius: var(--sys-border-radius-md); background: transparent; cursor: pointer;
            display: flex; align-items: center; justify-content: center; transition: all 0.15s;
            &:hover { background: var(--ref-color-grey-05); border-color: var(--ref-color-electric-blue-60); }
        }
        .media-thumb {
            position: relative; width: 48px; height: 48px; border-radius: var(--sys-border-radius-md); overflow: hidden;
            img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .media-overlay {
                position: absolute; top: 0; right: 0; display: flex;
                padding: var(--ref-spacing-xxxs);
                border-bottom-left-radius: var(--sys-border-radius-md);
                background: var(--ref-color-white);
                opacity: 0; transition: opacity 0.15s;
            }
            &:hover .media-overlay, &:focus-within .media-overlay { opacity: 1; }
            @media (hover: none), (max-width: 1024px) { .media-overlay { opacity: 1; } }
        }
        app-network-options { border-top: 1px solid var(--sys-border-color-default); }
    `],
})
export class CustomizationCardComponent {
    state = inject(ComposeStateService);

    custom = input.required<Customization>();
    flashing = input(false);

    network = computed(() => this.state.profileNetwork(this.custom().profileId));
    networks = computed(() => [this.network()]);
    rule = computed(() => NETWORK_RULES[this.network()]);
    name = computed(() => this.state.allProfiles().find(p => p.id === this.custom().profileId)?.name ?? this.custom().profileId);
    hasError = computed(() => this.state.profileHasError(this.custom().profileId));

    addMedia(): void {
        const c = this.custom();
        const m = EXTRA_MEDIA[c.mediaItems.length % EXTRA_MEDIA.length];
        this.state.addCustomizationMedia(c.profileId, { id: Date.now(), ...m });
    }
}
