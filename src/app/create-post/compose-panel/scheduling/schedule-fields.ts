// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
// The leaf blocks every scheduling direction composes. Each exists once, parameterized.
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { BadgeComponent } from '@agorapulse/ui-components/badge';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { NeoDatepickerComponent } from '@agorapulse/ui-components/neo-datepicker';
import { DropdownItemSingleOneLineComponent, DropdownSearchFormComponent, SelectBaseDirective, SelectLabelSingleComponent, SelectSingleDirective } from '@agorapulse/ui-components/select';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgHeaderTemplateDirective, NgLabelTemplateDirective, NgOptionTemplateDirective, NgSelectComponent } from '@ng-select/ng-select';
import dayjs from 'dayjs';
import type { Profile } from '../../compose-state';
import type { Network } from '../../network-rules';
import { at, BEST_TIMES, BLOCKER_DUPLICATE, BLOCKER_MISSING, BLOCKER_PAST, ERROR_DUPLICATE, ERROR_PAST, formatDay, hhmm, Issue, TIME_IN_PAST, timeLabel, zoneOf } from './scheduling-rules';

const POSITIONS: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
];
const NETWORK_LABEL: Record<Network, string> = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', twitter: 'X' };

/** A profile: avatar, name, and its time zone label. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-profile',
    imports: [AvatarComponent],
    template: `
        <ap-avatar [username]="profile().name" [network]="profile().network" [size]="size()"></ap-avatar>
        <span class="label">
            <span class="name">{{ profile().name }}</span>
            @if (showZone()) { <span class="zone">{{ zone() }}</span> }
        </span>
    `,
    styles: [`
        :host { display: flex; align-items: center; gap: var(--ref-spacing-xs); min-width: 0; }
        .label { display: flex; flex-direction: column; min-width: 0; }
        .name { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .zone { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
    `],
})
export class ScheduleProfileComponent {
    profile = input.required<Profile>();
    size = input<24 | 32>(32);
    showZone = input(true);
    zone = computed(() => zoneOf(this.profile()));
}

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
    imports: [NgSelectComponent, NgHeaderTemplateDirective, NgLabelTemplateDirective, NgOptionTemplateDirective, DropdownSearchFormComponent, SelectBaseDirective, SelectSingleDirective, SelectLabelSingleComponent, DropdownItemSingleOneLineComponent, FormsModule],
    template: `
        <ng-select #sel apSelect apSelectSingle symbolId="clock" [items]="options()" bindLabel="label" bindValue="value" [clearable]="false" [searchable]="false"
            [ariaLabel]="ariaLabel()" appendTo="body" [keyDownFn]="onKey" [ngModel]="time()" (ngModelChange)="pick($event)" (close)="refocus()">
            <ng-template ng-header-tmp><ap-dropdown-search-form [select]="sel" searchPlaceholder="Type a time, like 9:07 PM" [createNewEnabled]="true" createText="Use" (createNew)="useTyped($event)"></ap-dropdown-search-form></ng-template>
            <ng-template ng-label-tmp let-item="item"><ap-select-label-single [label]="item.label"></ap-select-label-single></ng-template>
            <ng-template ng-option-tmp let-item="item" let-item$="item$"><ap-dropdown-item-single-one-line [text]="item.label" [selected]="item$.selected"></ap-dropdown-item-single-one-line></ng-template>
        </ng-select>
    `,
    styles: [`:host { display: inline-block; width: 152px; }`],
})
export class ScheduleTimeComponent {
    value = input.required<number>();
    ariaLabel = input('Time');
    valueChange = output<number>();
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
        if (time) this.valueChange.emit(at(this.value(), time));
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

/** Three recommended times for a network on a day; the first is the most active, past ones are off. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-best-times',
    imports: [BadgeComponent, TooltipDirective],
    template: `
        @if (showNetwork()) { <span class="network">{{ networkLabel() }}</span> }
        @for (slot of slots(); track slot; let first = $first) {
            @let past = at(day(), slot) < now();
            <span [apTooltip]="timeInPast" [apTooltipDisabled]="!past" apTooltipPosition="top">
                <button type="button" class="slot" [class.selected]="selected() === slot" [attr.aria-pressed]="selected() === slot" [disabled]="past" (click)="pick.emit(slot)">
                    {{ label(slot) }}
                    @if (first) { <ap-badge color="blue">Most active hour</ap-badge> }
                </button>
            </span>
        }
    `,
    styles: [`
        :host { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ref-spacing-xxs); }
        .network { min-width: 72px; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .slot {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxs); height: 32px; padding: 0 var(--ref-spacing-xs);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-sm); background: var(--ref-color-white); cursor: pointer;
            font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-default);
        }
        .slot:hover:not(:disabled), .slot.selected { border-color: var(--ref-color-electric-blue-100); }
        .slot:disabled { cursor: not-allowed; color: var(--ref-color-grey-60); }
    `],
})
export class ScheduleBestTimesComponent {
    network = input.required<Network>();
    /** Any time on the day the recommendations are for. */
    day = input.required<number>();
    /** "HH:mm" of the current time, to mark the matching slot. */
    selected = input('');
    showNetwork = input(false);
    now = input(Date.now());
    pick = output<string>();
    readonly timeInPast = TIME_IN_PAST;
    readonly at = at;
    readonly label = timeLabel;
    slots = computed(() => BEST_TIMES[this.network()]);
    networkLabel = computed(() => NETWORK_LABEL[this.network()]);
}

