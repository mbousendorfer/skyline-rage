import type { MediaItem, PostType } from './compose-state';
import type { Network } from './network-rules';

/**
 * Media rules per network, ported from the prod validators
 * (`C/utils/services/{facebook,instagram,linkedin,twitter}-publishing-validation.service.ts`,
 * limits in `publishing.service.ts`). Titles and details reuse the prod keys
 * `publishing-composer.validation.<KIND>.*`.
 *
 * Only what a browser measures for free: count, type, mix, file size, dimensions,
 * ratio (after crop) and video duration. Seed media (remote URLs) have no size or
 * format, so those rules skip them. Pure functions, no runtime import: run
 * `node --experimental-strip-types tools/media-rules.check.ts` to check them.
 */

/**
 * Non-destructive crop. `ratio` null = original frame; x / y = where the frame sits in the slack, in %;
 * zoom ≥ 1 shrinks the frame from the largest one that fits (×4 at most). `rotate` and the flips apply to the
 * image first: the frame, x and y live in the rotated and flipped image, as the user sees it.
 */
export interface MediaCrop {
    ratio: number | null;
    x: number;
    y: number;
    zoom: number;
    rotate?: Rotation;
    flipX?: boolean;
    flipY?: boolean;
}
export type Rotation = 0 | 90 | 180 | 270;

export const ZOOM_MAX = 4;
export const NO_CROP: MediaCrop = { ratio: null, x: 50, y: 50, zoom: 1, rotate: 0, flipX: false, flipY: false };

/** True when the crop changes nothing: Save stores no crop then. */
export function isNoCrop(c?: MediaCrop): boolean {
    return !c || (c.ratio == null && c.zoom === 1 && c.x === 50 && c.y === 50 && !c.rotate && !c.flipX && !c.flipY);
}

/** Video thumbnail (prod video-thumbnail-picker): a generated frame, a frame the user picked, or an upload. */
export interface MediaThumbnail {
    kind: 'predefined' | 'picked' | 'uploaded';
    url: string;
    /** Position in the video, in seconds (none for an upload). */
    offsetSec?: number;
}

/**
 * AI markers found in an image (prod reads XMP / C2PA; the proto's mocks carry the result). Keys are the
 * prod notice variants of `cropper.modal.ai-notice.*`, with their infobox type and wording.
 */
export type AiMetadata = 'label-kept' | 'c2pa-removed-label-kept' | 'c2pa-removed';
export const AI_NOTICES: Record<AiMetadata, { type: 'info' | 'warning'; text: string }> = {
    'label-kept': { type: 'info', text: 'This image is marked as AI-generated. The cropped image keeps this label.' },
    'c2pa-removed-label-kept': { type: 'warning', text: 'Cropping removes Content Credentials (C2PA). The AI label is kept.' },
    'c2pa-removed': {
        type: 'warning',
        text: 'Cropping removes Content Credentials (C2PA), so networks may no longer label this image as AI-generated. Declare it in the composer if it is.',
    },
};

export interface MediaIssue {
    kind: string;
    type: 'error' | 'warning';
    title: string;
    detail: string;
    /** The media that break the rule: the thumbnails get the badge. */
    mediaIds: number[];
    /** Per-media fact line, when it differs by file (`detail` is the first offender's). */
    details?: Record<number, string>;
    /** The one-click correction, when one exists. */
    fix?: MediaFix;
}

/**
 * A correction for a media issue. An image crop is real (MediaCrop, non-destructive, as the editor's). A video crop,
 * resize and compress need transcoding: the proto simulates them (crop, dimensions and weight updated, nothing re-encoded).
 */
export type MediaFix =
    | { kind: 'crop'; ratio: number }
    | { kind: 'resize'; maxSide?: number; maxWidth?: number }
    | { kind: 'compress'; maxBytes: number };

export interface MediaContext {
    postType?: PostType;
    /** Instagram "Publish via Mobile notification": prod skips almost every media rule. */
    mobileNotif?: boolean;
    /** Set by mediaIssues: a media is still uploading, so "media required" waits. */
    uploading?: boolean;
}

const KB = 1024;
const MB = 1024 * KB;
const GB = 1024 * MB;

