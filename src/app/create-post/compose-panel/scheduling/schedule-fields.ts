// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
// The leaf blocks of the scheduling modal: day, time, one date row, header, footer.
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { CheckboxComponent } from '@agorapulse/ui-components/checkbox';
import { FormMessageComponent } from '@agorapulse/ui-components/form-message';
import { NeoDatepickerComponent } from '@agorapulse/ui-components/neo-datepicker';
import { DropdownItemSingleOneLineComponent, DropdownSearchFormComponent, SelectBaseDirective, SelectLabelSingleComponent, SelectSingleDirective } from '@agorapulse/ui-components/select';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgFooterTemplateDirective, NgHeaderTemplateDirective, NgLabelTemplateDirective, NgOptionTemplateDirective, NgSelectComponent } from '@ng-select/ng-select';
import dayjs from 'dayjs';
import { at, ERROR_DUPLICATE, ERROR_PAST, formatDay, hhmm, timeLabel } from './scheduling-rules';

const POSITIONS: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
];

const DAY = 86_400_000;
export const startOfDay = (t: number) => dayjs(t).startOf('day').valueOf();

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

/** The day of a date: a field-like button that opens the DS date picker (no past day). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-day',
    imports: [ScheduleCalendarComponent, SymbolComponent, CdkConnectedOverlay, CdkOverlayOrigin, CdkTrapFocus],
    template: `
        <button #trigger type="button" class="field" cdkOverlayOrigin #origin="cdkOverlayOrigin" [attr.aria-label]="'Change date, ' + label()" aria-haspopup="dialog" [attr.aria-expanded]="open()" (click)="open.set(true)">
            <ap-symbol symbolId="calendar" size="sm"></ap-symbol>{{ label() }}
        </button>
        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="open()" [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
            [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
            (backdropClick)="close()" (detach)="close()" (overlayKeydown)="onKey($event)">
            <div class="popover" role="dialog" aria-label="Choose a date" cdkTrapFocus>
                <app-schedule-calendar [selected]="selected()" [counts]="counts()" (pick)="pick($event)"></app-schedule-calendar>
            </div>
        </ng-template>
    `,
    styles: [`
        :host { display: inline-flex; }
        .field {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxs); height: var(--comp-input-height); padding: 0 var(--ref-spacing-xs);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-sm); background: var(--ref-color-white); cursor: pointer;
            font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-default); white-space: nowrap;
        }
        .field:hover, .field[aria-expanded="true"] { border-color: var(--ref-color-electric-blue-100); }
        .field:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 1px; }
        .popover { padding: var(--ref-spacing-sm); background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); box-shadow: var(--comp-action-dropdown-box-shadow); }
    `],
})
export class ScheduleDayComponent {
    value = input.required<number>();
    /** Posts already scheduled, by start of day: marked on the calendar. */
    counts = input<Map<number, number>>(new Map());
    valueChange = output<number>();
    readonly positions = POSITIONS;
    open = signal(false);
    label = computed(() => formatDay(this.value()));
    selected = computed(() => startOfDay(this.value()));
    private trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
    private calendar = viewChild(ScheduleCalendarComponent);

    constructor() {
        // Opening puts focus on the selected day, the calendar's one tab stop.
        effect(() => { if (this.open()) setTimeout(() => this.calendar()?.focus()); });
    }

    /** Keeps the time, changes the day. */
    pick(day: number): void {
        this.valueChange.emit(at(day, hhmm(this.value())));
        this.close();
    }
    close(): void {
        if (!this.open()) return;
        this.open.set(false);
        this.trigger().nativeElement.focus();
    }
    /** Escape closes the picker only, not the modal under it. */
    onKey(event: KeyboardEvent): void {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        this.close();
    }
}

type TimeOption = { value: string; label: string };
const STEP_OPTIONS: TimeOption[] = Array.from({ length: 96 }, (_, i) => {
    const value = `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`;
    return { value, label: timeLabel(value) };
});
/** "9:07", "9:07 pm", "21:07", "907" → "HH:mm", else null. */
export function parseTime(term: string): string | null {
    const m = term.trim().toLowerCase().match(/^(\d{1,2}):?(\d{2})?\s*(am|pm|a|p)?$/);
    if (!m) return null;
    let h = Number(m[1]);
    const min = Number(m[2] ?? 0);
    if (m[3]?.startsWith('p') && h < 12) h += 12;
    if (m[3]?.startsWith('a') && h === 12) h = 0;
    return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : null;
}

