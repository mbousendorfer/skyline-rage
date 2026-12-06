// Capture fixtures: `?scenario=<name>` opens the scheduling modal on one of these (tools/scheduling-shots.json).
// Same idea as the media editor's `?demo=`. The result of a scenario is dropped, the composer keeps its own dates.
import dayjs from 'dayjs';
import type { Profile } from '../../compose-state';
import type { Network } from '../../network-rules';
import type { SchedulingData } from './scheduling-rules';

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

/** The scenario named in the URL, or null. */
export const urlScenario = (): SchedulingData | null => SCENARIOS[new URLSearchParams(location.search).get('scenario') ?? '']?.data() ?? null;
