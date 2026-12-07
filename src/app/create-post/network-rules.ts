/** The four networks this prototype covers (TikTok and YouTube are out of scope). */
export type Network = 'facebook' | 'instagram' | 'linkedin' | 'twitter';

/** Compose-panel order. The preview panel keeps its own order (see PREVIEW_ORDER). */
export const NETWORKS: Network[] = ['facebook', 'instagram', 'linkedin', 'twitter'];

export interface NetworkRule {
    label: string;
    /** ap-symbol id of the brand mark. */
    symbol: string;
    /** ap-symbol color name. */
    color: string;
    /** Header tint for option cards and customization cards. */
    tint: string;
    /** Caption limit, from prod features-by-service. */
    captionMax: number;
}

export const NETWORK_RULES: Record<Network, NetworkRule> = {
    facebook:  { label: 'Facebook',    symbol: 'facebook-official',   color: 'facebook',  tint: 'var(--ref-color-facebook-10)',  captionMax: 10000 },
    instagram: { label: 'Instagram',   symbol: 'instagram-official',  color: 'instagram', tint: 'var(--ref-color-instagram-10)', captionMax: 2200 },
    linkedin:  { label: 'LinkedIn',    symbol: 'linkedin-official',   color: 'linkedin',  tint: 'var(--ref-color-linkedin-10)',  captionMax: 3000 },
    twitter:   { label: 'X (Twitter)', symbol: 'x-official', color: 'twitter',   tint: 'var(--ref-color-twitter-10)',   captionMax: 280 },
};

/**
 * Caption length as the network counts it. X counts every URL as 23 characters (t.co).
 * ponytail: plain code-unit length otherwise, and no twitter-text weighting of emoji or CJK; use twitter-text if it matters.
 */
export function captionLength(text: string, network: Network): number {
    return network === 'twitter' ? text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length : text.length;
}

export function hashtagCount(text: string): number {
    return text.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0;
}

/** Proto tips, not prod rules: characters shown before "see more" / "more" in the feed. */
export const TRUNCATE_AT = { linkedin: 210, instagram: 125 } as const;
/** Proto tip, not a prod rule: X posts under this length perform best. */
export const X_SHORT = 100;


/** One selected profile's post, as the network will publish it (built from the composer's effective options). */
export interface TipPost {
    text: string;
    media: { type: 'image' | 'video'; width: number; height: number; alt?: string; durationSec?: number }[];
    /** Raw text has an @mention (resolved text drops the @ on Facebook and LinkedIn). */
    mentions?: boolean;
    postType?: 'post' | 'reel' | 'story';
    /** First comment that will publish (empty when off). */
    firstComment?: string;
    /** Location that will publish. */
    place?: boolean;
    pulseLink?: boolean;
    /** PulseLink can be switched on (not on a story or with a mobile notification). */
    pulseLinkAvailable?: boolean;
    poll?: boolean;
}

export interface Tip {
    key: string;
    title: string;
    detail: string;
    /** done/todo are checked against the post; info is a standing tip. */
    status: 'done' | 'todo' | 'info';
}

/** applies: the tip only shows when one of the posts has the content it is about (video, link, image…). */
type Rule = { key: string; title: string; detail: string; applies?: (p: TipPost) => boolean; pass?: (p: TipPost) => boolean };

const URL_RE = /https?:\/\/\S+|\bwww\.\S+/i;
const hasText = (p: TipPost) => p.text.trim().length > 0;
const firstLine = (p: TipPost) => p.text.trim().split('\n')[0];
const images = (p: TipPost) => p.media.filter(m => m.type === 'image');
const videos = (p: TipPost) => p.media.filter(m => m.type === 'video');
const hasImage = (p: TipPost) => images(p).length > 0;
const hasVideo = (p: TipPost) => videos(p).length > 0;
const hasLink = (p: TipPost) => URL_RE.test(p.text);
const hasMedia = (p: TipPost) => p.media.length > 0;
const isStory = (p: TipPost) => p.postType === 'story';
const tags = (p: TipPost) => hashtagCount(p.text) + hashtagCount(p.firstComment ?? '');
const between = (min: number, max: number) => (p: TipPost) => hasText(p) && tags(p) >= min && tags(p) <= max;
const altOnImages = (p: TipPost) => images(p).every(m => !!m.alt?.trim());
/** 9:16, within 2%. */
const allVertical = (p: TipPost) => videos(p).every(m => m.height > 0 && Math.abs(m.width / m.height - 9 / 16) < 0.02);
const asksQuestion = (p: TipPost) => p.text.includes('?');
const ALT = { key: 'ALT', title: 'Describe every image', detail: 'Alt text makes the post accessible and searchable', applies: hasImage, pass: altOnImages };

/**
 * Proto additions, not prod rules: best practices for the Recommendations tab, from the networks' own guides
 * (OFFICIAL_GUIDES) and Sprout Social, Hootsuite and Buffer. Info tips carry their message in the title.
 */
