import type { FeatureFlag } from './flags';

/** Pitch topic 5, labels in the composer header. Owned by that branch only. */
export const LABELS_FLAGS: readonly FeatureFlag[] = [
    { key: 'labels-header-dropdowns', label: 'A: one dropdown per rule', description: 'Labels move to the header. Each mandatory rule gets its own dropdown, the other labels share one. Wins over B.' },
    { key: 'labels-header-chips', label: 'B: chips and dropdowns', description: 'Labels move to the header as removable chips, with one dropdown per unmet rule and an Add label button.' },
];
