// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ComposeStateService } from '../compose-state';
import { DestinationService } from './destination.service';
import { ProfileSuggestionComponent } from './profile-suggestion';

/**
 * The preview with no profile selected (no-default-profile). Hand-built from empty-states.md: the DS ships no
 * generic empty state. No CTA of its own: the choice is made in the profile column; suggestions are one click away.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-no-profile-state',
    imports: [SymbolComponent, ProfileSuggestionComponent],
    template: `
        <section class="empty" aria-labelledby="no-profile-title">
            <ap-symbol symbolId="multiple-users" size="lg" color="basic-grey"></ap-symbol>
            <div class="text">
                <h3 id="no-profile-title">No profile selected</h3>
                <p>Choose where this post goes in the profile list on the left. Nothing is selected for you, so a post never leaves for a profile you didn’t pick.</p>
            </div>
            @if (inbox().length || last().length) {
                <div class="suggestions">
                    @if (inbox().length) { <app-profile-suggestion source="inbox" [ids]="inbox()"></app-profile-suggestion> }
                    @if (last().length) { <app-profile-suggestion source="last" [ids]="last()"></app-profile-suggestion> }
                </div>
            }
        </section>
    `,
    styles: [`
        :host { display: block; width: 100%; max-width: 500px; }
        .empty { display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-md); padding: var(--ref-spacing-lg) 0; text-align: center; }
        .text { max-width: 420px; display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        h3 { margin: 0; font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        p { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .suggestions { width: 100%; display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
    `],
})
export class NoProfileStateComponent {
    private readonly state = inject(ComposeStateService);
    private readonly dest = inject(DestinationService);

    protected readonly inbox = computed(() => {
        const id = this.dest.contextProfileId();
        return id ? [id] : [];
    });
    /** The last selection, unless it is just the Inbox profile again. */
    protected readonly last = computed(() => {
        const ids = this.dest.lastSelection().filter(id => this.state.allProfiles().some(p => p.id === id));
        const inbox = this.inbox();
        return ids.length === inbox.length && ids.every(id => inbox.includes(id)) ? [] : ids;
    });
}
