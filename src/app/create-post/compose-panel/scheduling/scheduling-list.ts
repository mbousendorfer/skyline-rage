// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { SelectionDropdownComponent, SelectionDropdownItem, SelectionDropdownTriggerDirective } from '@agorapulse/ui-components/selection-dropdown';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { Profile } from '../../compose-state';
import { NETWORK_LABEL, ScheduleDateComponent, ScheduleFooterComponent, ScheduleHeaderComponent } from './schedule-fields';
import {
    applyBlocker, at, BEST_TIMES, BLOCKER_MISSING, defaultSlot, hhmm, ScheduleDates, SchedulingData, sortDates, TIME_IN_PAST, timeLabel, TWITTER_ONE_DATE, zoneOf,
} from './scheduling-rules';

// PHASE 1 ONLY: direction D (main), kept for comparison in the demo bar; deleted with this file.
type Slot = { t: number; profileIds: string[] };
const count = (list: number[], t: number) => list.filter(x => x === t).length;
/** One slot per distinct timestamp, with the profiles that publish in it (a duplicate lands in a second slot). */
function deriveSlots(dates: ScheduleDates): Slot[] {
    const ids = Object.keys(dates);
    return sortDates([...new Set(Object.values(dates).flat())]).flatMap(t => {
        const times = Math.max(...ids.map(id => count(dates[id], t)));
        return Array.from({ length: times }, (_, j) => ({ t, profileIds: ids.filter(id => count(dates[id], t) > j) }));
    });
}
/** Back to the contract: each profile gets the times of the slots it is in. */
function flattenSlots(profiles: Profile[], slots: Slot[]): ScheduleDates {
    return Object.fromEntries(profiles.map(p => [p.id, sortDates(slots.filter(s => s.profileIds.includes(p.id)).map(s => s.t))]));
}

type Row = Slot & { key: number };
let nextKey = 0;

