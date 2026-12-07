import { SnackbarsThreadService } from '@agorapulse/ui-components/snackbars-thread';
import { Injectable, signal, computed, inject } from '@angular/core';
import { captionLength, hashtagCount, Network, NETWORK_RULES, NETWORKS, TRUNCATE_AT, X_SHORT } from './network-rules';
import type { TaggedUser } from './compose-panel/tag-modal.component';
import { AiMetadata, MediaCrop, MediaFileIssue, mediaFileIssues, mediaIssues, MediaThumbnail, NO_CROP } from './media-rules';

/** features-by-service: facebook.videoTitleMaxLength. */
export const FACEBOOK_VIDEO_TITLE_MAX = 200;
/** features-by-service: instagram limits. */
export const INSTAGRAM = { firstCommentMax: 2200, maxHashtags: 30, maxUserTags: 20, maxProductTags: 5 };

export { hashtagCount };

/** A web address with a dotted host; the scheme may be left out ("yourwebsite.com/page"). */
export function isValidUrl(value: string): boolean {
    const v = value.trim();
    if (!v || /\s/.test(v)) return false;
    try { return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).hostname.includes('.'); } catch { return false; }
}

/** Mobile owners for "Publish via Mobile notification" (mocked); prod disables the ones not on the mobile app. */
export const MOBILE_OWNERS = [
    { id: 'owner-1', name: 'Sophie Martin', disabled: false },
    { id: 'owner-2', name: 'Lucas Bernard', disabled: false },
    { id: 'owner-3', name: 'Julie Moreau', disabled: true },
];

export interface Profile {
    id: string;
    name: string;
    network: Network;
    checked: boolean;
}

export interface ProfileGroup {
    id: string;
    name: string;
    profiles: Profile[];
}

export type PostType = 'post' | 'reel' | 'story';

/** A Facebook Page invited to collaborate on a Reel (prod: 1 max, FACEBOOK_REEL_MAX_COLLABORATORS). */
export type FacebookPage = { id: string; name: string };
export interface FacebookOptions { postType: PostType; videoTitle: string; firstComment: boolean; firstCommentText: string; collaborators: FacebookPage[]; place: string | null; }
export type PlaceNetwork = 'facebook' | 'instagram';
/** Places the location search finds (mocked). */
export const PLACES = ['Station F, Paris', 'Agorapulse HQ, Paris', 'Le Marais, Paris', 'Canal Saint-Martin, Paris', 'Vieux-Port, Marseille', 'Place Bellecour, Lyon'];
export interface InstagramOptions {
    postType: PostType; mobileNotif: boolean; shareToFeed: boolean; firstComment: boolean; firstCommentText: string;
    pulseLink: boolean; userTags: TaggedUser[]; collaborators: Collaborator[];
    /** "Select a Mobile Owner" (mobile notification) and, on a story, "Link to copy in smartphone’s clipboard". */
    mobileOwner: string | null; stickerLink: string;
    /** "PulseLink in bio" URL. */
    pulseLinkUrl: string;
    /** Product tags on the first image (max 5, prod's per-picture limit). */
    productTags: TaggedUser[];
    place: string | null;
}
export type PollDuration = 'ONE_DAY' | 'THREE_DAYS' | 'SEVEN_DAYS' | 'FOURTEEN_DAYS';
export interface LinkedinOptions {
    firstComment: boolean; firstCommentText: string;
    poll: boolean; pollQuestion: string; pollOptions: string[]; pollDuration: PollDuration;
}
/** Prod's featuresByService.linkedin.firstCommentMessageMaxLength. */
export const LINKEDIN_FIRST_COMMENT_MAX = 1250;
/** Prod's poll form: question 140, 2 to 4 options of 30, 3 days by default. */
export const LINKEDIN_POLL = { questionMax: 140, optionMax: 30, minOptions: 2, maxOptions: 4 };
export const POLL_DURATIONS: { id: PollDuration; label: string; preview: string }[] = [
    { id: 'ONE_DAY', label: '1 day', preview: '1 day poll' },
    { id: 'THREE_DAYS', label: '3 days', preview: '3 days poll' },
    { id: 'SEVEN_DAYS', label: '1 week', preview: '1 week poll' },
    { id: 'FOURTEEN_DAYS', label: '2 weeks', preview: '2 weeks poll' },
];
export interface TwitterOptions { card: boolean; thread: boolean; threadItems: string[]; userTags: TaggedUser[]; }
/** Prod: 280 per thread Post, up to 10 tagged users on a photo post. */
export const X_LIMITS = { threadItemMax: 280, maxUserTags: 10 };
export interface NetworkOptions { facebook: FacebookOptions; instagram: InstagramOptions; linkedin: LinkedinOptions; twitter: TwitterOptions; }

