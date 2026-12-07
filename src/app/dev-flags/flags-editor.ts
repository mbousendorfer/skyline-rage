import type { FeatureFlag } from './flags';

/** Text editor: a toggle opens it in a large modal with hashtags, custom fields and counters always visible. */
export const EDITOR_EXPAND = 'editor-expand';
export const EDITOR_FLAGS: readonly FeatureFlag[] = [
    { key: EDITOR_EXPAND, label: 'Expanded editor', description: 'An expand button in the editor toolbar opens the text in a large modal, with hashtag lists, custom fields, character counts and the Writing Assistant always visible.' },
];
