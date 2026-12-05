// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { Profile } from '../../compose-state';
import {
    RecommendedTriggerComponent, ScheduleAddAllComponent, ScheduleChipComponent, ScheduleDayPostsComponent, ScheduleEditorComponent,
    ScheduleProfileComponent, shortDate, startOfDay,
} from './schedule-blocks';
import { ScheduleCalendarComponent, ScheduleDateComponent, ScheduleFooterComponent, ScheduleHeaderComponent } from './schedule-fields';
import { mockScheduledPosts } from './scheduled-posts';
import {
    addToAll, applyBlocker, applyTimeToAll, BLOCKER_MISSING, canAddDate, ERROR_DUPLICATE, ERROR_PAST, isDuplicate, nextDate, ScheduleDates, SchedulingData, sortDates, TWITTER_ONE_DATE,
} from './scheduling-rules';

/** PHASE 1: which interaction edits a date. a = chip selects, the left pane edits it; b = day and time fields in the row. */
export type Variant = 'a' | 'b';
type Selection = { id: string; i: number } | 'all' | null;

/**
 * Select date & time, profiles as rows: each profile holds its own dates. Left pane: calendar (days with posts marked) and
 * the posts of the selected day. Right: "Selected Profiles (n)", "Add date to all profiles", one row per profile.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-modal',
    imports: [ModalComponent, ButtonComponent, TooltipDirective, CdkConnectedOverlay, CdkOverlayOrigin, CdkTrapFocus,
        ScheduleHeaderComponent, ScheduleFooterComponent, ScheduleDateComponent, ScheduleProfileComponent, ScheduleChipComponent, ScheduleCalendarComponent,
        ScheduleDayPostsComponent, ScheduleEditorComponent, ScheduleAddAllComponent, RecommendedTriggerComponent],
    template: `
        <ng-template #sideTemplate>
            <div class="side">
                @let sel = selection();
                @if (sel === 'all') {
                    <app-schedule-add-all #addAllForm [title]="true" [counts]="counts()" (apply)="addAll($event)" (cancel)="leaveEditor()"></app-schedule-add-all>
                } @else {
                    <app-schedule-calendar #calendar [selected]="calendarDay()" [counts]="counts()" (pick)="pickDay($event)"></app-schedule-calendar>
                    @if (editing(); as e) {
                        <app-schedule-editor [profile]="e.profile" [value]="e.t" [errors]="errorsOf(e.id, e.i)"
                            (valueChange)="setDate(e.id, e.i, $event)" (applyAll)="applyTime($event)" (remove)="removeDate(e.id, e.i)" (done)="leaveEditor()"></app-schedule-editor>
                    }
                    <app-schedule-day-posts [day]="calendarDay()" [posts]="dayPosts()"></app-schedule-day-posts>
                }
            </div>
        </ng-template>

        <ng-template #headerTemplate><app-schedule-header></app-schedule-header></ng-template>

        <ng-template #mainTemplate>
            <div class="bar">
                <span class="count">Selected Profiles ({{ data.profiles.length }})</span>
                <span cdkOverlayOrigin #addOrigin="cdkOverlayOrigin" class="add-all" [apTooltip]="twitterOnly" [apTooltipDisabled]="addTargets() > 0" apTooltipPosition="left">
                    <ap-button #addAllButton [config]="{ style: 'secondary', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" [disabled]="!addTargets()"
                        [attr.aria-expanded]="variant === 'b' ? addAllOpen() : selection() === 'all'" (click)="openAddAll()">Add date to all profiles</ap-button>
                </span>
            </div>
            <ul class="rows">
                @for (p of data.profiles; track p.id) {
                    @let list = dates()[p.id];
                    <li>
                        <app-schedule-profile [profile]="p" [count]="list.length" [canAdd]="canAdd(p)" [missing]="missing(p)" (add)="addDate(p)">
                            @for (t of list; track $index; let i = $index) {
                                @if (variant === 'a') {
                                    <app-schedule-chip [value]="t" [selected]="isSelected(p.id, i)" [error]="errorsOf(p.id, i).length > 0" [attr.data-chip]="p.id + ':' + i"
                                        (pick)="select(p.id, i)" (remove)="removeDate(p.id, i)"></app-schedule-chip>
                                } @else {
                                    <app-schedule-date class="line" [value]="t" [past]="t < now()" [duplicate]="dup(p.id, i)" [applyToAll]="true" [counts]="counts()"
                                        (focusin)="preview.set(day(t))" (valueChange)="setDate(p.id, i, $event)" (applyAll)="applyTime($event)" (remove)="removeDate(p.id, i)">
                                        <app-recommended-trigger [network]="p.network" [value]="t" [name]="'best-' + p.id + '-' + i" (pick)="setDate(p.id, i, $event)"></app-recommended-trigger>
                                    </app-schedule-date>
                                }
                            }
                            <!-- Variant A: a chip has no room for its error, so it wraps to a full-width line inside the row. -->
                            @if (variant === 'a') {
                                @for (t of list; track $index; let i = $index) {
                                    @for (e of errorsOf(p.id, i); track e) { <p class="chip-error">{{ shortDate(t) }}: {{ e }}</p> }
                                }
                            }
                        </app-schedule-profile>
                    </li>
                }
            </ul>
        </ng-template>

        <ng-template #footerTemplate>
            <app-schedule-footer [blocker]="blocker()" [clearable]="true" [canClear]="hasDates()" (clearAll)="clearAll()" (cancel)="ref.close()" (apply)="apply()"></app-schedule-footer>
        </ng-template>

        <ap-modal [closable]="true" [sidePaneTemplate]="sideTemplate" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"
            [sidePaneStyle]="sidePaneStyle" [containerStyle]="{ width: '780px' }" [footerStyle]="{ 'margin-top': '0' }"></ap-modal>

        <!-- Variant B: "Add date to all profiles" floats over the list; the left pane only shows what is scheduled. -->
        @if (variant === 'b' && addOrigin(); as origin) {
            <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="addAllOpen()" [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
                [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop" (backdropClick)="closeAddAll()" (detach)="closeAddAll()" (overlayKeydown)="onAddAllKey($event)">
                <div class="popover" role="dialog" aria-label="Add date to all profiles" cdkTrapFocus>
                    <app-schedule-add-all #addAllPopover [counts]="counts()" (apply)="addAll($event)" (cancel)="closeAddAll()"></app-schedule-add-all>
                </div>
            </ng-template>
        }
    `,
    styles: [`
        .side { display: flex; flex-direction: column; gap: var(--ref-spacing-md); width: 252px; }
        .bar { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; padding: 0 0 var(--ref-spacing-sm); background: var(--ref-color-white); border-bottom: 1px solid var(--ref-color-grey-20); }
        .count { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .rows { list-style: none; margin: 0; padding: 0 0 var(--ref-spacing-sm); }
        .line { width: 100%; }
        .chip-error { flex-basis: 100%; margin: 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-error); }
        .popover { padding: var(--ref-spacing-sm); background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); box-shadow: var(--comp-action-dropdown-box-shadow); }
    `],
    // Escape leaves the left-pane editor (inner layer) wherever focus is; ap-modal itself ignores Escape (disableClose).
    host: { '(keydown.escape)': 'leaveEditor()' },
})
export class SchedulingModalComponent {
    readonly ref = inject<MatDialogRef<SchedulingModalComponent, ScheduleDates>>(MatDialogRef);
    readonly data = inject<SchedulingData & { variant?: Variant }>(MAT_DIALOG_DATA);
    readonly variant: Variant = this.data.variant ?? 'a';
    readonly sidePaneStyle = { width: '300px', 'box-sizing': 'border-box', background: 'var(--ref-color-grey-05)', 'border-right': '1px solid var(--ref-color-grey-20)', 'overflow-y': 'auto' };
    readonly twitterOnly = TWITTER_ONE_DATE;
    readonly shortDate = shortDate;
    readonly day = startOfDay;
    readonly positions: ConnectedPosition[] = [{ originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 }];

    dates = signal<ScheduleDates>(Object.fromEntries(this.data.profiles.map(p => [p.id, sortDates(this.data.dates[p.id] ?? [])])));
    now = signal(Date.now());
    /** The day previewed in the left pane (consult). */
    preview = signal<number | null>(null);
    /** Variant A: the chip being edited, or the add-to-all form. */
    selection = signal<Selection>(null);
    addAllOpen = signal(false);

    readonly posts = mockScheduledPosts(this.data.profiles);
    counts = computed(() => this.posts.reduce((m, p) => m.set(startOfDay(p.t), (m.get(startOfDay(p.t)) ?? 0) + 1), new Map<number, number>()));
    editing = computed(() => {
        const s = this.selection();
        if (!s || s === 'all') return null;
        const t = this.dates()[s.id]?.[s.i];
        return t === undefined ? null : { ...s, t, profile: this.data.profiles.find(p => p.id === s.id)! };
    });
    /** The calendar shows the edited date's day in variant A, else the previewed day. */
    calendarDay = computed(() => { const e = this.editing(); return e ? startOfDay(e.t) : this.preview(); });
    dayPosts = computed(() => { const d = this.calendarDay(); return d === null ? [] : this.posts.filter(p => startOfDay(p.t) === d).sort((a, b) => a.t - b.t); });

    blocker = computed(() => applyBlocker(this.dates(), this.now()));
    hasDates = computed(() => Object.values(this.dates()).some(l => l.length));
    addTargets = computed(() => this.data.profiles.filter(p => this.canAdd(p)).length);

    addOrigin = viewChild<CdkOverlayOrigin>('addOrigin');
    private calendar = viewChild<ScheduleCalendarComponent>('calendar');
    private addAllPane = viewChild<ScheduleAddAllComponent>('addAllForm');
    private addAllPopover = viewChild<ScheduleAddAllComponent>('addAllPopover');
    private host = inject<ElementRef<HTMLElement>>(ElementRef);

    canAdd = (p: Profile) => canAddDate(p, this.dates()[p.id]);
    missing = (p: Profile) => this.blocker() === BLOCKER_MISSING && !this.dates()[p.id].length;
    dup = (id: string, i: number) => isDuplicate(this.dates()[id], i);
    errorsOf(id: string, i: number): string[] {
        const t = this.dates()[id]?.[i];
        if (t === undefined) return [];
        return [...(t < this.now() ? [ERROR_PAST] : []), ...(this.dup(id, i) ? [ERROR_DUPLICATE] : [])];
    }
    isSelected(id: string, i: number): boolean { const s = this.selection(); return !!s && s !== 'all' && s.id === id && s.i === i; }

    // ── Edits: each one writes the profile's own list, sorted ──

    setDate(id: string, i: number, t: number): void {
        this.now.set(Date.now());
        const list = sortDates(this.dates()[id].map((x, j) => (j === i ? t : x)));
        this.dates.update(d => ({ ...d, [id]: list }));
        if (this.isSelected(id, i)) this.selection.set({ id, i: list.indexOf(t) });
        if (this.variant === 'b') this.preview.set(startOfDay(t));
    }
    removeDate(id: string, i: number): void {
        const wasSelected = this.isSelected(id, i);
        this.dates.update(d => ({ ...d, [id]: d[id].filter((_, j) => j !== i) }));
        if (wasSelected) this.selection.set(null);
        // Focus stays in the row: the next chip, else the row's Add date.
        setTimeout(() => (this.chipAt(id, Math.min(i, this.dates()[id].length - 1))?.focus() ?? this.rowAdd(id)?.focus()));
    }
    addDate(p: Profile): void {
        this.now.set(Date.now());
        const t = nextDate(this.dates()[p.id], this.now());
        const list = sortDates([...this.dates()[p.id], t]);
        this.dates.update(d => ({ ...d, [p.id]: list }));
        if (this.variant === 'a') this.select(p.id, list.indexOf(t));
        else this.preview.set(startOfDay(t));
    }
    addAll(t: number): void {
        this.now.set(Date.now());
        this.dates.set(addToAll(this.data.profiles, this.dates(), t));
        this.preview.set(startOfDay(t));
        this.selection.set(null);
        this.closeAddAll();
        this.focusAddAll();
    }
    applyTime(time: string): void { this.now.set(Date.now()); this.dates.set(applyTimeToAll(this.dates(), time)); }
    clearAll(): void { this.dates.update(d => Object.fromEntries(Object.keys(d).map(id => [id, []]))); this.selection.set(null); }

    // ── Left pane ──

    /** A day picked on the calendar: moves the edited date (A, keeping its time), else previews that day. */
    pickDay(day: number): void {
        const e = this.editing();
        if (!e) { this.preview.set(day); return; }
        const d = new Date(e.t), next = new Date(day);
        next.setHours(d.getHours(), d.getMinutes(), 0, 0);
        this.setDate(e.id, e.i, next.getTime());
    }
    /** Variant A: selecting a chip opens its editor on the left; focus moves to the calendar's day, the editor's first stop. */
    select(id: string, i: number): void {
        this.selection.set({ id, i });
        setTimeout(() => this.calendar()?.focus());
    }
    /** Escape, Done or Cancel in the left pane: back to consulting, focus back on what opened it. */
    leaveEditor(): void {
        const s = this.selection();
        if (!s) return;
        this.selection.set(null);
        if (s === 'all') this.focusAddAll();
        else setTimeout(() => this.chipAt(s.id, s.i)?.focus());
    }
    openAddAll(): void {
        // Either way, focus lands on the calendar's selected day, the form's first stop.
        if (this.variant === 'b') { this.addAllOpen.set(true); setTimeout(() => this.addAllPopover()?.focus()); return; }
        this.selection.set('all');
        setTimeout(() => this.addAllPane()?.focus());
    }
    closeAddAll(): void {
        if (!this.addAllOpen()) return;
        this.addAllOpen.set(false);
        this.focusAddAll();
    }
    onAddAllKey(event: KeyboardEvent): void {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        this.closeAddAll();
    }

    private chipAt(id: string, i: number): HTMLButtonElement | null {
        return this.host.nativeElement.querySelector(`[data-chip="${id}:${i}"] .main`);
    }
    private rowAdd(id: string): HTMLButtonElement | null {
        const i = this.data.profiles.findIndex(p => p.id === id);
        return this.host.nativeElement.querySelectorAll<HTMLElement>('app-schedule-profile')[i]?.querySelector('.add button') ?? null;
    }
    private focusAddAll(): void { setTimeout(() => this.host.nativeElement.querySelector<HTMLButtonElement>('.add-all button')?.focus()); }

    apply(): void {
        this.now.set(Date.now());
        if (!this.blocker()) this.ref.close(this.dates());
    }
}
