import type { FeatureFlag } from './flags';

/** Priority 2, what goes out and where: default selection, customization visibility. Owned by that branch only. */
export const DESTINATION_FLAGS: readonly FeatureFlag[] = [
    {
        key: 'no-default-profile',
        label: 'No profile selected by default',
        description: 'The composer opens with no profile checked, even from the Inbox, and suggests one instead. Read when the composer opens: reload after switching.',
    },
    {
        key: 'customization-visible',
        label: 'Show customized posts in the base post',
        description: 'Names the customized profiles above the editor, warns when an edit won’t reach them, and offers to apply a text fix to them too.',
    },
];
