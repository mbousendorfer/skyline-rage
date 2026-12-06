// Self-check of the media rules. Run: node --experimental-strip-types tools/media-rules.check.ts
import assert from 'node:assert/strict';
import { applyMediaFix, mediaFileIssues, mediaFixLabel, cropFromRect, cropRect, cropSize, cropStyle, formatRatio, isNoCrop, mediaCountLine, mediaIssues, ratioOf, moveCrop, zoomCrop } from '../src/app/create-post/media-rules.ts';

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
assert.equal(formatRatio(5 / 4), '5:4'); // a rotated 4:5 portrait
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

// Rotation: a quarter turn swaps the sides, for the published ratio and the crop geometry.
const portrait = img(1000, 2000);
assert.equal(ratioOf({ ...portrait, crop: { ratio: null, x: 50, y: 50, zoom: 1, rotate: 90 } }), 2);
assert.equal(ratioOf({ ...portrait, crop: { ratio: 1.91, x: 50, y: 50, zoom: 1, rotate: 90 } }), 1.91);
assert.equal(ratioOf({ ...portrait, crop: { ratio: null, x: 50, y: 50, zoom: 1, rotate: 180 } }), 0.5);
assert.deepEqual(cropSize(1000, 2000, { ratio: 1, x: 50, y: 50, zoom: 1, rotate: 90 }), { width: 1000, height: 1000 });
// A rotated landscape now fits Instagram's range: 3000x1000 turned is 1:3, still too narrow; cropped 4:5 it passes.
assert.deepEqual(kinds(mediaIssues('instagram', [img(3000, 1000, { crop: { ratio: 0.8, x: 50, y: 50, zoom: 1, rotate: 90 } })])), []);
// The frame sits in the slack: x 0 = left edge, 100 = right edge; zoom shrinks it about that spot.
assert.deepEqual(cropRect(2000, 1000, { ratio: 1, x: 0, y: 50, zoom: 1 }), { left: 0, top: 0, width: 1000, height: 1000, imageW: 2000, imageH: 1000 });
assert.equal(cropRect(2000, 1000, { ratio: 1, x: 100, y: 50, zoom: 2 }).left, 1500);
// cropFromRect inverts cropRect.
const c0 = { ratio: 4 / 5, x: 30, y: 70, zoom: 1.6, rotate: 270 as const, flipX: true };
const k0 = cropRect(4000, 3000, c0);
const back = cropFromRect(4000, 3000, c0, k0.left, k0.top, k0.width);
for (const key of ['x', 'y', 'zoom'] as const) assert.ok(Math.abs(back[key] - c0[key]) < 1e-9, key);
assert.equal(cropFromRect(4000, 3000, c0, 0, 0, 10).zoom, 4); // clamped to ×4
// CSS: no crop fills the frame; a centred 1:1 crop of a 2:1 image is twice the frame's width.
assert.deepEqual([cropStyle(img(800, 600)).width, cropStyle(img(800, 600)).left], ['100%', '50%']);
assert.equal(cropStyle(img(2000, 1000, { crop: { ratio: 1, x: 50, y: 50, zoom: 1 } })).width, '200%');
assert.ok(cropStyle(img(2000, 1000, { crop: { ratio: null, x: 50, y: 50, zoom: 1, rotate: 90, flipY: true } })).transform.includes('scale(1, -1) rotate(90deg)'));
// Move and zoom keep the other side fixed: zoom about the centre, move clamped to the image.
const z = zoomCrop(2000, 1000, { ratio: 1, x: 50, y: 50, zoom: 1 }, 2);
assert.deepEqual([z.zoom, Math.round(z.x), Math.round(z.y)], [2, 50, 50]);
assert.equal(moveCrop(2000, 1000, { ratio: 1, x: 50, y: 50, zoom: 1 }, 5000, 0).x, 100);
assert.equal(Math.round(moveCrop(2000, 1000, { ratio: 1, x: 50, y: 50, zoom: 1 }, -250, 0).x), 25);
// A rotate-only edit is still an edit.
assert.ok(isNoCrop({ ratio: null, x: 50, y: 50, zoom: 1 }));
assert.ok(!isNoCrop({ ratio: null, x: 50, y: 50, zoom: 1, rotate: 90 }));
assert.ok(!isNoCrop({ ratio: null, x: 50, y: 50, zoom: 1, flipX: true }));

