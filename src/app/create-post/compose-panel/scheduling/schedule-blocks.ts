// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
// The blocks of the profile-rows scheduling modal, each built once: profile row, day posts, recommended times and
// their trigger, add-to-all form.
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { BadgeComponent } from '@agorapulse/ui-components/badge';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { FormMessageComponent } from '@agorapulse/ui-components/form-message';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { RadioComponent } from '@agorapulse/ui-components/radio';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, OnInit, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import dayjs from 'dayjs';
import type { Profile } from '../../compose-state';
import type { Network } from '../../network-rules';
import { ScheduleCalendarComponent, ScheduleTimeComponent, startOfDay } from './schedule-fields';
import type { ScheduledPost } from './scheduled-posts';
import { at, defaultSlot, formatTime, hhmm, nextDate, recommendedSlots, TIME_IN_PAST, timeLabel, TWITTER_ONE_DATE, zoneOf } from './scheduling-rules';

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
        :host { display: flex; align-items: flex-start; gap: var(--ref-spacing-md); padding: var(--ref-spacing-sm) 0; box-sizing: border-box; border-bottom: 1px solid var(--ref-color-grey-20); }
        .who { display: flex; align-items: center; gap: var(--ref-spacing-xs); width: 208px; flex: none; min-height: 36px; }
        .text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .name { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .zone { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); white-space: nowrap; }
        .dates { flex: 1; min-width: 0; min-height: 36px; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ref-spacing-xs) var(--ref-spacing-xxs); }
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

/** Under the calendar: the posts already scheduled on the selected day, with prod's empty states. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-day-posts',
    imports: [AvatarComponent, ButtonComponent],
    template: `
        @if (day() === null) {
            <p class="empty">View your already scheduled posts by selecting a date above</p>
        } @else {
            <h3 class="title">@if (isToday()) { Today } @else { {{ dayName() }} @if (otherYear()) { <span class="year">{{ year() }}</span> } }</h3>
            <p class="count">{{ posts().length ? posts().length + ' posts already scheduled' : 'No scheduled posts yet' }}</p>
            <!-- The calendar is a lookup: picking a day only previews it. This is its way into scheduling. -->
            @if (canSchedule() && !isPast()) {
                <ap-button class="schedule" [config]="{ style: 'stroked', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" (click)="schedule.emit()">Schedule on this day</ap-button>
            }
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
        .schedule { align-self: flex-start; }
        .posts { list-style: none; padding: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); flex: 1; min-height: 120px; overflow-y: auto; }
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
    /** Some profile can still take a date. */
    canSchedule = input(true);
    schedule = output<void>();
    isToday = computed(() => this.day() === startOfDay(Date.now()));
    /** Today after its last slot: nothing left to schedule on it. */
    isPast = computed(() => startOfDay(nextDate([], Date.now(), this.day())) !== this.day());
    dayName = computed(() => dayjs(this.day()!).format('dddd, MMMM D'));
    year = computed(() => dayjs(this.day()!).format('YYYY'));
    otherYear = computed(() => dayjs(this.day()!).year() !== dayjs().year());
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
        .help:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; border-radius: var(--ref-border-radius-sm); }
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

/** The recommended times of one date, behind an icon button, in one floating panel. */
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

/** "Add date to all profiles": a day, a time, Apply. One write; afterwards each profile holds its own date. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-schedule-add-all',
    imports: [ButtonComponent, ScheduleCalendarComponent, ScheduleTimeComponent],
    template: `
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
        .field { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .label { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .actions { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); }
    `],
})
export class ScheduleAddAllComponent implements OnInit {
    counts = input<Map<number, number>>(new Map());
    /** The day picked on the left calendar, if any: the form starts on it. */
    day = input<number | null>(null);
    apply = output<number>();
    cancel = output<void>();
    draft = signal(defaultSlot());
    ngOnInit(): void { this.draft.set(nextDate([], Date.now(), this.day())); }
    dayOf = computed(() => startOfDay(this.draft()));
    readonly at = at;
    readonly hhmm = hhmm;
    private calendar = viewChild.required(ScheduleCalendarComponent);
    focus(): void { setTimeout(() => this.calendar().focus()); }
}
