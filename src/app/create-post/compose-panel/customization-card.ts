import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ComposeStateService, Customization } from '../compose-state';
import { cropStyle } from '../media-rules';
import { NETWORK_RULES } from '../network-rules';
import { MediaSectionComponent } from './media-section';
import { NetworkOptionsComponent } from './network-options';
import { PostEditorComponent } from './post-editor';

/** One customized profile: its own text, media override and network options (D3). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-customization-card',
    imports: [AvatarComponent, ButtonComponent, MediaSectionComponent, IconButtonComponent, TooltipDirective, SymbolComponent, NetworkOptionsComponent, PostEditorComponent],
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
                    @if (ownMedia()) {
                        <ap-button [config]="{ style: 'ghost', color: 'blue' }" (click)="state.useBaseMedia(c.profileId)">Use base media</ap-button>
                    } @else {
                        <span class="custom-media-hint">Same as base post</span>
                    }
                </div>
                @if (ownMedia()) {
                    <app-media-section [profileId]="c.profileId"></app-media-section>
                } @else {
                    <div class="media-grid">
                        @for (item of baseMedia(); track item.id) {
                            <div class="media-thumb">
                                @if (item.type === 'video') {
                                    <video [src]="item.url" [muted]="true" preload="metadata" aria-hidden="true"></video>
                                } @else {
                                    <img [src]="item.url" [alt]="item.alt ?? ''" [style]="cropStyle(item.crop)" />
                                }
                            </div>
                        }
                        <span [apTooltip]="baseMedia().length ? '' : noBaseMedia" apTooltipPosition="top">
                            <ap-button [config]="{ style: 'stroked', color: 'grey' }" [disabled]="!baseMedia().length" (click)="state.customizeMedia(c.profileId)">Customize media</ap-button>
                        </span>
                    </div>
                }
            </div>

            <app-network-options [network]="network()" [profileId]="c.profileId"></app-network-options>
        </div>
    `,
    styles: [`
        :host { display: block; }
        .custom-card {
            border: 1px solid var(--ref-color-grey-20);
            border-radius: var(--sys-border-radius-md);
            overflow: hidden; margin-bottom: var(--ref-spacing-xxs); background: var(--ref-color-white);
            transition: border-color 0.2s;
            &.has-error { border-color: var(--ref-color-red-60); }
        }
        @keyframes flashHighlight {
            0%, 70% { border-color: var(--ref-color-electric-blue-100); }
            100%    { border-color: var(--ref-color-grey-20); }
        }
        .flash-highlight { animation: flashHighlight 1.4s ease-out forwards; }
        .custom-card-header {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            border-bottom: 1px solid var(--ref-color-grey-20);
        }
        .profile-row { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .profile-label { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-default); }
        .row-gap { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .custom-editor { padding: var(--ref-spacing-xs); }
        .custom-media-section {
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            border-top: 1px solid var(--ref-color-grey-20);
        }
        .custom-media-header { display: flex; align-items: center; gap: var(--ref-spacing-xxs); margin-bottom: var(--ref-spacing-xxs); }
        .custom-media-label { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-default); }
        .custom-media-hint { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); }
        .media-grid { display: flex; gap: var(--ref-spacing-xxs); flex-wrap: wrap; }
        .media-grid { align-items: center; }
        .media-thumb {
            width: 48px; height: 48px; border-radius: var(--sys-border-radius-md); overflow: hidden;
            img, video { width: 100%; height: 100%; object-fit: cover; display: block; }
        }
        app-media-section { display: block; margin: 0 calc(-1 * var(--ref-spacing-xs)); }
        app-network-options { border-top: 1px solid var(--ref-color-grey-20); }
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

    ownMedia = computed(() => this.custom().mediaItems.length > 0);
    baseMedia = this.state.mediaItems;
    cropStyle = cropStyle;
    // Prod wording (publishing-composer): a profile can't have its own media without base media.
    readonly noBaseMedia = 'It is not possible to upload a file in the Previews if there is no file uploaded in central input.';
}