// ── Per-file issues and fixes (flag media-issue-per-file) ──
const MB = 1024 * 1024;
const fixOf = (network: Parameters<typeof mediaIssues>[0], m: ReturnType<typeof img>, ctx = {}) => mediaIssues(network, [m], ctx)[0];
const fixed = (network: Parameters<typeof mediaIssues>[0], m: ReturnType<typeof img>, ctx = {}) => {
    const issue = fixOf(network, m, ctx);
    return kinds(mediaIssues(network, [{ ...m, ...applyMediaFix(m, issue.fix!) }], ctx));
};
// The fix leaves nothing behind: a 3:1 crop goes straight to 4:5 (not 1.91:1, which would raise the warning).
const wide = img(3000, 1000);
assert.deepEqual(fixOf('instagram', wide).fix, { kind: 'crop', ratio: 4 / 5 });
assert.deepEqual(fixed('instagram', wide), []);
assert.deepEqual(fixed('instagram', img(1920, 1080)), []); // the warning
assert.deepEqual(fixed('instagram', vid(1920, 1080, 20) as never, { postType: 'reel' }), []);
assert.deepEqual(fixed('linkedin', img(8000, 6000)), []); // resize (simulated)
assert.deepEqual(fixed('instagram', img(1080, 1350, { sizeBytes: 12 * MB })), []); // compress (simulated)
assert.deepEqual(fixed('instagram', { ...vid(1280, 720, 16), sizeBytes: 180 * MB } as never), []);
assert.deepEqual(fixed('instagram', vid(2560, 1440, 20) as never), []); // video wider than 1920
// Existing output unchanged: detail still the first offender's; details per file.
const two = [img(1080, 1350, { sizeBytes: 9 * MB }), img(1080, 1350, { sizeBytes: 20 * MB })];
const big = mediaIssues('instagram', two).find(i => i.kind === 'IMAGE_MAX_SIZE')!;
assert.equal(big.detail, '9 MB, limit is 8 MB');
assert.equal(big.details![two[1].id], '20 MB, limit is 8 MB');
// Rows: one per (file, rule), networks named, strictest fix; post-level issues have no row.
const heavy = img(1080, 1350, { sizeBytes: 12 * MB, mime: 'image/jpeg' });
const rows = mediaFileIssues([heavy], (['instagram', 'linkedin', 'twitter', 'facebook'] as const).map(network => ({ network, issues: mediaIssues(network, [heavy]) })));
assert.equal(rows.length, 1);
assert.deepEqual(rows[0].networks, ['instagram', 'linkedin', 'twitter']);
assert.deepEqual(rows[0].fix, { kind: 'compress', maxBytes: 5 * MB });
assert.equal(rows[0].detail, '12 MB, limit is 5 MB');
assert.equal(mediaFixLabel(rows[0].fix!), 'Compress under 5 MB');
assert.deepEqual(mediaFileIssues([], [{ network: 'instagram', issues: mediaIssues('instagram', []) }]), []);
const mix = [img(800, 800), vid(1920, 1080, 10) as never];
assert.deepEqual(mediaFileIssues(mix, [{ network: 'linkedin', issues: mediaIssues('linkedin', mix) }]), []); // mixed media: post-level
// Errors before warnings for one file, files in tray order.
const landscape = img(1920, 1080);
const order = mediaFileIssues([landscape, wide], [{ network: 'instagram', issues: mediaIssues('instagram', [landscape, wide]) }]);
assert.deepEqual(order.map(r => r.position), [1, 2]);
console.log('media-rules: all checks passed');
