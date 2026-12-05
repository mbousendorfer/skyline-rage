import { ComposeStateService, MediaItem } from '../../compose-state';
import { LIBRARY_ASSETS } from '../media-library-modal';

/**
 * Phase 1 only (MEDIA-EDITOR.md): `?demo=<scenario>` seeds the post and opens the editor, so the two directions
 * are captured on the same scenarios. Removed with the direction switch once a direction is chosen.
 */
const byName = (name: string) => LIBRARY_ASSETS.find(a => a.name === name)!;
const SCENARIOS: Record<string, { media: string[]; start?: number; focusAlt?: boolean; setup?: (s: ComposeStateService) => void }> = {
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
};

const checkedOn = (s: ComposeStateService, nets: string[]) =>
    s.selectedProfiles().filter(p => nets.includes(s.profileNetwork(p.id))).map(p => p.id);

export function demoScenario(state: ComposeStateService): { item: MediaItem; focusAlt: boolean } | null {
    const name = new URLSearchParams(location.search).get('demo');
    const sc = name ? SCENARIOS[name] : undefined;
    if (!sc) return null;
    if (sc.media.length) {
        state.mediaItems.set(sc.media.map((n, i) => ({ ...byName(n), id: 900 + i })));
    }
    if (name === 'portrait') state.mediaItems.update(([m]) => [{ ...m, crop: { ratio: 1.91, x: 50, y: 40, zoom: 1 } }]);
    sc.setup?.(state);
    const list = state.mediaItems();
    return { item: list[sc.start ?? 0], focusAlt: !!sc.focusAlt };
}
