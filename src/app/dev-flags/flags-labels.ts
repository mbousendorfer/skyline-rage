import type { FeatureFlag } from './flags';

/** Pitch topic 5, labels in the composer header. Owned by that branch only. */
export const LABELS_FLAGS: readonly FeatureFlag[] = [
    { key: 'labels-in-header', label: 'Labels in the header', description: 'Applied labels show in the header as removable chips, with a Missing indication naming the unmet mandatory rules and an Add label button.' },
];
