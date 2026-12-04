// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { CheckboxComponent } from '@agorapulse/ui-components/checkbox';
import { NavSelectorComponent, NavSelectorEntry, NavSelectorLeaf, NavSelectorTranslatedTexts } from '@agorapulse/ui-components/nav-selector';
import { SegmentedControlComponent } from '@agorapulse/ui-components/segmented-control';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ComposeStateService, Profile } from '../compose-state';

/** Prod's composer-nav-accounts-selector: the DS nav selector, with the mode switch and "Select all" in #contentHeader. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-profiles-panel',
    imports: [NavSelectorComponent, CheckboxComponent, SegmentedControlComponent],
    template: `
        <ap-nav-selector
            [navSelectorEntries]="entries()"
            [translatedTexts]="texts"
            [multipleModeEnabled]="true"
            [selectedEntryUids]="selectedIds()"
            (selectedEntryUidsChange)="state.setSelected($event)">
            <ng-template #contentHeader let-expanded="expanded">
                @if (expanded) {
                    <!-- Prod's Profiles/Queues mat-button-toggle; Queues is out of scope (D9b), hence disabled. -->
                    <ap-segmented-control
                        class="switch-mode"
                        [fullWidth]="true"
                        ariaLabel="Composer mode"
                        [options]="modes"
                        value="profiles" />
                    <div class="select-all">
                        <ap-checkbox name="composer-select-all" [checked]="state.allSelected()" (change)="state.toggleAll($event)">Select all</ap-checkbox>
                    </div>
                }
            </ng-template>
        </ap-nav-selector>
    `,
    styles: [`
        :host { display: flex; height: 100%; min-height: 0; }
        /* D5: every border is grey-20 (the DS nav uses grey-10). */
        :host ::ng-deep ap-nav-selector > nav[class]:not(.embedded) { border-right-color: var(--ref-color-grey-20); }
        .switch-mode { display: block; margin: var(--ref-spacing-xxs) 0; }
        .select-all { margin: var(--ref-spacing-xxxs) 0 calc(-1 * var(--ref-spacing-xxxs)); }
    `],
})
export class ProfilesPanelComponent {
    state = inject(ComposeStateService);

    readonly texts: NavSelectorTranslatedTexts = {
        title: 'Social Profiles',
        searchPlaceholder: 'Search an account',
        noResults: 'No account found.',
        only: 'Only this profile',
        tokenInvalid: 'No valid token',
        groupTokenInvalid: 'Invalid token(s)',
        featureLocked: 'This feature is not available for your account',
        viewMore: 'View more',
        viewLess: 'View less',
    };

    readonly modes = [
        { value: 'profiles', label: 'Profiles' },
        { value: 'queues', label: 'Queues', disabled: true },
    ];

    /** Structure only (no checked state), so a selection change doesn't rebuild the tree. */
    entries = computed<NavSelectorEntry[]>(() => [
        ...this.state.groups().map(g => ({
            uid: g.id, alias: g.name, type: 'GROUP' as const, folded: false,
            children: g.profiles.map(leaf),
        })),
        ...this.state.ungroupedProfiles().map(leaf),
    ], { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });

    selectedIds = computed(() => this.state.selectedProfiles().map(p => p.id), {
        equal: (a, b) => a.length === b.length && a.every(id => b.includes(id)),
    });
}

function leaf(p: Profile): NavSelectorLeaf {
    return {
        uid: p.id, alias: p.name, type: 'LEAF', network: p.network as NavSelectorLeaf['network'],
        pictureUrl: null, counter: null, missingPermission: false, disableReason: null,
        tokenInvalid: false, featureLocked: false, startSymbolId: null, startDotColor: null,
        details: [], actions: [],
    };
}