/**
 * A customization overrides everything for its profile (D3): text, media and the
 * options of that profile's network, copied from the base when it is created.
 */
/** A mention group: one name, one handle per network. */
export interface Mentionable {
    name: string;
    handles: Partial<Record<Network, string>>;
}

/** A workspace custom field (prod: message variable), inserted as {{key}} and resolved per profile. */
export interface CustomField {
    key: string;
    description: string;
    /** "(value applying to all profiles)"; '' when unset. */
    organizationValue: string;
    /** By group id. */
    groupValues: Record<string, string>;
    /** By profile id. */
    accountValues: Record<string, string>;
}

export interface Customization {
    profileId: string;
    text: string;
    /** Per-profile media override, used only when `ownMedia` is set. */
    mediaItems: MediaItem[];
    /** Set by "Customize media": the profile publishes its own list, even an empty one. Unset = base media. */
    ownMedia?: boolean;
    /** Options of this profile's network only. */
    options: NetworkOptions[Network];
}

export interface Validation {
    key: string;
    /** Issue type, shared by every profile that has it: the issue panel groups on it. */
    kind: string;
    type: 'error' | 'warning' | 'info';
    /** Prod wording (publishing-composer.validation.<KIND>.title). */
    title: string;
    /** Short fact line, prod style ("2,350 characters, limit is 280"). */
    detail: string;
}

