// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarGroupComponent } from '@agorapulse/ui-components/avatar-group';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CheckboxComponent } from '@agorapulse/ui-components/checkbox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { Profile } from '../../compose-state';
import { ScheduleBestTimesComponent, ScheduleDateComponent, ScheduleFooterComponent, ScheduleIssuesComponent, ScheduleProfileComponent, ScheduleToolbarComponent } from './schedule-fields';
import {
    applyBlocker, at, cityOf, defaultSlot, deriveSlots, flattenSlots, formatDay, formatTime, hhmm, issuesOf, ScheduleDates, SchedulingData, Slot, TWITTER_ONE_DATE, zoneOf,
} from './scheduling-rules';

type SlotRow = Slot & { key: number };
let nextKey = 0;

/** Direction B: the slot is the object. Each date says which profiles publish in it. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-slots',
    imports: [ModalComponent, AvatarGroupComponent, ButtonComponent, CheckboxComponent, TooltipDirective, SymbolComponent,
        ScheduleProfileComponent, ScheduleDateComponent, ScheduleBestTimesComponent, ScheduleIssuesComponent, ScheduleFooterComponent, ScheduleToolbarComponent],
    template: `
        <ng-template #headerTemplate>
            <div class="titles">
                <h2 class="title">Select date &amp; time</h2>
                <p class="message">Choose when to publish this content on each of the selected profiles</p>
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            <div class="body">
                @if (issues().length) {
                    <app-schedule-issues class="issues" [issues]="issues()" [profiles]="data.profiles" (jump)="jump($event)"></app-schedule-issues>
                }
                <app-schedule-toolbar [canClear]="slots().length > 0" (clear)="slots.set([])"><span class="count">Dates ({{ slots().length }})</span></app-schedule-toolbar>

                <div class="slots">
                    @for (s of slots(); track s.key; let i = $index) {
                        @let isOpen = open() === s.key;
                        @let past = s.t < now();
                        @let dup = isDuplicateSlot(i);
                        <section class="slot" [class.open]="isOpen" [id]="'slot-' + s.key">
                            <button type="button" class="slot-head" [attr.aria-expanded]="isOpen" (click)="open.set(isOpen ? null : s.key)">
                                <span class="slot-title">{{ day(s.t) }} at {{ time(s.t) }}</span>
                                @if (past || dup) { <ap-symbol symbolId="warning" size="sm" color="red" aria-label="Has an error"></ap-symbol> }
                                <span class="slot-meta">{{ s.profileIds.length }} of {{ data.profiles.length }} {{ data.profiles.length === 1 ? 'profile' : 'profiles' }}</span>
                                <ap-avatar-group [avatars]="avatarsOf(s)" [size]="24" [maxAvatars]="5"></ap-avatar-group>
                                <ap-symbol [symbolId]="isOpen ? 'chevron-up' : 'chevron-down'" size="sm"></ap-symbol>
                            </button>
                            @if (isOpen) {
                                <div class="slot-body">
                                    <app-schedule-date [value]="s.t" [past]="past" [duplicate]="dup" (valueChange)="setTime(s.key, $event)" (remove)="remove(s.key)"></app-schedule-date>
                                    @if (networksOf(s).length) {
                                        <div class="recommended" role="group" aria-label="Recommended times">
                                            <span class="caption">Recommended times</span>
                                            @for (n of networksOf(s); track n) {
                                                <app-schedule-best-times [network]="n" [day]="s.t" [selected]="hhmm(s.t)" [showNetwork]="networksOf(s).length > 1" [now]="now()" (pick)="setTime(s.key, at(s.t, $event))"></app-schedule-best-times>
                                            }
                                        </div>
                                    }
                                    @if (data.profiles.length > 1) {
                                    <div class="who" role="group" [attr.aria-label]="'Profiles publishing on ' + day(s.t)">
                                        <ap-checkbox class="all" [name]="'all-' + s.key" [checked]="s.profileIds.length === selectable(s).length" [indeterminate]="s.profileIds.length > 0 && s.profileIds.length < selectable(s).length" (change)="isBool($event) && toggleAll(s.key, $event)">All profiles</ap-checkbox>
                                        <div class="grid">
                                            @for (p of data.profiles; track p.id) {
                                                @let locked = xLocked(p, s);
                                                <span [apTooltip]="twitterOneDate" [apTooltipDisabled]="!locked" apTooltipPosition="top" class="cell" [id]="'slot-' + s.key + '-' + p.id">
                                                    <ap-checkbox [name]="s.key + '-' + p.id" [checked]="s.profileIds.includes(p.id)" [disabled]="locked" [aria-label]="p.name" (change)="isBool($event) && toggle(s.key, p.id, $event)">
                                                        <app-schedule-profile [profile]="p" [size]="24"></app-schedule-profile>
                                                    </ap-checkbox>
                                                </span>
                                            }
                                        </div>
                                    </div>
                                    }
                                </div>
                            }
                        </section>
                    }
                </div>
                <div class="add">
                    @if (slots().length === 0) {
                        <p class="empty">No date yet</p>
                        <ap-button [config]="{ style: 'secondary', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" (click)="add()">Add date</ap-button>
                    } @else {
                        <ap-button [config]="{ style: 'ghost', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" (click)="add()">Add another date</ap-button>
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
        .titles { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .title { margin: 0; font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .message { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .body { display: flex; flex-direction: column; width: 720px; max-height: calc(100vh - 260px); overflow-y: auto; }
        .issues { padding: var(--ref-spacing-xs) var(--ref-spacing-sm); background: var(--ref-color-grey-05); border-bottom: 1px solid var(--ref-color-grey-20); }
        .count { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .caption { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .slots { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        .slot { border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); background: var(--ref-color-white); }
        .slot-head {
            display: flex; align-items: center; gap: var(--ref-spacing-xs); width: 100%; padding: var(--ref-spacing-xs) var(--ref-spacing-sm);
            border: 0; background: none; cursor: pointer; font-family: var(--ref-font-family); text-align: left;
        }
        .slot:not(.open):hover { border-color: var(--ref-color-electric-blue-100); }
        .slot-title { margin-right: auto; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .slot-meta { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .slot-body { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); padding: 0 var(--ref-spacing-sm) var(--ref-spacing-sm); }
        .recommended { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .who { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding-top: var(--ref-spacing-xs); border-top: 1px solid var(--ref-color-grey-20); }
        .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        .cell { min-width: 0; }
        .add { display: flex; align-items: center; gap: var(--ref-spacing-xs); padding: 0 var(--ref-spacing-sm) var(--ref-spacing-sm); }
        .empty { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
    `],
})
export class SchedulingSlotsComponent {
    readonly ref = inject<MatDialogRef<SchedulingSlotsComponent, ScheduleDates>>(MatDialogRef);
    readonly data = inject<SchedulingData>(MAT_DIALOG_DATA);
    private readonly host = inject(ElementRef<HTMLElement>);
    readonly twitterOneDate = TWITTER_ONE_DATE;
    readonly hhmm = hhmm;
    readonly at = at;
    readonly day = formatDay;
    readonly time = formatTime;

    slots = signal<SlotRow[]>(deriveSlots(Object.fromEntries(this.data.profiles.map(p => [p.id, this.data.dates[p.id] ?? []]))).map(s => ({ ...s, key: nextKey++ })));
    open = signal<number | null>(this.slots()[0]?.key ?? null);
    now = signal(Date.now());

    dates = computed(() => flattenSlots(this.data.profiles, this.slots()));
    blocker = computed(() => applyBlocker(this.dates(), this.now()));
    issues = computed(() => issuesOf(this.dates(), this.now()));

    private byId = (id: string) => this.data.profiles.find(p => p.id === id)!;
    avatarsOf = (s: Slot) => s.profileIds.map(id => this.byId(id)).map(p => ({ username: p.name, network: p.network, caption: cityOf(zoneOf(p)) }));
    networksOf = (s: Slot) => [...new Set(s.profileIds.map(id => this.byId(id).network))];
    /** X is in another slot already: one date only. */
    xLocked = (p: Profile, s: Slot) => p.network === 'twitter' && !s.profileIds.includes(p.id) && this.slots().some(o => o !== s && o.profileIds.includes(p.id));
    selectable = (s: Slot) => this.data.profiles.filter(p => !this.xLocked(p, s));
    /** Same time as an earlier slot that shares a profile: that profile would publish twice. */
    isDuplicateSlot = (i: number) => this.slots().slice(0, i).some(o => o.t === this.slots()[i].t && o.profileIds.some(id => this.slots()[i].profileIds.includes(id)));
    isBool = (v: unknown): v is boolean => typeof v === 'boolean';

    /** A new date for every profile (a dated X is skipped): prod's default slot, or the day after the latest one. */
    add(): void {
        this.touch();
        const last = Math.max(...this.slots().map(s => s.t));
        const t = this.slots().some(s => s.t === defaultSlot()) ? at(last + 86_400_000, hhmm(last)) : defaultSlot();
        const key = nextKey++;
        const ids = this.data.profiles.filter(p => !(p.network === 'twitter' && this.slots().some(s => s.profileIds.includes(p.id)))).map(p => p.id);
        this.slots.update(l => [...l, { t, profileIds: ids, key }].sort((a, b) => a.t - b.t));
        this.open.set(key);
    }
    setTime(key: number, t: number): void { this.patch(key, s => ({ ...s, t })); }
    remove(key: number): void { this.touch(); this.slots.update(l => l.filter(s => s.key !== key)); }
    toggle(key: number, id: string, on: boolean): void {
        this.patch(key, s => ({ ...s, profileIds: on ? [...s.profileIds, id] : s.profileIds.filter(x => x !== id) }));
    }
    toggleAll(key: number, on: boolean): void {
        this.patch(key, s => ({ ...s, profileIds: on ? this.selectable(s).map(p => p.id) : [] }));
    }

    /** Opens the slot that holds the issue (a missing date: the first slot, on the profile's box). */
    jump(profileId: string): void {
        const issue = this.issues().find(i => i.profileId === profileId)!;
        const s = issue.kind === 'missing' ? this.slots()[0] : this.slots().find((o, i) => o.profileIds.includes(profileId) && (o.t < this.now() || this.isDuplicateSlot(i)));
        if (!s) return;
        this.open.set(s.key);
        setTimeout(() => {
            const doc = (this.host.nativeElement as HTMLElement).ownerDocument;
            const el = doc.getElementById(issue.kind === 'missing' ? `slot-${s.key}-${profileId}` : `slot-${s.key}`);
            el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            el?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
        });
    }

    apply(): void {
        this.now.set(Date.now());
        if (!this.blocker()) this.ref.close(this.dates());
    }

    private patch(key: number, fn: (s: SlotRow) => SlotRow): void {
        this.touch();
        this.slots.update(l => l.map(s => (s.key === key ? fn(s) : s)).sort((a, b) => a.t - b.t));
    }
    private touch(): void { this.now.set(Date.now()); }
}
