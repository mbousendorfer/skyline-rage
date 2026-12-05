// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { BadgeComponent } from '@agorapulse/ui-components/badge';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { InputDirective } from '@agorapulse/ui-components/input';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { NeoDatepickerComponent } from '@agorapulse/ui-components/neo-datepicker';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import dayjs from 'dayjs';
import type { Profile } from '../compose-state';
import type { Network } from '../network-rules';

export type ScheduleDates = Record<string, number[]>;

/** Mocked profile time zones. ponytail: a label only, dates are not converted; real zones come with the profile API. */
const TIMEZONES: Record<Network, string> = {
    facebook: '(GMT+01:00) Paris',
    instagram: '(GMT+01:00) Paris',
    linkedin: '(GMT-05:00) New York',
    twitter: '(GMT+00:00) London',
};
/** Mocked best times to publish, three slots per network (prod: report API), the first one the most active. */
const BEST_TIMES: Record<Network, string[]> = {
    facebook: ['13:00', '09:00', '18:00'],
    instagram: ['19:00', '12:00', '08:00'],
    linkedin: ['09:00', '12:00', '17:00'],
    twitter: ['12:00', '08:00', '20:00'],
};
const TWITTER_ONE_DATE = 'The use of any form of automation to post identical or substantially similar content is not permitted by X (Twitter) Terms of Service.';

export const formatDay = (t: number) => dayjs(t).format('MMM D, YYYY');
export const formatTime = (t: number) => dayjs(t).format('h:mm A');
const hhmm = (t: number) => dayjs(t).format('HH:mm');
const at = (day: number, time: string) => { const [h, m] = time.split(':').map(Number); return dayjs(day).hour(h).minute(m).second(0).millisecond(0).valueOf(); };
/** Prod's defaultSlotOf: two hours from now, on the hour. */
const defaultSlot = () => dayjs().add(2, 'hour').minute(0).second(0).millisecond(0);

/** The open date popover: add to all profiles, add to one, or change the day of one date. */
type Editor = { mode: 'all' | 'add' | 'edit'; profileId?: string; index?: number; origin: HTMLElement };

