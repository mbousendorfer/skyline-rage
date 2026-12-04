import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ComposeStateService, Customization } from '../compose-state';
import { MediaSectionComponent } from './media-section';
import { NetworkOptionsCardComponent } from './network-options-card';
import { PostEditorComponent } from './post-editor';

/** One customized profile: its own text, media override and network options (D3). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-customization-card',
    imports: [AvatarComponent, MediaSectionComponent, IconButtonComponent, TooltipDirective, SymbolComponent, NetworkOptionsCardComponent, PostEditorComponent],
    // Same blocks as the base post (editor, Media card, options card), under a profile row: no second rendering.
    template: `
        @let c = custom();
        <section class="custom" [attr.data-custom-id]="c.profileId" [class.flash-highlight]="flashing()" [attr.aria-label]="'Customized post for ' + name()">
            <div class="profile-row">
                <ap-avatar [username]="name()" [network]="network()" [size]="24"></ap-avatar>
                <span class="profile-label">{{ name() }}</span>
                @if (hasError()) {
                    <ap-symbol symbolId="error" size="xs" color="red" [apTooltip]="'Character limit exceeded for this network'" apTooltipPosition="top" [apTooltipShowDelay]="200"></ap-symbol>
                }
                <div class="row-actions">
                    <ap-icon-button symbolId="refresh" ariaLabel="Reset to base text" type="flat"
                        [apTooltip]="'Reset to base post content'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                        (onClick)="state.resetCustomization(c.profileId)"></ap-icon-button>
                    <ap-icon-button symbolId="close" ariaLabel="Remove customization" type="flat"
                        [apTooltip]="'Remove this customization'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                        (onClick)="state.removeCustomization(c.profileId)"></ap-icon-button>
                </div>
            </div>

            <app-post-editor
                [text]="c.text"
                [networks]="networks()"
                [placeholder]="'Customize post for ' + name() + '…'"
                (textChange)="state.updateCustomizationText(c.profileId, $event)">
            </app-post-editor>
            <app-media-section class="block-md" [profileId]="c.profileId"></app-media-section>
            <app-network-options-card class="block" [network]="network()" [profileId]="c.profileId"></app-network-options-card>
        </section>
    `,
    styles: [`
        :host { display: block; }
        .custom { border-radius: var(--sys-border-radius-lg); }
        @keyframes flashHighlight {
            0%, 70% { outline-color: var(--ref-color-electric-blue-100); }
            100%    { outline-color: transparent; }
        }
        .flash-highlight { outline: 2px solid transparent; outline-offset: var(--ref-spacing-xxs); animation: flashHighlight 1.4s ease-out forwards; }
        .profile-row { display: flex; align-items: center; gap: var(--ref-spacing-xxs); min-height: 32px; }
        .profile-label { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .row-actions { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); margin-left: auto; }
        /* Same rhythm as the base column: 16 under the title, 24 before Media, 16 between cards. */
        app-post-editor { display: block; margin-top: var(--ref-spacing-sm); }
        .block { display: block; margin-top: var(--ref-spacing-sm); }
        .block-md { display: block; margin-top: var(--ref-spacing-md); }
    `],
})
export class CustomizationCardComponent {
    state = inject(ComposeStateService);

    custom = input.required<Customization>();
    flashing = input(false);

    network = computed(() => this.state.profileNetwork(this.custom().profileId));
    networks = computed(() => [this.network()]);
    name = computed(() => this.state.allProfiles().find(p => p.id === this.custom().profileId)?.name ?? this.custom().profileId);
    hasError = computed(() => this.state.profileHasError(this.custom().profileId));
}
