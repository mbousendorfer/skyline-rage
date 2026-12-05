import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ComposeStateService, Customization } from '../compose-state';
import { ComposerCardComponent } from './composer-card';
import { MediaSectionComponent } from './media-section';
import { NetworkOptionsComponent } from './network-options';
import { NETWORK_RULES } from '../network-rules';
import { PostEditorComponent } from './post-editor';

/** One customized profile: its own text, media override and network options (D3). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-customization-card',
    imports: [ComposerCardComponent, AvatarComponent, MediaSectionComponent, IconButtonComponent, TooltipDirective, SymbolComponent, NetworkOptionsComponent, PostEditorComponent],
    // Same blocks as the base post (editor, Media card, options card), under a profile row: no second rendering.
    template: `
        @let c = custom();
        <section class="custom" [attr.data-custom-id]="c.profileId" [class.flash-highlight]="flashing()" [attr.aria-label]="'Customized post for ' + name()">
            <!-- One collapsible group per customized profile (Matthieu, 2026-12-04): its header is the profile row. -->
            <app-composer-card [cardTitle]="name()" [tint]="tint()" [(expanded)]="expanded">
                <ap-avatar cardLead [username]="name()" [network]="network()" [size]="24"></ap-avatar>
                <ng-container cardActions>
                    @if (hasError()) {
                        <ap-symbol symbolId="error" size="xs" color="red" [apTooltip]="'Character limit exceeded for this network'" apTooltipPosition="top" [apTooltipShowDelay]="200"></ap-symbol>
                    }
                    <ap-icon-button symbolId="refresh" ariaLabel="Reset to base text" type="flat"
                        [apTooltip]="'Reset to base post content'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                        (onClick)="state.resetCustomization(c.profileId)"></ap-icon-button>
                    <ap-icon-button symbolId="close" ariaLabel="Remove customization" type="flat"
                        [apTooltip]="'Remove this customization'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                        (onClick)="state.removeCustomization(c.profileId)"></ap-icon-button>
                </ng-container>
                <div class="group-body">
                    <app-post-editor
                        [text]="c.text"
                        [networks]="networks()"
                        [profileId]="c.profileId"
                        [placeholder]="'Customize post for ' + name() + '…'"
                        (textChange)="state.updateCustomizationText(c.profileId, $event)">
                    </app-post-editor>
                    <app-media-section class="block" [profileId]="c.profileId"></app-media-section>
                    <!-- The group is already this network's post: its options need no "<Network> options" card around them. -->
                    <app-network-options class="block options" [network]="network()" [profileId]="c.profileId"></app-network-options>
                </div>
            </app-composer-card>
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
        /* One box only (Matthieu: « trop de boîtes imbriquées »): inside the group, the editor keeps its field
           border, Media and the options are flat sections split by grey-20 hairlines. */
        .group-body { background: var(--ref-color-white); }
        app-post-editor { display: block; padding: var(--ref-spacing-sm); }
        .block { display: block; border-top: 1px solid var(--ref-color-grey-20); }
        /* The media tray belongs to the post: no hairline, 8px under the editor's field as on the base post. */
        app-media-section.block {
            border-top: none; padding: 0 var(--ref-spacing-sm) var(--ref-spacing-sm);
            margin-top: calc(var(--ref-spacing-xxs) - var(--ref-spacing-sm));
        }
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
    expanded = signal(true);
    /** The header carries the network's colour, like the option cards of the base post. */
    tint = computed(() => NETWORK_RULES[this.network()].tint);

    constructor() {
        // The preview pencil opens a collapsed group before it flashes.
        effect(() => { if (this.flashing()) this.expanded.set(true); });
    }
}