/** Prod's scheduling-modal (« Select date & time »): one row per selected profile, several dates each, best times. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-modal',
    imports: [ModalComponent, AvatarComponent, BadgeComponent, ButtonComponent, IconButtonComponent, InfoboxComponent, InputDirective, NeoDatepickerComponent, TooltipDirective, SymbolComponent, CdkConnectedOverlay, CdkTrapFocus],
    template: `
        <ng-template #headerTemplate>
            <div class="titles">
                <h2 class="title">Select date &amp; time</h2>
                <p class="message">Choose when to publish this content on each of the selected profiles</p>
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            <div class="body">
                <div class="sticky">
                    <span class="count">Selected Profiles ({{ data.profiles.length }})</span>
                    <ap-button [config]="{ style: 'primary', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" (click)="openEditor($event, 'all')">Add date to all profiles</ap-button>
                </div>

                @for (p of data.profiles; track p.id) {
                    @let list = dates()[p.id];
                    @let xBlocked = p.network === 'twitter' && list.length >= 1;
                    <section class="profile" [attr.aria-label]="p.name">
                        <div class="profile-head">
                            <ap-avatar [username]="p.name" [network]="p.network" [size]="32"></ap-avatar>
                            <div class="profile-label">
                                <span class="name">{{ p.name }}</span>
                                <span class="zone">{{ zone(p) }}</span>
                            </div>
                            @if (list.length === 0) {
                                <ap-button class="end" [config]="{ style: 'secondary', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" (click)="openEditor($event, 'add', p.id)">Add date</ap-button>
                            }
                        </div>

                        @for (t of list; track $index; let i = $index) {
                            <div class="date">
                                <div class="date-line">
                                    <button type="button" class="day" [attr.aria-label]="'Change date, ' + day(t)" (click)="openEditor($event, 'edit', p.id, i)">
                                        <ap-symbol symbolId="calendar" size="sm"></ap-symbol>{{ day(t) }}
                                    </button>
                                    <input apInput type="time" class="time" [attr.aria-label]="'Time, ' + day(t)" [value]="hhmm(t)" (change)="setTime(p.id, i, $any($event.target).value)" />
                                    <ap-icon-button type="flat" color="none" symbolId="trash" ariaLabel="Clear date" (onClick)="remove(p.id, i)"></ap-icon-button>
                                </div>
                                @if (t < now()) {
                                    <ap-infobox type="error">This post cannot be published because its publication date has passed</ap-infobox>
                                }
                                @if (isDuplicate(list, i)) {
                                    <ap-infobox type="error">This post is already scheduled at this date &amp; time, choose a different one</ap-infobox>
                                }
                                @if (recommendedOpen() === p.id + i) {
                                    <div class="slots" role="group" [attr.aria-label]="'Recommended times, ' + day(t)">
                                        @for (slot of bestTimes(p); track slot; let first = $first) {
                                            @let past = at(t, slot) < now();
                                            <span [apTooltip]="'This time is in the past'" [apTooltipDisabled]="!past" apTooltipPosition="top">
                                                <button type="button" class="slot" [class.selected]="hhmm(t) === slot" [disabled]="past" (click)="setTime(p.id, i, slot)">
                                                    {{ label(slot) }}
                                                    @if (first) { <ap-badge color="blue">Most active hour</ap-badge> }
                                                </button>
                                            </span>
                                        }
                                    </div>
                                } @else {
                                    <button type="button" class="link" (click)="recommendedOpen.set(p.id + i)">Show recommended times</button>
                                }
                            </div>
                        }

                        @if (list.length > 0) {
                            <span class="hug" [apTooltip]="twitterOneDate" [apTooltipDisabled]="!xBlocked" apTooltipPosition="top">
                                <button type="button" class="link" [disabled]="xBlocked" (click)="openEditor($event, 'add', p.id)">
                                    <ap-symbol symbolId="calendar--plus" size="sm"></ap-symbol>Add another date
                                </button>
                            </span>
                        }
                    </section>
                }
            </div>
        </ng-template>

        <ng-template #footerTemplate>
            <div class="footer">
                <!-- Prod puts Clear all dates on the left: a stated exception to the right-grouped footer. -->
                <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="trash" symbolPosition="left" [disabled]="total() === 0" (click)="clearAll()">Clear all dates</ap-button>
                <span class="right">
                    <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="ref.close()">Cancel</ap-button>
                    <span [apTooltip]="applyBlocker()" [apTooltipDisabled]="!applyBlocker()" apTooltipPosition="top">
                        <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="!!applyBlocker()" (click)="ref.close(dates())">Apply</ap-button>
                    </span>
                </span>
            </div>
        </ng-template>

        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>

        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="editor()?.origin ?? fallbackOrigin" [cdkConnectedOverlayOpen]="!!editor()"
            [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
            [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
            (backdropClick)="closeEditor()" (detach)="closeEditor()" (overlayKeydown)="onEditorKey($event)">
            <div class="popover" role="dialog" aria-label="Choose a date" cdkTrapFocus [cdkTrapFocusAutoCapture]="true">
                <ap-neo-date-picker mode="single" [minDate]="today" [selectedDates]="pickedDay() ? [pickedDay()!] : []" (datesSelected)="pickedDay.set($event.length ? $event[0] : null)"></ap-neo-date-picker>
                @if (editor()?.mode !== 'edit') {
                    <label class="field-label" for="schedTime">Select time</label>
                    <input apInput id="schedTime" type="time" [value]="pickedTime()" (change)="pickedTime.set($any($event.target).value)" />
                }
                <ap-button class="hug" [config]="{ style: 'primary', color: 'blue' }" [disabled]="!pickedDay() || !pickedTime()" (click)="applyEditor()">Apply</ap-button>
            </div>
        </ng-template>
    `,
    styles: [`
        .titles { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .title { margin: 0; font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .message { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .body { display: flex; flex-direction: column; width: 560px; max-height: 60vh; overflow-y: auto; }
        .sticky {
            position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xs) var(--ref-spacing-sm); background: var(--ref-color-grey-05); border-bottom: 1px solid var(--ref-color-grey-20);
        }
        .count { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .profile { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-sm); }
        .profile + .profile { border-top: 1px solid var(--ref-color-grey-20); }
        .profile-head { display: flex; align-items: center; gap: var(--ref-spacing-xs); }
        .profile-label { display: flex; flex-direction: column; min-width: 0; }
        .name { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .zone { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .end { margin-left: auto; }
        .date { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); padding-left: var(--ref-spacing-xl); }
        .date-line { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .day {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxs); height: 36px; padding: 0 var(--ref-spacing-xs);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-sm); background: var(--ref-color-white); cursor: pointer;
            font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-default);
        }
        .day:hover { border-color: var(--ref-color-electric-blue-100); }
        .time { width: 128px; }
        .link {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); align-self: flex-start; padding: 0; border: none; background: none; cursor: pointer;
            font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--ref-color-electric-blue-100);
        }
        .link:disabled { cursor: not-allowed; color: var(--sys-text-color-light); }
        .hug { align-self: flex-start; }
        .slots { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); }
        .slot {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxs); height: 32px; padding: 0 var(--ref-spacing-xs);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-sm); background: var(--ref-color-white); cursor: pointer;
            font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-default);
        }
        .slot:hover:not(:disabled), .slot.selected { border-color: var(--ref-color-electric-blue-100); }
        .slot:disabled { cursor: not-allowed; opacity: 0.5; }
        .footer { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        .right { display: flex; gap: var(--ref-spacing-xxs); }
        .popover {
            display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-sm);
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
            box-shadow: var(--comp-action-dropdown-box-shadow);
        }
        .field-label { font-size: var(--comp-forms-label-size); font-weight: var(--comp-forms-label-font-weight); line-height: var(--comp-forms-label-line-height); font-family: var(--comp-forms-label-font-family); color: var(--sys-text-color-default); }
    `],
})
export class SchedulingModalComponent {
    readonly ref = inject<MatDialogRef<SchedulingModalComponent, ScheduleDates>>(MatDialogRef);
    readonly data = inject<{ profiles: Profile[]; dates: ScheduleDates }>(MAT_DIALOG_DATA);

    readonly twitterOneDate = TWITTER_ONE_DATE;
    readonly today = dayjs().startOf('day');
    readonly positions: ConnectedPosition[] = [
        { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
        { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
    ];
    readonly fallbackOrigin = document.body;
    readonly day = formatDay;
    readonly hhmm = hhmm;
    readonly at = at;

    dates = signal<ScheduleDates>(Object.fromEntries(this.data.profiles.map(p => [p.id, [...(this.data.dates[p.id] ?? [])]])));
    editor = signal<Editor | null>(null);
    pickedDay = signal<dayjs.Dayjs | null>(null);
    pickedTime = signal('');
    recommendedOpen = signal<string | null>(null);
    /** Bumped on each edit so past checks read a fresh clock. */
    now = signal(Date.now());

    total = computed(() => Object.values(this.dates()).reduce((n, d) => n + d.length, 0));

    /** Prod's validateDisabledTooltip, in prod's order. Proto exception: no date at all applies too, to clear scheduling. */
    applyBlocker = computed(() => {
        const lists = Object.values(this.dates());
        if (this.total() > 0 && lists.some(d => d.length === 0)) return 'You need to select at least one date for each account';
        if (lists.some(d => d.some(t => t < this.now()))) return "You can't select past date";
        if (lists.some(d => d.some((_, i) => this.isDuplicate(d, i)))) return "You can't select the same time for the same post.";
        return '';
    });

    zone = (p: Profile) => TIMEZONES[p.network];
    bestTimes = (p: Profile) => BEST_TIMES[p.network];
    label = (slot: string) => dayjs(`2000-01-01T${slot}`).format('h:mm A');

    isDuplicate(list: number[], i: number): boolean {
        return list.indexOf(list[i]) !== i;
    }

    openEditor(event: Event, mode: Editor['mode'], profileId?: string, index?: number): void {
        const origin = (event.currentTarget ?? event.target) as HTMLElement;
        const current = profileId !== undefined && index !== undefined ? this.dates()[profileId][index] : null;
        const slot = defaultSlot();
        this.pickedDay.set(current ? dayjs(current).startOf('day') : slot.startOf('day'));
        this.pickedTime.set(current ? hhmm(current) : slot.format('HH:mm'));
        this.editor.set({ mode, profileId, index, origin });
    }

    closeEditor(): void {
        const e = this.editor();
        if (!e) return;
        this.editor.set(null);
        e.origin.focus();
    }

    /** Escape closes the popover only, not the modal under it. */
    onEditorKey(event: KeyboardEvent): void {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        this.closeEditor();
    }

    applyEditor(): void {
        const e = this.editor();
        const d = this.pickedDay();
        if (!e || !d) return;
        if (e.mode === 'edit') {
            const old = this.dates()[e.profileId!][e.index!];
            this.update(e.profileId!, list => list.map((t, i) => i === e.index ? at(d.valueOf(), hhmm(old)) : t));
        } else {
            const t = at(d.valueOf(), this.pickedTime());
            const targets = e.mode === 'all' ? this.data.profiles : this.data.profiles.filter(p => p.id === e.profileId);
            // Prod's onAddOneDate: an X profile never gets a second date.
            for (const p of targets) {
                if (p.network === 'twitter' && (this.dates()[p.id]?.length ?? 0) >= 1) continue;
                this.update(p.id, list => [...list, t]);
            }
        }
        this.closeEditor();
    }

    setTime(profileId: string, index: number, time: string): void {
        if (!time) return;
        this.update(profileId, list => list.map((t, i) => i === index ? at(t, time) : t));
    }

    remove(profileId: string, index: number): void {
        this.recommendedOpen.set(null);
        this.update(profileId, list => list.filter((_, i) => i !== index));
    }

    clearAll(): void {
        this.recommendedOpen.set(null);
        this.dates.set(Object.fromEntries(this.data.profiles.map(p => [p.id, []])));
    }

    private update(profileId: string, fn: (list: number[]) => number[]): void {
        this.now.set(Date.now());
        this.dates.update(all => ({ ...all, [profileId]: fn(all[profileId] ?? []).sort((a, b) => a - b) }));
    }
}
