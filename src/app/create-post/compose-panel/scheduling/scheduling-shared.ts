// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { AvatarGroupComponent } from '@agorapulse/ui-components/avatar-group';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ScheduleBestTimesComponent, ScheduleDateComponent, ScheduleFooterComponent, ScheduleIssuesComponent, ScheduleProfileComponent, ScheduleToolbarComponent } from './schedule-fields';
import {
    applyBlocker, cityOf, defaultSlot, deriveShared, hhmm, isDuplicate, isFull, issuesOf, ScheduleDates, SchedulingData, sharedFor, sortDates, TWITTER_ONE_DATE, zoneOf, at,
} from './scheduling-rules';

/** A new date: prod's default slot, or the day after the latest one when that slot is taken. */
const nextDate = (list: number[]) => {
    const slot = defaultSlot();
    return list.includes(slot) ? at(Math.max(...list) + 86_400_000, hhmm(Math.max(...list))) : slot;
};

/** Direction A: one shared schedule for every profile, then exceptions per profile (the composer's base / customize). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-shared',
    imports: [ModalComponent, AvatarGroupComponent, ButtonComponent, ActionDropdownComponent, ActionDropdownTriggerDirective, TooltipDirective, SymbolComponent,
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
                <app-schedule-toolbar [canClear]="total() > 0" (clear)="clearAll()"></app-schedule-toolbar>

                <section class="shared" id="sched-shared" aria-labelledby="sharedTitle">
                    <div class="head">
                        <div class="head-text">
                            <h3 class="section-title" id="sharedTitle">{{ custom().length ? 'Other profiles' : 'All profiles' }} ({{ followers().length }})</h3>
                            @if (followers().length) { <span class="caption">{{ zones() }}</span> }
                        </div>
                        <ap-avatar-group [avatars]="followerAvatars()" [size]="24" [maxAvatars]="6" [showAvatarDescriptionTooltip]="true"></ap-avatar-group>
                    </div>

                    @for (t of shared(); track $index; let i = $index) {
                        <div class="date" (focusin)="active.set('shared:' + i)">
                            <app-schedule-date [value]="t" [past]="t < now()" [duplicate]="dup(shared(), i)" (valueChange)="setShared(i, $event)" (remove)="removeShared(i)"></app-schedule-date>
                            @if (active() === 'shared:' + i || shared().length === 1) {
                                <div class="recommended" role="group" aria-label="Recommended times">
                                    <span class="caption">Recommended times</span>
                                    @for (n of followerNetworks(); track n) {
                                        <app-schedule-best-times [network]="n" [day]="t" [selected]="hhmm(t)" [showNetwork]="followerNetworks().length > 1" [now]="now()" (pick)="setShared(i, at(t, $event))"></app-schedule-best-times>
                                    }
                                </div>
                            }
                        </div>
                    }
                    @if (xFirstOnly()) {
                        <p class="note">
                            <span>{{ xFirstOnly()!.name }} publishes on the first date only</span>
                            <ap-symbol symbolId="information-circle" size="sm" [apTooltip]="twitterOneDate" apTooltipPosition="top" tabindex="0" aria-label="Why"></ap-symbol>
                        </p>
                    }
                    @if (shared().length === 0) {
                        <p class="empty">No date yet</p>
                        <ap-button class="hug" [config]="{ style: 'secondary', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" (click)="addShared()">Add date</ap-button>
                    } @else {
                        <ap-button class="hug" [config]="{ style: 'ghost', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" (click)="addShared()">Add another date</ap-button>
                    }
                </section>

                <section class="custom" aria-labelledby="customTitle">
                    @if (custom().length) {
                        <h3 class="section-title" id="customTitle">Customized profiles ({{ custom().length }})</h3>
                    }
                    @for (p of customProfiles(); track p.id) {
                        @let list = customDates()[p.id];
                        <div class="profile" [id]="'sched-' + p.id">
                            <div class="profile-head">
                                <app-schedule-profile [profile]="p"></app-schedule-profile>
                                <ap-button class="end" [config]="{ style: 'ghost', color: 'blue' }" (click)="reset(p.id)">Use the same dates</ap-button>
                            </div>
                            @for (t of list; track $index; let i = $index) {
                                <div class="date indent" (focusin)="active.set(p.id + ':' + i)">
                                    <app-schedule-date [value]="t" [past]="t < now()" [duplicate]="dup(list, i)" (valueChange)="setCustom(p.id, i, $event)" (remove)="removeCustom(p.id, i)"></app-schedule-date>
                                    @if (active() === p.id + ':' + i) {
                                        <div class="recommended" role="group" aria-label="Recommended times">
                                            <span class="caption">Recommended times</span>
                                            <app-schedule-best-times [network]="p.network" [day]="t" [selected]="hhmm(t)" [now]="now()" (pick)="setCustom(p.id, i, at(t, $event))"></app-schedule-best-times>
                                        </div>
                                    }
                                </div>
                            }
                            <span class="hug indent" [apTooltip]="twitterOneDate" [apTooltipDisabled]="!isFull(p, list)" apTooltipPosition="top">
                                <ap-button [config]="{ style: 'ghost', color: 'blue' }" symbolId="calendar--plus" symbolPosition="left" [disabled]="isFull(p, list)" (click)="addCustom(p.id)">
                                    {{ list.length ? 'Add another date' : 'Add date' }}
                                </ap-button>
                            </span>
                        </div>
                    }
                    @if (followers().length) {
                        <ap-button class="hug" [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="customizeMenu">Set different dates for a profile</ap-button>
                        <ap-action-dropdown #customizeMenu [items]="customizeItems()" (itemClick)="customize($event.name!)"></ap-action-dropdown>
                    }
                </section>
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
        .body { display: flex; flex-direction: column; width: 640px; max-height: calc(100vh - 260px); overflow-y: auto; }
        .issues { padding: var(--ref-spacing-xs) var(--ref-spacing-sm); background: var(--ref-color-grey-05); border-bottom: 1px solid var(--ref-color-grey-20); }
        section { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm) var(--ref-spacing-sm); }
        .custom { border-top: 1px solid var(--ref-color-grey-20); }
        .custom:not(:has(*)) { display: none; }
        .head { display: flex; align-items: center; gap: var(--ref-spacing-xs); }
        .head-text { display: flex; flex-direction: column; margin-right: auto; }
        .section-title { margin: 0; font-size: var(--sys-text-style-h4-size); font-weight: var(--sys-text-style-h4-weight); line-height: var(--sys-text-style-h4-line-height); color: var(--sys-text-color-default); }
        .caption { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .date { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .recommended { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .note { display: flex; align-items: center; gap: var(--ref-spacing-xxs); margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .empty { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .hug { align-self: flex-start; }
        .profile { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .profile + .profile { padding-top: var(--ref-spacing-xs); border-top: 1px solid var(--ref-color-grey-20); }
        .profile-head { display: flex; align-items: center; gap: var(--ref-spacing-xs); }
        .end { margin-left: auto; }
        .indent { padding-left: var(--ref-spacing-xl); }
    `],
})
export class SchedulingSharedComponent {
    readonly ref = inject<MatDialogRef<SchedulingSharedComponent, ScheduleDates>>(MatDialogRef);
    readonly data = inject<SchedulingData>(MAT_DIALOG_DATA);
    private readonly host = inject(ElementRef<HTMLElement>);
    readonly twitterOneDate = TWITTER_ONE_DATE;
    readonly hhmm = hhmm;
    readonly at = at;
    readonly isFull = isFull;
    readonly dup = isDuplicate;

    private readonly initial = deriveShared(this.data.profiles, this.data.dates);
    shared = signal<number[]>(this.initial.shared);
    custom = signal<string[]>(this.initial.custom);
    customDates = signal<ScheduleDates>(Object.fromEntries(this.initial.custom.map(id => [id, sortDates(this.data.dates[id] ?? [])])));
    /** The date whose recommended times show: 'shared:i' or 'profileId:i'. */
    active = signal('shared:0');
    now = signal(Date.now());

    followers = computed(() => this.data.profiles.filter(p => !this.custom().includes(p.id)));
    customProfiles = computed(() => this.data.profiles.filter(p => this.custom().includes(p.id)));
    followerAvatars = computed(() => this.followers().map(p => ({ username: p.name, network: p.network, caption: cityOf(zoneOf(p)) })));
    followerNetworks = computed(() => [...new Set(this.followers().map(p => p.network))]);
    /** "Paris (6), London (1) and New York (3)": the zones once each, so one time reads as each profile's local time. */
    zones = computed(() => {
        const counts = new Map<string, number>();
        for (const p of this.followers()) counts.set(cityOf(zoneOf(p)), (counts.get(cityOf(zoneOf(p))) ?? 0) + 1);
        const parts = [...counts].map(([city, n]) => `${city} (${n})`);
        return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
    });
    xFirstOnly = computed(() => this.shared().length > 1 ? this.followers().find(p => p.network === 'twitter') : undefined);
    customizeItems = computed<ActionDropdownItem[]>(() => this.followers().map(p => ({ name: p.id, label: p.name })));

    /** Back to the contract: followers publish the shared dates, customized profiles their own. */
    dates = computed<ScheduleDates>(() => Object.fromEntries(this.data.profiles.map(p =>
        [p.id, this.custom().includes(p.id) ? this.customDates()[p.id] ?? [] : sharedFor(p, this.shared())])));
    total = computed(() => Object.values(this.dates()).reduce((n, d) => n + d.length, 0));
    blocker = computed(() => applyBlocker(this.dates(), this.now()));
    issues = computed(() => issuesOf(this.dates(), this.now()));

    setShared(i: number, t: number): void { this.touch(); this.shared.update(l => sortDates(l.map((x, j) => (j === i ? t : x)))); }
    removeShared(i: number): void { this.touch(); this.shared.update(l => l.filter((_, j) => j !== i)); }
    addShared(): void {
        this.touch();
        this.shared.update(l => sortDates([...l, nextDate(l)]));
        this.active.set('shared:' + (this.shared().length - 1));
    }

    setCustom(id: string, i: number, t: number): void { this.updateCustom(id, l => l.map((x, j) => (j === i ? t : x))); }
    removeCustom(id: string, i: number): void { this.updateCustom(id, l => l.filter((_, j) => j !== i)); }
    addCustom(id: string): void { this.updateCustom(id, l => [...l, nextDate(l.length ? l : this.shared())]); }

    /** A profile leaves the shared schedule with a copy of it. */
    customize(id: string): void {
        const p = this.data.profiles.find(x => x.id === id)!;
        this.customDates.update(all => ({ ...all, [id]: sharedFor(p, this.shared()) }));
        this.custom.update(l => [...l, id]);
        this.active.set(id + ':0');
        setTimeout(() => this.jump(id));
    }
    reset(id: string): void { this.touch(); this.custom.update(l => l.filter(x => x !== id)); }

    clearAll(): void {
        this.touch();
        this.shared.set([]);
        this.customDates.update(all => Object.fromEntries(Object.keys(all).map(id => [id, []])));
    }

    jump(profileId: string): void {
        const target = this.custom().includes(profileId) ? `sched-${profileId}` : 'sched-shared';
        const el = (this.host.nativeElement as HTMLElement).ownerDocument.getElementById(target);
        el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        el?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    }

    /** Re-reads the clock first: a date may have passed while the modal sat open. */
    apply(): void {
        this.now.set(Date.now());
        if (!this.blocker()) this.ref.close(this.dates());
    }

    private updateCustom(id: string, fn: (l: number[]) => number[]): void {
        this.touch();
        this.customDates.update(all => ({ ...all, [id]: sortDates(fn(all[id] ?? [])) }));
    }
    private touch(): void { this.now.set(Date.now()); }
}

