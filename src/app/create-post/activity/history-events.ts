// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
// Post history events, mirrored on prod's redesign (sc-213982, sc-215122, sc-214947):
// publishing-activity-history.component.ts and the publishing-history.* keys of en.json.
import type { Audience } from './activity.service';

/** Prod's PublishingHistoryEventType without DUPLICATE, which prod does not render. */
export type HistoryEventType =
    | 'CREATE' | 'BULK_CREATE' | 'UPDATE' | 'UPDATE_PUBLISHED' | 'RETRY_NOW' | 'DELETE' | 'DELETE_PUBLISHED'
    | 'COMMENT' | 'PUSH_NOTIFICATION_SENT' | 'ASSIGN' | 'APPROVE' | 'FORCED_APPROVE' | 'PUBLISH' | 'REJECT'
    | 'REMOVED_UNAPPROVED_FROM_QUEUE' | 'FAIL' | 'BOOST_FAILED';

export type HistoryTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface HistoryAccount { name: string; network: 'facebook' | 'instagram' | 'linkedin' | 'twitter' }

/** Text quoted under a line: a comment, a rejection reason, or a failure message (the only one in the danger tone). */
export interface HistoryQuote { text: string; tone: 'neutral' | 'danger'; audience?: Audience }

/** Proto addition (prod's events carry no diff): one changed part of the post, as text segments or a one-line summary. */
export interface HistoryChange {
    part: string;
    text?: { op: 'eq' | 'del' | 'ins'; value: string }[];
    summary?: string;
}

export interface HistoryEvent {
    id: number;
    type: HistoryEventType;
    /** Days before today (0 = Today): fixed, so a capture near midnight keeps its groups. */
    daysAgo: number;
    /** Wall-clock time, in minutes since midnight. */
    minuteOfDay: number;
    actor?: string;
    account?: HistoryAccount;
    assigned?: string[];
    unassigned?: string[];
    recipient?: string;
    quote?: HistoryQuote;
    /** UPDATE that restored an earlier version (prod: "restored from previous version"). */
    restored?: boolean;
    /** Approval workflow steps shown under the line (prod: ap-approval-workflow-state, notif view). */
    workflow?: string[];
    /** What an UPDATE changed (proto only). */
    changes?: HistoryChange[];
}

/** Prod's BADGE_BY_TYPE. Symbol names are the npm ones (prod's monorepo writes thumb-up_fill, user--arrow-right…). */
export const BADGE: Record<HistoryEventType, { symbolId: string; tone: HistoryTone }> = {
    CREATE: { symbolId: 'plus', tone: 'neutral' },
    BULK_CREATE: { symbolId: 'upload', tone: 'neutral' },
    UPDATE: { symbolId: 'pen', tone: 'neutral' },
    UPDATE_PUBLISHED: { symbolId: 'pen', tone: 'neutral' },
    RETRY_NOW: { symbolId: 'repost', tone: 'neutral' },
    DELETE: { symbolId: 'trash', tone: 'neutral' },
    DELETE_PUBLISHED: { symbolId: 'trash', tone: 'neutral' },
    COMMENT: { symbolId: 'single-chat-bubble', tone: 'neutral' },
    PUSH_NOTIFICATION_SENT: { symbolId: 'smartphone', tone: 'neutral' },
    ASSIGN: { symbolId: 'user-arrow-right', tone: 'info' },
    APPROVE: { symbolId: 'thumb-up-fill', tone: 'success' },
    FORCED_APPROVE: { symbolId: 'rounded-check', tone: 'success' },
    PUBLISH: { symbolId: 'paper-plane', tone: 'success' },
    REJECT: { symbolId: 'thumb-down-fill', tone: 'warning' },
    REMOVED_UNAPPROVED_FROM_QUEUE: { symbolId: 'warning-fill', tone: 'warning' },
    FAIL: { symbolId: 'error-fill', tone: 'danger' },
    BOOST_FAILED: { symbolId: 'dollar-sign', tone: 'danger' },
};

/** Prod's en.json, publishing-history.<type>.text. */
export const VERB: Record<HistoryEventType, string> = {
    CREATE: 'created this post',
    BULK_CREATE: 'created this post via bulk import',
    UPDATE: 'modified this post',
    UPDATE_PUBLISHED: 'edited this post on',
    RETRY_NOW: 'retried publishing this post',
    DELETE: 'deleted this post',
    DELETE_PUBLISHED: 'deleted this post from',
    COMMENT: 'added a comment',
    PUSH_NOTIFICATION_SENT: 'Notification sent',
    ASSIGN: 'assigned this post to',
    APPROVE: 'approved this post',
    FORCED_APPROVE: 'force-approved this post',
    PUBLISH: 'Published on',
    REJECT: 'rejected this post',
    REMOVED_UNAPPROVED_FROM_QUEUE: 'Removed from the queue — not approved before its publishing date',
    FAIL: 'Failed to publish on',
    BOOST_FAILED: 'Boosting failed on',
};