const NAMED_RATIOS: [number, string][] = [
    [9 / 16, '9:16'], [1 / 4, '1:4'], [1 / 3, '1:3'], [4 / 5, '4:5'], [3 / 4, '3:4'], [1, '1:1'],
    [5 / 4, '5:4'], [4 / 3, '4:3'], [1.67, '1.67:1'], [16 / 9, '16:9'], [1.91, '1.91:1'], [2, '2:1'], [3, '3:1'], [4, '4:1'],
];

export const isVideo = (m: MediaItem) => m.type === 'video';
/** Lowercase extension from the mime type or the file name; '' for seed media. */
export function extOf(m: MediaItem): string {
    const raw = m.mime?.split('/')[1] ?? m.name?.split('.').pop() ?? '';
    const ext = raw.toLowerCase().replace('svg+xml', 'svg');
    return ext === 'jpeg' ? 'jpg' : ext;
}
const isGif = (m: MediaItem) => extOf(m) === 'gif';

const quarterTurn = (c?: MediaCrop) => c?.rotate === 90 || c?.rotate === 270;
/** Ratio as published: the crop's when there is one; a quarter turn swaps the original's sides. */
export const ratioOf = (m: MediaItem) => m.crop?.ratio ?? (quarterTurn(m.crop) ? m.height / m.width : m.width / m.height);
/** Prod compares ratios rounded to 2 decimals. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** A crop as a rectangle in px of the rotated image (`imageW` × `imageH`), plus that image's size. */
export interface CropRect { left: number; top: number; width: number; height: number; imageW: number; imageH: number }

/** The one geometry of the crop: the editor stages, the output size and the CSS all derive from it. */
export function cropRect(width: number, height: number, c: MediaCrop = NO_CROP): CropRect {
    const [W, H] = quarterTurn(c) ? [height, width] : [width, height];
    const r = c.ratio ?? W / H;
    const [maxW, maxH] = W / H > r ? [H * r, H] : [W, W / r];
    const w = maxW / c.zoom;
    const h = maxH / c.zoom;
    return { left: ((W - w) * c.x) / 100, top: ((H - h) * c.y) / 100, width: w, height: h, imageW: W, imageH: H };
}

/** Inverse of cropRect: the crop that frames `left, top, w` (the height follows the ratio). Clamped to the image. */
export function cropFromRect(width: number, height: number, base: MediaCrop, left: number, top: number, w: number): MediaCrop {
    const full = cropRect(width, height, { ...base, zoom: 1 });
    const zoom = Math.min(ZOOM_MAX, Math.max(1, full.width / w));
    const cw = full.width / zoom;
    const ch = full.height / zoom;
    const pct = (pos: number, slack: number) => (slack > 0.5 ? Math.min(100, Math.max(0, (pos / slack) * 100)) : 50);
    return { ...base, zoom, x: pct(left, full.imageW - cw), y: pct(top, full.imageH - ch) };
}

/** Moves the crop by dx, dy px of the rotated image (clamped to it). */
export function moveCrop(width: number, height: number, c: MediaCrop, dx: number, dy: number): MediaCrop {
    const k = cropRect(width, height, c);
    return cropFromRect(width, height, c, k.left + dx, k.top + dy, k.width);
}

/** Zooms the crop about its centre (1 to ZOOM_MAX). */
export function zoomCrop(width: number, height: number, c: MediaCrop, zoom: number): MediaCrop {
    const k = cropRect(width, height, c);
    const w = cropRect(width, height, { ...c, zoom: 1 }).width / Math.min(ZOOM_MAX, Math.max(1, zoom));
    const h = (w * k.height) / k.width;
    return cropFromRect(width, height, c, k.left + (k.width - w) / 2, k.top + (k.height - h) / 2, w);
}

/**
 * The crop as CSS for an <img> inside a frame at the crop's ratio (position: relative; overflow: hidden).
 * The image is placed absolutely, rotated and flipped about its centre; shared by every renderer.
 */
export function cropStyle(m: Pick<MediaItem, 'width' | 'height' | 'crop'>): Record<string, string> {
    const c = { ...NO_CROP, ...m.crop };
    const k = cropRect(m.width, m.height, c);
    const wf = k.width / k.imageW;
    const hf = k.height / k.imageH;
    const r = k.width / k.height;
    // Box of the rotated image, in % of the frame; its centre places the element.
    const cx = (-k.left / k.width + 1 / (2 * wf)) * 100;
    const cy = (-k.top / k.height + 1 / (2 * hf)) * 100;
    const [ew, eh] = quarterTurn(c) ? [100 / (r * hf), (100 * r) / wf] : [100 / wf, 100 / hf];
    const flip = `scale(${c.flipX ? -1 : 1}, ${c.flipY ? -1 : 1})`;
    return {
        position: 'absolute', 'max-width': 'none', 'max-height': 'none', 'object-fit': 'fill',
        left: `${cx}%`, top: `${cy}%`, width: `${ew}%`, height: `${eh}%`,
        transform: `translate(-50%, -50%) ${flip} rotate(${c.rotate ?? 0}deg)`,
    };
}

