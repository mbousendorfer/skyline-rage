// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
// The blocks of the profile-rows scheduling modal, each built once: profile row, date chip, calendar, day posts,
// recommended times, date editor, add-to-all form, recommended-times trigger.
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { BadgeComponent } from '@agorapulse/ui-components/badge';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { FormMessageComponent } from '@agorapulse/ui-components/form-message';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { NeoDatepickerComponent } from '@agorapulse/ui-components/neo-datepicker';
import { RadioComponent } from '@agorapulse/ui-components/radio';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import dayjs from 'dayjs';
import type { Profile } from '../../compose-state';
import type { Network } from '../../network-rules';
import { ScheduleTimeComponent } from './schedule-fields';
import type { ScheduledPost } from './scheduled-posts';
import { at, defaultSlot, formatTime, hhmm, recommendedSlots, TIME_IN_PAST, timeLabel, TWITTER_ONE_DATE, zoneOf } from './scheduling-rules';

const DAY = 86_400_000;
export const startOfDay = (t: number) => dayjs(t).startOf('day').valueOf();
/** "Dec 6, 1:00 PM": a date as a chip or a heading reads it. */
export const shortDate = (t: number) => dayjs(t).format('MMM D, h:mm A');
const HELP_URL = 'https://support.agorapulse.com/en/articles/8769280-how-to-create-and-schedule-a-post-in-agorapulse#h_91898f6b11';

/** One profile: avatar, name, zone, its dates (projected), "Add date". A profile without date says so on its own line. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-profile',
    imports: [AvatarComponent, ButtonComponent, FormMessageComponent, TooltipDirective],
    template: `
        <div class="who">
            <ap-avatar [username]="profile().name" [network]="profile().network" [size]="32" [showInitials]="true" [alt]="''"></ap-avatar>
            <span class="text">
                <span class="name" [apTooltip]="profile().name" [apTooltipTruncatedTextOnly]="true">{{ profile().name }}</span>
                <span class="zone">{{ zone() }}</span>
            </span>
        </div>
        <div class="dates">
            <ng-content></ng-content>
            @if (!count()) {
                @if (missing()) { <ap-form-message messageType="error" [message]="noDates"></ap-form-message> }
                @else { <span class="none">{{ noDates }}</span> }
            }
        </div>
        <span class="add" [apTooltip]="twitterOneDate" [apTooltipDisabled]="canAdd()" apTooltipPosition="left">
            <ap-button [config]="{ style: 'ghost', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" [disabled]="!canAdd()"
                [attr.aria-label]="'Add date, ' + profile().name" (click)="add.emit()">Add date</ap-button>
        </span>
    `,
    styles: [`
        :host { display: flex; align-items: flex-start; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xxxs) 0; min-height: 44px; box-sizing: border-box; border-bottom: 1px solid var(--ref-color-grey-20); }
        .who { display: flex; align-items: center; gap: var(--ref-spacing-xxs); width: 192px; flex: none; min-height: 36px; }
        .text { display: flex; flex-direction: column; min-width: 0; }
        .name { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .zone { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); white-space: nowrap; }
        .dates { flex: 1; min-width: 0; min-height: 36px; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ref-spacing-xxs); }
        .none { font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-light); }
        .add { flex: none; }
    `],
})
export class ScheduleProfileComponent {
    profile = input.required<Profile>();
    count = input(0);
    canAdd = input(true);
    /** No date while another profile has one: Apply is blocked, and the error lands here. */
    missing = input(false);
    add = output<void>();
    readonly noDates = 'No scheduled dates';
    readonly twitterOneDate = TWITTER_ONE_DATE;
    zone = computed(() => zoneOf(this.profile()));
}