/** Events with no actor in the sentence (prod: SYSTEM_EVENT_TYPES). */
export const SYSTEM_TYPES: HistoryEventType[] = ['PUBLISH', 'FAIL', 'BOOST_FAILED', 'REMOVED_UNAPPROVED_FROM_QUEUE'];

const IG: HistoryAccount = { name: 'Agorapulse Instagram', network: 'instagram' };

const at = (h: number, m: number) => h * 60 + m;

/** Newest first. Covers creation, edits, a restore, assignment, rejection with its reason, approval, comments, a failure. */
export const HISTORY_EVENTS: HistoryEvent[] = [
    { id: 12, type: 'UPDATE', daysAgo: 0, minuteOfDay: at(15, 42), actor: 'Matt B.', changes: [
        { part: 'Text', text: [
            { op: 'eq', value: 'Spring is here 🌸 Discover our new collection. ' },
            { op: 'del', value: '#spring #fashion #style #ootd #new #shopping #trend' },
            { op: 'ins', value: '#SpringCollection #NewIn' },
        ] },
    ] },
    { id: 11, type: 'COMMENT', daysAgo: 0, minuteOfDay: at(15, 40), actor: 'Matt B.',
        quote: { text: 'Good point, I\'ll update the hashtags and add a couple more relevant ones.', tone: 'neutral', audience: 'internal' } },
    { id: 10, type: 'APPROVE', daysAgo: 0, minuteOfDay: at(14, 15), actor: 'Claire D.', workflow: ['Brand review', 'Legal'] },
    { id: 9, type: 'UPDATE', daysAgo: 0, minuteOfDay: at(13, 58), actor: 'Matt B.', changes: [
        { part: 'Media', summary: 'Replaced 1 image (cropped to 4:5)' },
        { part: 'Schedule', summary: 'Tomorrow 9:00 AM → Tomorrow 11:30 AM' },
    ] },
    { id: 8, type: 'REJECT', daysAgo: 0, minuteOfDay: at(11, 20), actor: 'Claire D.',
        quote: { text: 'The Instagram caption has too many hashtags, and the Facebook version should mention the spring collection.', tone: 'neutral', audience: 'external' } },
    { id: 7, type: 'ASSIGN', daysAgo: 0, minuteOfDay: at(10, 5), actor: 'Sarah W.', assigned: ['Claire D.', 'Tom R.'] },
    { id: 6, type: 'RETRY_NOW', daysAgo: 1, minuteOfDay: at(18, 12), actor: 'Sarah W.' },
    { id: 5, type: 'FAIL', daysAgo: 1, minuteOfDay: at(18, 0), account: IG,
        quote: { text: 'Instagram couldn\'t publish this image: its aspect ratio must be between 4:5 and 1.91:1.', tone: 'danger' } },
    { id: 4, type: 'COMMENT', daysAgo: 1, minuteOfDay: at(9, 30), actor: 'Sarah W.',
        quote: { text: 'Can you double-check the caption for Instagram? The hashtags might need updating.', tone: 'neutral', audience: 'internal' } },
    { id: 3, type: 'UPDATE', daysAgo: 1, minuteOfDay: at(9, 2), actor: 'Sarah W.', restored: true },
    { id: 2, type: 'UPDATE', daysAgo: 3, minuteOfDay: at(16, 48), actor: 'Sarah W.', changes: [
        { part: 'Labels', summary: 'Added Spring campaign' },
    ] },
    { id: 1, type: 'CREATE', daysAgo: 3, minuteOfDay: at(16, 32), actor: 'Sarah W.' },
];

/** Prod's day headers: Today, Yesterday, then the calendar day. */
export function historyDayLabel(daysAgo: number): string {
    if (daysAgo === 0) return 'Today';
    if (daysAgo === 1) return 'Yesterday';
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

/** Prod shows the time only on each line ("3:42 PM"). */
export function historyTime(minuteOfDay: number): string {
    const d = new Date(2000, 0, 1, Math.floor(minuteOfDay / 60), minuteOfDay % 60);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
