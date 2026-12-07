// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, inject } from '@angular/core';
import { ActivityService, CommentMessage, daysAgo } from './activity.service';
import { CommentMessageComponent } from './comment-message';
import { historyDayLabel } from './history-events';

/** A follow-up by the same person, to the same audience, within this gap, joins their previous message. */
const GROUP_GAP_MS = 5 * 60_000;

interface Day { label: string; items: { message: CommentMessage; continued: boolean }[] }

/**
 * The post conversation, oldest first, grouped by day (History's day labels) and by run of messages from one person.
 * It sits at the bottom, against the composer, like any conversation; prod's empty state when there is none.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-comment-thread',
    imports: [SymbolComponent, CommentMessageComponent],
    template: `
        @for (day of days(); track day.label) {
            <section class="day">
                <h3 class="day-header">{{ day.label }}</h3>
                <ol class="messages">
                    @for (item of day.items; track item.message.id) {
                        <li [class.continued]="item.continued">
                            <app-comment-message [message]="item.message" [continued]="item.continued"></app-comment-message>
                        </li>
                    }
                </ol>
            </section>
        } @empty {
            <div class="empty">
                <div class="empty-illustration"><ap-symbol symbolId="double-chat-bubbles" size="sm"></ap-symbol></div>
                <p class="empty-title">No comments yet, be the first to add one</p>
                <!-- A link, not a second primary: Send is already the view's primary action, this only moves focus to it. -->
                <button type="button" class="ap-link standalone" (click)="activity.focusComposer.set(activity.focusComposer() + 1)">
                    <ap-symbol symbolId="pen" size="sm"></ap-symbol>Add a comment
                </button>
            </div>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        /* Short threads rest on the composer. margin-top (not justify-content) keeps an overflowing thread scrollable to its top. */
        :host > :first-child { margin-top: auto; }
        .day-header {
            position: sticky; top: 0; z-index: 1; margin: 0; padding: var(--ref-spacing-xxs) 0;
            background: var(--ref-color-grey-bg);
            font-size: var(--ref-font-size-xs); line-height: var(--ref-font-line-height-xs); font-weight: var(--ref-font-weight-bold); color: var(--ref-color-grey-80);
        }
        .messages { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        /* A run of messages from one person reads as one block: only the messages' own padding between them. */
        .messages > li.continued { margin-top: calc(-1 * var(--ref-spacing-sm)); }
        .empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-md); text-align: center; }
        .empty-illustration {
            display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 50%;
            background: var(--ref-color-grey-10); color: var(--ref-color-grey-100);
        }
        .empty-title { margin: 0; font-size: var(--ref-font-size-sm); line-height: var(--ref-font-line-height-sm); font-weight: var(--ref-font-weight-bold); color: var(--ref-color-grey-100); }
    `],
})
export class CommentThreadComponent {
    activity = inject(ActivityService);

    days = computed<Day[]>(() => {
        const days: Day[] = [];
        let previous: CommentMessage | undefined;
        for (const message of this.activity.messages()) {
            const label = historyDayLabel(daysAgo(message.sentAt));
            let day = days.at(-1);
            if (day?.label !== label) days.push(day = { label, items: [] });
            const continued = !!previous && day.items.length > 0 && previous.author === message.author && previous.audience === message.audience
                && message.sentAt.getTime() - previous.sentAt.getTime() <= GROUP_GAP_MS;
            day.items.push({ message, continued });
            previous = message;
        }
        return days;
    });

    constructor() {
        // A conversation opens on its latest message (when the thread is the scrolling box).
        const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
        afterRenderEffect(() => { this.activity.messages(); host.scrollTop = host.scrollHeight; });
        // When the composer grows (reply strip, attachments) the thread shrinks: stay on the latest message if it was in view.
        let pinned = true;
        host.addEventListener('scroll', () => (pinned = host.scrollHeight - host.scrollTop - host.clientHeight < 8));
        const resize = new ResizeObserver(() => { if (pinned) host.scrollTop = host.scrollHeight; });
        resize.observe(host);
        inject(DestroyRef).onDestroy(() => resize.disconnect());
    }
}
