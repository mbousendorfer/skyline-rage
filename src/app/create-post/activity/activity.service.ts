// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { Injectable, computed, signal } from '@angular/core';

export type Audience = 'internal' | 'external';
export interface Attachment { name: string; size: string }
export interface HistoryEntry { id: number; author: string; action: string; minutesAgo: number; diff?: string }
export interface CommentMessage {
    id: number; author: string; minutesAgo: number; audience: Audience; text: string;
    /** Set for people who comment from a shared calendar (prod: "External (Shared Calendar)"). */
    viaSharedCalendar?: boolean;
    replyToId?: number; attachments: Attachment[];
}

/** Phase 1 demo: which direction is shown, and which post. Phase 2 keeps one direction and drops these. */
export type Direction = 'current' | 'a' | 'b' | 'c';
export type PostState = 'new' | 'quiet' | 'active' | 'client';
/** A and the current panel open one view; B opens the merged feed. C has no layer. */
export type ActivityView = 'comments' | 'history' | 'feed';
export type FeedFilter = 'all' | 'comments' | 'history';

const DAY = 24 * 60;

const HISTORY: HistoryEntry[] = [
    { id: 1, author: 'Matt B.', minutesAgo: 2, action: 'Post text modified', diff: '"J\'aime beaucoup cette salle de bain"' },
    { id: 2, author: 'Matt B.', minutesAgo: 8, action: 'Media added' },
    { id: 3, author: 'Matt B.', minutesAgo: 12, action: 'Facebook customization added' },
    { id: 4, author: 'Sarah W.', minutesAgo: DAY + 180, action: 'Draft saved' },
    { id: 5, author: 'Sarah W.', minutesAgo: DAY + 200, action: 'Post created' },
];

const MESSAGES: CommentMessage[] = [
    { id: 1, author: 'Sarah W.', minutesAgo: DAY + 170, audience: 'internal', text: 'Can you double-check the caption for Instagram? The hashtags might need updating.', attachments: [] },
    { id: 2, author: 'Matt B.', minutesAgo: 18, audience: 'internal', text: 'Good point, I\'ll update the hashtags and add a couple more relevant ones.', replyToId: 1, attachments: [{ name: 'hashtag-ideas.txt', size: '2.1 KB' }] },
    { id: 3, author: 'Sarah W.', minutesAgo: 10, audience: 'external', text: 'Here is the Facebook version. Are we targeting the right audience with the boost?', attachments: [{ name: 'audience-brief.pdf', size: '140 KB' }] },
];

const CLIENT_REPLY: CommentMessage = {
    id: 4, author: 'Claire D.', minutesAgo: 4, audience: 'external', viaSharedCalendar: true, replyToId: 3,
    text: 'Love the photo. Could the Facebook version mention the spring collection?', attachments: [],
};

/** "2 min ago", "1 hr ago", "Yesterday at 3:20 PM": relative today, dated before. */
export function relativeTime(minutesAgo: number): string {
    if (minutesAgo < 1) return 'Just now';
    if (minutesAgo < 60) return `${minutesAgo} min ago`;
    if (minutesAgo < DAY) return `${Math.floor(minutesAgo / 60)} hr ago`;
    const d = new Date(Date.now() - minutesAgo * 60000);
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return minutesAgo < 2 * DAY ? `Yesterday at ${time}` : `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at ${time}`;
}

