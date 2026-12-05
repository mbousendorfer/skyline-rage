// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { SelectionDropdownComponent, SelectionDropdownItem, SelectionDropdownTriggerDirective } from '@agorapulse/ui-components/selection-dropdown';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { Profile } from '../../compose-state';
import { NETWORK_LABEL, ScheduleDateComponent, ScheduleFooterComponent, ScheduleHeaderComponent } from './schedule-fields';
import {
    applyBlocker, at, BEST_TIMES, BLOCKER_MISSING, defaultSlot, deriveSlots, flattenSlots, hhmm, ScheduleDates, SchedulingData, Slot, TIME_IN_PAST, timeLabel, TWITTER_ONE_DATE, zoneOf,
} from './scheduling-rules';

type Row = Slot & { key: number };
let nextKey = 0;

/** Direction D: one flat list of dates, like every other scheduler. Each date publishes on all profiles unless its picker says otherwise. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-list',
    imports: [ModalComponent, ButtonComponent, InfoboxComponent, ActionDropdownComponent, ActionDropdownTriggerDirective, SelectionDropdownComponent, SelectionDropdownTriggerDirective,
        ScheduleDateComponent, ScheduleFooterComponent, ScheduleHeaderComponent],
    template: `
        <ng-template #headerTemplate><app-schedule-header></app-schedule-header></ng-template>

        <ng-template #mainTemplate>
            <div class="body">
                @for (r of rows(); track r.key; let i = $index) {
                    <app-schedule-date [value]="r.t" [past]="r.t < now()" [duplicate]="isDuplicateRow(i)" (valueChange)="patch(r.key, { t: $event })" (remove)="remove(r.key)">
                        @if (data.profiles.length > 1) {
                            <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apSelectionDropdownTrigger]="who">{{ whoLabel(r) }}</ap-button>
                            <ap-selection-dropdown #who [items]="whoItems(r)" (selectionChange)="setProfiles(r.key, $event)"></ap-selection-dropdown>
                        }
                        <ap-button [config]="{ style: 'ghost', color: 'blue' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="best">Recommended times</ap-button>
                        <ap-action-dropdown #best [items]="bestItems(r)" (itemClick)="patch(r.key, { t: at(r.t, $event.name!) })"></ap-action-dropdown>
                    </app-schedule-date>
                }
                @if (missing().length) {
                    <ap-infobox type="error">{{ blockerMissing }}: {{ missing() }}</ap-infobox>
                }
                <div class="actions">
                    <ap-button [config]="{ style: 'ghost', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" (click)="add()">{{ rows().length ? 'Add another date' : 'Add date' }}</ap-button>
                    @if (rows().length) {
                        <ap-button [config]="{ style: 'ghost', color: 'grey' }" symbolId="trash" symbolPosition="left" (click)="rows.set([])">Clear all dates</ap-button>
                    }
                </div>
            </div>
        </ng-template>

        <ng-template #footerTemplate>
            <app-schedule-footer [blocker]="blocker()" (cancel)="ref.close()" (apply)="apply()"></app-schedule-footer>
        </ng-template>

        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        .body { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); width: 760px; max-height: calc(100vh - 260px); overflow-y: auto; padding: var(--ref-spacing-sm); box-sizing: border-box; }
        .actions { display: flex; justify-content: space-between; }
    `],
})
export class SchedulingListComponent {
    readonly ref = inject<MatDialogRef<SchedulingListComponent, ScheduleDates>>(MatDialogRef);
    readonly data = inject<SchedulingData>(MAT_DIALOG_DATA);
    readonly at = at;
    readonly blockerMissing = BLOCKER_MISSING;

    rows = signal<Row[]>(deriveSlots(Object.fromEntries(this.data.profiles.map(p => [p.id, this.data.dates[p.id] ?? []]))).map(s => ({ ...s, key: nextKey++ })));
    now = signal(Date.now());

    dates = computed(() => flattenSlots(this.data.profiles, this.rows()));
    blocker = computed(() => applyBlocker(this.dates(), this.now()));
    /** Profiles with no date at all, named (they have no row to carry the error). */
    missing = computed(() => this.rows().length ? this.data.profiles.filter(p => !this.dates()[p.id].length).map(p => p.name).join(', ') : '');

    /** X already in another row: one date only. */
    private xLocked = (p: Profile, r: Row) => p.network === 'twitter' && !r.profileIds.includes(p.id) && this.rows().some(o => o !== r && o.profileIds.includes(p.id));
    whoLabel(r: Row): string {
        const n = r.profileIds.length;
        if (n === this.data.profiles.filter(p => !this.xLocked(p, r)).length) return 'All profiles';
        return n === 1 ? this.data.profiles.find(p => p.id === r.profileIds[0])!.name : `${n} profiles`;
    }
    whoItems = (r: Row): SelectionDropdownItem[] => this.data.profiles.map(p => ({
        htmlId: p.id, text: p.name, network: p.network, badgeText: zoneOf(p).replace(/^\([^)]*\)\s*/, ''), selected: r.profileIds.includes(p.id),
        disabled: this.xLocked(p, r), disabledTooltip: TWITTER_ONE_DATE,
    }));
    /** Three times per network of the row; the first is the most active hour; past ones are disabled. */
    bestItems(r: Row): ActionDropdownItem[] {
        const networks = [...new Set(r.profileIds.map(id => this.data.profiles.find(p => p.id === id)!.network))];
        return networks.flatMap(n => BEST_TIMES[n].map((slot, i) => {
            const past = at(r.t, slot) < this.now();
            return {
                name: slot, label: timeLabel(slot), description: networks.length > 1 ? NETWORK_LABEL[n] : undefined,
                badgeLabel: i === 0 ? 'Most active hour' : undefined, disabled: past, itemTooltipText: past ? TIME_IN_PAST : undefined, dividerEnabled: i === 0 && n !== networks[0],
            };
        }));
    }
    /** Same time as an earlier row that shares a profile: that profile would publish twice. */
    isDuplicateRow = (i: number) => this.rows().slice(0, i).some(o => o.t === this.rows()[i].t && o.profileIds.some(id => this.rows()[i].profileIds.includes(id)));

    /** A new date on every profile (a dated X is skipped): prod's default slot, or the day after the latest one. */
    add(): void {
        this.now.set(Date.now());
        const last = Math.max(...this.rows().map(r => r.t));
        const t = this.rows().some(r => r.t === defaultSlot()) ? at(last + 86_400_000, hhmm(last)) : defaultSlot();
        const ids = this.data.profiles.filter(p => !(p.network === 'twitter' && this.rows().some(r => r.profileIds.includes(p.id)))).map(p => p.id);
        this.rows.update(l => [...l, { t, profileIds: ids, key: nextKey++ }].sort((a, b) => a.t - b.t));
    }
    patch(key: number, change: Partial<Row>): void {
        this.now.set(Date.now());
        this.rows.update(l => l.map(r => (r.key === key ? { ...r, ...change } : r)).sort((a, b) => a.t - b.t));
    }
    setProfiles(key: number, items: SelectionDropdownItem[]): void { this.patch(key, { profileIds: items.filter(i => i.selected).map(i => i.htmlId) }); }
    remove(key: number): void { this.rows.update(l => l.filter(r => r.key !== key)); }

    apply(): void {
        this.now.set(Date.now());
        if (!this.blocker()) this.ref.close(this.dates());
    }
}
