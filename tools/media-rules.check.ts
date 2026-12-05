// Self-check of the media rules. Run: node --experimental-strip-types tools/media-rules.check.ts
import assert from 'node:assert/strict';
import { cropSize, formatRatio, mediaCountLine, mediaIssues } from '../src/app/create-post/media-rules.ts';

let id = 0;
const img = (width: number, height: number, extra = {}) => ({ id: ++id, url: '', type: 'image' as const, width, height, ...extra });
const vid = (width: number, height: number, durationSec: number) => ({ id: ++id, url: '', type: 'video' as const, width, height, durationSec });
const kinds = (issues: { kind: string }[]) => issues.map(i => i.kind).sort();

// X: 5 images -> the 5th is the offender.
const five = [1, 2, 3, 4, 5].map(() => img(1200, 675));
const x = mediaIssues('twitter', five);
assert.deepEqual(kinds(x), ['IMAGE_MAX_COUNT']);
assert.deepEqual(x[0].mediaIds, [five[4].id]);
assert.equal(x[0].detail, '5 images, limit is 4');

// Mixed media stops the other checks on FB / LI / X, not on Instagram.
assert.deepEqual(kinds(mediaIssues('linkedin', [img(800, 800), vid(1920, 1080, 10)])), ['MULTI_MEDIA_TYPE']);
assert.ok(!kinds(mediaIssues('instagram', [img(800, 1000), vid(1080, 1350, 10)])).includes('MULTI_MEDIA_TYPE'));

// Instagram ratio: 9:16 to 1.91:1 accepted, 4:5 / 3:4 recommended; the crop wins over the file.
assert.deepEqual(kinds(mediaIssues('instagram', [img(3000, 1000)])), ['IMAGE_RATIO_RANGE']);
assert.deepEqual(kinds(mediaIssues('instagram', [img(1920, 1080)])), ['IMAGE_RECOMMENDED_RATIO']);
assert.deepEqual(mediaIssues('instagram', [img(3000, 1000, { crop: { ratio: 4 / 5, x: 50, y: 50, zoom: 1 } })]), []);
assert.deepEqual(kinds(mediaIssues('instagram', [])), ['MEDIA_REQUIRED']);
assert.deepEqual(mediaIssues('instagram', [img(3000, 1000)], { mobileNotif: true }), []);

// Durations: X caps at 140 s; Instagram feed rejects 60 s exactly; a FB Reel must be 9:16.
assert.equal(mediaIssues('twitter', [vid(1920, 1080, 180)])[0].detail, '3:00, limit is 2:20');
assert.deepEqual(kinds(mediaIssues('instagram', [vid(1080, 1080, 60)])), ['VIDEO_MAX_DURATION']);
assert.deepEqual(kinds(mediaIssues('facebook', [vid(1920, 1080, 30)], { postType: 'reel' })), ['VIDEO_RATIO_RANGE']);

// Sizes and formats only apply when known (uploaded files); uploads in progress are not judged.
assert.deepEqual(kinds(mediaIssues('twitter', [img(800, 800, { sizeBytes: 6 * 1024 * 1024, mime: 'image/png' })])), ['IMAGE_MAX_SIZE']);
assert.deepEqual(kinds(mediaIssues('twitter', [img(800, 800, { mime: 'image/webp' })])), ['IMAGE_FORMAT_UNSUPPORTED']);
assert.deepEqual(mediaIssues('twitter', [...five, img(10, 10, { upload: { progress: 40 } })]).length, 1);

assert.equal(formatRatio(1.91), '1.91:1');
assert.equal(formatRatio(1080 / 1920), '9:16');
assert.equal(formatRatio(1.5), '1.5:1');
// Crop: a 3000x1000 image cropped to 4:5 keeps the full height; zoom shrinks the output; a 4:5 crop fixes Instagram's ratio.
assert.deepEqual(cropSize(3000, 1000, { ratio: 0.8, x: 50, y: 50, zoom: 1 }), { width: 800, height: 1000 });
assert.deepEqual(cropSize(3000, 1000, { ratio: 0.8, x: 50, y: 50, zoom: 2 }), { width: 400, height: 500 });
assert.deepEqual(cropSize(1080, 1350), { width: 1080, height: 1350 });
assert.deepEqual(kinds(mediaIssues('instagram', [img(3000, 1000, { crop: { ratio: 0.8, x: 50, y: 50, zoom: 1 } })])), []);
// Instagram requires a media, but not while the first one is still uploading.
assert.deepEqual(kinds(mediaIssues('instagram', [])), ['MEDIA_REQUIRED']);
assert.deepEqual(kinds(mediaIssues('instagram', [img(1080, 1350, { upload: { progress: 10 } })])), []);
// Tray status line: the strictest capped network; nothing for mixed or uncapped media.
assert.equal(mediaCountLine(['facebook', 'twitter', 'instagram'], 3, 0), '3 of 4 for X (Twitter)');
assert.equal(mediaCountLine(['instagram', 'linkedin'], 0, 1), '1 of 1 for LinkedIn');
assert.equal(mediaCountLine(['facebook'], 5, 0), '');
assert.equal(mediaCountLine(['twitter'], 1, 1), '');
console.log('media-rules: all checks passed');
