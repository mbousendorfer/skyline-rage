// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { ComposerCardComponent } from '../compose-panel/composer-card';
import { ActivityService, relativeTimeInline } from './activity.service';
import { CommentComposerComponent } from './comment-composer';
import { CommentThreadComponent } from './comment-thread';
import { HistoryListComponent } from './history-list';

/**
 * Direction C: no container. The conversation is the form's last block, like the comments under a Linear issue; the
 * history folds into one line under it. No layer, so Escape only gives focus back to the header button that jumped here.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-activity-inline',
    imports: [ButtonComponent, ComposerCardComponent, CommentComposerComponent, CommentThreadComponent, HistoryListComponent],
    host: { '[class.shown]': "activity.direction() === 'c' && !activity.isNew()", '(keydown.escape)': 'onEscape($event)' },
    template: `
        @if (activity.direction() === 'c' && !activity.isNew()) {
            <app-composer-card cardTitle="Comments" symbolId="double-chat-bubbles" [meta]="activity.commentCount()">
                <div class="body">
                    <app-comment-thread></app-comment-thread>
                    <app-comment-composer class="composer"></app-comment-composer>
                    @if (activity.lastChange(); as change) {
                        <div class="history">
                            <div class="history-line">
                                <span class="history-text"><strong>Last change by {{ change.author }}</strong>, {{ when(change.minutesAgo) }}: {{ change.action }}</span>
                                <ap-button [config]="{ style: 'ghost', color: 'blue' }" [attr.aria-expanded]="showHistory()" (click)="showHistory.set(!showHistory())">
                                    {{ showHistory() ? 'Hide changes' : 'Show all ' + activity.history().length + ' changes' }}
                                </ap-button>
                            </div>
                            @if (showHistory()) {
                                <app-history-list class="history-list"></app-history-list>
                            }
                        </div>
                    }
                </div>
            </app-composer-card>
        }
    `,
    styles: [`
        :host { display: none; }
        :host(.shown) { display: block; margin-top: var(--ref-spacing-sm); }
        .body { display: flex; flex-direction: column; gap: var(--ref-spacing-md); padding: var(--ref-spacing-sm); background: var(--ref-color-white); }
        .composer { padding-top: var(--ref-spacing-sm); border-top: 1px solid var(--ref-color-grey-20); }
        .history { padding-top: var(--ref-spacing-sm); border-top: 1px solid var(--ref-color-grey-20); display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .history-line { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-xs); }
        .history-text { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); strong { color: var(--sys-text-color-default); } }
    `],
})
export class ActivityInlineComponent {
    activity = inject(ActivityService);
    private host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    showHistory = signal(false);
    when = (m: number) => relativeTimeInline(m);

    onEscape(event: Event): void {
        const trigger = this.activity.inlineTrigger;
        if (!trigger?.isConnected || !ActivityService.escapeIsOurs(event, this.host)) return;
        this.activity.inlineTrigger = null;
        trigger.focus();
    }
}
