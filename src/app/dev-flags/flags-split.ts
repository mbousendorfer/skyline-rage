import type { FeatureFlag } from './flags';

/** Group of posts option as a dropdown instead of a modal. Owned by that branch only. */
export const SPLIT_FLAGS: readonly FeatureFlag[] = [
    { key: 'split-option-dropdown', label: 'Group of posts option as a dropdown', description: 'The split button opens a menu with the two choices and their descriptions, applied on click, instead of the modal.' },
];