/** Variant A: one date as a chip. Clicking selects it (its editor opens in the left pane); × or Delete removes it. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-chip',
    imports: [SymbolComponent],
    template: `
        <button #main type="button" class="main" [attr.aria-pressed]="selected()" [attr.aria-label]="label() + (error() ? ', has an error' : '') + ', edit'"
            (click)="pick.emit()" (keydown.delete)="remove.emit()" (keydown.backspace)="remove.emit()">
            <ap-symbol [symbolId]="error() ? 'error' : 'calendar'" size="sm"></ap-symbol>{{ label() }}
        </button>
        <button type="button" class="clear" [attr.aria-label]="'Clear date, ' + label()" (click)="remove.emit()"><ap-symbol symbolId="close" size="sm"></ap-symbol></button>
    `,
    styles: [`
        :host { display: inline-flex; align-items: stretch; height: 32px; border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-sm); background: var(--ref-color-white); box-sizing: border-box; }
        :host(.selected) { border-color: var(--ref-color-electric-blue-100); background: var(--ref-color-electric-blue-05); }
        :host(.error) { border-color: var(--ref-color-red-100); }
        :host(:hover) { border-color: var(--ref-color-electric-blue-100); }
        button { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); border: 0; background: none; cursor: pointer; font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-default); white-space: nowrap; border-radius: var(--ref-border-radius-sm); }
        .main { padding: 0 var(--ref-spacing-xxxs) 0 var(--ref-spacing-xxs); }
        :host(.error) .main ap-symbol { color: var(--ref-color-red-100); }
        .clear { padding: 0 var(--ref-spacing-xxs) 0 var(--ref-spacing-xxxs); color: var(--sys-text-color-light); }
        .clear:hover { color: var(--sys-text-color-default); }
        button:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 1px; }
    `],
    host: { '[class.selected]': 'selected()', '[class.error]': 'error()' },
})
export class ScheduleChipComponent {
    value = input.required<number>();
    selected = input(false);
    error = input(false);
    pick = output<void>();
    remove = output<void>();
    label = computed(() => shortDate(this.value()));
}

/** The DS month picker, with prod's marks on days that already hold posts. Days are real buttons: arrows move, Enter picks. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-calendar',
    imports: [NeoDatepickerComponent],
    template: `
        <ap-neo-date-picker mode="single" startsOn="monday" [minDate]="today" [dayTemplate]="dayTpl"></ap-neo-date-picker>
        <ng-template #dayTpl let-day="day">
            <button type="button" class="day" [attr.data-day]="day.timestamp" [class.outside]="day.month !== 0" [class.today]="day.timestamp === todayTs"
                [class.selected]="day.timestamp === selected()" [disabled]="day.timestamp < todayTs" [attr.aria-pressed]="day.timestamp === selected()"
                [attr.aria-label]="dayLabel(day.timestamp)" [tabindex]="day.timestamp === focusDay() ? 0 : -1"
                (click)="choose(day.timestamp)" (keydown)="onKey($event, day.timestamp)">
                {{ day.date }}
                @if (counts().get(day.timestamp)) { <span class="bubble"></span> }
            </button>
        </ng-template>
    `,
    styles: [`
        :host { display: block; }
        .day {
            position: relative; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border: 0; border-radius: 100%;
            background: none; cursor: pointer; font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-default);
        }
        .day.outside { color: var(--sys-text-color-light); }
        .day:hover:not(:disabled):not(.selected) { background: var(--ref-color-grey-10); }
        .day.today { box-shadow: inset 0 0 0 1px var(--ref-color-electric-blue-100); }
        .day.selected { background: var(--ref-color-electric-blue-100); color: var(--ref-color-white); }
        .day:disabled { color: var(--ref-color-grey-60); cursor: default; }
        .day:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 1px; }
        .bubble { position: absolute; bottom: 3px; width: 4px; height: 4px; border-radius: 100%; background: var(--ref-color-electric-blue-100); }
        .selected .bubble { background: var(--ref-color-white); }
    `],
})
export class ScheduleCalendarComponent {
    /** The day shown as selected (start of day, ms), or null. */
    selected = input<number | null>(null);
    /** Posts already scheduled, by start of day. */
    counts = input<Map<number, number>>(new Map());
    pick = output<number>();
    readonly today = dayjs().startOf('day');
    readonly todayTs = this.today.valueOf();
    private moved = signal<number | null>(null);
    /** The one day in the tab order: the last one moved to with the arrows, else the selected day, else today. */
    focusDay = computed(() => this.moved() ?? this.selected() ?? this.todayTs);
    private picker = viewChild.required(NeoDatepickerComponent);
    private host = inject<ElementRef<HTMLElement>>(ElementRef);

    constructor() {
        // The DS picker always opens on the current month and has no input to move it: show the selected day's month.
        effect(() => { const s = this.selected(); if (s !== null) { this.moved.set(null); this.showMonthOf(s); } });
    }

    dayLabel(t: number): string {
        const n = this.counts().get(t) ?? 0;
        return dayjs(t).format('dddd, MMMM D, YYYY') + (n ? `, ${n} posts already scheduled` : '');
    }
    choose(t: number): void { this.moved.set(t); this.pick.emit(t); }
    focus(): void { this.host.nativeElement.querySelector<HTMLButtonElement>(`[data-day="${this.focusDay()}"]`)?.focus(); }

    onKey(event: KeyboardEvent, t: number): void {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = startOfDay(t + step * DAY + DAY / 2);
        if (next < this.todayTs) return;
        this.moved.set(next);
        this.showMonthOf(next);
        setTimeout(() => this.focus());
    }

    /** ponytail: drives the DS picker's public month fields; a `month` input on ap-neo-date-picker would replace this. */
    private showMonthOf(t: number): void {
        const picker = this.picker(), d = new Date(t);
        if (picker.currentYear === d.getFullYear() && picker.currentMonth === d.getMonth()) return;
        picker.currentYear = d.getFullYear();
        picker.currentMonth = d.getMonth();
        picker.currentMonthDates$.next(picker.getMonthDetails(picker.currentYear, picker.currentMonth));
    }
}

