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
import { ChangeDetectionStrategy, Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgFooterTemplateDirective, NgHeaderTemplateDirective, NgLabelTemplateDirective, NgOptionTemplateDirective, NgSelectComponent } from '@ng-select/ng-select';
import dayjs from 'dayjs';
import type { Network } from '../../network-rules';
import { at, ERROR_DUPLICATE, ERROR_PAST, formatDay, hhmm, timeLabel } from './scheduling-rules';

const POSITIONS: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
];
export const NETWORK_LABEL: Record<Network, string> = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', twitter: 'X' };

/** The day of a date: a field-like button that opens the DS date picker (no past day). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-day',
    imports: [NeoDatepickerComponent, SymbolComponent, CdkConnectedOverlay, CdkOverlayOrigin, CdkTrapFocus],
    template: `
        <button #trigger type="button" class="field" cdkOverlayOrigin #origin="cdkOverlayOrigin" [attr.aria-label]="'Change date, ' + label()" aria-haspopup="dialog" [attr.aria-expanded]="open()" (click)="open.set(true)">
            <ap-symbol symbolId="calendar" size="sm"></ap-symbol>{{ label() }}
        </button>
        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="open()" [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
            [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
            (backdropClick)="close()" (detach)="close()" (overlayKeydown)="onKey($event)">
            <div class="popover" role="dialog" aria-label="Choose a date" cdkTrapFocus [cdkTrapFocusAutoCapture]="true">
                <ap-neo-date-picker mode="single" [minDate]="today" [selectedDates]="[selected()]" (datesSelected)="pick($event)"></ap-neo-date-picker>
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
        .field:hover { border-color: var(--ref-color-electric-blue-100); }
        .popover { padding: var(--ref-spacing-xs); background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); box-shadow: var(--comp-action-dropdown-box-shadow); }
    `],
})
export class ScheduleDayComponent {
    value = input.required<number>();
    valueChange = output<number>();
    readonly positions = POSITIONS;
    readonly today = dayjs().startOf('day');
    open = signal(false);
    label = computed(() => formatDay(this.value()));
    selected = computed(() => dayjs(this.value()).startOf('day'));
    private trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');

    /** Keeps the time, changes the day. */
    pick(days: dayjs.Dayjs[]): void {
        if (days.length) this.valueChange.emit(at(days[0].valueOf(), hhmm(this.value())));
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
                    <span class="apply-all" apTooltip="Apply this time to all dates in this group of posts" apTooltipPosition="right">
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
    /** Runs before ng-select's own handling: an open list closes on Escape without the event reaching the modal. */
    readonly onKey = (event: KeyboardEvent): boolean => {
        const select = this.select();
        if (event.key === 'Escape' && select.isOpen()) event.stopPropagation();
        // Enter on a typed time that matches no step uses it, as "Use" does.
        if (event.key === 'Enter' && select.isOpen() && select.itemsList.filteredItems.length === 0 && parseTime(select.searchTerm)) {
            event.preventDefault();
            this.useTyped(select.searchTerm);
            return false;
        }
        return true;
    };
}

/** Header of every scheduling modal (prod's title and subtitle). */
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
            <app-schedule-day [value]="value()" (valueChange)="valueChange.emit($event)"></app-schedule-day>
            <app-schedule-time [value]="value()" [applyToAll]="applyToAll()" [ariaLabel]="'Time, ' + day()" (valueChange)="valueChange.emit($event)" (applyAll)="applyAll.emit($event)"></app-schedule-time>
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
    applyToAll = input(false);
    valueChange = output<number>();
    applyAll = output<string>();
    remove = output<void>();
    readonly errorPast = ERROR_PAST;
    readonly errorDuplicate = ERROR_DUPLICATE;
    day = computed(() => formatDay(this.value()));
}

/** Footer of every scheduling modal: Cancel, Apply (disabled with the first blocker as its reason). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-footer',
    imports: [ButtonComponent, TooltipDirective],
    template: `
        @if (clearable()) {
            <!-- Left on purpose (prod's place): destructive, held away from Apply. -->
            <ap-button class="clear" [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="trash" symbolPosition="left" [disabled]="!canClear()" (click)="clearAll.emit()">Clear all dates</ap-button>
        }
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
    clearable = input(false);
    canClear = input(false);
    clearAll = output<void>();
    cancel = output<void>();
    apply = output<void>();
}
