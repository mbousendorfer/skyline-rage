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
