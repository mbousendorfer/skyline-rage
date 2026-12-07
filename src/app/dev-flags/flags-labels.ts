import type { FeatureFlag } from './flags';

/** Pitch topic 5, labels in the composer header. Owned by that branch only. */
export const LABELS_FLAGS: readonly FeatureFlag[] = [
    { key: 'labels-in-header', label: 'Labels in the header', description: 'Applied labels show in the header as removable chips, with one dropdown per unmet mandatory rule and an Add label button.' },
];
