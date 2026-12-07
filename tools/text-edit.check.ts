// Self-check of the edit replay. Run: node --experimental-strip-types tools/text-edit.check.ts
import assert from 'node:assert/strict';
import { editBetween, replayEdit } from '../src/app/create-post/destination/text-edit.ts';

const base = 'Have you used it? Quite nice !\n\nFigma has revolutionized design.';
const fixed = 'Have you used it? Quite nice!\n\nFigma has revolutionized design.';
const edit = editBetween(base, fixed)!;
assert.deepEqual([edit.before, edit.after], ['nice !', 'nice!']);

// Applied where the customized text kept the passage; the rest of it is untouched (not a copy of the base).
const custom = 'Agorapulse team here. Quite nice !\n\nOur own ending.';
assert.deepEqual(replayEdit(edit, custom, base), { status: 'applied', text: 'Agorapulse team here. Quite nice!\n\nOur own ending.', at: 28, removed: 'nice !', added: 'nice!' });
// Already fixed by hand, or rewritten.
assert.equal(replayEdit(edit, 'Quite nice! Ours.', base).status, 'already');
assert.equal(replayEdit(edit, 'Totally different.', base).status, 'missing');

// A short word that occurs twice: the base's neighbouring words pick the right one.
const b2 = 'the cat and the dog', n2 = 'the cat and a dog';
const e2 = editBetween(b2, n2)!;
assert.equal(e2.before, 'the');
const r2 = replayEdit(e2, 'Look: the cat and the dog!', b2);
assert.equal(r2.text, 'Look: the cat and a dog!');
assert.deepEqual([r2.removed, r2.added, r2.at], ['the', 'a', 18]); // anchored on the base's neighbours, which stay context

// Pure insertion at a space is anchored on the word before it.
const e3 = editBetween('Buy now today', 'Buy it now today')!;
assert.equal(replayEdit(e3, 'Please Buy now today', 'Buy now today').text, 'Please Buy it now today');
// Pure deletion.
const e4 = editBetween('a very big deal', 'a big deal')!;
assert.equal(replayEdit(e4, 'It is a very big deal.', 'a very big deal').text, 'It is a big deal.');
assert.equal(editBetween('same', 'same'), null);
// Anchors: the left neighbour alone when the right one changed in the customized post.
assert.equal(replayEdit(edit, 'Quite nice !\n\nTell us more.', base).text, 'Quite nice!\n\nTell us more.');
// A short passage never matches without a neighbour: an unrelated "very" elsewhere is left alone.
assert.equal(replayEdit(e4, 'Not very likely, a truly huge deal.', 'a very big deal').status, 'missing');
// "Already" needs a neighbour too: a rewritten post that merely contains "big" is not called fixed.
assert.equal(replayEdit(e4, 'Something big happened.', 'a very big deal').status, 'missing');
assert.equal(replayEdit(e4, 'It was a big deal.', 'a very big deal').status, 'already');
console.log('text-edit: ok');
