// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivityService, relativeTime } from './activity.service';

/**
 * What the composer header shows next to "Create post", per direction.
 * Current: prod's two icons, off on a new post with prod's reasons. A: nothing (the tabs live in the preview column).
 * B: an "Activity" button and a sentence naming what is new. C: the comment count, which jumps to the comments block.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-activity-triggers',
    imports: [ButtonComponent, IconButtonComponent, TooltipDirective],
    template: `
        @switch (activity.direction()) {
            @case ('current') {
                <span [apTooltip]="activity.isNew() ? 'No history yet' : 'Post modification history'" apTooltipPosition="bottom" [apTooltipShowDelay]="400">
                    <ap-icon-button symbolId="history" ariaLabel="Post history" type="stroked" [disabled]="activity.isNew()"
                        [color]="activity.view() === 'history' ? 'blue' : 'none'" (onClick)="activity.toggle('history', sel.history)"></ap-icon-button>
                </span>
                <span [apTooltip]="activity.isNew() ? 'No conversation yet' : 'Post conversation'" apTooltipPosition="bottom" [apTooltipShowDelay]="400">
                    <ap-icon-button symbolId="double-chat-bubbles" ariaLabel="Post conversation" type="stroked" [disabled]="activity.isNew()"
                        [color]="activity.view() === 'comments' ? 'blue' : 'none'" (onClick)="activity.toggle('comments', sel.comments)"></ap-icon-button>
                </span>
            }
            @case ('b') {
                @if (!activity.isNew()) {
                    <ap-button [config]="{ style: 'stroked-transparent', color: activity.view() === 'feed' ? 'blue' : 'grey' }"
                        symbolId="double-chat-bubbles" symbolPosition="left" [attr.aria-expanded]="activity.view() === 'feed'"
                        (click)="activity.toggle('feed', sel.feed)">Activity</ap-button>
                    <span class="summary">{{ summary() }}</span>
                }
            }
            @case ('c') {
                @if (!activity.isNew()) {
                    <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="double-chat-bubbles" symbolPosition="left"
                        (click)="jumpToComments()">{{ activity.commentCount() }}</ap-button>
                }
            }
        }
    `,
    styles: [`
        :host { display: flex; align-items: center; gap: var(--ref-spacing-xxs); min-width: 0; }
        .summary { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    `],
})
export class ActivityTriggersComponent {
    activity = inject(ActivityService);
    readonly sel = {
        history: 'app-activity-triggers button[aria-label="Post history"]',
        comments: 'app-activity-triggers button[aria-label="Post conversation"]',
        feed: 'app-activity-triggers ap-button button',
    };

    /** "4 comments, latest from Claire D. 4 min ago", or the last change when nobody has commented. */
    summary = computed(() => {
        const last = this.activity.lastMessage();
        if (last) return `${this.activity.commentCount()}, latest from ${last.author} ${relativeTime(last.minutesAgo).toLowerCase()}`;
        const change = this.activity.lastChange();
        return change ? `No comments. Last change by ${change.author}, ${relativeTime(change.minutesAgo).toLowerCase()}` : '';
    });

    /** C has no layer: the button scrolls to the comments block and puts the caret in its text field. */
    jumpToComments(): void {
        this.activity.inlineTrigger = document.querySelector<HTMLElement>(this.sel.feed);
        document.querySelector('app-activity-inline')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        this.activity.focusComposer.update(n => n + 1);
    }
}
