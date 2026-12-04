import { SnackbarsThreadService } from '@agorapulse/ui-components/snackbars-thread';
import { Injectable, signal, computed, inject } from '@angular/core';
import { Network, NETWORK_RULES, NETWORKS } from './network-rules';
import type { TaggedUser } from './compose-panel/tag-modal.component';

export interface Profile {
    id: string;
    name: string;
    network: Network;
    checked: boolean;
}

export interface ProfileGroup {
    id: string;
    name: string;
    expanded: boolean;
    profiles: Profile[];
}

export type PostType = 'post' | 'reel' | 'story';

export interface FacebookOptions { postType: PostType; videoTitle: string; firstComment: boolean; firstCommentText: string; }
export interface InstagramOptions {
    postType: PostType; mobileNotif: boolean; shareToFeed: boolean; firstComment: boolean; firstCommentText: string;
    pulseLink: boolean; userTags: TaggedUser[]; collaborators: Collaborator[];
}
export interface LinkedinOptions { firstComment: boolean; firstCommentText: string; }
export interface TwitterOptions { card: boolean; thread: boolean; }
export interface NetworkOptions { facebook: FacebookOptions; instagram: InstagramOptions; linkedin: LinkedinOptions; twitter: TwitterOptions; }

/**
 * A customization overrides everything for its profile (D3): text, media and the
 * options of that profile's network, copied from the base when it is created.
 */
export interface Customization {
    profileId: string;
    text: string;
    /** Per-profile media override. Empty = inherit base media (reworked in the media lot). */
    mediaItems: MediaItem[];
    /** Options of this profile's network only. */
    options: NetworkOptions[Network];
}

export interface Validation {
    key: string;
    type: 'error' | 'warning' | 'info';
    title: string;
    message: string;
    closable: boolean;
    /** If set, the infobox offers to customize this profile. */
    customizeProfileId?: string;
}

const isLandscape = (m: MediaItem) => m.width / m.height > 1.1;

export interface Collaborator {
    handle: string;
    name: string;
    avatar: string;
}

export interface MediaItem {
    id: number;
    url: string;
    /** Original width in pixels (used for aspect-ratio validation). */
    width: number;
    /** Original height in pixels. */
    height: number;
    type: 'image' | 'video';
}

@Injectable({ providedIn: 'root' })
export class ComposeStateService {
    private readonly snackbars = inject(SnackbarsThreadService);

    /**
     * Offers an Undo for an action that just destroyed user content.
     * Preferred over a confirm dialog: people read a snackbar, they click through
     * "Are you sure?" without reading it.
     */
    private offerUndo(message: string, restore: () => void): void {
        this.snackbars.add({ snackbarText: message, snackbarType: 0, actionName: 'Undo', callback: restore }, 8000);
    }

    private nameOf(profileId: string): string {
        return this.allProfiles().find(p => p.id === profileId)?.name ?? 'this profile';
    }

