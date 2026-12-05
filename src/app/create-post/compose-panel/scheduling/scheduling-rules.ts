// Scheduling rules shared by every scheduling direction. Pure: no Angular, so tools/scheduling-rules.check.ts runs them.
import dayjs from 'dayjs';
import type { Profile } from '../../compose-state';
import type { Network } from '../../network-rules';

export type ScheduleDates = Record<string, number[]>;
/** What every scheduling modal receives as dialog data. */
export type SchedulingData = { profiles: Profile[]; dates: ScheduleDates };

/** Mocked profile time zones. ponytail: a label only, dates are not converted; real zones come with the profile API. */
export const TIMEZONES: Record<Network, string> = {
    facebook: '(GMT+01:00) Paris',
    instagram: '(GMT+01:00) Paris',
    linkedin: '(GMT-05:00) New York',
    twitter: '(GMT+00:00) London',
};
/** Mocked best times to publish, three slots per network (prod: report API), the first one the most active. */
export const BEST_TIMES: Record<Network, string[]> = {
    facebook: ['13:00', '09:00', '18:00'],
    instagram: ['19:00', '12:00', '08:00'],
    linkedin: ['09:00', '12:00', '17:00'],
    twitter: ['12:00', '08:00', '20:00'],
};

// Prod wording (publishing-mfe en.json).
export const TWITTER_ONE_DATE = 'The use of any form of automation to post identical or substantially similar content is not permitted by X (Twitter) Terms of Service.';
export const ERROR_PAST = 'This post cannot be published because its publication date has passed';
export const ERROR_DUPLICATE = 'This post is already scheduled at this date & time, choose a different one';
export const TIME_IN_PAST = 'This time is in the past';
export const BLOCKER_MISSING = 'You need to select at least one date for each account';
export const BLOCKER_PAST = "You can't select past date";
export const BLOCKER_DUPLICATE = "You can't select the same time for the same post.";

export const formatDay = (t: number) => dayjs(t).format('MMM D, YYYY');
export const formatTime = (t: number) => dayjs(t).format('h:mm A');
export const hhmm = (t: number) => dayjs(t).format('HH:mm');
/** "13:00" → "1:00 PM". */
export const timeLabel = (slot: string) => dayjs(`2000-01-01T${slot}`).format('h:mm A');
/** The day of `day` at `time` ("HH:mm"). */
export const at = (day: number, time: string) => { const [h, m] = time.split(':').map(Number); return dayjs(day).hour(h).minute(m).second(0).millisecond(0).valueOf(); };
/** Prod's defaultSlotOf: two hours from now, on the hour. */
export const defaultSlot = (now = Date.now()) => dayjs(now).add(2, 'hour').minute(0).second(0).millisecond(0).valueOf();
export const zoneOf = (p: Profile) => TIMEZONES[p.network];
/** "(GMT+01:00) Paris" → "Paris". */
export const cityOf = (zone: string) => zone.replace(/^\([^)]*\)\s*/, '');

export const sortDates = (list: number[]) => [...list].sort((a, b) => a - b);
export const isDuplicate = (list: number[], i: number) => list.indexOf(list[i]) !== i;
/** X takes one date only (prod's onAddOneDate). */
export const isFull = (p: Profile, list: number[] | undefined) => p.network === 'twitter' && (list?.length ?? 0) >= 1;

/** Adds `t` to each target profile, skipping a dated X. */
export function addDate(dates: ScheduleDates, targets: Profile[], t: number): ScheduleDates {
    const next = { ...dates };
    for (const p of targets) if (!isFull(p, next[p.id])) next[p.id] = sortDates([...(next[p.id] ?? []), t]);
    return next;
}

/** Prod's validateDisabledTooltip, in prod's order. Proto exception: no date at all applies too, to clear scheduling. */
export function applyBlocker(dates: ScheduleDates, now: number): string {
    const lists = Object.values(dates);
    const total = lists.reduce((n, d) => n + d.length, 0);
    if (total > 0 && lists.some(d => d.length === 0)) return BLOCKER_MISSING;
    if (lists.some(d => d.some(t => t < now))) return BLOCKER_PAST;
    if (lists.some(d => d.some((_, i) => isDuplicate(d, i)))) return BLOCKER_DUPLICATE;
    return '';
}

/** Every blocking issue, for an overview: one entry per profile and kind. Inline messages stay the source. */
export type Issue = { profileId: string; kind: 'missing' | 'past' | 'duplicate' };
export function issuesOf(dates: ScheduleDates, now: number): Issue[] {
    const lists = Object.entries(dates);
    const dated = lists.some(([, d]) => d.length > 0);
    return lists.flatMap(([profileId, d]) => [
        ...(dated && d.length === 0 ? [{ profileId, kind: 'missing' as const }] : []),
        ...(d.some(t => t < now) ? [{ profileId, kind: 'past' as const }] : []),
        ...(d.some((_, i) => isDuplicate(d, i)) ? [{ profileId, kind: 'duplicate' as const }] : []),
    ]);
}

// ── Direction A: one shared schedule, exceptions per profile ──

const key = (list: number[]) => list.join(',');
/** Does `list` follow `shared`? An X follows with the first shared date only. */
export const follows = (p: Profile, list: number[], shared: number[]) =>
    key(list) === key(shared) || (p.network === 'twitter' && shared.length > 1 && key(list) === key(shared.slice(0, 1)));

/** The shared schedule is the date list held by the most profiles (ties: the first profile's). The rest are exceptions. */
export function deriveShared(profiles: Profile[], dates: ScheduleDates): { shared: number[]; custom: string[] } {
    const lists = profiles.map(p => sortDates(dates[p.id] ?? []));
    let shared: number[] = [];
    let best = -1;
    for (const list of lists) {
        const n = profiles.filter((p, i) => follows(p, lists[i], list)).length;
        if (n > best) { best = n; shared = list; }
    }
    return { shared, custom: profiles.filter((p, i) => !follows(p, lists[i], shared)).map(p => p.id) };
}

/** What a following profile publishes: the shared list, the first date only on X. */
export const sharedFor = (p: Profile, shared: number[]) => (p.network === 'twitter' ? shared.slice(0, 1) : [...shared]);

// ── Direction B: slots ──

export type Slot = { t: number; profileIds: string[] };
const count = (list: number[], t: number) => list.filter(x => x === t).length;

/** One slot per distinct timestamp, with the profiles that publish in it. A profile holding the same time twice
 * (a duplicate) lands in a second slot at that time, so the duplicate stays visible. */
export function deriveSlots(dates: ScheduleDates): Slot[] {
    const ids = Object.keys(dates);
    return sortDates([...new Set(Object.values(dates).flat())]).flatMap(t => {
        const times = Math.max(...ids.map(id => count(dates[id], t)));
        return Array.from({ length: times }, (_, j) => ({ t, profileIds: ids.filter(id => count(dates[id], t) > j) }));
    });
}

/** Back to the contract: each profile gets the times of the slots it is in. */
export function flattenSlots(profiles: Profile[], slots: Slot[]): ScheduleDates {
    return Object.fromEntries(profiles.map(p => [p.id, sortDates(slots.filter(s => s.profileIds.includes(p.id)).map(s => s.t))]));
}