/** Output size in px of a crop on a width x height image. */
export function cropSize(width: number, height: number, c?: MediaCrop): { width: number; height: number } {
    const k = cropRect(width, height, { ...NO_CROP, ...c });
    return { width: Math.round(k.width), height: Math.round(k.height) };
}

/** Alt text cap per network (prod); the editor uses the smallest among the selected networks. */
export const ALT_TEXT_MAX: Record<Network, number> = { facebook: 50000, instagram: 1000, linkedin: 4086, twitter: 1000 };

export function formatRatio(r: number): string {
    const named = NAMED_RATIOS.find(([v]) => Math.abs(v - r) < 0.01);
    if (named) return named[1];
    return r >= 1 ? `${r2(r)}:1` : `1:${r2(1 / r)}`;
}

export function formatSize(bytes: number): string {
    if (bytes >= GB) return `${r2(bytes / GB)} GB`;
    if (bytes >= MB) return `${Math.round((bytes / MB) * 10) / 10} MB`;
    return `${Math.round(bytes / KB)} KB`;
}

export function formatDuration(sec: number): string {
    if (sec < 60) return `${Math.round(sec * 10) / 10} s`;
    const s = Math.round(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Collects issues; one per kind and profile, listing every offending media. */
class Issues {
    readonly list: MediaIssue[] = [];
    add(kind: string, type: MediaIssue['type'], title: string, detail: string, offenders: MediaItem[],
        extra: { detailOf?: (m: MediaItem) => string; fix?: MediaFix } = {}): void {
        if (!offenders.length) return;
        const issue: MediaIssue = { kind, type, title, detail, mediaIds: offenders.map(m => m.id) };
        if (extra.detailOf) issue.details = Object.fromEntries(offenders.map(m => [m.id, extra.detailOf!(m)]));
        if (extra.fix) issue.fix = extra.fix;
        this.list.push(issue);
    }
    /** Items beyond `max` are the offenders: they are the ones to remove. */
    count(kind: string, title: string, items: MediaItem[], max: number, noun: string): void {
        if (items.length > max) this.add(kind, 'error', title, `${items.length} ${noun}, limit is ${max}`, items.slice(max));
    }
    mixed(images: MediaItem[], videos: MediaItem[]): boolean {
        if (!images.length || !videos.length) return false;
        this.add('MULTI_MEDIA_TYPE', 'error', "Mixed media aren't allowed", `${plural(images.length, 'image')}, ${plural(videos.length, 'video')}`, [...images, ...videos]);
        return true;
    }
    maxSize(kind: 'IMAGE_MAX_SIZE' | 'VIDEO_MAX_SIZE', items: MediaItem[], max: number): void {
        const over = items.filter(m => (m.sizeBytes ?? 0) > max);
        const title = kind === 'IMAGE_MAX_SIZE' ? 'Image file is too large' : 'Video file is too large';
        const detailOf = (m: MediaItem) => `${formatSize(m.sizeBytes!)}, limit is ${formatSize(max)}`;
        if (over.length) this.add(kind, 'error', title, detailOf(over[0]), over, { detailOf, fix: { kind: 'compress', maxBytes: max } });
    }
    minSize(items: MediaItem[], min: number): void {
        const under = items.filter(m => m.sizeBytes !== undefined && m.sizeBytes < min);
        const detailOf = (m: MediaItem) => `${formatSize(m.sizeBytes!)}, minimum is ${formatSize(min)}`;
        if (under.length) this.add('VIDEO_MIN_SIZE', 'error', 'Video file is too small', detailOf(under[0]), under, { detailOf });
    }
    maxDimension(items: MediaItem[], max: number): void {
        const over = items.filter(m => m.width > max || m.height > max);
        const detailOf = (m: MediaItem) => `${m.width}×${m.height}, maximum is ${max}×${max}`;
        if (over.length) this.add('IMAGE_MAX_DIMENSION', 'error', 'Image resolution is too high', detailOf(over[0]), over, { detailOf, fix: { kind: 'resize', maxSide: max } });
    }
    duration(videos: MediaItem[], min: number, max: number, maxExclusive = false): void {
        const timed = videos.filter(m => m.durationSec !== undefined);
        const long = timed.filter(m => (maxExclusive ? m.durationSec! >= max : m.durationSec! > max));
        const short = timed.filter(m => m.durationSec! < min);
        const longOf = (m: MediaItem) => `${formatDuration(m.durationSec!)}, limit is ${formatDuration(max)}`;
        const shortOf = (m: MediaItem) => `${formatDuration(m.durationSec!)}, minimum is ${formatDuration(min)}`;
        if (long.length) this.add('VIDEO_MAX_DURATION', 'error', 'Video is too long', longOf(long[0]), long, { detailOf: longOf });
        if (short.length) this.add('VIDEO_MIN_DURATION', 'error', 'Video is too short', shortOf(short[0]), short, { detailOf: shortOf });
    }
    /** Too wide / too narrow, as two kinds (prod VIDEO_MAX_RATIO / VIDEO_MIN_RATIO). */
    videoRatio(videos: MediaItem[], min: number, max: number): void {
        const wide = videos.filter(m => r2(ratioOf(m)) > r2(max));
        const narrow = videos.filter(m => r2(ratioOf(m)) < r2(min));
        const wideOf = (m: MediaItem) => `${formatRatio(ratioOf(m))}, maximum is ${formatRatio(max)}`;
        const narrowOf = (m: MediaItem) => `${formatRatio(ratioOf(m))}, minimum is ${formatRatio(min)}`;
        if (wide.length) this.add('VIDEO_MAX_RATIO', 'error', 'Video ratio is too wide', wideOf(wide[0]), wide, { detailOf: wideOf, fix: { kind: 'crop', ratio: max } });
        if (narrow.length) this.add('VIDEO_MIN_RATIO', 'error', 'Video ratio is too narrow', narrowOf(narrow[0]), narrow, { detailOf: narrowOf, fix: { kind: 'crop', ratio: min } });
    }
    /** One exact ratio (Reels, Stories). */
    videoRatioExact(videos: MediaItem[], ratio: number): void {
        const off = videos.filter(m => r2(ratioOf(m)) !== r2(ratio));
        const detailOf = (m: MediaItem) => `${formatRatio(ratioOf(m))}, must be ${formatRatio(ratio)}`;
        if (off.length) this.add('VIDEO_RATIO_RANGE', 'error', 'Video ratio is out of range', detailOf(off[0]), off, { detailOf, fix: { kind: 'crop', ratio } });
    }
    gifNotAnimated(gifs: MediaItem[]): void {
        this.add('GIF_NOT_ANIMATED', 'warning', "GIFs won't be animated", '', gifs);
    }
}

function split(items: MediaItem[]) {
    return { images: items.filter(m => !isVideo(m)), videos: items.filter(isVideo) };
}

function facebook(items: MediaItem[], ctx: MediaContext, out: Issues): void {
    const { images, videos } = split(items);
    if (out.mixed(images, videos)) return;
    out.count('VIDEO_MAX_COUNT', 'Too many videos', videos, 1, 'videos');
    if (ctx.postType === 'story') out.count('MEDIA_MAX_COUNT', 'Too many media', items, 1, 'media');
    out.maxSize('IMAGE_MAX_SIZE', images, ctx.postType === 'story' ? 4 * MB : 30 * MB);
    out.maxDimension(images, 30000);
    if (images.length > 1) out.gifNotAnimated(images.filter(isGif));
    if (ctx.postType === 'reel') out.duration(videos, 3, 90);
    else if (ctx.postType === 'story') out.duration(videos, 3, 60);
    else out.duration(videos, 1, 45 * 60);
    if (ctx.postType === 'reel' || ctx.postType === 'story') out.videoRatioExact(videos, 9 / 16);
    else out.videoRatio(videos, 1 / 4, 4);
    out.maxSize('VIDEO_MAX_SIZE', videos, 10 * GB);
}

function instagram(items: MediaItem[], ctx: MediaContext, out: Issues): void {
    if (!items.length) {
        if (!ctx.uploading) out.list.push({ kind: 'MEDIA_REQUIRED', type: 'error', title: 'An image or a video is required', detail: '', mediaIds: [] });
        return;
    }
    if (ctx.mobileNotif) return;
    const { images, videos } = split(items);
    const single = ctx.postType === 'reel' || ctx.postType === 'story';
    out.count('MEDIA_MAX_COUNT', 'Too many media', items, single ? 1 : 10, 'media');

    const [min, max] = ctx.postType === 'story' ? [0.01, 10] : [9 / 16, 1.91];
    const outOfRange = images.filter(m => r2(ratioOf(m)) < r2(min) || r2(ratioOf(m)) > r2(max));
    const recommended = ctx.postType === 'story' ? [9 / 16] : [4 / 5, 3 / 4];
    // The fix crops to the first recommended ratio: cropping to the nearest bound would trade the error for the warning.
    const toRecommended: MediaFix = { kind: 'crop', ratio: recommended[0] };
    const rangeOf = (m: MediaItem) => `${formatRatio(ratioOf(m))}, must be within ${formatRatio(min)} and ${formatRatio(max)}`;
    if (outOfRange.length) out.add('IMAGE_RATIO_RANGE', 'error', 'Image ratio is out of range', rangeOf(outOfRange[0]), outOfRange, { detailOf: rangeOf, fix: toRecommended });
    const notRecommended = images.filter(m => !outOfRange.includes(m) && !recommended.some(r => r2(r) === r2(ratioOf(m))));
    const recoOf = (m: MediaItem) => `${formatRatio(ratioOf(m))}, recommended is ${recommended.map(formatRatio).join(' or ')}`;
    if (notRecommended.length) {
        out.add('IMAGE_RECOMMENDED_RATIO', 'warning', "Image ratio isn't the recommended one", recoOf(notRecommended[0]), notRecommended, { detailOf: recoOf, fix: toRecommended });
    }
    out.maxSize('IMAGE_MAX_SIZE', images, 8 * MB);
    const svg = images.filter(m => extOf(m) === 'svg');
    if (svg.length) out.add('IMAGE_FORMAT_UNSUPPORTED', 'error', "Image format isn't supported", "svg files aren't accepted", svg);
    out.gifNotAnimated(images.filter(isGif));

    if (ctx.postType === 'reel') {
        out.duration(videos, 3, 900);
        out.videoRatio(videos, 0.01, 10);
        const off = videos.filter(m => r2(ratioOf(m)) !== r2(9 / 16));
        const recoOf = (m: MediaItem) => `${formatRatio(ratioOf(m))}, recommended is 9:16`;
        if (off.length) out.add('VIDEO_RECOMMENDED_RATIO', 'warning', "Video ratio isn't the recommended one", recoOf(off[0]), off, { detailOf: recoOf, fix: { kind: 'crop', ratio: 9 / 16 } });
        out.maxSize('VIDEO_MAX_SIZE', videos, 1 * GB);
    } else if (ctx.postType === 'story') {
        out.duration(videos, 3, 60);
        out.videoRatio(videos, 0.01, 10);
        out.maxSize('VIDEO_MAX_SIZE', videos, 100 * MB);
    } else {
        // Prod: feed videos must be under 60 s (the check is >= 60).
        out.duration(videos, 3, 60, true);
        out.videoRatio(videos, 4 / 5, 16 / 9);
        out.maxSize('VIDEO_MAX_SIZE', videos, 100 * MB);
    }
    const wide = videos.filter(m => m.width > 1920);
    const widthOf = (m: MediaItem) => `${m.width} px, maximum is 1920 px`;
    if (wide.length) out.add('VIDEO_MAX_WIDTH', 'error', 'Video is wider than allowed', widthOf(wide[0]), wide, { detailOf: widthOf, fix: { kind: 'resize', maxWidth: 1920 } });
}

function linkedin(items: MediaItem[], _ctx: MediaContext, out: Issues): void {
    const { images, videos } = split(items);
    if (out.mixed(images, videos)) return;
    out.count('VIDEO_MAX_COUNT', 'Too many videos', videos, 1, 'videos');
    out.count('IMAGE_MAX_COUNT', 'Too many images', images, 20, 'images');
    out.maxSize('IMAGE_MAX_SIZE', images, 8 * MB);
    out.maxDimension(images, 6012);
    out.duration(videos, 3, 30 * 60);
    out.maxSize('VIDEO_MAX_SIZE', videos, 500 * MB);
    out.minSize(videos, 75 * KB);
}

function twitter(items: MediaItem[], _ctx: MediaContext, out: Issues): void {
    const { images, videos } = split(items);
    if (out.mixed(images, videos)) return;
    out.count('VIDEO_MAX_COUNT', 'Too many videos', videos, 1, 'videos');
    out.count('IMAGE_MAX_COUNT', 'Too many images', images, 4, 'images');
    const gifs = images.filter(isGif);
    const stills = images.filter(m => !isGif(m));
    // Prod has no short title for this one: its full message stands in.
    if (gifs.length && images.length > 1) out.add('TWITTER_TOO_MANY_GIFS', 'error', 'Posts with multiple images cannot contain GIF on X (Twitter).', '', gifs);
    out.maxSize('IMAGE_MAX_SIZE', gifs, 15 * MB);
    out.maxSize('IMAGE_MAX_SIZE', stills, 5 * MB);
    const badFormat = images.filter(m => extOf(m) && !['png', 'jpg', 'gif'].includes(extOf(m)));
    if (badFormat.length) out.add('IMAGE_FORMAT_UNSUPPORTED', 'error', "Image format isn't supported", `${extOf(badFormat[0])} files aren't accepted`, badFormat);
    out.maxDimension(gifs, 2048);
    out.maxDimension(stills, 8192);
    const tiny = images.filter(m => m.width < 4 || m.height < 4);
    if (tiny.length) out.add('IMAGE_MIN_DIMENSION', 'error', 'Image resolution is too low', `${tiny[0].width}×${tiny[0].height}, minimum is 4×4`, tiny);
    out.duration(videos, 0.5, 140);
    out.videoRatio(videos, 1 / 3, 3);
    const small = videos.filter(m => m.width < 32 || m.height < 32);
    if (small.length) out.add('VIDEO_MIN_RESOLUTION', 'error', 'Video resolution is too low', `${small[0].width}×${small[0].height}, minimum is 32×32`, small);
    out.maxSize('VIDEO_MAX_SIZE', videos, 512 * MB);
}

/** The strictest media cap among the networks, as one sentence (X, then Instagram, LinkedIn, Facebook). */
const LIMIT_HINTS: [Network, string][] = [
    ['twitter', 'Up to 4 images or 1 video for X (Twitter)'],
    ['instagram', 'Up to 10 images or videos for Instagram'],
    ['linkedin', 'Up to 20 images or 1 video for LinkedIn'],
    ['facebook', 'Any number of images, or 1 video, for Facebook'],
];
export function mediaLimitHint(networks: Network[]): string {
    return LIMIT_HINTS.find(([n]) => networks.includes(n))?.[1] ?? '';
}

/** Display aid (media tray status line): per-network count caps, from the validators above. */
const COUNT_CAPS: Record<Network, { image: number; video: number }> = {
    twitter: { image: 4, video: 1 },
    instagram: { image: 10, video: 10 },
    linkedin: { image: 20, video: 1 },
    facebook: { image: Infinity, video: 1 },
};
const NETWORK_LABELS: Record<Network, string> = { twitter: 'X (Twitter)', instagram: 'Instagram', linkedin: 'LinkedIn', facebook: 'Facebook' };

/** "3 of 4 for X (Twitter)": the strictest cap among the networks for this kind of media; '' when uncapped or mixed. */
export function mediaCountLine(networks: Network[], images: number, videos: number): string {
    if ((images && videos) || (!images && !videos)) return '';
    const kind = videos ? 'video' : 'image';
    const capped = LIMIT_HINTS.map(([n]) => n).filter(n => networks.includes(n) && Number.isFinite(COUNT_CAPS[n][kind]));
    if (!capped.length) return '';
    const n = capped.reduce((a, b) => (COUNT_CAPS[b][kind] < COUNT_CAPS[a][kind] ? b : a));
    return `${images || videos} of ${COUNT_CAPS[n][kind]} for ${NETWORK_LABELS[n]}`;
}

/** Upload-time caps of the prod uploader (`publishing-media-upload.service.ts`); network rules come later. */
export const UPLOAD_MAX_BYTES = { image: 30 * MB, gif: 15 * MB, video: 10 * GB };

const BY_NETWORK: Record<Network, (items: MediaItem[], ctx: MediaContext, out: Issues) => void> = { facebook, instagram, linkedin, twitter };

/** Media issues of one profile's effective media. Items still uploading are not judged yet. */
export function mediaIssues(network: Network, items: MediaItem[], ctx: MediaContext = {}): MediaIssue[] {
    const out = new Issues();
    const ready = items.filter(m => !m.upload);
    BY_NETWORK[network](ready, { ...ctx, uploading: ready.length < items.length }, out);
    return out.list;
}

// ── Per-file issues and their fixes (flag media-issue-per-file) ──────────────

/** One problem of one file, merged across the networks that raise it. */
export interface MediaFileIssue {
    media: MediaItem;
    /** 1-based position in the tray. */
    position: number;
    kind: string;
    type: MediaIssue['type'];
    title: string;
    detail: string;
    networks: Network[];
    fix?: MediaFix;
}

const SET_LEVEL = new Set(['MULTI_MEDIA_TYPE']);

/** Stricter of two fixes of the same kind (resize, compress); a crop keeps the first network's ratio. */
function stricter(a: MediaFix | undefined, b: MediaFix | undefined): boolean {
    if (!a || !b || a.kind !== b.kind) return false;
    if (a.kind === 'compress' && b.kind === 'compress') return b.maxBytes < a.maxBytes;
    if (a.kind === 'resize' && b.kind === 'resize') return (b.maxSide ?? b.maxWidth ?? Infinity) < (a.maxSide ?? a.maxWidth ?? Infinity);
    return false;
}

/**
 * The issues of every judged profile, one row per (file, rule), naming the networks. Post-level issues
 * (media required) have no file and stay in the preview column. Rows follow the tray order, errors first per file.
 */
export function mediaFileIssues(items: MediaItem[], judged: { network: Network; issues: MediaIssue[] }[]): MediaFileIssue[] {
    const rows = new Map<string, MediaFileIssue>();
    for (const { network, issues } of judged) {
        for (const issue of issues) {
            // Mixed media flags every file: no file is the culprit, so it stays a post-level issue (preview column).
            if (SET_LEVEL.has(issue.kind)) continue;
            for (const id of issue.mediaIds) {
                const index = items.findIndex(m => m.id === id);
                if (index < 0) continue;
                const key = `${id}-${issue.kind}`;
                const detail = issue.details?.[id] ?? issue.detail;
                const row = rows.get(key);
                if (!row) {
                    rows.set(key, { media: items[index], position: index + 1, kind: issue.kind, type: issue.type, title: issue.title, detail, networks: [network], fix: issue.fix });
                    continue;
                }
                if (!row.networks.includes(network)) row.networks.push(network);
                if (issue.type === 'error') row.type = 'error';
                if (stricter(row.fix, issue.fix)) Object.assign(row, { fix: issue.fix, detail });
            }
        }
    }
    const rank = (t: MediaIssue['type']) => (t === 'error' ? 0 : 1);
    return [...rows.values()].sort((a, b) => a.position - b.position || rank(a.type) - rank(b.type));
}

/** The change a fix makes to the file. Resize and compress are simulated (weight scales with the pixel count). */
export function applyMediaFix(m: MediaItem, fix: MediaFix): Partial<MediaItem> {
    if (fix.kind === 'crop') return { crop: { ...NO_CROP, rotate: m.crop?.rotate ?? 0, flipX: m.crop?.flipX ?? false, flipY: m.crop?.flipY ?? false, ratio: fix.ratio } };
    if (fix.kind === 'compress') return { sizeBytes: Math.min(m.sizeBytes ?? 0, Math.floor(fix.maxBytes * 0.9)) };
    const k = Math.min(1, (fix.maxSide ?? Infinity) / Math.max(m.width, m.height), (fix.maxWidth ?? Infinity) / m.width);
    return {
        width: Math.floor(m.width * k), height: Math.floor(m.height * k),
        ...(m.sizeBytes !== undefined ? { sizeBytes: Math.round(m.sizeBytes * k * k) } : {}),
    };
}

/** The fix as a button label: "Crop to 4:5", "Resize to 6012 px", "Compress under 8 MB". */
export function mediaFixLabel(fix: MediaFix): string {
    if (fix.kind === 'crop') return `Crop to ${formatRatio(fix.ratio)}`;
    if (fix.kind === 'compress') return `Compress under ${formatSize(fix.maxBytes)}`;
    return fix.maxSide ? `Resize to ${fix.maxSide} px` : `Resize to ${fix.maxWidth} px wide`;
}

export const networkLabel = (n: Network) => NETWORK_LABELS[n];
