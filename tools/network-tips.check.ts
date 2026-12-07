// Self-check of the Recommendations tips. Run: node --experimental-strip-types tools/network-tips.check.ts
import assert from 'node:assert/strict';
import { networkTips, type TipPost } from '../src/app/create-post/network-rules.ts';

const status = (tips: { key: string; status: string }[], key: string) => tips.find(t => t.key === key)?.status;
const img = (alt?: string) => ({ type: 'image' as const, width: 1080, height: 1080, alt });
const vid = (width: number, height: number, durationSec?: number) => ({ type: 'video' as const, width, height, durationSec });
const post = (text: string, media: TipPost['media'] = [], extra: Partial<TipPost> = {}): TipPost => ({ text, media, ...extra });

// An empty post passes nothing.
for (const n of ['facebook', 'instagram', 'linkedin', 'twitter'] as const) {
    assert.ok(networkTips(n, [post('')]).every(t => t.status !== 'done'), n);
    assert.ok(networkTips(n, []).every(t => t.status !== 'done'), n);
}

// To-do first, then done, then info.
const order = networkTips('facebook', [post('Short?', [img('a')])]).map(t => t.status);
assert.deepEqual(order, [...order].sort((a, b) => ['todo', 'done', 'info'].indexOf(a) - ['todo', 'done', 'info'].indexOf(b)));

// Conditional tips only show when the post has that content.
const plain = networkTips('twitter', [post('Hello #a')]);
assert.equal(status(plain, 'X_ALT'), undefined);
assert.equal(status(plain, 'X_VERTICAL'), undefined);
assert.equal(status(plain, 'X_LINKS'), undefined);
assert.equal(status(networkTips('twitter', [post('See https://agorapulse.com')]), 'X_LINKS'), 'info');

// Alt text: images only; a video never blocks it.
assert.equal(status(networkTips('instagram', [post('x', [img('A shoe'), vid(1080, 1920)])]), 'IG_ALT'), 'done');
assert.equal(status(networkTips('instagram', [post('x', [img(' ')])]), 'IG_ALT'), 'todo');
assert.equal(status(networkTips('instagram', [post('x', [vid(1080, 1920)])]), 'IG_ALT'), undefined);

// Vertical video and Reel length.
assert.equal(status(networkTips('instagram', [post('x', [vid(1080, 1920, 30)])]), 'IG_VERTICAL'), 'done');
assert.equal(status(networkTips('instagram', [post('x', [vid(1920, 1080, 30)])]), 'IG_VERTICAL'), 'todo');
assert.equal(status(networkTips('instagram', [post('x', [vid(1080, 1920, 90)])]), 'IG_REEL_LENGTH'), 'todo');

// Instagram: hook on the first line, hashtags count the first comment, no caption tips on a story, location not on video.
assert.equal(status(networkTips('instagram', [post('Short hook\n' + 'a'.repeat(300))]), 'IG_HOOK'), 'done');
assert.equal(status(networkTips('instagram', [post('a'.repeat(126))]), 'IG_HOOK'), 'todo');
assert.equal(status(networkTips('instagram', [post('Hi', [], { firstComment: '#a #b' })]), 'IG_HASHTAGS'), 'done');
assert.equal(status(networkTips('instagram', [post('#a #b #c #d #e #f')]), 'IG_HASHTAGS'), 'todo');
const story = networkTips('instagram', [post('Hi', [img('a')], { postType: 'story' })]);
assert.equal(status(story, 'IG_HOOK'), undefined);
assert.equal(status(story, 'IG_HASHTAGS'), undefined);
assert.equal(status(networkTips('instagram', [post('Hi', [vid(1080, 1920)])]), 'IG_LOCATION'), undefined);
assert.equal(status(networkTips('instagram', [post('Hi', [img('a')], { place: true })]), 'IG_LOCATION'), 'done');
assert.equal(status(networkTips('instagram', [post('www.agorapulse.com', [], { pulseLink: true, pulseLinkAvailable: true })]), 'IG_LINKS'), 'done');

// LinkedIn: no media or question tip on a poll; 3 to 5 hashtags; mentions from the raw text.
const poll = networkTips('linkedin', [post('Vote', [], { poll: true })]);
assert.equal(status(poll, 'LI_MEDIA'), undefined);
assert.equal(status(poll, 'LI_QUESTION'), undefined);
assert.equal(status(networkTips('linkedin', [post('#a #b #c')]), 'LI_HASHTAGS'), 'done');
assert.equal(status(networkTips('linkedin', [post('Hi', [], { mentions: true })]), 'LI_MENTION'), 'done');
assert.equal(status(networkTips('linkedin', [post('See https://x.co', [], { firstComment: 'link' })]), 'LI_LINKS'), undefined);

// PulseLink tip only where PulseLink can be switched on; story hides caption and standing tips.
assert.equal(status(networkTips('instagram', [post('www.agorapulse.com')]), 'IG_LINKS'), undefined);
assert.equal(status(story, 'IG_CTA'), undefined);
assert.equal(status(networkTips('facebook', [post('Hi', [img('a')], { postType: 'story' })]), 'FB_SHORT'), undefined);

// Every post a tip applies to must pass; posts it doesn't apply to don't count.
const two = networkTips('linkedin', [post('Hello #a', [img('x')]), post('Hello #a #b #c', [img('x')])]);
assert.equal(status(two, 'LI_HASHTAGS'), 'todo');
assert.equal(status(two, 'LI_MEDIA'), 'done');
const mixed = networkTips('twitter', [post('Hi', [img('ok')]), post('Hi')]);
assert.equal(status(mixed, 'X_ALT'), 'done');

console.log('network-tips: ok');
