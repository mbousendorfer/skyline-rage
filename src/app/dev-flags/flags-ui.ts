import type { FeatureFlag } from './flags';

/** Interface: a whole new visual world over the same composer. Only the DS base tokens (--ref-*) are kept. */
export const UI_2026 = 'ui-2026';
export const UI_FLAGS: readonly FeatureFlag[] = [
    { key: UI_2026, label: 'UI 2026', description: 'An unboxed restyle of the composer and its modals: tone and whitespace instead of borders, type-led hierarchy, shadows only on what floats. Keeps the DS base tokens, drops its component look.' },
];
