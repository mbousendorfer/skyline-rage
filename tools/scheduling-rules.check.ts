// Self-check of the scheduling rules. Run: node --experimental-strip-types tools/scheduling-rules.check.ts
import assert from 'node:assert/strict';
import {
    addToAll, applyBlocker, applyTimeToAll, BLOCKER_DUPLICATE, BLOCKER_MISSING, BLOCKER_PAST, defaultSlot, nextDate, recommendedSlots,
} from '../src/app/create-post/compose-panel/scheduling/scheduling-rules.ts';

const fb = { id: 'fb', name: 'FB', network: 'facebook' as const, checked: true };
const ig = { id: 'ig', name: 'IG', network: 'instagram' as const, checked: true };
const x = { id: 'x', name: 'X', network: 'twitter' as const, checked: true };
const H = 3_600_000;
const now = new Date(2026, 11, 5, 10, 30).getTime();
const t1 = now + 24 * H, t2 = now + 48 * H;
const on = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();

// Default slot: now + 2 h, on the hour; taken, the day after the latest date at its time.
assert.equal(defaultSlot(now), on(5, 12));
assert.equal(nextDate([], now), on(5, 12));
assert.equal(nextDate([on(5, 12), on(7, 9)], now), on(8, 9));
// A day picked on the left calendar: its default time on that day; past, the default slot; taken, the day after.
assert.equal(nextDate([], now, on(8, 0)), on(8, 12));
assert.equal(nextDate([], on(5, 23), on(5, 0)), on(6, 1));
assert.equal(nextDate([on(8, 12)], now, on(8, 0)), on(9, 12));

// Blockers, in prod's order; zero dates applies.
assert.equal(applyBlocker({ fb: [], ig: [] }, now), '');
assert.equal(applyBlocker({ fb: [], ig: [] }, now, false), BLOCKER_MISSING);
assert.equal(applyBlocker({ fb: [t1], ig: [] }, now), BLOCKER_MISSING);
assert.equal(applyBlocker({ fb: [now - H], ig: [t1, t1] }, now), BLOCKER_PAST);
assert.equal(applyBlocker({ fb: [t1], ig: [t1, t1] }, now), BLOCKER_DUPLICATE);

// Add to all: one write per profile, sorted, a dated X skipped, an undated X included.
assert.deepEqual(addToAll([fb, ig, x], { fb: [t2], ig: [], x: [t2] }, t1), { fb: [t1, t2], ig: [t1], x: [t2] });
assert.deepEqual(addToAll([fb, x], { fb: [] }, t1), { fb: [t1], x: [t1] });

// Apply time to all: each date keeps its day, re-sorted.
assert.deepEqual(applyTimeToAll({ fb: [on(6, 9), on(7, 18)], ig: [on(6, 20)] }, '13:15'), { fb: [on(6, 13, 15), on(7, 13, 15)], ig: [on(6, 13, 15)] });

// Recommended slots: three, the first the most active, past ones flagged.
assert.deepEqual(recommendedSlots('facebook', now, now).map(s => [s.time, s.best, s.past]), [['13:00', true, false], ['09:00', false, true], ['18:00', false, false]]);

console.log('scheduling rules: ok');