export interface Label { id: string; name: string; }
export interface LabelRule { id: string; name: string; labelIds: string[]; }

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
    // ── Media lot (optional, additive) ──
    /** File name, mime type and size of an uploaded file; seed media have none. */
    name?: string;
    mime?: string;
    sizeBytes?: number;
    /** Video duration, read from the file's metadata. */
    durationSec?: number;
    alt?: string;
    crop?: MediaCrop;
    /** Video only: the thumbnail chosen in the editor; none = the network picks one. */
    thumbnail?: MediaThumbnail;
    /** AI markers read from the file (prod inspects XMP / C2PA; mocks carry it). Drives the cropper notice. */
    aiMetadata?: AiMetadata;
    /** Present while the (simulated) upload runs; removed when done. */
    upload?: { progress: number };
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
        this.snackbars.add({ i18n: { message, action: 'Undo' }, snackbarType: 0, callback: restore }, 8000);
    }

    private nameOf(profileId: string): string {
        return this.allProfiles().find(p => p.id === profileId)?.name ?? 'this profile';
    }

    // ── Media ────────────────────────────────────────────────────────────────
    mediaItems = signal<MediaItem[]>([
        { id: 1, url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1600&h=901&fit=crop', width: 4208, height: 2370, type: 'image' },
    ]);

    hasMedia = computed(() => this.mediaItems().length > 0);

    // ── Base text ────────────────────────────────────────────────────────────
    baseText = signal(
        'Do you use Figma? It is one of the best tools to create screens. There is also Sketch and Adobe XD but it is not as efficient as Figma. Have you ever used @usertag for your prototypes? They released a web version that is totally free. Quite nice !\n\nFigma has revolutionized the way design teams collaborate. With its real-time multiplayer editing, designers and developers can work side by side without losing context. The component system, auto-layout, and variants have made it the industry standard for UI design.\n\nBut beyond just design, Figma has also introduced prototyping, FigJam for whiteboarding, and now Dev Mode — making it a complete workspace for product teams. Whether you\'re a solo freelancer or part of a 500-person organization, Figma scales beautifully.\n\nHave you made the switch yet? Drop a comment below! 👇 #Design #Figma #UX #ProductDesign #NoCode'
    );
    isDraft = signal(false);
    /** Prod's split option: schedule as separate posts instead of one group. */
    splitPosts = signal(false);
    activeCampaign = signal<string | null>(null);

    /** Base options, applied to every profile of a network unless it is customized. */
    networkOptions = signal<NetworkOptions>({
        facebook: { postType: 'post', videoTitle: '', firstComment: false, firstCommentText: '', collaborators: [], place: null },
        instagram: { postType: 'post', mobileNotif: false, shareToFeed: true, firstComment: false, firstCommentText: '', pulseLink: false, userTags: [], collaborators: [], mobileOwner: null, stickerLink: '', pulseLinkUrl: '', productTags: [], place: null },
        linkedin: { firstComment: false, firstCommentText: '', poll: false, pollQuestion: '', pollOptions: ['', ''], pollDuration: 'THREE_DAYS' },
        twitter: { card: false, thread: false, threadItems: [''], userTags: [] },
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

    /** What the profile will publish: its text (custom or base) with custom fields resolved. Previews and validation read this. */
    getDisplayText(profileId: string): string {
        return this.resolveText(this.getCustomization(profileId)?.text ?? this.baseText(), profileId);
    }

    // ── Mentions ─────────────────────────────────────────────────────────────
    /**
     * Mentionable accounts (mocked search results). Prod's mention is a group with one handle per network
     * ("You can search your mentions individually for each social network"); a missing handle publishes the name.
     */
    readonly mentionables: Mentionable[] = [
        { name: 'Nike', handles: { facebook: 'Nike', instagram: 'nike', linkedin: 'Nike', twitter: 'Nike' } },
        { name: 'Canva', handles: { facebook: 'Canva', instagram: 'canva', linkedin: 'Canva', twitter: 'canva' } },
        { name: 'Figma', handles: { facebook: 'Figma', instagram: 'figma', linkedin: 'Figma', twitter: 'figma' } },
        { name: 'HubSpot', handles: { facebook: 'HubSpot', linkedin: 'HubSpot', twitter: 'HubSpot' } },
        { name: 'Social Media Today', handles: { linkedin: 'Social Media Today', twitter: 'socialmedia2day' } },
    ];

    /** @[Name] → the profile network's handle: "@handle" on Instagram and X, the page name on Facebook and LinkedIn. */
    private resolveMentions(text: string, profileId: string): string {
        if (!text.includes('@[')) return text;
        const n = this.profileNetwork(profileId);
        return text.replace(/@\[([^\]]+)\]/g, (token, name: string) => {
            const m = this.mentionables.find(x => x.name === name);
            if (!m) return token;
            const handle = m.handles[n];
            return !handle ? m.name : n === 'instagram' || n === 'twitter' ? '@' + handle : handle;
        });
    }

    // ── Custom fields (prod: message variables) ──────────────────────────────
    /** Workspace custom fields (mocked), one per scope: organization, group, profile, and a mix. */
    readonly customFields: CustomField[] = [
        { key: 'website', description: 'Main website, used in every bio link.', organizationValue: 'agorapulse.com', groupValues: {}, accountValues: {} },
        { key: 'city', description: 'City of the team running the profile.', organizationValue: '', groupValues: { g1: 'Paris', g2: 'Lyon', g3: 'Montreal' }, accountValues: {} },
        { key: 'promo_code', description: 'Discount code, one per profile.', organizationValue: '', groupValues: {}, accountValues: { 'ap-fb': 'FB20', 'ap-ig': 'INSTA20', 'ap-li': 'LINKED20' } },
        { key: 'signature', description: 'Sign-off line.', organizationValue: 'The Agorapulse team', groupValues: {}, accountValues: { 'ap-x': '@agorapulse' } },
    ];

    /**
     * The text a profile publishes: mentions resolved to its network's handle, then custom fields.
     * Replaces each known {{key}} with the profile's value: the profile's own, else its group's, else the organization's.
     * A known field with no value resolves to '' (prod); an unknown {{x}} stays as typed.
     * ponytail: profile > group > organization is assumed (prod's resolution is server-side, not in the code we read).
     */
    resolveText(text: string, profileId: string): string {
        text = this.resolveMentions(text, profileId);
        if (!text.includes('{{')) return text;
        const groupId = this.groups().find(g => g.profiles.some(p => p.id === profileId))?.id;
        return text.replace(/\{\{([\w-]+)\}\}/g, (token, key: string) => {
            const f = this.customFields.find(c => c.key === key);
            if (!f) return token;
            return f.accountValues[profileId] ?? (groupId ? f.groupValues[groupId] : undefined) ?? f.organizationValue;
        });
    }

    /** Returns per-profile media override if non-empty, otherwise base media. */
    getDisplayMedia(profileId: string): MediaItem[] {
        const custom = this.getCustomization(profileId);
        if (custom?.ownMedia) return custom.mediaItems;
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

    // ── Media lot (MEDIA.md): target = null for the base, else a profile id ──
    /** Media rules of one profile, on its effective media and format. Read by buildValidations and the thumbnails. */
    mediaIssuesFor(profileId: string, items: MediaItem[] = this.getDisplayMedia(profileId)) {
        const n = this.profileNetwork(profileId);
        const o = this.optionsFor(n, profileId) as Partial<InstagramOptions>;
        const mobileNotif = n === 'instagram' ? this.instagramEffective(profileId).mobileNotif : o.mobileNotif;
        return mediaIssues(n, items, { postType: this.postTypeFor(n, profileId), mobileNotif });
    }

    mediaOf(target: string | null): MediaItem[] {
        return target === null ? this.mediaItems() : (this.getCustomization(target)?.mediaItems ?? []);
    }

    /** Q3: a profile shows the base media until "Customize media" copies them (alt text and crop included). */
    customizeMedia(profileId: string): void {
        // An upload in flight finishes on the base only: the copy takes the media as it will be.
        this.setOwnMedia(profileId, true, this.mediaItems().map(({ upload, ...m }) => m));
    }

    /** Back to the base media. A profile that customized its media may keep an empty list (Matthieu, 2026-12-04). */
    useBaseMedia(profileId: string): void {
        const previous = this.mediaOf(profileId);
        this.setOwnMedia(profileId, false, []);
        this.offerUndo(`${this.nameOf(profileId)} uses the base media again`, () => this.setOwnMedia(profileId, true, previous));
    }

    hasOwnMedia(profileId: string): boolean {
        return !!this.getCustomization(profileId)?.ownMedia;
    }

    private setOwnMedia(profileId: string, ownMedia: boolean, mediaItems: MediaItem[]): void {
        this.customizations.update(cs => cs.map(c => (c.profileId === profileId ? { ...c, ownMedia, mediaItems } : c)));
    }

    addMedia(target: string | null, items: MediaItem[]): void {
        this.setMediaOf(target, [...this.mediaOf(target), ...items]);
    }

    private setMediaOf(target: string | null, list: MediaItem[]): void {
        if (target === null) this.mediaItems.set(list);
        else this.customizations.update(cs => cs.map(c => (c.profileId === target ? { ...c, mediaItems: list } : c)));
    }

    reorderMedia(target: string | null, from: number, to: number): void {
        const list = [...this.mediaOf(target)];
        if (from === to || !list[from] || to < 0 || to >= list.length) return;
        list.splice(to, 0, ...list.splice(from, 1));
        this.setMediaOf(target, list);
    }

    updateMedia(target: string | null, id: number, patch: Partial<MediaItem>): void {
        this.setMediaOf(target, this.mediaOf(target).map(m => (m.id === id ? { ...m, ...patch } : m)));
    }

    // ── Per-file issues, fix and replace (flags media-issue-per-file, media-replace-reorder) ──
    /** One row per (file, rule) of a tray, over every profile it publishes to: the base reaches every profile without its own media. */
    mediaFileIssuesOf(target: string | null): MediaFileIssue[] {
        const ids = target ? [target] : this.selectedProfiles().filter(p => !this.hasOwnMedia(p.id)).map(p => p.id);
        return mediaFileIssues(this.mediaOf(target), ids.map(id => ({ network: this.profileNetwork(id), issues: this.mediaIssuesFor(id) })));
    }

    /** Applies a fix to one file, with an Undo that restores it as it was. */
    fixMedia(target: string | null, id: number, patch: Partial<MediaItem>, message: string): void {
        const before = this.mediaOf(target).find(m => m.id === id);
        if (!before) return;
        this.updateMedia(target, id, patch);
        this.offerUndo(message, () => this.setMediaOf(target, this.mediaOf(target).map(m => (m.id === id ? before : m))));
    }

    /**
     * Swaps one file for another at the same place. Same kind of media: the alt text and the crop ratio carry over
     * (framing, rotation and flips belonged to the old picture). A video thumbnail never does.
     */
    replaceMedia(target: string | null, id: number, next: MediaItem): void {
        const list = this.mediaOf(target);
        const index = list.findIndex(m => m.id === id);
        if (index < 0) return;
        const old = list[index];
        const same = old.type === next.type;
        const kept: MediaItem = {
            ...next,
            alt: next.alt ?? (same ? old.alt : undefined),
            crop: same && old.crop?.ratio != null ? { ...NO_CROP, ratio: old.crop.ratio } : next.crop,
        };
        this.setMediaOf(target, list.map(m => (m.id === id ? kept : m)));
        this.offerUndo(`${old.name ?? (old.type === 'video' ? 'Video' : 'Image')} replaced`, () =>
            this.setMediaOf(target, this.mediaOf(target).map(m => (m.id === kept.id ? old : m))));
    }

    /** Q1 of MEDIA.md: immediate, with an Undo that puts it back at its place (alt text and crop included). */
    removeMedia(target: string | null, id: number): void {
        const list = this.mediaOf(target);
        const index = list.findIndex(m => m.id === id);
        if (index === -1) return;
        const removed = list[index];
        this.setMediaOf(target, list.filter(m => m.id !== id));
        this.offerUndo(removed.type === 'video' ? 'Video deleted' : 'Image deleted', () => {
            const now = this.mediaOf(target);
            this.setMediaOf(target, [...now.slice(0, index), removed, ...now.slice(index)]);
        });
    }

    // ── Network options ──────────────────────────────────────────────────────
    private baseOptionsCopy(profileId: string): NetworkOptions[Network] {
        return structuredClone(this.networkOptions()[this.profileNetwork(profileId)]);
    }

    /**
     * Post types the media allow. Facebook, as prod's options panel: one video → Post / Reel / Story,
     * images only → Post / Story, anything else (no media, image + video) → Post, with no selector.
     * Instagram, as calculateInstagramPostTypes: one video → Reel / Story, anything else → Post / Story.
     */
    postTypesFor(network: Network, profileId: string | null): PostType[] {
        const media = profileId ? this.getDisplayMedia(profileId) : this.mediaItems();
        const videos = media.filter(m => m.type === 'video').length;
        if (network === 'instagram') return videos === 1 && media.length === 1 ? ['reel', 'story'] : ['post', 'story'];
        if (network !== 'facebook') return ['post'];
        if (videos === 1 && media.length === 1) return ['post', 'reel', 'story'];
        if (videos === 0 && media.length > 0) return ['post', 'story'];
        return ['post'];
    }

    /** The post type in effect: the stored one if the media still allow it, else the first allowed (prod resets the tab). */
    postTypeFor(network: Network, profileId: string | null): PostType {
        const stored = (this.optionsFor(network, profileId) as { postType?: PostType }).postType ?? 'post';
        const allowed = this.postTypesFor(network, profileId);
        return allowed.includes(stored) ? stored : allowed[0];
    }

    /**
     * Instagram options as they apply, after prod's exclusions: mobile notification needs media; it turns off
     * first comment and PulseLink; a story has no first comment and no PulseLink; share to Feed is a Reel option.
     */
    /** The location that will publish: none on a post with a video (prod disables it on both networks). */
    placeFor(network: PlaceNetwork, profileId: string | null): string | null {
        const media = profileId ? this.getDisplayMedia(profileId) : this.mediaItems();
        return media.some(m => m.type === 'video') ? null : this.optionsFor(network, profileId).place;
    }

    setPlace(network: PlaceNetwork, profileId: string | null, place: string | null): void {
        this.updateOptions(network, profileId, { place });
    }

    instagramEffective(profileId: string | null) {
        const o = this.optionsFor('instagram', profileId);
        const type = this.postTypeFor('instagram', profileId);
        const media = profileId ? this.getDisplayMedia(profileId) : this.mediaItems();
        const mobileNotif = o.mobileNotif && media.length > 0;
        return {
            type, mobileNotif,
            firstComment: o.firstComment && !mobileNotif && type !== 'story',
            pulseLink: o.pulseLink && !mobileNotif && type !== 'story',
            shareToFeed: type === 'reel' && o.shareToFeed && !mobileNotif,
            userTags: type === 'post' && media.length === 1 && media[0].type === 'image' ? o.userTags : [],
            productTags: type === 'post' && media.length === 1 && media[0].type === 'image' ? o.productTags : [],
        };
    }

    /** Facebook video title, read only where it shows: a video posted as a Post. */
    facebookVideoTitle(profileId: string): string {
        const hasVideo = this.getDisplayMedia(profileId).some(m => m.type === 'video');
        return hasVideo && this.postTypeFor('facebook', profileId) === 'post' ? this.optionsFor('facebook', profileId).videoTitle : '';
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
            profiles: [
                { id: 'g2-fb', name: 'Brand Facebook', network: 'facebook', checked: false },
                { id: 'g2-ig', name: 'Brand Instagram', network: 'instagram', checked: false },
            ],
        },
        {
            id: 'g3',
            name: 'Group name',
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

    /** Scheduling dates per profile (epoch ms, sorted), as the scheduling modal's Apply leaves them. */
    scheduleDates = signal<Record<string, number[]>>({});
    /** Dates of the selected profiles only: an unchecked profile keeps its dates but stops counting. */
    selectedScheduleDates = computed(() => Object.fromEntries(this.selectedProfiles().map(p => [p.id, this.scheduleDates()[p.id] ?? []])) as Record<string, number[]>);
    /** Prod's hasScheduling: at least one selected profile has a date. */
    hasScheduling = computed(() => Object.values(this.selectedScheduleDates()).some(d => d.length > 0));
    /** Prod's scheduling.accounts-without-dates, counted only once scheduling is on. */
    profilesWithoutDates = computed(() => this.hasScheduling() ? Object.values(this.selectedScheduleDates()).filter(d => d.length === 0).length : 0);
    /** Prod's pastScheduledDateCount: profiles with a date already gone. A method, not a computed, so the clock is
     * read again on each render. ponytail: no timer; a date that passes while the composer sits idle shows on the next render. */
    pastDateProfiles(): number {
        const now = Date.now();
        return Object.values(this.selectedScheduleDates()).filter(d => d.some(t => t < now)).length;
    }

    /** Selected profiles, grouped by network. */
    profilesByNetwork = computed(() => {
        const selected = this.selectedProfiles();
        return Object.fromEntries(NETWORKS.map(n => [n, selected.filter(p => p.network === n)])) as Record<Network, Profile[]>;
    });

    /** Networks with at least one selected profile, in compose order. */
    selectedNetworks = computed(() => NETWORKS.filter(n => this.profilesByNetwork()[n].length > 0));

    allSelected = computed(() => {
        const all = this.allProfiles();
        // One X profile at most (see setSelected): "all" means every other profile plus one X.
        return all.length > 0 && all.every(p => p.checked || (p.network === 'twitter' && all.some(o => o.checked && o.network === 'twitter')));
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
     * Proto additions (D2 b, not prod rules): the LinkedIn 700 / Instagram 125 / X 100 tips.
     * Media rules come from media-rules.ts (prod; Q2 of MEDIA.md removed the invented landscape warnings).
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


    private buildValidations(profile: Profile): Validation[] {
        const id = profile.id;
        const n = profile.network;
        const len = captionLength(this.getDisplayText(id), n);
        const max = NETWORK_RULES[n].captionMax;
        const fmt = (v: number) => v.toLocaleString('en-US');
        const out: Validation[] = [];
        const add = (kind: string, type: Validation['type'], title: string, detail: string) =>
            out.push({ key: `${kind}-${n}-${id}`, kind, type, title, detail });
        if (!this.getDisplayText(id).trim() && this.getDisplayMedia(id).length === 0) add('EMPTY_POST', 'error', 'Post is empty', '');
        if (len > max) add('CHAR_LIMIT_REACHED', 'error', 'Post is too long', `${fmt(len)} characters, limit is ${fmt(max)}`);
        for (const m of this.mediaIssuesFor(id)) add(m.kind, m.type, m.title, m.detail);
        if (n === 'instagram') {
            const o = this.optionsFor('instagram', id);
            const e = this.instagramEffective(id);
            const tags = hashtagCount(this.getDisplayText(id));
            if (tags > INSTAGRAM.maxHashtags) add('MAX_HASHTAG', 'error', 'Too many hashtags', `${tags} hashtags, limit is ${INSTAGRAM.maxHashtags}`);
            if (e.firstComment) {
                const comment = this.resolveText(o.firstCommentText, id);
                const commentTags = hashtagCount(comment);
                if (!comment.trim()) add('FIRST_COMMENT_BLANK', 'error', 'First comment is empty', '');
                if (comment.length > INSTAGRAM.firstCommentMax) add('FIRST_COMMENT_CHAR_LIMIT', 'error', 'First comment is too long', `${fmt(comment.length)} characters, limit is ${fmt(INSTAGRAM.firstCommentMax)}`);
                if (commentTags > INSTAGRAM.maxHashtags) add('FIRST_COMMENT_MAX_HASHTAG', 'error', 'Too many hashtags in the first comment', `${commentTags} hashtags, limit is ${INSTAGRAM.maxHashtags}`);
                else if (commentTags && tags + commentTags > INSTAGRAM.maxHashtags) add('COMBINED_FIRST_COMMENT_MAX_HASHTAG', 'error', 'Too many hashtags across post and comment', `${tags + commentTags} across post and first comment, limit is ${INSTAGRAM.maxHashtags} — the first comment won't publish`);
            }
            if (e.pulseLink && !isValidUrl(o.pulseLinkUrl)) add('INSTAGRAM_LINK_IN_BIO_URL_INVALID', 'error', 'PulseLink must be a valid URL', 'Check the link in the Instagram options');
            if (e.userTags.length > INSTAGRAM.maxUserTags) add('MAX_USER_TAG', 'error', 'Too many user tags', `${e.userTags.length} user tags, limit is ${INSTAGRAM.maxUserTags}`);
            if (e.type === 'story' && this.getDisplayText(id).trim()) add('TEXT_IN_STORY_NOT_SUPPORTED', 'warning', "Text won't appear in the story", '');
        }
        if (n === 'facebook') {
            const title = this.facebookVideoTitle(id).length;
            if (title > FACEBOOK_VIDEO_TITLE_MAX) add('VIDEO_TITLE_CHAR_LIMIT', 'error', 'Video title is too long', `${fmt(title)} characters, limit is ${fmt(FACEBOOK_VIDEO_TITLE_MAX)}`);
        }
        if (n === 'linkedin' && this.optionsFor('linkedin', id).firstComment) {
            const c = this.optionsFor('linkedin', id).firstCommentText.length;
            if (c > LINKEDIN_FIRST_COMMENT_MAX) add('FIRST_COMMENT_CHAR_LIMIT', 'error', 'First comment is too long', `${fmt(c)} characters, limit is ${fmt(LINKEDIN_FIRST_COMMENT_MAX)}`);
        }
        if (n === 'linkedin' && this.optionsFor('linkedin', id).poll) {
            const o = this.optionsFor('linkedin', id);
            if (this.getDisplayMedia(id).length) add('POLL_WITH_MEDIA', 'error', 'Poll and media together', "You can't select both a media and a poll for the same post, please remove one");
            if (!o.pollQuestion.trim()) add('POLL_QUESTION_BLANK', 'error', 'Poll question is empty', 'Write the question in the LinkedIn options');
            else if (o.pollQuestion.length > LINKEDIN_POLL.questionMax) add('POLL_QUESTION_CHAR_LIMIT', 'error', 'Poll question is too long', `Maximum character length is ${LINKEDIN_POLL.questionMax}`);
            if (o.pollOptions.some(x => !x.trim())) add('POLL_OPTION_BLANK', 'error', 'A poll option is empty', 'Fill in every option or remove the extra ones');
            if (o.pollOptions.some(x => x.length > LINKEDIN_POLL.optionMax)) add('POLL_OPTION_CHAR_LIMIT', 'error', 'A poll option is too long', `Maximum character length is ${LINKEDIN_POLL.optionMax}`);
        }
        if (n === 'twitter') {
            const o = this.optionsFor('twitter', id);
            if (o.thread) {
                const longest = Math.max(...o.threadItems.map(t => t.length));
                if (longest > X_LIMITS.threadItemMax) add('CHAR_LIMIT_REACHED_THREAD', 'error', 'Post is too long', `${fmt(longest)} characters, limit is ${fmt(X_LIMITS.threadItemMax)}`);
                if (o.threadItems.some(t => !t.trim())) add('EMPTY_THREAD_ELEMENT', 'error', 'A post in the thread is empty', '');
            }
            const xTags = o.userTags.length;
            if (xTags > X_LIMITS.maxUserTags) add('MAX_USER_TAG', 'error', 'Too many user tags', `${xTags} user tags, limit is ${X_LIMITS.maxUserTags}`);
        }
        // D2: tips invented by the proto, kept as additions (prod has no "info" issues).
        if (n === 'linkedin' && len > TRUNCATE_AT.linkedin && len <= max) add('LI_SEE_MORE', 'info', 'Text will be collapsed', `LinkedIn shows about ${TRUNCATE_AT.linkedin} characters before "see more"`);
        if (n === 'instagram' && len > TRUNCATE_AT.instagram && len <= max) add('IG_TRUNCATED', 'info', 'Caption will be truncated in the feed', `${fmt(len)} characters, the first ${TRUNCATE_AT.instagram} show before "more"`);
        if (n === 'twitter' && len > X_SHORT && len <= max) add('X_LENGTH', 'info', 'Shorter posts get more engagement', `${fmt(len)} characters, under ${X_SHORT} performs best`);
        return out;
    }

    // ── Labels (mandatory label rules) ───────────────────────────────────────
    /**
     * Prod: labels are workspace-level ({ uid, value }, no colour) and apply to the whole
     * post. A mandatory label rule (Settings › Publishing › Mandatory labels) is met when
     * the post carries at least one of its labels. Post-level, so it stays out of
     * buildValidations: one issue row, one CTA blocker, drafts are exempt.
     */
    labels = signal<Label[]>([
        { id: 'black-friday-2026', name: 'Black Friday 2026' },
        { id: 'product-launch', name: 'Product launch' },
        { id: 'spring-webinar', name: 'Spring webinar' },
        { id: 'educational', name: 'Educational' },
        { id: 'promotional', name: 'Promotional' },
        { id: 'behind-the-scenes', name: 'Behind the scenes' },
        { id: 'customer-story', name: 'Customer story' },
        { id: 'employer-brand', name: 'Employer brand' },
    ]);

    /** Enabled rules only (prod skips disabled ones). Mocked: no settings screen in the proto. */
    labelRules = signal<LabelRule[]>([
        { id: 'campaign', name: 'Campaign', labelIds: ['black-friday-2026', 'product-launch', 'spring-webinar'] },
        { id: 'content-type', name: 'Content type', labelIds: ['educational', 'promotional', 'behind-the-scenes'] },
    ]);

    postLabelIds = signal<string[]>([]);

    unsatisfiedLabelRules = computed(() => {
        const applied = new Set(this.postLabelIds());
        return this.labelRules().filter(r => !r.labelIds.some(id => applied.has(id)));
    });

    /** Prod's `policy.unsatisfied`: disables the main CTA (D1); drafts are exempt. */
    labelsBlocking = computed(() =>
        !this.isDraft() && this.selectedProfiles().length > 0 && this.unsatisfiedLabelRules().length > 0
    );

    /** Bumped by the issue panel row: the labels control opens its dropdown. */
    labelsPickerRequested = signal(0);

    /** « Create label "x" »: adds it to the workspace catalogue and applies it to the post. */
    createLabel(name: string): void {
        const id = `label-${Date.now()}`;
        this.labels.update(l => [...l, { id, name }]);
        this.postLabelIds.update(ids => [...ids, id]);
    }

    // ── Profile mutations ────────────────────────────────────────────────────

    /** ap-nav-selector's selection. A no-op when the checked set is unchanged, so the DS echo can't loop. */
    setSelected(ids: string[]): void {
        const current = this.selectedProfiles().map(p => p.id);
        // Prod: never two X profiles. The profile column disables the other X profiles (with prod's tooltip); this
        // guard covers Select all (filterTwitterAccounts): keep the X already checked, else the first in the list.
        const xs = ids.filter(id => this.profileNetwork(id) === 'twitter');
        if (xs.length > 1) {
            const keep = xs.find(id => current.includes(id)) ?? xs[0];
            ids = ids.filter(id => this.profileNetwork(id) !== 'twitter' || id === keep);
        }
        const next = new Set(ids);
        if (current.length === next.size && current.every(id => next.has(id))) return;
        const mark = (p: Profile) => (p.checked === next.has(p.id) ? p : { ...p, checked: next.has(p.id) });
        this.groups.update(groups => groups.map(g => ({ ...g, profiles: g.profiles.map(mark) })));
        this.ungroupedProfiles.update(profiles => profiles.map(mark));
    }

    toggleAll(checked: boolean): void {
        if (typeof checked !== 'boolean') return;
        this.setSelected(checked ? this.allProfiles().map(p => p.id) : []);
    }
}
