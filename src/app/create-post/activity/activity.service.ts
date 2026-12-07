// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { Injectable, computed, signal } from '@angular/core';
import { HISTORY_EVENTS, HistoryEvent } from './history-events';

export type Audience = 'internal' | 'external';
export interface Attachment { name: string; size: string }
export interface CommentMessage {
    id: number; author: string; sentAt: Date; audience: Audience; text: string;
    /** Set for people who comment from a shared calendar (prod: "External (Shared Calendar)"). */
    viaSharedCalendar?: boolean;
    replyToId?: number; attachments: Attachment[];
}

/** Said wherever the audience is chosen or shown (prod tooltips). */
export const AUDIENCE_NOTE = { internal: 'Visible to your team only', external: 'Visible to your team and shared calendar viewers' } as const;

/** Which mock post is shown (URL ?post=, no UI): new, saved without comments, with team comments, with a client reply, a long thread. */
export type PostState = 'new' | 'quiet' | 'active' | 'client' | 'long';
/** The preview column's open tab besides Preview. */
export type ActivityView = 'comments' | 'history' | 'tips';

const MINUTE = 60_000;
/** Today, a few minutes ago: stays today whatever the hour the mocks load. */
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE);
/** An earlier day at a fixed time, so day groups don't shift with the hour of capture. */
function on(daysAgo: number, hour: number, minute: number): Date {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    return d;
}

/** Team photos (the prototype's stand-in for each member's profile picture). */
const AVATARS: Record<string, string> = {
    'Sarah W.': 'https://i.pravatar.cc/64?img=47',
    'Matt B.': 'https://i.pravatar.cc/64?img=12',
    'Tom R.': 'https://i.pravatar.cc/64?img=15',
    'Claire D.': 'https://i.pravatar.cc/64?img=32',
};
export const avatarOf = (author: string): string | undefined => AVATARS[author];

const MESSAGES: CommentMessage[] = [
    { id: 1, author: 'Sarah W.', sentAt: on(1, 15, 20), audience: 'internal', text: 'Can you double-check the caption for Instagram? The hashtags might need updating.', attachments: [] },
    { id: 2, author: 'Matt B.', sentAt: ago(18), audience: 'internal', text: 'Good point, I\'ll update the hashtags and add a couple more relevant ones.', replyToId: 1, attachments: [{ name: 'hashtag-ideas.txt', size: '2.1 KB' }] },
    { id: 3, author: 'Sarah W.', sentAt: ago(10), audience: 'external', text: 'Here is the Facebook version. Are we targeting the right audience with the boost?', attachments: [{ name: 'audience-brief.pdf', size: '140 KB' }] },
];

const CLIENT_REPLY: CommentMessage = {
    id: 4, author: 'Claire D.', sentAt: ago(4), audience: 'external', viaSharedCalendar: true, replyToId: 3,
    text: 'Love the photo. Could the Facebook version mention the spring collection?', attachments: [],
};

/** ?post=long: four authors over four days, runs of messages by one person, a client on the shared calendar, a very long message. */
const LONG_THREAD: CommentMessage[] = [
    { id: 1, author: 'Sarah W.', sentAt: on(3, 9, 12), audience: 'internal', text: 'Kicking off the spring launch post. The draft copy is in, photos come tomorrow.', attachments: [] },
    { id: 2, author: 'Sarah W.', sentAt: on(3, 9, 14), audience: 'internal', text: 'Tom, can you check the product names against the catalogue?', attachments: [] },
    { id: 3, author: 'Tom R.', sentAt: on(3, 10, 5), audience: 'internal', replyToId: 2, text: 'On it. Two names changed since last season, I\'ll fix them in the draft.', attachments: [{ name: 'catalogue-spring.xlsx', size: '86 KB' }] },
    { id: 4, author: 'Claire D.', sentAt: on(2, 8, 40), audience: 'external', viaSharedCalendar: true, text: 'Thanks for sharing the draft! A few thoughts from our side.', attachments: [] },
    {
        id: 5, author: 'Claire D.', sentAt: on(2, 8, 41), audience: 'external', viaSharedCalendar: true, attachments: [],
        text: 'First, the opening line feels a bit generic for a launch. Our customers know the brand well, so we\'d rather lead with what is new this season: the linen range and the two new colours. '
            + 'Second, the photo with the kitchen table works for Facebook, but on Instagram the crop cuts the product in half, could you try the vertical version instead?\n\n'
            + 'Last, legal asked us to link the care instructions rather than paste them. They are here: https://brand.example.com/campaigns/spring-2027/assets/care-instructions-final-v3.pdf. '
            + 'Happy to jump on a call if that is easier.',
    },
    { id: 6, author: 'Matt B.', sentAt: on(2, 9, 30), audience: 'internal', replyToId: 5, text: 'Let\'s take Claire\'s points one by one. I\'ll handle the opening line, Sarah the photos.', attachments: [] },
    { id: 7, author: 'Matt B.', sentAt: on(2, 9, 45), audience: 'external', replyToId: 4, text: 'Thanks Claire, all clear. We\'ll send a new version tomorrow morning.', attachments: [] },
    { id: 8, author: 'Sarah W.', sentAt: on(2, 16, 20), audience: 'internal', text: 'New photos are uploaded, vertical crop included.', attachments: [{ name: 'hero-photo-vertical.jpg', size: '2.3 MB' }, { name: 'hero-photo-wide.jpg', size: '1.1 MB' }] },
    { id: 9, author: 'Tom R.', sentAt: on(1, 11, 2), audience: 'internal', text: 'Hashtags updated: #SpringCollection #NewIn #Linen', attachments: [] },
    { id: 10, author: 'Tom R.', sentAt: on(1, 11, 3), audience: 'internal', text: 'I also shortened the Instagram caption, it was cut after two lines.', attachments: [] },
    { id: 11, author: 'Sarah W.', sentAt: on(1, 15, 30), audience: 'internal', replyToId: 10, text: 'Much better. Sending it to Claire.', attachments: [] },
    { id: 12, author: 'Sarah W.', sentAt: on(1, 15, 34), audience: 'external', text: 'Hi Claire, here is the updated version with the new photos and the care link.', attachments: [{ name: 'spring-launch-v2.pdf', size: '640 KB' }] },
    { id: 13, author: 'Claire D.', sentAt: ago(52), audience: 'external', viaSharedCalendar: true, replyToId: 12, text: 'Love the photo. Could the Facebook version mention the spring collection?', attachments: [] },
    { id: 14, author: 'Matt B.', sentAt: ago(20), audience: 'internal', replyToId: 13, text: 'Easy fix, I\'ll add it to the first line.', attachments: [] },
    { id: 15, author: 'Matt B.', sentAt: ago(19), audience: 'internal', text: 'Done. Sarah, can you give it a last look before we schedule?', attachments: [] },
    { id: 16, author: 'Sarah W.', sentAt: ago(6), audience: 'internal', text: 'Looks good to me 👍', attachments: [] },
];

