// Mocked posts already scheduled on the modal's profiles, for the calendar pane (prod: GetScheduledPostsByDate).
import dayjs from 'dayjs';
import type { Profile } from '../../compose-state';

export type ScheduledPost = { id: string; t: number; profile: Profile; text: string };

const TEXTS = [
    'Our spring collection is live. Which piece would you pick first?',
    'Join our webinar on social listening next Thursday, seats are limited.',
    'Behind the scenes: how our team prepares a product launch.',
    'Three tips to answer customer reviews faster.',
    'We are hiring! Discover the open roles in our Paris office.',
    'Thank you for 10k followers. Here is a little surprise for you.',
    'New on the blog: the 2027 social media calendar.',
];
/** Days from today and hours of the mocked posts: today, tomorrow, the weekend, next week, next month. */
const SLOTS: [number, number][] = [[0, 18], [0, 20], [1, 9], [1, 12], [1, 17], [2, 10], [4, 14], [7, 9], [7, 11], [9, 16], [32, 10]];

/** Posts relative to today, spread over the given profiles, so every scenario has marked days. */
export function mockScheduledPosts(profiles: Profile[], now = Date.now()): ScheduledPost[] {
    if (!profiles.length) return [];
    const today = dayjs(now).startOf('day');
    // Today's posts stay ahead of now (late in the day they move to 23:00): they are scheduled, not published.
    const nextHour = Math.min(dayjs(now).hour() + 1, 23);
    return SLOTS.map(([days, hour], i) => ({
        id: `post-${i}`,
        t: today.add(days, 'day').hour(days === 0 ? Math.max(hour, nextHour) : hour).valueOf(),
        profile: profiles[(i * 3) % profiles.length],
        text: TEXTS[i % TEXTS.length],
    }));
}
