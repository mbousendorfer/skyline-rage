import { ComposeStateService, MediaItem } from '../../compose-state';
import { LIBRARY_ASSETS } from '../media-library-modal';

/**
 * Phase 1 only (MEDIA-EDITOR.md): `?demo=<scenario>` seeds the post and opens the editor, so the two directions
 * are captured on the same scenarios. Removed with the direction switch once a direction is chosen.
 */
const byName = (name: string) => LIBRARY_ASSETS.find(a => a.name === name)!;
const MB = 1024 * 1024;
/** A library asset by name, or one with overrides (file name, size, weight) for the media-fix scenarios. */
type Seed = string | [string, Partial<MediaItem>];
const SCENARIOS: Record<string, { media: Seed[]; start?: number; focusAlt?: boolean; noEditor?: boolean; setup?: (s: ComposeStateService) => void }> = {
    one: { media: [] },
    five: { media: ['kitchen-team.jpg', 'sofa-green.jpg', 'reading-chair.jpg', 'living-room-wide.jpg', 'showroom-tour.mp4'] },
    portrait: { media: ['kitchen-team.jpg'] },
    locked: { media: ['sofa-detail.jpg'], setup: s => s.updateOptions('instagram', null, { userTags: [{ id: 't1', x: 40, y: 50, username: 'sarah_design' }] }) },
    ai: { media: ['ai-living-room.jpg', 'ai-bedroom-c2pa.jpg', 'c2pa-exterior.jpg'] },
    ai2: { media: ['ai-living-room.jpg', 'ai-bedroom-c2pa.jpg', 'c2pa-exterior.jpg'], start: 1 },
    ai3: { media: ['ai-living-room.jpg', 'ai-bedroom-c2pa.jpg', 'c2pa-exterior.jpg'], start: 2 },
    video: { media: ['showroom-tour.mp4'] },
    unreadable: { media: ['interview.hevc.mp4'] },
    // The seed customizes the Facebook profile: its own options need the Story too.
    story: { media: ['showroom-tour.mp4'], setup: s => {
        s.updateOptions('instagram', null, { postType: 'story' });
        s.updateOptions('facebook', null, { postType: 'story' });
        for (const p of s.selectedProfiles()) if (s.profileNetwork(p.id) === 'facebook') s.updateOptions('facebook', p.id, { postType: 'story' });
    } },
    alt: { media: ['kitchen-team.jpg', 'sofa-green.jpg'], focusAlt: true },
    // editLock: no profile selected, every edit locked.
    noprofile: { media: ['kitchen-team.jpg'], setup: s => s.setSelected([]) },
    // Story on every selected network: "Video thumbnails are not available for …", picker locked.
    storyall: { media: ['showroom-tour.mp4'], setup: s => {
        s.setSelected(checkedOn(s, ['facebook', 'instagram']));
        for (const p of s.selectedProfiles()) s.updateOptions(s.profileNetwork(p.id) as 'facebook' | 'instagram', p.id, { postType: 'story' });
        s.updateOptions('instagram', null, { postType: 'story' });
        s.updateOptions('facebook', null, { postType: 'story' });
    } },
    // Instagram only, not a Reel (carousel): no uploaded thumbnail (customThumbAllowed false).
    igcarousel: { media: ['kitchen-team.jpg', 'showroom-tour.mp4'], start: 1, setup: s => s.setSelected(checkedOn(s, ['instagram'])) },

    // ── Priority 1, media fix (flags media-issue-per-file, media-replace-reorder): the tray only, no editor ──
    // One image at the recommended 4:5, light enough for every network.
    'fix-ok': { noEditor: true, media: [['kitchen-team.jpg', { sizeBytes: 1.4 * MB }]] },
    // 12 MB: over Instagram and LinkedIn (8 MB) and X (5 MB); Instagram has no pixel cap for images.
    'fix-big': { noEditor: true, media: [['kitchen-team.jpg', { name: 'team-portrait.jpg', sizeBytes: 12 * MB }]] },
    // 3:1 is outside Instagram's range (blocks); 1.91:1 is inside but not the recommended 4:5 (warns).
    'fix-ratio': { noEditor: true, media: [['living-room-wide.jpg', { sizeBytes: 2.1 * MB }], ['sofa-green.jpg', { sizeBytes: 0.9 * MB }]] },
    // An Instagram Reel at 16:9: prod only recommends 9:16 (a warning, never a block). Facebook stays a Post.
    'fix-reel': { noEditor: true, media: ['showroom-tour.mp4'], setup: s => s.updateOptions('instagram', null, { postType: 'reel' }) },
    // 4 images, 2 failing on different networks: a 3:1 for Instagram, a 6500 px one for LinkedIn (6012 px cap).
    'fix-four': { noEditor: true, media: [
        ['kitchen-team.jpg', { sizeBytes: 1.4 * MB }],
        ['living-room-wide.jpg', { sizeBytes: 2.1 * MB }],
        ['sofa-detail.jpg', { name: 'sofa-hd.jpg', width: 6500, height: 8125, sizeBytes: 4.6 * MB }],
        ['ai-living-room.jpg', { name: 'living-room.jpg', aiMetadata: undefined, sizeBytes: 1.1 * MB }],
    ] },
    // 620 MB: over LinkedIn (500 MB) and X (512 MB). A lone video is a Reel on Instagram, so its 16:9 also warns. Compression is simulated.
    'fix-video': { noEditor: true, media: [['showroom-tour.mp4', { name: 'showroom-tour-4k.mp4', sizeBytes: 620 * MB }]] },
    // 4 clean images with alt text and a 4:5 crop on the 3rd, to replace it or reorder by keyboard.
    'fix-replace': { noEditor: true, media: [
        ['kitchen-team.jpg', { sizeBytes: 1.4 * MB, alt: 'Team cooking in the showroom kitchen' }],
        ['sofa-detail.jpg', { sizeBytes: 1.2 * MB }],
        ['living-room.jpg', { sizeBytes: 1.6 * MB, alt: 'Bright living room with a grey sofa', crop: { ratio: 4 / 5, x: 50, y: 50, zoom: 1 } }],
        ['ai-living-room.jpg', { name: 'living-room-2.jpg', aiMetadata: undefined, sizeBytes: 1.1 * MB }],
    ] },
};

const checkedOn = (s: ComposeStateService, nets: string[]) =>
    s.selectedProfiles().filter(p => nets.includes(s.profileNetwork(p.id))).map(p => p.id);

export function demoScenario(state: ComposeStateService): { item: MediaItem; focusAlt: boolean } | null {
    const seed = (s: Seed, i: number): MediaItem => (typeof s === 'string' ? { ...byName(s), id: 900 + i } : { ...byName(s[0]), ...s[1], id: 900 + i });
    const name = new URLSearchParams(location.search).get('demo');
    const sc = name ? SCENARIOS[name] : undefined;
    if (!sc) return null;
    if (sc.media.length) {
        state.mediaItems.set(sc.media.map(seed));
    }
    if (name === 'portrait') state.mediaItems.update(([m]) => [{ ...m, crop: { ratio: 1.91, x: 50, y: 40, zoom: 1 } }]);
    sc.setup?.(state);
    if (sc.noEditor) return null;
    const list = state.mediaItems();
    return { item: list[sc.start ?? 0], focusAlt: !!sc.focusAlt };
}