const RULES: Record<Network, Rule[]> = {
    facebook: [
        { key: 'FB_SHORT', title: 'Keep it short', detail: 'Posts under 50 characters get the most engagement', applies: p => !isStory(p), pass: p => hasText(p) && p.text.trim().length <= 50 },
        { key: 'FB_MEDIA', title: 'Add an image or a video', detail: 'Visual posts stand out in the feed', pass: hasMedia },
        { key: 'FB_QUESTION', title: 'Ask a question', detail: 'Questions get more comments than link posts', applies: p => !isStory(p), pass: asksQuestion },
        { key: 'FB_HASHTAGS', title: 'Use 2 hashtags at most', detail: 'Hashtags matter less on Facebook', applies: p => !isStory(p), pass: between(0, 2) },
        { key: 'FB_VERTICAL', title: 'Go vertical for video', detail: 'Use 9:16: most people watch on a phone', applies: hasVideo, pass: allVertical },
        { ...ALT, key: 'FB_ALT' },
        { key: 'FB_LINKS', title: 'Posts built around a link reach fewer people', detail: '', applies: p => hasLink(p) && !isStory(p) },
        { key: 'FB_ORIGINAL', title: 'Original content gets the widest reach', detail: '' },
    ],
    instagram: [
        { key: 'IG_HOOK', title: `Hook in the first ${TRUNCATE_AT.instagram} characters`, detail: 'Keep the first line short: the rest hides behind "more"', applies: p => !isStory(p), pass: p => hasText(p) && firstLine(p).length <= TRUNCATE_AT.instagram },
        { key: 'IG_HASHTAGS', title: 'Use 1 to 5 hashtags', detail: 'A few relevant hashtags, in the caption or the first comment', applies: p => !isStory(p), pass: between(1, 5) },
        { key: 'IG_VERTICAL', title: 'Shoot Reels in 9:16', detail: 'Vertical video fills the screen', applies: hasVideo, pass: allVertical },
        { key: 'IG_REEL_LENGTH', title: 'Keep Reels under 60 seconds', detail: 'Short Reels get watched to the end', applies: p => videos(p).some(m => !!m.durationSec), pass: p => videos(p).every(m => (m.durationSec ?? 0) <= 60) },
        { key: 'IG_LOCATION', title: 'Add a location', detail: 'Posts with a place show up in local searches', applies: p => !hasVideo(p) && !isStory(p), pass: p => !!p.place },
        { ...ALT, key: 'IG_ALT' },
        { key: 'IG_LINKS', title: 'Use PulseLink for this link', detail: "Links in captions aren't clickable", applies: p => hasLink(p) && !!p.pulseLinkAvailable, pass: p => !!p.pulseLink },
        { key: 'IG_CTA', title: 'End with a call to action', detail: '', applies: p => !isStory(p) },
        { key: 'IG_KEYWORDS', title: 'Use words people search for', detail: '', applies: p => !isStory(p) },
    ],
    linkedin: [
        { key: 'LI_HOOK', title: `Hook in the first ${TRUNCATE_AT.linkedin} characters`, detail: 'Only the opening shows before "see more"', pass: p => hasText(p) && firstLine(p).length <= TRUNCATE_AT.linkedin },
        { key: 'LI_HASHTAGS', title: 'Use 3 to 5 hashtags', detail: "LinkedIn's own advice for Pages", pass: between(3, 5) },
        { key: 'LI_MEDIA', title: 'Add an image or a video', detail: 'Images double the comment rate', applies: p => !p.poll, pass: hasMedia },
        { key: 'LI_MENTION', title: 'Mention people or Pages', detail: 'Mentions bring their network into the conversation', pass: p => !!p.mentions },
        { key: 'LI_QUESTION', title: 'End with a question', detail: 'Invite replies, not likes', applies: p => !p.poll, pass: asksQuestion },
        { key: 'LI_BREAKS', title: 'Break up long text', detail: 'Short paragraphs are easier to read on a phone', applies: p => p.text.length > 300, pass: p => p.text.includes('\n') },
        { ...ALT, key: 'LI_ALT' },
        { key: 'LI_LINKS', title: 'Links may reach more people in the first comment: test it', detail: '', applies: p => hasLink(p) && !p.firstComment },
    ],
    twitter: [
        { key: 'X_HASHTAGS', title: 'Use 2 hashtags at most', detail: 'More hashtags lower engagement', pass: between(0, 2) },
        { key: 'X_MEDIA', title: 'Add an image or a video', detail: 'Native media gets more reposts', pass: hasMedia },
        { key: 'X_VERTICAL', title: 'Prefer vertical video', detail: 'Use 9:16 for the mobile timeline', applies: hasVideo, pass: allVertical },
        { ...ALT, key: 'X_ALT' },
        { key: 'X_LINKS', title: 'Posts with links get less reach', detail: '', applies: hasLink },
    ],
};

/** The networks' own best-practice pages. X has no live one (business.x.com's page is gone). */
export const OFFICIAL_GUIDES: Partial<Record<Network, { label: string; url: string }>> = {
    facebook: { label: "Facebook's guide", url: 'https://creators.facebook.com/how-to-get-your-content-seen-on-facebook' },
    instagram: { label: "Meta's Reels guide", url: 'https://creators.facebook.com/reels-best-practices-tips-tricks' },
    linkedin: { label: "LinkedIn's guide", url: 'https://business.linkedin.com/marketing-solutions/linkedin-pages/linkedin-company-page-best-practices' },
};

const ORDER = { todo: 0, done: 1, info: 2 } as const;

/**
 * Tips that apply to at least one post, to-do first. A checked tip is done only when every post it applies to
 * passes it; an empty post passes nothing.
 */
export function networkTips(network: Network, posts: TipPost[]): Tip[] {
    return RULES[network]
        .map(({ key, title, detail, applies, pass }) => {
            const scope = applies ? posts.filter(applies) : posts;
            if (applies && !scope.length) return null;
            const status: Tip['status'] = !pass ? 'info' : scope.length && scope.every(pass) ? 'done' : 'todo';
            return { key, title, detail, status };
        })
        .filter((t): t is Tip => t !== null)
        .sort((a, b) => ORDER[a.status] - ORDER[b.status]);
}