/** Under the calendar: the posts already scheduled on the selected day, with prod's empty states. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-day-posts',
    imports: [AvatarComponent],
    template: `
        @if (day() === null) {
            <p class="empty">View your already scheduled posts by selecting a date above</p>
        } @else {
            <h3 class="title">@if (isToday()) { Today } @else { {{ dayName() }} <span class="year">{{ year() }}</span> }</h3>
            <p class="count">{{ posts().length ? posts().length + ' posts already scheduled' : 'No scheduled posts yet' }}</p>
            <ul class="posts">
                @for (post of posts(); track post.id) {
                    <li class="post">
                        <span class="meta"><span class="time">{{ time(post.t) }}</span><ap-avatar [username]="post.profile.name" [network]="post.profile.network" [size]="16" [showInitials]="true" [alt]="''"></ap-avatar><span class="name">{{ post.profile.name }}</span></span>
                        <span class="text">{{ post.text }}</span>
                    </li>
                }
            </ul>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        p, h3, ul { margin: 0; }
        .empty { padding: var(--ref-spacing-xs); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); background: var(--ref-color-white); text-align: center; font-size: var(--sys-text-style-body-size); line-height: var(--ref-font-line-height-md); color: var(--sys-text-color-light); }
        .title { font-size: var(--sys-text-style-h4-size); font-weight: var(--sys-text-style-h4-weight); line-height: var(--sys-text-style-h4-line-height); color: var(--sys-text-color-default); }
        .year { font-weight: var(--ref-font-weight-regular); color: var(--sys-text-color-light); }
        .count { font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-light); }
        .posts { list-style: none; padding: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .post { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); padding: var(--ref-spacing-xxs) var(--ref-spacing-xs); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); background: var(--ref-color-white); }
        .meta { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); min-width: 0; }
        .time { font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-default); margin-right: var(--ref-spacing-xxxs); }
        .name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .text { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    `],
})
export class ScheduleDayPostsComponent {
    day = input<number | null>(null);
    posts = input<ScheduledPost[]>([]);
    isToday = computed(() => this.day() === startOfDay(Date.now()));
    dayName = computed(() => dayjs(this.day()!).format('dddd, MMMM D'));
    year = computed(() => dayjs(this.day()!).format('YYYY'));
    time = formatTime;
}

/** Three recommended times for a profile on a day, as DS radios; the first is the most active hour; past ones are disabled. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-recommended-times',
    imports: [RadioComponent, BadgeComponent, TooltipDirective, SymbolComponent, FormsModule],
    template: `
        <span class="label" [id]="name() + '-label'">Use recommended times</span>
        <div class="slots" role="radiogroup" [attr.aria-labelledby]="name() + '-label'">
            @for (slot of slots(); track slot.time) {
                <span [apTooltip]="timeInPast" [apTooltipDisabled]="!slot.past" apTooltipPosition="right">
                    <ap-radio [name]="name()" [radioId]="name() + '-' + slot.time" [value]="slot.t" [disabled]="slot.past" labelPosition="right"
                        [ngModel]="value()" (ngModelChange)="pick.emit($event)">
                        {{ label(slot.time) }}
                        @if (slot.best) { <ap-badge color="blue">Most active hour</ap-badge> }
                    </ap-radio>
                </span>
            }
        </div>
        <a class="help" [href]="helpUrl" target="_blank" rel="noopener noreferrer"><ap-symbol symbolId="info" size="sm"></ap-symbol>How are recommended times calculated?</a>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .label { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .slots { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        ap-badge { margin-left: var(--ref-spacing-xxs); }
        .help { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); font-size: var(--sys-text-style-caption-size); color: var(--ref-color-electric-blue-100); text-decoration: none; }
        .help:hover { text-decoration: underline; }
    `],
})
export class RecommendedTimesComponent {
    network = input.required<Network>();
    /** The date whose day the slots are for; the slot matching its time is checked. */
    value = input.required<number>();
    /** Radio group name, unique per instance. */
    name = input.required<string>();
    pick = output<number>();
    readonly timeInPast = TIME_IN_PAST;
    readonly helpUrl = HELP_URL;
    slots = computed(() => recommendedSlots(this.network(), this.value()));
    label = timeLabel;
}