    // ── Media ────────────────────────────────────────────────────────────────
    mediaItems = signal<MediaItem[]>([
        { id: 1, url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=320&h=180&fit=crop', width: 4208, height: 2370, type: 'image' },
    ]);

    hasMedia = computed(() => this.mediaItems().length > 0);

    addMediaItem(item: MediaItem): void {
        this.mediaItems.update(list => [...list, item]);
    }

    removeMediaItem(id: number): void {
        const list = this.mediaItems();
        const index = list.findIndex(m => m.id === id);
        if (index === -1) return;
        const removed = list[index];
        this.mediaItems.update(l => l.filter(m => m.id !== id));
        this.offerUndo('Media removed', () =>
            this.mediaItems.update(l => [...l.slice(0, index), removed, ...l.slice(index)])
        );
    }

    // ── Base text ────────────────────────────────────────────────────────────
    baseText = signal(
        'Do you use Figma? It is one of the best tools to create screens. There is also Sketch and Adobe XD but it is not as efficient as Figma. Have you ever used @usertag for your prototypes? They released a web version that is totally free. Quite nice !\n\nFigma has revolutionized the way design teams collaborate. With its real-time multiplayer editing, designers and developers can work side by side without losing context. The component system, auto-layout, and variants have made it the industry standard for UI design.\n\nBut beyond just design, Figma has also introduced prototyping, FigJam for whiteboarding, and now Dev Mode — making it a complete workspace for product teams. Whether you\'re a solo freelancer or part of a 500-person organization, Figma scales beautifully.\n\nHave you made the switch yet? Drop a comment below! 👇 #Design #Figma #UX #ProductDesign #NoCode'
    );
    isDraft = signal(false);
    activeCampaign = signal<string | null>(null);

    /** Base options, applied to every profile of a network unless it is customized. */
    networkOptions = signal<NetworkOptions>({
        facebook: { postType: 'post', videoTitle: '', firstComment: false, firstCommentText: '' },
        instagram: { postType: 'post', mobileNotif: false, shareToFeed: true, firstComment: false, firstCommentText: '', pulseLink: false, userTags: [], collaborators: [] },
        linkedin: { firstComment: false, firstCommentText: '' },
        twitter: { card: false, thread: false },
    });

    // ── Customizations ───────────────────────────────────────────────────────
    /** All per-profile customizations. Pre-seeded with one FB card. */
    customizations = signal<Customization[]>([
        { profileId: 'ap-fb', text: "J'aime beaucoup cette salle de bain", mediaItems: [], options: structuredClone(this.networkOptions().facebook) },
    ]);

    /**
     * When set, the compose panel scrolls to and highlights this profile's
     * customization card. The panel resets it to null after handling.
     */
    focusedCustomizationId = signal<string | null>(null);

    isCustomized(profileId: string): boolean {
        return this.customizations().some(c => c.profileId === profileId);
    }

    getCustomization(profileId: string): Customization | undefined {
        return this.customizations().find(c => c.profileId === profileId);
    }

    getDisplayText(profileId: string): string {
        return this.getCustomization(profileId)?.text ?? this.baseText();
    }

    /** Returns per-profile media override if non-empty, otherwise base media. */
    getDisplayMedia(profileId: string): MediaItem[] {
        const custom = this.getCustomization(profileId);
        if (custom && custom.mediaItems.length > 0) return custom.mediaItems;
        return this.mediaItems();
    }

    /** Open a customization card (create if absent), then focus it. */
    openCustomization(profileId: string): void {
        if (!this.isCustomized(profileId)) {
            this.customizations.update(list => [
                ...list,
                { profileId, text: this.baseText(), mediaItems: [], options: this.baseOptionsCopy(profileId) },
            ]);
        }
        this.focusedCustomizationId.set(profileId);
    }

    removeCustomization(profileId: string): void {
        const list = this.customizations();
        const index = list.findIndex(c => c.profileId === profileId);
        if (index === -1) return;
        const removed = list[index];
        this.customizations.update(l => l.filter(c => c.profileId !== profileId));
        this.offerUndo(`Customization for ${this.nameOf(profileId)} removed`, () =>
            this.customizations.update(l => [...l.slice(0, index), removed, ...l.slice(index)])
        );
    }

    updateCustomizationText(profileId: string, text: string): void {
        this.customizations.update(list =>
            list.map(c => (c.profileId === profileId ? { ...c, text } : c))
        );
    }

    /** Reset (D4) re-copies everything from the base; Undo restores the whole previous customization. */
    resetCustomization(profileId: string): void {
        const previous = this.getCustomization(profileId);
        if (!previous) return;
        const fresh: Customization = { profileId, text: this.baseText(), mediaItems: [], options: this.baseOptionsCopy(profileId) };
        this.customizations.update(list => list.map(c => (c.profileId === profileId ? fresh : c)));
        this.offerUndo(`${this.nameOf(profileId)} reset to the base post`, () =>
            this.customizations.update(list => list.map(c => (c.profileId === profileId ? previous : c)))
        );
    }

    addCustomizationMedia(profileId: string, item: MediaItem): void {
        this.customizations.update(list =>
            list.map(c => c.profileId === profileId ? { ...c, mediaItems: [...c.mediaItems, item] } : c)
        );
    }

    removeCustomizationMedia(profileId: string, id: number): void {
        const items = this.getCustomization(profileId)?.mediaItems ?? [];
        const index = items.findIndex(m => m.id === id);
        if (index === -1) return;
        const removed = items[index];
        this.customizations.update(list =>
            list.map(c => c.profileId === profileId ? { ...c, mediaItems: c.mediaItems.filter(m => m.id !== id) } : c)
        );
        this.offerUndo('Media removed', () =>
            this.customizations.update(list =>
                list.map(c => c.profileId === profileId
                    ? { ...c, mediaItems: [...c.mediaItems.slice(0, index), removed, ...c.mediaItems.slice(index)] }
                    : c)
            )
        );
    }

    // ── Network options ──────────────────────────────────────────────────────
    private baseOptionsCopy(profileId: string): NetworkOptions[Network] {
        return structuredClone(this.networkOptions()[this.profileNetwork(profileId)]);
    }

    /** Effective options: the profile's customization if any, else the base. `profileId` null = base. */
    optionsFor<N extends Network>(network: N, profileId: string | null): NetworkOptions[N] {
        const custom = profileId ? this.getCustomization(profileId) : undefined;
        return (custom?.options ?? this.networkOptions()[network]) as NetworkOptions[N];
    }

    /** Writes to the base (`profileId` null) or to one customization. Always new references. */
    updateOptions<N extends Network>(network: N, profileId: string | null, patch: Partial<NetworkOptions[N]>): void {
        if (profileId === null) {
            this.networkOptions.update(o => ({ ...o, [network]: { ...o[network], ...patch } }));
        } else {
            this.customizations.update(list =>
                list.map(c => (c.profileId === profileId ? { ...c, options: { ...c.options, ...patch } as NetworkOptions[Network] } : c))
            );
        }
    }

    // ── Profiles ────────────────────────────────────────────────────────────
    groups = signal<ProfileGroup[]>([
        {
            id: 'g1',
            name: 'Group name',
            expanded: true,
            profiles: [
                { id: 'ap-fb', name: 'Agorapulse Facebook', network: 'facebook', checked: true },
                { id: 'ap-x', name: 'Agorapulse X', network: 'twitter', checked: true },
                { id: 'ap-ig', name: 'Agorapulse Instagram', network: 'instagram', checked: true },
                { id: 'ap-li', name: 'Agorapulse LinkedIn', network: 'linkedin', checked: true },
            ],
        },
        {
            id: 'g2',
            name: 'Group name',
            expanded: false,
            profiles: [
                { id: 'g2-fb', name: 'Brand Facebook', network: 'facebook', checked: false },
                { id: 'g2-ig', name: 'Brand Instagram', network: 'instagram', checked: false },
            ],
        },
        {
            id: 'g3',
            name: 'Group name',
            expanded: false,
            profiles: [
                { id: 'g3-li', name: 'Corp LinkedIn', network: 'linkedin', checked: false },
                { id: 'g3-x', name: 'Corp X', network: 'twitter', checked: false },
            ],
        },
    ]);

    ungroupedProfiles = signal<Profile[]>([
        { id: 'other-fb', name: 'Other Facebook', network: 'facebook', checked: false },
        { id: 'other-x', name: 'Other X', network: 'twitter', checked: false },
        { id: 'other-ig', name: 'Other Instagram', network: 'instagram', checked: false },
    ]);

    // ── Derived ─────────────────────────────────────────────────────────────
    allProfiles = computed(() => [
        ...this.groups().flatMap(g => g.profiles),
        ...this.ungroupedProfiles(),
    ]);

    selectedProfiles = computed(() => this.allProfiles().filter(p => p.checked));

    /** Selected profiles, grouped by network. */
    profilesByNetwork = computed(() => {
        const selected = this.selectedProfiles();
        return Object.fromEntries(NETWORKS.map(n => [n, selected.filter(p => p.network === n)])) as Record<Network, Profile[]>;
    });

    /** Networks with at least one selected profile, in compose order. */
    selectedNetworks = computed(() => NETWORKS.filter(n => this.profilesByNetwork()[n].length > 0));

    allSelected = computed(() => {
        const all = this.allProfiles();
        return all.length > 0 && all.every(p => p.checked);
    });

    /** Customizations that belong to currently selected profiles */
    activeCustomizations = computed(() =>
        this.customizations().filter(c =>
            this.selectedProfiles().some(p => p.id === c.profileId)
        )
    );

    // ── Validation ───────────────────────────────────────────────────────────
    /**
     * Single source of truth for what is publishable: the compose panel, the preview
     * panel and the footer CTA all read it. Built from the effective state of each
     * profile (its customization, else the base).
     * Proto additions (D2 b, not prod rules): the landscape crop warnings and the
     * LinkedIn 700 / Instagram 125 / X 100 tips.
     */
    private validationMap = computed(() =>
        new Map(this.selectedProfiles().map(p => [p.id, this.buildValidations(p)]))
    );

    validations(profileId: string): Validation[] {
        return this.validationMap().get(profileId) ?? [];
    }

    profileNetwork(profileId: string): Network {
        return this.allProfiles().find(p => p.id === profileId)?.network ?? 'facebook';
    }

    profileHasError(profileId: string): boolean {
        return this.validations(profileId).some(v => v.type === 'error');
    }

    /** Bumped when the footer asks the preview panel to walk the user to the first error. */
    reviewErrorsRequested = signal(0);

    /** Selected profiles whose post the network would reject as-is. */
    blockingErrors = computed(() => this.selectedProfiles().filter(p => this.profileHasError(p.id)));

    private buildValidations(profile: Profile): Validation[] {
        const id = profile.id;
        const text = this.getDisplayText(id);
        const len = text.length;
        const max = NETWORK_RULES[profile.network].captionMax;
        const landscape = this.getDisplayMedia(id).some(isLandscape);
        const out: Validation[] = [];
        const tooLong = (title: string, tail = ' to publish, or customize this profile with a shorter version.'): Validation => ({
            key: `${profile.network}-${id}-too-long`, type: 'error', closable: false, customizeProfileId: id,
            title: `${title} (${len.toLocaleString()}/${max.toLocaleString()})`,
            message: `Trim ${(len - max).toLocaleString()} characters${tail}`,
        });
        switch (profile.network) {
            case 'facebook':
                if (landscape) out.push({ key: `fb-${id}-landscape`, type: 'warning', closable: true,
                    title: 'Image will be auto-cropped',
                    message: 'Your media is 16:9 landscape. Facebook Feed crops to 1.91:1 — the left and right edges will be trimmed. Upload a 1.91:1 or square image for full control.' });
                if (len > max) out.push(tooLong('Caption too long'));
                break;
            case 'linkedin':
                if (len > 700 && len <= max) out.push({ key: `li-${id}-see-more`, type: 'info', closable: true, customizeProfileId: id,
                    title: 'Text will be collapsed',
                    message: 'LinkedIn shows only the first ~700 characters before a "see more" button. Move your key message to the opening lines — or customize this profile.' });
                if (len > max) out.push(tooLong('Post too long'));
                break;
            case 'instagram':
                if (landscape) out.push({ key: `ig-${id}-aspect-ratio`, type: 'warning', closable: true,
                    title: 'Image will be cropped to square',
                    message: 'Your media is 16:9 landscape. Instagram auto-crops to 1:1 in the feed. Upload a 1:1 or 4:5 portrait image for best reach.' });
                if (len > 125 && len <= max) out.push({ key: `ig-${id}-truncated`, type: 'info', closable: true, customizeProfileId: id,
                    title: 'Caption will be truncated in feed',
                    message: `Only the first 125 characters show before a "more" button. Your caption is ${len} characters — lead with your hook, or customize for Instagram.` });
                if (len > max) out.push(tooLong('Caption too long'));
                break;
            case 'twitter':
                if (len > 100 && len <= max) out.push({ key: `x-${id}-length`, type: 'info', closable: true, customizeProfileId: id,
                    title: 'Tip: shorter tweets get more engagement',
                    message: 'Tweets under 100 characters typically get more retweets and replies. Consider trimming, or customize X with a punchier version.' });
                if (len > max) out.push(tooLong('Tweet too long', ', split into a thread, or customize this profile with a shorter version.'));
                break;
        }
        return out;
    }

    // ── Profile mutations ────────────────────────────────────────────────────
    toggleGroup(groupId: string): void {
        this.groups.update(groups =>
            groups.map(g => (g.id === groupId ? { ...g, expanded: !g.expanded } : g))
        );
    }

    toggleProfile(profileId: string, checked: boolean): void {
        this.groups.update(groups =>
            groups.map(g => ({
                ...g,
                profiles: g.profiles.map(p => (p.id === profileId ? { ...p, checked } : p)),
            }))
        );
        this.ungroupedProfiles.update(profiles =>
            profiles.map(p => (p.id === profileId ? { ...p, checked } : p))
        );
    }

    toggleAll(checked: boolean): void {
        this.groups.update(groups =>
            groups.map(g => ({ ...g, profiles: g.profiles.map(p => ({ ...p, checked })) }))
        );
        this.ungroupedProfiles.update(profiles => profiles.map(p => ({ ...p, checked })));
    }
}
