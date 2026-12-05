// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CheckboxComponent } from '@agorapulse/ui-components/checkbox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { Profile } from '../../compose-state';
import {
    ScheduleBestTimesComponent, ScheduleDateComponent, ScheduleDayComponent, ScheduleFooterComponent, ScheduleIssuesComponent, ScheduleProfileComponent, ScheduleTimeComponent, ScheduleToolbarComponent,
} from './schedule-fields';
import {
    addDate, applyBlocker, at, defaultSlot, formatTime, hhmm, isDuplicate, isFull, issuesOf, ScheduleDates, SchedulingData, sortDates, TWITTER_ONE_DATE, zoneOf,
} from './scheduling-rules';
import dayjs from 'dayjs';

/** Direction C: dense rows grouped by time zone; select profiles, then add a date to the selection. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-table',
    imports: [ModalComponent, ButtonComponent, CheckboxComponent, TagComponent, TooltipDirective,
        ScheduleProfileComponent, ScheduleDateComponent, ScheduleDayComponent, ScheduleTimeComponent, ScheduleBestTimesComponent, ScheduleIssuesComponent, ScheduleFooterComponent, ScheduleToolbarComponent],
    template: `
        <ng-template #headerTemplate>
            <div class="titles">
                <h2 class="title">Select date &amp; time</h2>
                <p class="message">Choose when to publish this content on each of the selected profiles</p>
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            <div class="body">
                <div class="bulk">
                    <div class="bulk-line">
                        <ap-checkbox name="selectAll" [checked]="selected().size === data.profiles.length" [indeterminate]="selected().size > 0 && selected().size < data.profiles.length" aria-label="Select all profiles" (change)="isBool($event) && selectAll($event)"></ap-checkbox>
                        <span class="count">{{ selected().size }} selected</span>
                        <app-schedule-day [value]="draft()" (valueChange)="draft.set($event)"></app-schedule-day>
                        <app-schedule-time [value]="draft()" ariaLabel="Time of the new date" (valueChange)="draft.set($event)"></app-schedule-time>
                        <span [apTooltip]="twitterOneDate" [apTooltipDisabled]="!onlyFullX()" apTooltipPosition="top">
                            <ap-button [config]="{ style: 'secondary', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" [disabled]="targets().length === 0" (click)="addToSelection()">
                                Add date to {{ targets().length }} {{ targets().length === 1 ? 'profile' : 'profiles' }}
                            </ap-button>
                        </span>
                    </div>
                    @if (selectionNetworks().length) {
                        <div class="recommended" role="group" aria-label="Recommended times">
                            <span class="caption">Recommended times</span>
                            @for (n of selectionNetworks(); track n) {
                                <app-schedule-best-times [network]="n" [day]="draft()" [selected]="hhmm(draft())" [showNetwork]="selectionNetworks().length > 1" [now]="now()" (pick)="draft.set(at(draft(), $event))"></app-schedule-best-times>
                            }
                        </div>
                    }
                    @if (skippedX()) { <p class="caption">{{ skippedX()!.name }} already has its date and is skipped</p> }
                </div>

                @if (issues().length) {
                    <app-schedule-issues class="issues" [issues]="issues()" [profiles]="data.profiles" (jump)="jump($event)"></app-schedule-issues>
                }

                <app-schedule-toolbar [canClear]="total() > 0" (clear)="clearAll()"></app-schedule-toolbar>

                @for (g of groups(); track g.zone) {
                    <div class="group" role="group" [attr.aria-label]="g.zone">
                        <div class="group-head">
                            <ap-checkbox [name]="'zone-' + g.zone" [checked]="g.profiles.every(isSelected)" [indeterminate]="g.profiles.some(isSelected) && !g.profiles.every(isSelected)" [aria-label]="'Select ' + g.zone" (change)="isBool($event) && selectGroup(g.profiles, $event)"></ap-checkbox>
                            <h3 class="zone">{{ g.zone }}</h3>
                            <span class="caption">{{ g.profiles.length }} {{ g.profiles.length === 1 ? 'profile' : 'profiles' }}</span>
                        </div>
                        @for (p of g.profiles; track p.id) {
                            @let list = dates()[p.id];
                            <div class="row" [id]="'row-' + p.id">
                                <div class="row-line">
                                    <ap-checkbox [name]="'sel-' + p.id" [checked]="isSelected(p)" [aria-label]="'Select ' + p.name" (change)="isBool($event) && select(p.id, $event)"></ap-checkbox>
                                    <app-schedule-profile class="who" [profile]="p" [showZone]="false" [size]="24"></app-schedule-profile>
                                    <div class="chips">
                                        @for (t of list; track $index; let i = $index) {
                                            @if (!expanded(p.id, i)) {
                                                <ap-tag color="grey" [clearable]="true" (clear)="remove(p.id, i)">
                                                    <button type="button" class="chip" [attr.aria-label]="'Edit ' + chip(t)" (click)="editing.set(p.id + ':' + i)">{{ chip(t) }}</button>
                                                </ap-tag>
                                            }
                                        } @empty {
                                            <span class="caption">No date</span>
                                        }
                                    </div>
                                </div>
                                @for (t of list; track $index; let i = $index) {
                                    @if (expanded(p.id, i)) {
                                        <div class="edit">
                                            <app-schedule-date [value]="t" [past]="t < now()" [duplicate]="dup(list, i)" (valueChange)="set(p.id, i, $event)" (remove)="remove(p.id, i)">
                                                <ap-button [config]="{ style: 'ghost', color: 'blue' }" (click)="editing.set(null)">Done</ap-button>
                                            </app-schedule-date>
                                            <app-schedule-best-times [network]="p.network" [day]="t" [selected]="hhmm(t)" [now]="now()" (pick)="set(p.id, i, at(t, $event))"></app-schedule-best-times>
                                        </div>
                                    }
                                }
                            </div>
                        }
                    </div>
                }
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
        .body { display: flex; flex-direction: column; width: 800px; max-height: calc(100vh - 260px); overflow-y: auto; }
        .bulk { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); background: var(--ref-color-grey-05); border-bottom: 1px solid var(--ref-color-grey-20); }
        .bulk-line { display: flex; align-items: center; gap: var(--ref-spacing-xs); }
        .count { min-width: 88px; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .recommended { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .issues { padding: var(--ref-spacing-xs) var(--ref-spacing-sm); border-bottom: 1px solid var(--ref-color-grey-20); }
        .caption { margin: 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .group-head { display: flex; align-items: center; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); border-top: 1px solid var(--ref-color-grey-20); border-bottom: 1px solid var(--ref-color-grey-20); background: var(--ref-color-grey-05); }
        .zone { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .row { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        .row + .row { border-top: 1px solid var(--ref-color-grey-20); }
        .row-line { display: flex; align-items: center; gap: var(--ref-spacing-xs); }
        .who { width: 220px; flex-shrink: 0; }
        .chips { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ref-spacing-xxs); }
        .chip { padding: 0; border: 0; background: none; cursor: pointer; font: inherit; color: inherit; }
        .chip:hover { text-decoration: underline; }
        .edit { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); padding-left: calc(var(--ref-spacing-md) + 220px); }
    `],
})
export class SchedulingTableComponent {
    readonly ref = inject<MatDialogRef<SchedulingTableComponent, ScheduleDates>>(MatDialogRef);
    readonly data = inject<SchedulingData>(MAT_DIALOG_DATA);
    private readonly host = inject(ElementRef<HTMLElement>);
    readonly twitterOneDate = TWITTER_ONE_DATE;
    readonly hhmm = hhmm;
    readonly at = at;
    readonly dup = isDuplicate;

    dates = signal<ScheduleDates>(Object.fromEntries(this.data.profiles.map(p => [p.id, sortDates(this.data.dates[p.id] ?? [])])));
    /** Everyone starts selected: adding the same date to all is one click. */
    selected = signal(new Set(this.data.profiles.map(p => p.id)));
    /** The date the bulk bar adds. */
    draft = signal(defaultSlot());
    /** 'profileId:i' of the date open for editing. */
    editing = signal<string | null>(null);
    now = signal(Date.now());

    groups = computed(() => {
        const zones = [...new Set(this.data.profiles.map(zoneOf))];
        return zones.map(zone => ({ zone, profiles: this.data.profiles.filter(p => zoneOf(p) === zone) }));
    });
    selectedProfiles = computed(() => this.data.profiles.filter(p => this.selected().has(p.id)));
    /** Who the bulk bar adds to: the selection minus an X that has its date. */
    targets = computed(() => this.selectedProfiles().filter(p => !isFull(p, this.dates()[p.id])));
    skippedX = computed(() => this.selectedProfiles().find(p => isFull(p, this.dates()[p.id])));
    onlyFullX = computed(() => this.targets().length === 0 && !!this.skippedX());
    selectionNetworks = computed(() => [...new Set(this.targets().map(p => p.network))]);
    total = computed(() => Object.values(this.dates()).reduce((n, d) => n + d.length, 0));
    blocker = computed(() => applyBlocker(this.dates(), this.now()));
    issues = computed(() => issuesOf(this.dates(), this.now()));

    isSelected = (p: Profile) => this.selected().has(p.id);
    isBool = (v: unknown): v is boolean => typeof v === 'boolean';
    /** "Dec 6 · 11:00 AM" (the year only when it is not this one). */
    chip = (t: number) => `${dayjs(t).format(dayjs(t).year() === dayjs().year() ? 'MMM D' : 'MMM D, YYYY')}, ${formatTime(t)}`;
    /** A date shows as an editor when it is being edited or has an error (prod's inline messages stay visible). */
    expanded = (id: string, i: number) => {
        const list = this.dates()[id];
        return this.editing() === `${id}:${i}` || list[i] < this.now() || isDuplicate(list, i);
    };

    select(id: string, on: boolean): void { this.selected.update(s => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; }); }
    selectAll(on: boolean): void { this.selected.set(new Set(on ? this.data.profiles.map(p => p.id) : [])); }
    selectGroup(profiles: Profile[], on: boolean): void { for (const p of profiles) this.select(p.id, on); }

    addToSelection(): void { this.touch(); this.dates.update(d => addDate(d, this.targets(), this.draft())); }
    set(id: string, i: number, t: number): void { this.update(id, l => l.map((x, j) => (j === i ? t : x))); this.editing.set(`${id}:${sortDates(this.dates()[id]).indexOf(t)}`); }
    remove(id: string, i: number): void { this.editing.set(null); this.update(id, l => l.filter((_, j) => j !== i)); }
    clearAll(): void { this.touch(); this.editing.set(null); this.dates.update(d => Object.fromEntries(Object.keys(d).map(id => [id, []]))); }

    jump(profileId: string): void {
        const el = (this.host.nativeElement as HTMLElement).ownerDocument.getElementById('row-' + profileId);
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
    }

    apply(): void {
        this.now.set(Date.now());
        if (!this.blocker()) this.ref.close(this.dates());
    }

    private update(id: string, fn: (l: number[]) => number[]): void {
        this.touch();
        this.dates.update(d => ({ ...d, [id]: sortDates(fn(d[id] ?? [])) }));
    }
    private touch(): void { this.now.set(Date.now()); }
}