/** Direction D: one flat list of dates, like every other scheduler. Each date publishes on all profiles unless its picker says otherwise. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-list',
    imports: [ModalComponent, ButtonComponent, InfoboxComponent, TooltipDirective, ActionDropdownComponent, ActionDropdownTriggerDirective, SelectionDropdownComponent, SelectionDropdownTriggerDirective,
        ScheduleDateComponent, ScheduleFooterComponent, ScheduleHeaderComponent],
    template: `
        <ng-template #headerTemplate><app-schedule-header></app-schedule-header></ng-template>

        <ng-template #mainTemplate>
            <div class="body">
                @for (r of rows(); track r.key; let i = $index) {
                    <app-schedule-date [value]="r.t" [past]="r.t < now()" [duplicate]="isDuplicateRow(i)" (valueChange)="patch(r.key, { t: $event })" (remove)="remove(r.key)">
                        @if (data.profiles.length === 1) {
                            <span class="zone">{{ soleZone }}</span>
                        } @else {
                            <span class="trigger" #whoTrigger><ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apSelectionDropdownTrigger]="who">{{ whoLabel(r) }}</ap-button></span>
                            <ap-selection-dropdown #who [items]="whoItems(r)" (selectionChange)="setProfiles(r.key, $event)" (closed)="refocus(whoTrigger)"></ap-selection-dropdown>
                        }
                        <span class="trigger" #bestTrigger><ap-button [config]="{ style: 'ghost', color: 'blue' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="best">Recommended times</ap-button></span>
                        <ap-action-dropdown #best [items]="bestItems(r)" (itemClick)="patch(r.key, { t: at(r.t, $event.name!) })" (closed)="refocus(bestTrigger)"></ap-action-dropdown>
                    </app-schedule-date>
                }
                @if (missing().length) {
                    <ap-infobox type="error">{{ blockerMissing }}: {{ missing() }}</ap-infobox>
                }
                <div class="actions">
                    <span [apTooltip]="twitterOneDate" [apTooltipDisabled]="addTargets().length > 0" apTooltipPosition="top">
                        <ap-button [config]="{ style: 'ghost', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" [disabled]="!addTargets().length" (click)="add()">{{ rows().length ? 'Add another date' : 'Add date' }}</ap-button>
                    </span>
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
        .trigger { display: contents; }
        .actions { display: flex; justify-content: space-between; }
        .zone { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
    `],
})
export class SchedulingListComponent {
    readonly ref = inject<MatDialogRef<SchedulingListComponent, ScheduleDates>>(MatDialogRef);
    readonly data = inject<SchedulingData>(MAT_DIALOG_DATA);
    readonly at = at;
    readonly blockerMissing = BLOCKER_MISSING;
    readonly twitterOneDate = TWITTER_ONE_DATE;
    /** One profile: no picker, so its zone label sits on the row. */
    readonly soleZone = zoneOf(this.data.profiles[0]);

    rows = signal<Row[]>(deriveSlots(Object.fromEntries(this.data.profiles.map(p => [p.id, this.data.dates[p.id] ?? []]))).map(s => ({ ...s, key: nextKey++ })));
    now = signal(Date.now());

    dates = computed(() => flattenSlots(this.data.profiles, this.rows()));
    blocker = computed(() => applyBlocker(this.dates(), this.now()));
    /** Profiles with no date at all, named (they have no row to carry the error). */
    missing = computed(() => this.blocker() === BLOCKER_MISSING ? this.data.profiles.filter(p => !this.dates()[p.id].length).map(p => p.name).join(', ') : '');

    /** Who a new date goes to: everyone but an X that already has its date. */
    addTargets = computed(() => this.data.profiles.filter(p => !(p.network === 'twitter' && this.rows().some(r => r.profileIds.includes(p.id)))).map(p => p.id));
    /** X already in another row: one date only. */
    private xLocked = (p: Profile, r: Row) => p.network === 'twitter' && !r.profileIds.includes(p.id) && this.rows().some(o => o !== r && o.profileIds.includes(p.id));
    whoLabel(r: Row): string {
        const n = r.profileIds.length;
        if (n === this.data.profiles.filter(p => !this.xLocked(p, r)).length) return 'All profiles';
        return n === 1 ? this.data.profiles.find(p => p.id === r.profileIds[0])!.name : `${n} profiles`;
    }
    whoItems = (r: Row): SelectionDropdownItem[] => this.data.profiles.map(p => ({
        htmlId: p.id, network: p.network, selected: r.profileIds.includes(p.id), disabled: this.xLocked(p, r),
        i18n: { label: p.name, badge: zoneOf(p).replace(/^\([^)]*\)\s*/, ''), disabledTooltip: TWITTER_ONE_DATE },
    }));
    /** Three times per network of the row; the first is the most active hour; past ones are disabled. */
    bestItems(r: Row): ActionDropdownItem[] {
        const networks = [...new Set(r.profileIds.map(id => this.data.profiles.find(p => p.id === id)!.network))];
        return networks.flatMap(n => BEST_TIMES[n].map((slot, i) => {
            const past = at(r.t, slot) < this.now();
            return {
                name: slot, disabled: past, dividerEnabled: i === 0 && n !== networks[0],
                i18n: { label: timeLabel(slot), description: networks.length > 1 ? NETWORK_LABEL[n] : undefined, badge: i === 0 ? 'Most active hour' : undefined, tooltip: past ? TIME_IN_PAST : undefined },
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
        this.rows.update(l => [...l, { t, profileIds: this.addTargets(), key: nextKey++ }].sort((a, b) => a.t - b.t));
    }
    patch(key: number, change: Partial<Row>): void {
        this.now.set(Date.now());
        this.rows.update(l => l.map(r => (r.key === key ? { ...r, ...change } : r)).sort((a, b) => a.t - b.t));
    }
    setProfiles(key: number, items: SelectionDropdownItem[]): void { this.patch(key, { profileIds: items.filter(i => i.selected).map(i => i.htmlId) }); }
    remove(key: number): void { this.rows.update(l => l.filter(r => r.key !== key)); }

    /** A closed menu gives focus back to its trigger, unless the user already moved it elsewhere. */
    refocus(trigger: HTMLElement): void {
        setTimeout(() => {
            const active = trigger.ownerDocument.activeElement;
            if (!active || active === trigger.ownerDocument.body) trigger.querySelector('button')?.focus();
        });
    }

    apply(): void {
        this.now.set(Date.now());
        if (!this.blocker()) this.ref.close(this.dates());
    }
}
