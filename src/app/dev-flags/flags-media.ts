import type { FeatureFlag } from './flags';

/** Priority 1, media: check and fix files before publishing. Owned by that branch only. */
export const MEDIA_FLAGS: readonly FeatureFlag[] = [
    {
        key: 'media-issue-per-file',
        label: 'Per-file media issues',
        description: 'Marks the failing thumbnail and lists each problem under the media: file, network, rule, and a one-click fix (crop, resize, compress).',
    },
    {
        key: 'media-replace-reorder',
        label: 'Replace media',
        description: 'Adds Replace on each thumbnail: the new file takes the same place and keeps its alt text and crop ratio. Reorder (drag, keyboard) is already on main.',
    },
];
