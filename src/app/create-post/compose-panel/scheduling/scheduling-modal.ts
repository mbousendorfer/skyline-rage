// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { Profile } from '../../compose-state';
import { RecommendedTriggerComponent, ScheduleAddAllComponent, ScheduleDayPostsComponent, ScheduleProfileComponent } from './schedule-blocks';
import { ScheduleCalendarComponent, ScheduleDateComponent, ScheduleFooterComponent, ScheduleHeaderComponent, startOfDay } from './schedule-fields';
import { mockScheduledPosts } from './scheduled-posts';
import { addToAll, applyBlocker, applyTimeToAll, BLOCKER_MISSING, canAddDate, isDuplicate, nextDate, ScheduleDates, SchedulingData, sortDates, TWITTER_ONE_DATE } from './scheduling-rules';

/**
 * Select date & time, profiles as rows: each profile holds its own dates, edited in place (day, time, recommended
 * times, remove). Left pane: calendar (days with posts marked) and the posts of the previewed day.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-modal',
    imports: [ModalComponent, ButtonComponent, TooltipDirective, CdkConnectedOverlay, CdkOverlayOrigin, CdkTrapFocus,
        ScheduleHeaderComponent, ScheduleFooterComponent, ScheduleDateComponent, ScheduleProfileComponent, ScheduleCalendarComponent,
        ScheduleDayPostsComponent, ScheduleAddAllComponent, RecommendedTriggerComponent],
    template: `
        <ng-template #sideTemplate>
            <div class="side">
                <h3 class="side-title">Your schedule</h3>
                <app-schedule-calendar [selected]="preview()" [counts]="counts()" (pick)="preview.set($event)"></app-schedule-calendar>
                <app-schedule-day-posts [day]="preview()" [posts]="dayPosts()" [canSchedule]="addTargets() > 0" (schedule)="openAddAll()"></app-schedule-day-posts>
            </div>
        </ng-template>

        <ng-template #headerTemplate><app-schedule-header></app-schedule-header></ng-template>

        <ng-template #mainTemplate>
            <div class="bar">
                <span class="count">Selected Profiles ({{ data.profiles.length }})</span>
                <span cdkOverlayOrigin #addOrigin="cdkOverlayOrigin" class="add-all" [apTooltip]="twitterOnly" [apTooltipDisabled]="addTargets() > 0" apTooltipPosition="left">
                    <ap-button #addAllButton [config]="{ style: 'secondary', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" [disabled]="!addTargets()"
                        [attr.aria-expanded]="addAllOpen()" (click)="openAddAll()">Add date to all profiles</ap-button>
                </span>
            </div>
            <ul class="rows">
                @for (p of data.profiles; track p.id) {
                    @let list = dates()[p.id];
                    <li>
                        <app-schedule-profile [profile]="p" [count]="list.length" [canAdd]="canAdd(p)" [missing]="missing(p)" (add)="addDate(p)">
                            @for (t of list; track $index; let i = $index) {
                                <app-schedule-date class="line" [value]="t" [past]="t < now()" [duplicate]="dup(p.id, i)" [counts]="counts()"
                                    (focusin)="preview.set(day(t))" (valueChange)="setDate(p.id, i, $event)" (applyAll)="applyTime($event)" (remove)="removeDate(p.id, i)">
                                    <app-recommended-trigger [network]="p.network" [value]="t" [name]="'best-' + p.id + '-' + i" (pick)="setDate(p.id, i, $event)"></app-recommended-trigger>
                                </app-schedule-date>
                            }
                        </app-schedule-profile>
                    </li>
                }
            </ul>
        </ng-template>

        <ng-template #footerTemplate>
            <app-schedule-footer [blocker]="blocker()" [canClear]="hasDates()" (clearAll)="clearAll()" (cancel)="ref.close()" (apply)="apply()"></app-schedule-footer>
        </ng-template>

        <ap-modal [closable]="true" [sidePaneTemplate]="sideTemplate" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"
            [sidePaneStyle]="sidePaneStyle" [containerStyle]="{ width: '780px', height }"></ap-modal>

        <!-- "Add date to all profiles" floats over the list; the left pane only shows what is scheduled. -->
        @if (addOrigin(); as origin) {
            <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="addAllOpen()" [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
                [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop" (backdropClick)="closeAddAll()" (detach)="closeAddAll()" (overlayKeydown)="onAddAllKey($event)">
                <div class="popover" role="dialog" aria-label="Add date to all profiles" cdkTrapFocus>
                    <app-schedule-add-all #addAllPopover [counts]="counts()" [day]="preview()" (apply)="addAll($event)" (cancel)="closeAddAll()"></app-schedule-add-all>
                </div>
            </ng-template>
        }
    `,
    styles: [`
        .side-title { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        /* Fixed modal height: the day's posts scroll instead of growing the modal. */
        .side { display: flex; flex-direction: column; gap: var(--ref-spacing-md); width: 252px; flex: 1; min-height: 0; }
        .side app-schedule-day-posts { flex: 1; min-height: 0; }
        .bar { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; padding: 0 0 var(--ref-spacing-sm); background: var(--ref-color-white); border-bottom: 1px solid var(--ref-color-grey-20); }
        .count { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .rows { list-style: none; margin: 0; padding: 0 0 var(--ref-spacing-sm); }
        .line { width: 100%; }
        .popover { padding: var(--ref-spacing-sm); background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); box-shadow: var(--comp-action-dropdown-box-shadow); }
    `],
})
export class SchedulingModalComponent {
    readonly ref = inject<MatDialogRef<SchedulingModalComponent, ScheduleDates>>(MatDialogRef);
    readonly data = inject<SchedulingData>(MAT_DIALOG_DATA);
    /** Both panes share one fixed height, so the modal never grows with the day's posts. */
    readonly height = 'min(760px, 90vh)';
    readonly sidePaneStyle = { width: '300px', height: this.height, 'box-sizing': 'border-box', background: 'var(--ui26-pane-bg, var(--ref-color-grey-05))', 'border-right': 'var(--ui26-pane-edge, 1px solid var(--ref-color-grey-20))', 'overflow-y': 'auto', display: 'flex', 'flex-direction': 'column' };
    readonly twitterOnly = TWITTER_ONE_DATE;
    readonly day = startOfDay;
    readonly positions: ConnectedPosition[] = [{ originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 }];

    dates = signal<ScheduleDates>(Object.fromEntries(this.data.profiles.map(p => [p.id, sortDates(this.data.dates[p.id] ?? [])])));
    now = signal(Date.now());
    /** The day previewed in the left pane: picked on its calendar, or the day of the date being edited. */
    preview = signal<number | null>(null);
    addAllOpen = signal(false);

    readonly posts = mockScheduledPosts(this.data.profiles);
    counts = computed(() => this.posts.reduce((m, p) => m.set(startOfDay(p.t), (m.get(startOfDay(p.t)) ?? 0) + 1), new Map<number, number>()));
    dayPosts = computed(() => { const d = this.preview(); return d === null ? [] : this.posts.filter(p => startOfDay(p.t) === d).sort((a, b) => a.t - b.t); });

    /** Something was scheduled on open (seeded profiles only): Apply with no date then clears it. */
    private readonly hadDates = Object.values(this.dates()).some(l => l.length);
    blocker = computed(() => applyBlocker(this.dates(), this.now(), this.hadDates));
    hasDates = computed(() => Object.values(this.dates()).some(l => l.length));
    addTargets = computed(() => this.data.profiles.filter(p => this.canAdd(p)).length);

    addOrigin = viewChild<CdkOverlayOrigin>('addOrigin');
    private addAllPopover = viewChild<ScheduleAddAllComponent>('addAllPopover');
    private host = inject<ElementRef<HTMLElement>>(ElementRef);

    canAdd = (p: Profile) => canAddDate(p, this.dates()[p.id]);
    missing = (p: Profile) => this.blocker() === BLOCKER_MISSING && this.hasDates() && !this.dates()[p.id].length;
    dup = (id: string, i: number) => isDuplicate(this.dates()[id], i);

    // ── Edits: each one writes the profile's own list, sorted ──

    setDate(id: string, i: number, t: number): void {
        this.now.set(Date.now());
        const list = sortDates(this.dates()[id].map((x, j) => (j === i ? t : x)));
        this.dates.update(d => ({ ...d, [id]: list }));
        this.preview.set(startOfDay(t));
    }
    removeDate(id: string, i: number): void {
        this.dates.update(d => ({ ...d, [id]: d[id].filter((_, j) => j !== i) }));
        // Focus stays in the row: the next date's day field, else the row's Add date.
        setTimeout(() => (this.dayAt(id, Math.min(i, this.dates()[id].length - 1)) ?? this.rowAdd(id))?.focus());
    }
    addDate(p: Profile): void {
        this.now.set(Date.now());
        const t = nextDate(this.dates()[p.id], this.now(), this.preview());
        const list = sortDates([...this.dates()[p.id], t]);
        this.dates.update(d => ({ ...d, [p.id]: list }));
        this.preview.set(startOfDay(t));
        setTimeout(() => this.dayAt(p.id, list.indexOf(t))?.focus());
    }
    addAll(t: number): void {
        this.now.set(Date.now());
        this.dates.set(addToAll(this.data.profiles, this.dates(), t));
        this.preview.set(startOfDay(t));
        this.closeAddAll();
    }
    applyTime(time: string): void { this.now.set(Date.now()); this.dates.set(applyTimeToAll(this.dates(), time)); }
    clearAll(): void { this.dates.update(d => Object.fromEntries(Object.keys(d).map(id => [id, []]))); }

    // ── Add date to all profiles ──

    /** What opened the popover (the top button or the left pane's CTA): focus goes back to it. */
    private opener: HTMLElement | null = null;
    openAddAll(): void {
        this.opener = document.activeElement as HTMLElement | null;
        this.addAllOpen.set(true);
        // Focus lands on the calendar's selected day, the form's first stop.
        setTimeout(() => this.addAllPopover()?.focus());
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

    private row(id: string): HTMLElement | undefined {
        return this.host.nativeElement.querySelectorAll<HTMLElement>('app-schedule-profile')[this.data.profiles.findIndex(p => p.id === id)];
    }
    private dayAt(id: string, i: number): HTMLButtonElement | null {
        return this.row(id)?.querySelectorAll('app-schedule-date')[i]?.querySelector('app-schedule-day button') ?? null;
    }
    private rowAdd(id: string): HTMLButtonElement | null { return this.row(id)?.querySelector('.add button') ?? null; }
    private focusAddAll(): void { setTimeout(() => (this.opener ?? this.host.nativeElement.querySelector<HTMLButtonElement>('.add-all button'))?.focus()); }

    apply(): void {
        this.now.set(Date.now());
        if (!this.blocker()) this.ref.close(this.dates());
    }
}
