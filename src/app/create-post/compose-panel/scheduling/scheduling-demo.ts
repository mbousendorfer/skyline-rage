// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
// PHASE 1 ONLY: variant and scenario switcher for the scheduling modal. Removed with the losing variant and D.
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { SegmentedControlComponent } from '@agorapulse/ui-components/segmented-control';
import { ChangeDetectionStrategy, Component, computed, output, signal, Type } from '@angular/core';
import dayjs from 'dayjs';
import type { Profile } from '../../compose-state';
import type { Network } from '../../network-rules';
import { SchedulingListComponent } from './scheduling-list';
import { SchedulingModalComponent } from './scheduling-modal';
import type { SchedulingData } from './scheduling-rules';

export type Choice = 'a' | 'b' | 'd';

const p = (id: string, name: string, network: Network): Profile => ({ id, name, network, checked: true });
const PROFILES = [
    p('ap-fb', 'Agorapulse Facebook', 'facebook'), p('ap-x', 'Agorapulse X', 'twitter'), p('ap-ig', 'Agorapulse Instagram', 'instagram'), p('ap-li', 'Agorapulse LinkedIn', 'linkedin'),
    p('g2-fb', 'Brand Facebook', 'facebook'), p('g2-ig', 'Brand Instagram', 'instagram'), p('g3-li', 'Corp LinkedIn', 'linkedin'), p('other-fb', 'Other Facebook', 'facebook'),
    p('other-ig', 'Other Instagram', 'instagram'), p('paris-fb', 'Paris Store Facebook', 'facebook'), p('lyon-fb', 'Lyon Store Facebook', 'facebook'),
    p('careers-li', 'Careers LinkedIn', 'linkedin'), p('events-ig', 'Events Instagram', 'instagram'), p('support-fb', 'Support Facebook', 'facebook'),
];
const FOUR = PROFILES.slice(0, 4);
const all = (profiles: Profile[], list: number[]) => Object.fromEntries(profiles.map(x => [x.id, [...list]]));
/** `days` from today at `hour`:00. */
const d = (days: number, hour: number) => dayjs().add(days, 'day').hour(hour).minute(0).second(0).millisecond(0).valueOf();

/** Scenario data, relative to now so the dates stay in the future. */
export const SCENARIOS: Record<string, { label: string; data: () => SchedulingData }> = {
    one: { label: '1 profile, 1 date', data: () => ({ profiles: [PROFILES[0]], dates: { 'ap-fb': [d(1, 11)] } }) },
    four: { label: '4 profiles, same date', data: () => ({ profiles: FOUR, dates: all(FOUR, [d(1, 11)]) }) },
    many: {
        label: '14 profiles, several dates',
        data: () => ({
            profiles: PROFILES,
            dates: { ...all(PROFILES, [d(1, 11), d(2, 15)]), 'ap-x': [d(1, 11)], 'g3-li': [d(3, 9)], 'careers-li': [d(3, 9), d(10, 9), d(32, 10)], 'paris-fb': [d(1, 11)] },
        }),
    },
    x: { label: 'X already dated', data: () => ({ profiles: FOUR, dates: { ...all(FOUR, []), 'ap-x': [d(1, 11)] } }) },
    errors: { label: 'Past date and duplicate', data: () => ({ profiles: FOUR, dates: { 'ap-fb': [d(-1, 11)], 'ap-x': [d(1, 11)], 'ap-ig': [d(1, 11), d(1, 11)], 'ap-li': [d(1, 11)] } }) },
    missing: { label: 'Profile without date', data: () => ({ profiles: FOUR, dates: { ...all(FOUR, [d(1, 11)]), 'ap-li': [] } }) },
    zero: { label: 'Zero dates', data: () => ({ profiles: FOUR, dates: all(FOUR, []) }) },
};

const param = (name: string) => new URLSearchParams(location.search).get(name);

/** Bottom-left demo bar: pick a variant and a scenario. The URL keeps both (?sched=b&scenario=many opens on load). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-scheduling-demo',
    imports: [SegmentedControlComponent, ButtonComponent, ActionDropdownComponent, ActionDropdownTriggerDirective],
    template: `
        <span class="title">Scheduling demo</span>
        <ap-segmented-control [options]="options" [value]="choice()" (valueChange)="setChoice($event)"></ap-segmented-control>
        <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="menu">{{ scenarioLabel() }}</ap-button>
        <ap-action-dropdown #menu [items]="scenarioItems" (itemClick)="setScenario($event.name ?? '')"></ap-action-dropdown>
        <ap-button [config]="{ style: 'secondary', color: 'blue' }" (click)="open.emit()">Open</ap-button>
    `,
    styles: [`
        :host {
            position: fixed; left: var(--ref-spacing-sm); bottom: 76px; z-index: 10; display: flex; align-items: center; gap: var(--ref-spacing-xs);
            padding: var(--ref-spacing-xs) var(--ref-spacing-sm); background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
        }
        .title { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
    `],
})
export class SchedulingDemoComponent {
    open = output<void>();
    choice = signal<Choice>((['a', 'b', 'd'] as string[]).includes(param('sched') ?? '') ? (param('sched') as Choice) : 'a');
    /** '' = the composer's own profiles and dates. */
    scenario = signal(param('scenario') ?? '');
    readonly options = [{ value: 'a', label: 'A · Chip + left editor' }, { value: 'b', label: 'B · Fields in the row' }, { value: 'd', label: 'D · main' }];
    readonly scenarioItems: ActionDropdownItem[] = [{ name: '', i18n: { label: 'Composer data' } }, ...Object.entries(SCENARIOS).map(([name, s]) => ({ name, i18n: { label: s.label } }))];
    scenarioLabel = computed(() => SCENARIOS[this.scenario()]?.label ?? 'Composer data');
    component = (): Type<unknown> => (this.choice() === 'd' ? SchedulingListComponent : SchedulingModalComponent);
    /** The scenario's data (or null for the composer's), with the variant for the profile-rows modal. */
    scenarioData = (): SchedulingData | null => SCENARIOS[this.scenario()]?.data() ?? null;

    setChoice(value: string): void { this.choice.set(value as Choice); this.sync(); }
    setScenario(name: string): void { this.scenario.set(name); this.sync(); }
    private sync(): void {
        const q = new URLSearchParams({ sched: this.choice(), ...(this.scenario() ? { scenario: this.scenario() } : {}) });
        history.replaceState(null, '', `?${q}`);
    }
}