/** "Recommended times" for a date: one row of three per network, the network named when there are several. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-recommended',
    imports: [ScheduleBestTimesComponent],
    template: `
        <span class="caption">Recommended times</span>
        @for (n of networks(); track n) {
            <app-schedule-best-times [network]="n" [day]="value()" [selected]="time()" [showNetwork]="networks().length > 1" [now]="now()" (pick)="valueChange.emit(at(value(), $event))"></app-schedule-best-times>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        :host:empty { display: none; }
        .caption { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
    `],
    host: { role: 'group', 'aria-label': 'Recommended times' },
})
export class ScheduleRecommendedComponent {
    networks = input.required<Network[]>();
    /** The date the recommendations are for; picking one keeps its day. */
    value = input.required<number>();
    now = input(Date.now());
    valueChange = output<number>();
    readonly at = at;
    time = computed(() => hhmm(this.value()));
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
    imports: [ScheduleDayComponent, ScheduleTimeComponent, IconButtonComponent, InfoboxComponent],
    template: `
        <div class="line">
            <app-schedule-day [value]="value()" (valueChange)="valueChange.emit($event)"></app-schedule-day>
            <app-schedule-time [value]="value()" [ariaLabel]="'Time, ' + day()" (valueChange)="valueChange.emit($event)"></app-schedule-time>
            <ng-content></ng-content>
            <ap-icon-button class="remove" type="flat" color="none" symbolId="trash" ariaLabel="Clear date" (onClick)="remove.emit()"></ap-icon-button>
        </div>
        @if (past()) { <ap-infobox type="error">{{ errorPast }}</ap-infobox> }
        @if (duplicate()) { <ap-infobox type="error">{{ errorDuplicate }}</ap-infobox> }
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
    valueChange = output<number>();
    remove = output<void>();
    readonly errorPast = ERROR_PAST;
    readonly errorDuplicate = ERROR_DUPLICATE;
    day = computed(() => formatDay(this.value()));
}

const ISSUE_LABEL: Record<Issue['kind'], string> = { missing: BLOCKER_MISSING, past: BLOCKER_PAST, duplicate: BLOCKER_DUPLICATE };

/** What blocks Apply, at a glance: one line per kind with its profiles; a profile jumps to its inline message.
 * Additive only: interaction-patterns §6 keeps the errors under their field. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-issues',
    imports: [AvatarComponent, SymbolComponent, TooltipDirective],
    template: `
        @for (kind of kinds(); track kind) {
            <div class="issue">
                <ap-symbol symbolId="warning" size="sm" color="red"></ap-symbol>
                <span class="text">{{ issueLabel[kind] }}</span>
                <span class="who">
                    @for (p of profilesOf(kind); track p.id) {
                        <button type="button" class="jump" [attr.aria-label]="'Go to ' + p.name" [apTooltip]="p.name" apTooltipPosition="top" (click)="jump.emit(p.id)">
                            <ap-avatar [username]="p.name" [network]="p.network" [size]="24"></ap-avatar>
                        </button>
                    }
                </span>
            </div>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        :host:empty { display: none; }
        .issue { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .text { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); }
        .who { display: flex; gap: var(--ref-spacing-xxxs); margin-left: auto; }
        .jump { display: inline-flex; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
    `],
})
export class ScheduleIssuesComponent {
    issues = input.required<Issue[]>();
    profiles = input.required<Profile[]>();
    jump = output<string>();
    readonly issueLabel = ISSUE_LABEL;
    /** Prod's blocker order. */
    kinds = computed(() => (['missing', 'past', 'duplicate'] as const).filter(k => this.issues().some(i => i.kind === k)));
    profilesOf = (kind: Issue['kind']) => this.profiles().filter(p => this.issues().some(i => i.kind === kind && i.profileId === p.id));
}

/** Footer of every scheduling modal: Cancel, Apply (disabled with the first blocker as its reason). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-footer',
    imports: [ButtonComponent, TooltipDirective],
    template: `
        <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="cancel.emit()">Cancel</ap-button>
        <span [apTooltip]="blocker()" [apTooltipDisabled]="!blocker()" apTooltipPosition="top">
            <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="!!blocker()" (click)="apply.emit()">Apply</ap-button>
        </span>
    `,
    styles: [`:host { display: flex; justify-content: flex-end; align-items: center; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }`],
})
export class ScheduleFooterComponent {
    blocker = input('');
    cancel = output<void>();
    apply = output<void>();
}

/** Above the dates: what the times mean (no conversion happens), then Clear all dates. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-toolbar',
    imports: [ButtonComponent],
    template: `
        <ng-content></ng-content>
        <span class="caption">Times are each profile's local time</span>
        <ap-button class="end" [config]="{ style: 'ghost', color: 'grey' }" symbolId="trash" symbolPosition="left" [disabled]="!canClear()" (click)="clear.emit()">Clear all dates</ap-button>
    `,
    styles: [`
        :host { display: flex; align-items: center; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xxs) var(--ref-spacing-sm); }
        .caption { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .end { margin-left: auto; }
    `],
})
export class ScheduleToolbarComponent {
    canClear = input(false);
    clear = output<void>();
}
