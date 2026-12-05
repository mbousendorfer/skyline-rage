// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AutocompleteComponent } from '@agorapulse/ui-components/autocomplete';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ComposeStateService, PLACES, PlaceNetwork } from '../compose-state';
import { Network } from '../network-rules';
import { TextToolPopoverComponent } from './text-tool-popover';

/**
 * Prod's places popover (composer ui/places): one row per network that supports a location (Facebook, Instagram),
 * then a search panel for the chosen network. A chosen place shows on its row with a trash to remove it.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-location-picker',
    imports: [TextToolPopoverComponent, AutocompleteComponent, IconButtonComponent, TooltipDirective, SymbolComponent],
    template: `
        <app-text-tool-popover symbolId="pin" ariaLabel="Location" [tooltip]="tooltip()" [disabled]="services().length === 0" [width]="320" [(open)]="open" (closed)="service.set(null)">
            <div class="body">
                @if (service(); as s) {
                    <button type="button" class="back" (click)="service.set(null)">
                        <ap-symbol symbolId="arrow-left" size="sm"></ap-symbol><span class="title">Location</span>
                        <ap-symbol class="end" [symbolId]="s + '-official'" size="sm"></ap-symbol>
                    </button>
                    <p class="hint">You can search for an address directly from a facebook page</p>
                    <ap-autocomplete placeholder="Type to search" [searchFn]="searchFn" (selectOption)="choose(s, $event)"></ap-autocomplete>
                } @else {
                    <h3 class="title">Location</h3>
                    @for (s of services(); track s) {
                        @let place = state.placeFor(s, profileId());
                        @let reason = disabledReason(s);
                        <div class="row" [class.disabled]="!!reason" [apTooltip]="reason" [apTooltipDisabled]="!reason" apTooltipPosition="top">
                            <button type="button" class="row-main" [disabled]="!!reason" (click)="service.set(s)">
                                <ap-symbol [symbolId]="s + '-official'" size="sm"></ap-symbol>
                                <span class="row-label">{{ place ?? (s === 'facebook' ? 'Facebook' : 'Instagram') }}</span>
                                @if (!place) { <ap-symbol class="end" symbolId="arrow-right" size="sm"></ap-symbol> }
                            </button>
                            @if (place) { <ap-icon-button type="flat" color="none" symbolId="trash" [ariaLabel]="'Remove location on ' + s" (onClick)="state.setPlace(s, profileId(), null)"></ap-icon-button> }
                        </div>
                    }
                }
            </div>
        </app-text-tool-popover>
    `,
    styles: [`
        :host { display: inline-flex; }
        .body { padding: var(--ref-spacing-sm); display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .title { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .hint { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .back, .row-main {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs); width: 100%; padding: var(--ref-spacing-xxs); border: none;
            border-radius: var(--ref-border-radius-sm); background: none; cursor: pointer; text-align: left; font-family: var(--ref-font-family);
        }
        .back { padding: 0; }
        .row { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .row-main:hover:not(:disabled) { background: var(--ref-color-grey-10); }
        .row-main:disabled { cursor: not-allowed; opacity: 0.5; }
        .row-label { flex: 1; min-width: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .end { margin-left: auto; }
    `],
})
export class LocationPickerComponent {
    readonly state = inject(ComposeStateService);
    /** The networks the editor writes for. */
    networks = input.required<Network[]>();
    profileId = input<string | null>(null);

    open = signal(false);
    service = signal<PlaceNetwork | null>(null);
    services = computed(() => (['facebook', 'instagram'] as const).filter(n => this.networks().includes(n)));
    tooltip = computed(() => {
        if (!this.services().length) return 'Locations are only available for Facebook pages and Instagram';
        return this.services().some(s => this.state.placeFor(s, this.profileId())) ? 'Location tagged' : 'Add your location here';
    });

    disabledReason(s: PlaceNetwork): string {
        const pid = this.profileId();
        const media = pid ? this.state.getDisplayMedia(pid) : this.state.mediaItems();
        if (media.some(m => m.type === 'video')) {
            return s === 'facebook' ? 'You can not set a Location on Facebook if a video is uploaded.' : 'Location is disabled on Instagram for video posts.';
        }
        const several = pid === null && this.state.selectedProfiles().filter(p => p.network === s && !this.state.getCustomization(p.id)).length > 1;
        return s === 'instagram' && several ? "Instagram places must be set by profile. Please click 'Customize post' to activate places on Instagram." : '';
    }

    searchFn = (term: string): Observable<string[]> => {
        const q = term.toLowerCase();
        return of(PLACES.filter(p => p.toLowerCase().includes(q)).slice(0, 6));
    };

    choose(s: PlaceNetwork, place: unknown): void {
        this.state.setPlace(s, this.profileId(), place as string);
        this.service.set(null);
    }
}
