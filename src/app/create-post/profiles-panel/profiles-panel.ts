// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { CheckboxComponent } from '@agorapulse/ui-components/checkbox';
import { NavSelectorComponent, NavSelectorEntry, NavSelectorI18n, NavSelectorLeaf } from '@agorapulse/ui-components/nav-selector';
import { SegmentedControlComponent } from '@agorapulse/ui-components/segmented-control';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ComposeStateService, Profile } from '../compose-state';
import { FlagService } from '../../dev-flags/flags';
import { DestinationService, NO_DEFAULT_PROFILE } from '../destination/destination.service';

/** Prod's composer-nav-accounts-selector: the DS nav selector, with the mode switch and "Select all" in #contentHeader. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-profiles-panel',
    imports: [NavSelectorComponent, CheckboxComponent, SegmentedControlComponent],
    template: `
        <ap-nav-selector
            [navSelectorEntries]="entries()"
            [i18n]="texts"
            [multipleModeEnabled]="true"
            [selectedEntryUids]="selectedIds()"
            (selectedEntryUidsChange)="onSelect($event)">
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
                        <ap-checkbox name="composer-select-all" [checked]="state.allSelected()" (change)="onSelectAll($event)">Select all</ap-checkbox>
                    </div>
                    @if (noDefault() && state.selectedProfiles().length === 0) {
                        <p class="none">No profile selected yet</p>
                    }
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
        .none { margin: var(--ref-spacing-xxs) 0 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
    `],
})
export class ProfilesPanelComponent {
    state = inject(ComposeStateService);
    /** Injected here, first in the layout, so its opening selection lands before create-post snapshots it. */
    private readonly dest = inject(DestinationService);
    private readonly flags = inject(FlagService);
    protected readonly noDefault = () => this.flags.isOn(NO_DEFAULT_PROFILE);

    /** A hand selection: applied, then remembered as the "last selection" suggestion. */
    onSelect(ids: string[]): void {
        const before = this.selectedIds();
        this.state.setSelected(ids);
        if (this.selectedIds() !== before) this.dest.rememberSelection(this.selectedIds());
    }

    onSelectAll(checked: boolean): void {
        this.state.toggleAll(checked);
        this.dest.rememberSelection(this.selectedIds());
    }

    readonly texts: NavSelectorI18n = {
        title: 'Social Profiles',
        searchPlaceholder: 'Search an account',
        noResults: 'No account found.',
        only: 'Only this profile',
        tokenInvalidTooltip: 'No valid token',
        groupTokenInvalidTooltip: 'Invalid token(s)',
        featureLockTooltip: 'This feature is not available for your account',
        viewMore: 'View more',
        viewLess: 'View less',
    };

    readonly modes = [
        { value: 'profiles', label: 'Profiles' },
        { value: 'queues', label: 'Queues', disabled: true },
    ];

    /** Structure only, plus the X limit, so a selection change rarely rebuilds the tree. */
    entries = computed<NavSelectorEntry[]>(() => {
        // Prod (composer-nav-accounts-selector): once an X profile is checked, the other X profiles are disabled.
        const x = this.state.selectedProfiles().find(p => p.network === 'twitter')?.id;
        const toLeaf = (p: Profile) => leaf(p, x && p.network === 'twitter' && p.id !== x ? X_LIMIT : null);
        return [
            ...this.state.groups().map(g => ({
                uid: g.id, i18n: { label: g.name }, type: 'GROUP' as const, folded: false,
                children: g.profiles.map(toLeaf),
            })),
            ...this.state.ungroupedProfiles().map(toLeaf),
        ];
    }, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });

    selectedIds = computed(() => this.state.selectedProfiles().map(p => p.id), {
        equal: (a, b) => a.length === b.length && a.every(id => b.includes(id)),
    });
}

const X_LIMIT = 'X (Twitter) does not allow simultaneous posting of identical content to multiple profiles.';

function leaf(p: Profile, disableReason: string | null): NavSelectorLeaf {
    return {
        uid: p.id, type: 'LEAF', network: p.network as NavSelectorLeaf['network'],
        // A present disabledTooltip (even empty) disables the leaf, so it is only set with a reason.
        i18n: disableReason ? { label: p.name, disabledTooltip: disableReason } : { label: p.name },
        pictureUrl: null, counter: null, missingPermission: false,
        tokenInvalid: false, featureLocked: false, startSymbolId: null, startDotColor: null,
        details: [], actions: [], tags: { attributes: [] },
    };
}
