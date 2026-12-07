import type { FeatureFlag } from './flags';

/** Media block: offer to customize posts whose network wants another crop. */
export const MEDIA_AUTO_CROP = 'media-auto-crop-customize';
export const MEDIA_FLAGS: readonly FeatureFlag[] = [
    { key: MEDIA_AUTO_CROP, label: 'Auto-crop customize', description: "When a base image fits none of a network's recommended sizes, the Media block offers to customize those posts with the right crop applied." },
];