/** The time of a date: the DS select over 15-minute steps; its search accepts any time ("9:07 pm"), so no minute is lost. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-time',
    imports: [NgSelectComponent, NgHeaderTemplateDirective, NgLabelTemplateDirective, NgOptionTemplateDirective, NgFooterTemplateDirective, DropdownSearchFormComponent, SelectBaseDirective, SelectSingleDirective, SelectLabelSingleComponent, DropdownItemSingleOneLineComponent, CheckboxComponent, TooltipDirective, FormsModule],
    template: `
        <ng-select #sel apSelect apSelectSingle symbolId="clock" [items]="options()" bindLabel="label" bindValue="value" [clearable]="false" [searchable]="false"
            [ariaLabel]="ariaLabel()" appendTo="body" [keyDownFn]="onKey" [ngModel]="time()" (ngModelChange)="pick($event)" (close)="refocus()">
            <ng-template ng-header-tmp><ap-dropdown-search-form [select]="sel" [i18n]="{ searchPlaceholder: 'Type a time, like 9:07 PM', createLabel: 'Use' }" [createNewEnabled]="true" (createNew)="useTyped($event)"></ap-dropdown-search-form></ng-template>
            <ng-template ng-label-tmp let-item="item"><ap-select-label-single displayType="text" [text]="item.label"></ap-select-label-single></ng-template>
            <ng-template ng-option-tmp let-item="item" let-item$="item$"><ap-dropdown-item-single-one-line [text]="item.label" [selected]="item$.selected"></ap-dropdown-item-single-one-line></ng-template>
            @if (applyToAll()) {
                <!-- Prod's timepicker "Apply to all": the next time picked goes to every date, each keeping its day. -->
                <ng-template ng-footer-tmp>
                    <span class="apply-all" apTooltip="Apply this time to all dates in this group of posts" apTooltipPosition="right" (keydown)="onFooterKey($event)">
                        <ap-checkbox name="apply-time-to-all" [checked]="allChecked()" (change)="allChecked.set($event)">Apply to all</ap-checkbox>
                    </span>
                </ng-template>
            }
        </ng-select>
    `,
    styles: [`
        :host { display: inline-block; width: 152px; }
        .apply-all { display: block; padding: var(--ref-spacing-xxs) var(--ref-spacing-xs); }
    `],
})
export class ScheduleTimeComponent {
    value = input.required<number>();
    ariaLabel = input('Time');
    /** Shows prod's "Apply to all" checkbox under the list. */
    applyToAll = input(false);
    valueChange = output<number>();
    /** The time picked with "Apply to all" checked ("HH:mm"). */
    applyAll = output<string>();
    allChecked = signal(false);
    private select = viewChild.required(NgSelectComponent);
    time = computed(() => hhmm(this.value()));
    /** The steps, plus the current time when it sits between two steps. */
    options = computed(() => STEP_OPTIONS.some(o => o.value === this.time()) ? STEP_OPTIONS : [...STEP_OPTIONS, { value: this.time(), label: timeLabel(this.time()) }].sort((a, b) => a.value.localeCompare(b.value)));
    /** The search input lives in the closed list: give focus back to the field, not to the page. */
    refocus(): void { setTimeout(() => this.select().focus()); }
    /** "Use "9:07 pm"": any minute, not only the 15-minute steps. An unreadable time does nothing. */
    useTyped(term: string): void {
        const v = parseTime(term);
        if (!v) return;
        this.pick(v);
        this.select().close();
    }

    pick(time: string | null): void {
        if (!time) return;
        if (this.allChecked()) {
            this.allChecked.set(false);
            this.applyAll.emit(time);
        } else this.valueChange.emit(at(this.value(), time));
    }
    /** In "Apply to all": Shift+Tab goes back to the search, Escape closes the list. */
    onFooterKey(event: KeyboardEvent): void {
        if (event.key === 'Tab' && event.shiftKey) {
            event.preventDefault();
            this.panel()?.querySelector<HTMLInputElement>('ap-dropdown-search-form input')?.focus();
        } else if (event.key === 'Escape') {
            event.stopPropagation();
            this.select().close();
        }
    }
    private panel = () => document.getElementById(this.select().dropdownId);
    /** Runs before ng-select's own handling: an open list closes on Escape without the event reaching the modal. */
    readonly onKey = (event: KeyboardEvent): boolean => {
        const select = this.select();
        if (event.key === 'Escape' && select.isOpen()) event.stopPropagation();
        // Tab from the search reaches "Apply to all" instead of closing the list (ng-select closes on Tab).
        if (event.key === 'Tab' && !event.shiftKey && select.isOpen() && this.applyToAll()) {
            event.preventDefault();
            this.panel()?.querySelector<HTMLInputElement>('.apply-all input')?.focus();
            return false;
        }
        // Enter on a typed time that matches no step uses it, as "Use" does.
        if (event.key === 'Enter' && select.isOpen() && select.itemsList.filteredItems.length === 0 && parseTime(select.searchTerm)) {
            event.preventDefault();
            this.useTyped(select.searchTerm);
            return false;
        }
        return true;
    };
}

