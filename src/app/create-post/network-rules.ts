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
export const TRUNCATE_AT = { linkedin: 700, instagram: 125 } as const;
/** Proto tip, not a prod rule: X posts under this length perform best. */
export const X_SHORT = 100;


/** One selected profile's post, as the network will publish it. */
export interface TipPost { text: string; media: { alt?: string }[] }

export interface Tip {
    key: string;
    title: string;
    detail: string;
    /** done/todo are checked against the post; info is a standing tip. */
    status: 'done' | 'todo' | 'info';
}

type Rule = { key: string; title: string; detail: string; pass?: (p: TipPost, n: Network) => boolean };

const hasText = (p: TipPost) => p.text.trim().length > 0;
const shorterThan = (max: number) => (p: TipPost, n: Network) => hasText(p) && captionLength(p.text, n) <= max;
const hashtagsBetween = (min: number, max: number) => (p: TipPost) => hasText(p) && hashtagCount(p.text) >= min && hashtagCount(p.text) <= max;
const hasMedia = (p: TipPost) => p.media.length > 0;

/**
 * Proto additions, not prod rules: best practices shown in the Recommendations tab.
 * Thresholds shared with the preview's info issues come from network-rules.ts.
 */
const RULES: Record<Network, Rule[]> = {
    facebook: [
        { key: 'FB_SHORT', title: 'Keep it short', detail: 'Posts under 250 characters get more engagement', pass: shorterThan(250) },
        { key: 'FB_MEDIA', title: 'Add an image or a video', detail: 'Visual posts stand out in the feed', pass: hasMedia },
        { key: 'FB_HASHTAGS', title: 'Go easy on hashtags', detail: 'One or two at most; they matter less on Facebook' },
    ],
    instagram: [
        { key: 'IG_HOOK', title: `Fit the caption in ${TRUNCATE_AT.instagram} characters`, detail: 'Longer captions are cut before "more" in the feed', pass: shorterThan(TRUNCATE_AT.instagram) },
        { key: 'IG_HASHTAGS', title: 'Use 3 to 5 hashtags', detail: 'A few relevant hashtags reach further than 30 generic ones', pass: hashtagsBetween(3, 5) },
        { key: 'IG_ALT', title: 'Describe every image', detail: 'Alt text makes the post accessible and searchable', pass: p => hasMedia(p) && p.media.every(m => !!m.alt?.trim()) },
        { key: 'IG_LINKS', title: 'Links are not clickable', detail: 'Point to the link in bio, or use PulseLink' },
    ],
    linkedin: [
        { key: 'LI_HOOK', title: `Keep it under ${TRUNCATE_AT.linkedin} characters`, detail: 'LinkedIn cuts longer posts with "see more"', pass: shorterThan(TRUNCATE_AT.linkedin) },
        { key: 'LI_HASHTAGS', title: 'Use up to 3 hashtags', detail: 'More than 3 reads as spam', pass: hashtagsBetween(1, 3) },
        { key: 'LI_MEDIA', title: 'Add a visual', detail: 'Posts with an image or a document get more comments', pass: hasMedia },
        { key: 'LI_QUESTION', title: 'End with a question', detail: 'Inviting replies helps the post travel' },
    ],
    twitter: [
        { key: 'X_SHORT', title: `Stay under ${X_SHORT} characters`, detail: 'Shorter posts get more engagement', pass: shorterThan(X_SHORT) },
        { key: 'X_HASHTAGS', title: 'Use 1 or 2 hashtags', detail: 'More hashtags lower engagement on X', pass: hashtagsBetween(1, 2) },
        { key: 'X_MEDIA', title: 'Add an image or a video', detail: 'Posts with media get more reposts', pass: hasMedia },
    ],
};

/** A checked tip is done only when every selected profile of the network passes it; an empty post passes nothing. */
export function networkTips(network: Network, posts: TipPost[]): Tip[] {
    return RULES[network].map(({ key, title, detail, pass }) => ({
        key, title, detail,
        status: !pass ? 'info' : posts.length && posts.every(p => pass(p, network)) ? 'done' : 'todo',
    }));
}
