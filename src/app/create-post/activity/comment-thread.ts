// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, inject } from '@angular/core';
import { ActivityService } from './activity.service';
import { CommentMessageComponent } from './comment-message';

/** The post conversation, oldest first, or prod's empty state. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-comment-thread',
    imports: [ButtonComponent, SymbolComponent, CommentMessageComponent],
    template: `
        @for (msg of activity.messages(); track msg.id) {
            <app-comment-message [message]="msg"></app-comment-message>
        } @empty {
            <div class="empty">
                <ap-symbol symbolId="double-chat-bubbles" size="lg" color="basic-grey"></ap-symbol>
                <p class="empty-text">No comments yet, be the first to add one</p>
                <ap-button [config]="{ style: 'ghost', color: 'blue' }" (click)="activity.focusComposer.set(activity.focusComposer() + 1)">Add a comment</ap-button>
            </div>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-md); }
        .empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-md); flex: 1; }
        .empty-text { margin: 0; text-align: center; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
    `],
})
export class CommentThreadComponent {
    activity = inject(ActivityService);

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
