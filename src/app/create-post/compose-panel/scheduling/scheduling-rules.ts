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
export const sortDates = (list: number[]) => [...list].sort((a, b) => a - b);
export const isDuplicate = (list: number[], i: number) => list.indexOf(list[i]) !== i;
/** Prod's validateDisabledTooltip, in prod's order. Proto exception: no date at all applies too, to clear scheduling, but only when there was something to clear. */
export function applyBlocker(dates: ScheduleDates, now: number, hadDates = true): string {
    const lists = Object.values(dates);
    const total = lists.reduce((n, d) => n + d.length, 0);
    if (total === 0 && !hadDates) return BLOCKER_MISSING;
    if (total > 0 && lists.some(d => d.length === 0)) return BLOCKER_MISSING;
    if (lists.some(d => d.some(t => t < now))) return BLOCKER_PAST;
    if (lists.some(d => d.some((_, i) => isDuplicate(d, i)))) return BLOCKER_DUPLICATE;
    return '';
}

// ── Profiles as rows: each profile holds its own dates ──

/** X takes one date only (prod's onAddOneDate): a dated X gets no other. */
export const canAddDate = (p: Profile, list: number[]) => p.network !== 'twitter' || list.length === 0;

/** A new date for one profile: prod's default slot (moved to `day` when one is given and still ahead), or the day after its latest date at the same time when the slot is taken. */
export function nextDate(list: number[], now = Date.now(), day: number | null = null): number {
    let slot = defaultSlot(now);
    if (day !== null && at(day, hhmm(slot)) > now) slot = at(day, hhmm(slot));
    if (!list.includes(slot)) return slot;
    const last = Math.max(...list);
    return at(dayjs(last).add(1, 'day').valueOf(), hhmm(last));
}

/** "Add date to all profiles": one-shot, the same date on every profile that can take one (a dated X is skipped). */
export function addToAll(profiles: Profile[], dates: ScheduleDates, t: number): ScheduleDates {
    return Object.fromEntries(profiles.map(p => {
        const list = dates[p.id] ?? [];
        return [p.id, canAddDate(p, list) ? sortDates([...list, t]) : list];
    }));
}

/** Prod's applyTimeToAll: every date of every profile moves to `time` ("HH:mm"), keeping its day. */
export function applyTimeToAll(dates: ScheduleDates, time: string): ScheduleDates {
    return Object.fromEntries(Object.entries(dates).map(([id, list]) => [id, sortDates(list.map(t => at(t, time)))]));
}

export type RecommendedSlot = { time: string; t: number; best: boolean; past: boolean };
/** Three recommended times for a network on the day of `day`; the first is the most active hour; past ones are flagged. */
export const recommendedSlots = (network: Network, day: number, now = Date.now()): RecommendedSlot[] =>
    BEST_TIMES[network].map((time, i) => ({ time, t: at(day, time), best: i === 0, past: at(day, time) < now }));