/** Prod's day headers (publishing-history.day.*). */
export function dayLabel(minutesAgo: number): string {
    const now = new Date();
    const minutesToday = now.getHours() * 60 + now.getMinutes();
    if (minutesAgo <= minutesToday) return 'Today';
    if (minutesAgo <= minutesToday + DAY) return 'Yesterday';
    return new Date(Date.now() - minutesAgo * 60000).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

/** Groups items (already sorted) under consecutive day headers. */
export function byDay<T extends { minutesAgo: number }>(items: T[]): { day: string; items: T[] }[] {
    const groups: { day: string; items: T[] }[] = [];
    for (const item of items) {
        const day = dayLabel(item.minutesAgo);
        if (groups.at(-1)?.day === day) groups.at(-1)!.items.push(item);
        else groups.push({ day, items: [item] });
    }
    return groups;
}

/** relativeTime for the middle of a sentence: "2 min ago", "yesterday at 3:20 PM". */
export function relativeTimeInline(minutesAgo: number): string {
    const t = relativeTime(minutesAgo);
    return t.charAt(0).toLowerCase() + t.slice(1);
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

    direction = signal<Direction>(pick(this.params.get('dir'), ['current', 'a', 'b', 'c'], 'current'));
    postState = signal<PostState>(pick(this.params.get('post'), ['new', 'quiet', 'active', 'client'], 'active'));
    view = signal<ActivityView | null>(pick(this.params.get('view'), ['comments', 'history', 'feed'], null));
    feedFilter = signal<FeedFilter>(pick(this.params.get('filter'), ['all', 'comments', 'history'], 'all'));

    isNew = computed(() => this.postState() === 'new');

    /** Newest first. */
    history = computed<HistoryEntry[]>(() => {
        switch (this.postState()) {
            case 'new': return [];
            case 'quiet': return HISTORY.slice(3);
            default: return HISTORY;
        }
    });

    /** Oldest first, as a conversation reads. */
    messages = computed<CommentMessage[]>(() => {
        switch (this.postState()) {
            case 'new': case 'quiet': return [];
            case 'active': return MESSAGES;
            case 'client': return [...MESSAGES, CLIENT_REPLY];
        }
    });

    lastMessage = computed(() => this.messages().at(-1));
    lastChange = computed(() => this.history()[0]);

    /** "3 comments": a count is always named. */
    commentCount = computed(() => {
        const n = this.messages().length;
        return n === 0 ? 'No comments' : n === 1 ? '1 comment' : `${n} comments`;
    });

    messageById(id: number | undefined): CommentMessage | undefined {
        return id === undefined ? undefined : this.messages().find(m => m.id === id);
    }

    // ── Comment draft ────────────────────────────────────────────────────────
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
    /** What gets focus back on close: a selector (DS buttons re-render, and some drop focus on click), else the focused element. */
    private trigger: string | HTMLElement | null = null;
    /** C: the header button that jumped to the comments block, so Escape can go back to it. */
    inlineTrigger: HTMLElement | null = null;

    open(view: ActivityView, triggerSelector?: string): void {
        this.trigger = triggerSelector ?? (document.activeElement as HTMLElement | null);
        this.view.set(view);
        this.syncUrl();
    }

    toggle(view: ActivityView, triggerSelector?: string): void {
        if (this.view() === view) this.close();
        else this.open(view, triggerSelector);
    }

    /** Closes the open view and gives focus back to what opened it. */
    close(): void {
        if (this.view() === null) return;
        this.view.set(null);
        this.syncUrl();
        const trigger = this.trigger;
        this.trigger = null;
        setTimeout(() => (typeof trigger === 'string' ? document.querySelector<HTMLElement>(trigger) : trigger?.isConnected ? trigger : null)?.focus());
    }

    /**
     * Escape closes the view only when it is the innermost layer (no dialog or popover backdrop open) and focus is in
     * the view, on its trigger, or nowhere: Escape in the post editor must not close the comments.
     */
    static escapeIsOurs(event: Event, view: HTMLElement): boolean {
        if (event.defaultPrevented || document.querySelector('.cdk-overlay-backdrop')) return false;
        const focused = document.activeElement;
        return !focused || focused === document.body || view.contains(focused) || !!focused.closest('app-activity-triggers');
    }

    /** Demo state survives a reload, and each scenario has a URL for the captures. */
    syncUrl(): void {
        const p = new URLSearchParams(location.search);
        const set = (k: string, v: string | null, dflt: string | null) => (v === dflt ? p.delete(k) : p.set(k, v!));
        set('dir', this.direction(), 'current');
        set('post', this.postState(), 'active');
        set('view', this.view(), null);
        set('filter', this.feedFilter(), 'all');
        const q = p.toString();
        history.replaceState(null, '', location.pathname + (q ? '?' + q : ''));
    }
}

function pick<T extends string | null>(value: string | null, allowed: readonly string[], fallback: T): T {
    return (value !== null && allowed.includes(value) ? value : fallback) as T;
}