/** Header: prod's title and subtitle. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-header',
    template: `
        <h2 class="title">Select date &amp; time</h2>
        <p class="message">Choose when to publish this content on each of the selected profiles</p>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .title { margin: 0; font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .message { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
    `],
})
export class ScheduleHeaderComponent {}

/** One date: day, time, remove, and prod's inline errors under it. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-date',
    imports: [ScheduleDayComponent, ScheduleTimeComponent, IconButtonComponent, FormMessageComponent],
    template: `
        <div class="line">
            <app-schedule-day [value]="value()" [counts]="counts()" (valueChange)="valueChange.emit($event)"></app-schedule-day>
            <app-schedule-time [value]="value()" [applyToAll]="true" [ariaLabel]="'Time, ' + day()" (valueChange)="valueChange.emit($event)" (applyAll)="applyAll.emit($event)"></app-schedule-time>
            <ng-content></ng-content>
            <ap-icon-button class="remove" type="flat" color="none" symbolId="trash" [ariaLabel]="'Clear date, ' + day()" (onClick)="remove.emit()"></ap-icon-button>
        </div>
        @if (past()) { <ap-form-message messageType="error" [message]="errorPast"></ap-form-message> }
        @if (duplicate()) { <ap-form-message messageType="error" [message]="errorDuplicate"></ap-form-message> }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .line { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .remove { margin-left: auto; }
    `],
})
export class ScheduleDateComponent {
    value = input.required<number>();
    past = input(false);
    duplicate = input(false);
    counts = input<Map<number, number>>(new Map());
    valueChange = output<number>();
    applyAll = output<string>();
    remove = output<void>();
    readonly errorPast = ERROR_PAST;
    readonly errorDuplicate = ERROR_DUPLICATE;
    day = computed(() => formatDay(this.value()));
}

/** Footer: Clear all dates on the left, Cancel and Apply (disabled with the first blocker as its reason) on the right. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-footer',
    imports: [ButtonComponent, TooltipDirective],
    template: `
        <!-- Left on purpose (prod's place): destructive, held away from Apply. -->
        <ap-button class="clear" [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="trash" symbolPosition="left" [disabled]="!canClear()" (click)="clearAll.emit()">Clear all dates</ap-button>
        <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="cancel.emit()">Cancel</ap-button>
        <span [apTooltip]="blocker()" [apTooltipDisabled]="!blocker()" apTooltipPosition="top">
            <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="!!blocker()" (click)="apply.emit()">Apply</ap-button>
        </span>
    `,
    styles: [`
        :host { display: flex; justify-content: flex-end; align-items: center; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); flex: 1; }
        .clear { margin-right: auto; }
    `],
})
export class ScheduleFooterComponent {
    blocker = input('');
    canClear = input(false);
    clearAll = output<void>();
    cancel = output<void>();
    apply = output<void>();
}
