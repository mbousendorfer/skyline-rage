// Self-check of the Recommendations tips. Run: node --experimental-strip-types tools/network-tips.check.ts
import assert from 'node:assert/strict';
import { networkTips } from '../src/app/create-post/network-rules.ts';

const status = (tips: { key: string; status: string }[], key: string) => tips.find(t => t.key === key)?.status;
const post = (text: string, media: { alt?: string }[] = []) => ({ text, media });

// An empty post passes nothing: every checked tip is todo.
for (const n of ['facebook', 'instagram', 'linkedin', 'twitter'] as const) {
    assert.ok(networkTips(n, [post('')]).every(t => t.status !== 'done'), n);
    assert.ok(networkTips(n, []).every(t => t.status !== 'done'), n);
}

// X: length and hashtags.
const x = networkTips('twitter', [post('Short and sweet #launch', [{}])]);
assert.equal(status(x, 'X_SHORT'), 'done');
assert.equal(status(x, 'X_HASHTAGS'), 'done');
assert.equal(status(x, 'X_MEDIA'), 'done');
assert.equal(status(networkTips('twitter', [post('a'.repeat(101))]), 'X_SHORT'), 'todo');

// Instagram: 125 hook, 3-5 hashtags, alt on every image; standing tip is info.
const ig = networkTips('instagram', [post('New drop #a #b #c', [{ alt: 'A shoe' }, { alt: ' ' }])]);
assert.equal(status(ig, 'IG_HOOK'), 'done');
assert.equal(status(ig, 'IG_HASHTAGS'), 'done');
assert.equal(status(ig, 'IG_ALT'), 'todo');
assert.equal(status(ig, 'IG_LINKS'), 'info');
assert.equal(status(networkTips('instagram', [post('a'.repeat(126))]), 'IG_HOOK'), 'todo');

// Every profile of the network must pass.
const li = networkTips('linkedin', [post('Hello #one', [{}]), post('Hello #one #two #three #four', [{}])]);
assert.equal(status(li, 'LI_HASHTAGS'), 'todo');
assert.equal(status(li, 'LI_MEDIA'), 'done');

console.log('network-tips: ok');