/** Calendar days between a date and today (0 = today). */
export function daysAgo(date: Date): number {
    const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.round((start(new Date()) - start(date)) / (24 * 60 * MINUTE));
}

/** Under a day header: "Just now", "18 min ago", "2 hr ago" today; the time on earlier days ("3:20 PM"). */
export function messageTime(date: Date): string {
    if (daysAgo(date) > 0) return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const minutes = Math.floor((Date.now() - date.getTime()) / MINUTE);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min ago`;
    return `${Math.floor(minutes / 60)} hr ago`;
}

/** Full date for a tooltip: "Tuesday, December 3, 3:20 PM". */
export function fullDate(date: Date): string {
    return date.toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatBytes(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

/** Post history and post conversation: mocks, the open view and the comment draft. */
@Injectable({ providedIn: 'root' })
export class ActivityService {
    private params = new URLSearchParams(location.search);

    postState = signal<PostState>(pick(this.params.get('post'), ['new', 'quiet', 'active', 'client', 'long'], 'active'));
    /** A new post has no conversation or history: only the tips view survives ?post=new. */
    view = signal<ActivityView | null>(pick(this.params.get('view'), this.postState() === 'new' ? ['tips'] : ['comments', 'history', 'tips'], null));

    isNew = computed(() => this.postState() === 'new');

    /** Newest first. */
    history = computed<HistoryEvent[]>(() => {
        switch (this.postState()) {
            case 'new': return [];
            // Saved, never commented on: created then edited.
            case 'quiet': return HISTORY_EVENTS.filter(e => e.daysAgo === 3);
            default: return HISTORY_EVENTS;
        }
    });

    /** Oldest first, as a conversation reads. */
    messages = computed<CommentMessage[]>(() => {
        switch (this.postState()) {
            case 'new': case 'quiet': return [];
            case 'active': return MESSAGES;
            case 'client': return [...MESSAGES, CLIENT_REPLY];
            case 'long': return LONG_THREAD;
        }
    });

    messageById(id: number | undefined): CommentMessage | undefined {
        return id === undefined ? undefined : this.messages().find(m => m.id === id);
    }

    // ── Comment draft ────────────────────────────────────────────────────────
    /** History order, shared by the sort in the header row and the list. */
    historySort = signal<'latest' | 'oldest'>('latest');
    audience = signal<Audience>('internal');
    replyingTo = signal<number | null>(null);
    draft = signal('');
    pendingAttachments = signal<Attachment[]>([]);
    /** Bumped to ask the composer to focus its text field. */
    focusComposer = signal(0);

    reply(id: number): void {
        this.replyingTo.set(id);
        this.focusComposer.update(n => n + 1);
    }

    // ── Open view, Escape, focus return ──────────────────────────────────────
    /** The tab that opened the view, focused again on close. */
    private trigger: HTMLElement | null = null;

    open(view: ActivityView): void {
        this.trigger = document.activeElement as HTMLElement | null;
        this.view.set(view);
        this.syncUrl();
    }

    /** Closes the open view. Escape gives focus back to the tab that opened it; choosing the Preview tab keeps it there. */
    close(refocus = true): void {
        if (this.view() === null) return;
        this.view.set(null);
        this.syncUrl();
        const trigger = this.trigger;
        this.trigger = null;
        if (refocus) setTimeout(() => (trigger?.isConnected ? trigger : null)?.focus());
    }

    /**
     * Escape closes the view only when it is the innermost layer (no dialog or popover backdrop open) and focus is in
     * the tabs or the view, or nowhere: Escape in the post editor must not close the comments.
     */
    static escapeIsOurs(event: Event, view: HTMLElement): boolean {
        if (event.defaultPrevented || document.querySelector('.cdk-overlay-backdrop')) return false;
        const focused = document.activeElement;
        return !focused || focused === document.body || view.contains(focused);
    }

    /** The open tab survives a reload, and each scenario has a URL for the captures. */
    syncUrl(): void {
        const p = new URLSearchParams(location.search);
        const set = (k: string, v: string | null, dflt: string | null) => (v === dflt ? p.delete(k) : p.set(k, v!));
        set('post', this.postState(), 'active');
        set('view', this.view(), null);
        const q = p.toString();
        history.replaceState(null, '', location.pathname + (q ? '?' + q : ''));
    }
}

function pick<T extends string | null>(value: string | null, allowed: readonly string[], fallback: T): T {
    return (value !== null && allowed.includes(value) ? value : fallback) as T;
}
