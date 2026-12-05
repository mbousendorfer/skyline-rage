// Self-check of the scheduling rules. Run: node --experimental-strip-types tools/scheduling-rules.check.ts
import assert from 'node:assert/strict';
import {
    applyBlocker, BLOCKER_DUPLICATE, BLOCKER_MISSING, BLOCKER_PAST, defaultSlot, deriveSlots, flattenSlots,
} from '../src/app/create-post/compose-panel/scheduling/scheduling-rules.ts';

const fb = { id: 'fb', name: 'FB', network: 'facebook' as const, checked: true };
const ig = { id: 'ig', name: 'IG', network: 'instagram' as const, checked: true };
const x = { id: 'x', name: 'X', network: 'twitter' as const, checked: true };
const H = 3_600_000;
const now = new Date(2026, 11, 5, 10, 30).getTime();
const t1 = now + 24 * H, t2 = now + 48 * H;

// Default slot: now + 2 h, on the hour.
assert.equal(defaultSlot(now), new Date(2026, 11, 5, 12, 0).getTime());

// Blockers, in prod's order; zero dates applies.
assert.equal(applyBlocker({ fb: [], ig: [] }, now), '');
assert.equal(applyBlocker({ fb: [t1], ig: [] }, now), BLOCKER_MISSING);
assert.equal(applyBlocker({ fb: [now - H], ig: [t1, t1] }, now), BLOCKER_PAST);
assert.equal(applyBlocker({ fb: [t1], ig: [t1, t1] }, now), BLOCKER_DUPLICATE);

// Slots round-trip, duplicates included.
const dates = { fb: [t1, t2], ig: [t1, t1], x: [t2] };
const slots = deriveSlots(dates);
assert.deepEqual(slots, [{ t: t1, profileIds: ['fb', 'ig'] }, { t: t1, profileIds: ['ig'] }, { t: t2, profileIds: ['fb', 'x'] }]);
assert.deepEqual(flattenSlots([fb, ig, x], slots), dates);

console.log('scheduling rules: ok');