/** Variant B: the recommended times of one date, behind an icon button, in one floating panel. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-recommended-trigger',
    imports: [IconButtonComponent, TooltipDirective, RecommendedTimesComponent, CdkConnectedOverlay, CdkOverlayOrigin, CdkTrapFocus],
    template: `
        <span cdkOverlayOrigin #origin="cdkOverlayOrigin" apTooltip="Show recommended times" apTooltipPosition="top">
            <ap-icon-button #trigger type="flat" color="none" symbolId="star" ariaLabel="Show recommended times" (onClick)="open.set(true)"></ap-icon-button>
        </span>
        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="open()" [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
            [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
            (backdropClick)="close()" (detach)="close()" (overlayKeydown)="onKey($event)">
            <div class="popover" role="dialog" aria-label="Recommended times" cdkTrapFocus [cdkTrapFocusAutoCapture]="true">
                <app-recommended-times [network]="network()" [value]="value()" [name]="name()" (pick)="pick.emit($event); close()"></app-recommended-times>
            </div>
        </ng-template>
    `,
    styles: [`
        :host { display: inline-flex; }
        .popover { padding: var(--ref-spacing-sm); background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); box-shadow: var(--comp-action-dropdown-box-shadow); }
    `],
})
export class RecommendedTriggerComponent {
    network = input.required<Network>();
    value = input.required<number>();
    name = input.required<string>();
    pick = output<number>();
    open = signal(false);
    readonly positions: ConnectedPosition[] = [
        { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
        { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -4 },
    ];
    private host = inject<ElementRef<HTMLElement>>(ElementRef);
    close(): void {
        if (!this.open()) return;
        this.open.set(false);
        this.host.nativeElement.querySelector('button')?.focus();
    }
    onKey(event: KeyboardEvent): void {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        this.close();
    }
}

/** Variant A, left pane: the selected date of one profile (time, recommended times, Clear date, Done). Edits apply live. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-editor',
    imports: [AvatarComponent, ButtonComponent, FormMessageComponent, ScheduleTimeComponent, RecommendedTimesComponent],
    template: `
        <div class="head">
            <ap-avatar [username]="profile().name" [network]="profile().network" [size]="24" [showInitials]="true" [alt]="''"></ap-avatar>
            <span class="who"><span class="name">{{ profile().name }}</span><span class="when">{{ day() }}</span></span>
        </div>
        @for (e of errors(); track e) { <ap-form-message messageType="error" [message]="e"></ap-form-message> }
        <div class="field">
            <span class="label">Time</span>
            <app-schedule-time [value]="value()" [applyToAll]="true" [ariaLabel]="'Time, ' + day()" (valueChange)="valueChange.emit($event)" (applyAll)="applyAll.emit($event)"></app-schedule-time>
        </div>
        <app-recommended-times [network]="profile().network" [value]="value()" name="editor-best" (pick)="valueChange.emit($event)"></app-recommended-times>
        <div class="actions">
            <ap-button [config]="{ style: 'ghost', color: 'grey' }" symbolId="trash" symbolPosition="left" (click)="remove.emit()">Clear date</ap-button>
            <ap-button [config]="{ style: 'secondary', color: 'blue' }" (click)="done.emit()">Done</ap-button>
        </div>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .head { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .who { display: flex; flex-direction: column; min-width: 0; }
        .name { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .when { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); }
        .field { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .label { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .actions { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); }
    `],
})
export class ScheduleEditorComponent {
    profile = input.required<Profile>();
    value = input.required<number>();
    errors = input<string[]>([]);
    valueChange = output<number>();
    applyAll = output<string>();
    remove = output<void>();
    done = output<void>();
    day = computed(() => dayjs(this.value()).format('dddd, MMMM D, YYYY'));
}

/** "Add date to all profiles": a day, a time, Apply. One write; afterwards each profile holds its own date. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-add-all',
    imports: [ButtonComponent, ScheduleCalendarComponent, ScheduleTimeComponent],
    template: `
        @if (title()) { <h3 class="title">Add date to all profiles</h3> }
        <app-schedule-calendar [selected]="dayOf()" [counts]="counts()" (pick)="draft.set(at($event, hhmm(draft())))"></app-schedule-calendar>
        <div class="field">
            <span class="label">Select time</span>
            <app-schedule-time [value]="draft()" ariaLabel="Select time" (valueChange)="draft.set($event)"></app-schedule-time>
        </div>
        <div class="actions">
            <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="cancel.emit()">Cancel</ap-button>
            <ap-button [config]="{ style: 'primary', color: 'blue' }" (click)="apply.emit(draft())">Apply</ap-button>
        </div>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .title { margin: 0; font-size: var(--sys-text-style-h4-size); font-weight: var(--sys-text-style-h4-weight); line-height: var(--sys-text-style-h4-line-height); color: var(--sys-text-color-default); }
        .field { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .label { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .actions { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); }
    `],
})
export class ScheduleAddAllComponent {
    counts = input<Map<number, number>>(new Map());
    /** Shows the heading (left pane); the popover is labelled by its trigger instead. */
    title = input(false);
    apply = output<number>();
    cancel = output<void>();
    draft = signal(defaultSlot());
    dayOf = computed(() => startOfDay(this.draft()));
    readonly at = at;
    readonly hhmm = hhmm;
    private calendar = viewChild.required(ScheduleCalendarComponent);
    focus(): void { setTimeout(() => this.calendar().focus()); }
}
