// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { SegmentedControlComponent } from '@agorapulse/ui-components/segmented-control';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { ActivityService, CommentMessage, FeedFilter, HistoryEntry, byDay } from './activity.service';
import { CommentComposerComponent } from './comment-composer';
import { CommentMessageComponent } from './comment-message';
import { HistoryRowComponent } from './history-row';

type FeedItem = { kind: 'comment'; key: string; minutesAgo: number; message: CommentMessage }
    | { kind: 'change'; key: string; minutesAgo: number; entry: HistoryEntry };

/**
 * Direction B: one activity feed (changes and comments together) in place of the form, as prod slides its history and
 * comments over the form. The preview stays in view. Newest first with the composer on top, so the history keeps its
 * order and the latest remark is the first thing read.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-activity-feed',
    imports: [ButtonComponent, SegmentedControlComponent, CommentComposerComponent, CommentMessageComponent, HistoryRowComponent],
    host: { '(document:keydown.escape)': 'onEscape($event)' },
    template: `
        <section class="feed" aria-labelledby="activity-feed-title">
            <div class="top">
                <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="arrow-left" symbolPosition="left" (click)="activity.close()">Go back to your post</ap-button>
            </div>
            <div class="title-row">
                <h3 id="activity-feed-title" class="title">Activity</h3>
                <ap-segmented-control
                    [options]="[{ value: 'all', label: 'All' }, { value: 'comments', label: 'Comments' }, { value: 'history', label: 'History' }]"
                    [value]="activity.feedFilter()"
                    (valueChange)="setFilter($event)">
                </ap-segmented-control>
            </div>
            <div class="scroll">
                @if (activity.feedFilter() !== 'history') {
                    <app-comment-composer class="composer" [rows]="2"></app-comment-composer>
                    @if (activity.messages().length === 0) {
                        <p class="empty">No comments yet, be the first to add one</p>
                    }
                }
                @for (group of groups(); track group.day) {
                    <div class="day">
                        <h4 class="day-title">{{ group.day }}</h4>
                        @for (item of group.items; track item.key) {
                            @if (item.kind === 'comment') {
                                <app-comment-message class="item" [message]="item.message"></app-comment-message>
                            } @else {
                                <app-history-row class="item" [entry]="item.entry"></app-history-row>
                            }
                        }
                    </div>
                }
            </div>
        </section>
    `,
    styles: [`
        :host { display: flex; flex: 1; min-width: 0; min-height: 0; max-width: 50%; }
        .feed { display: flex; flex-direction: column; flex: 1; min-width: 0; background: var(--ref-color-white); border-right: 1px solid var(--ref-color-grey-20); }
        .top { padding: var(--ref-spacing-sm) var(--ref-spacing-md) 0; }
        .title-row { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-sm) var(--ref-spacing-md); border-bottom: 1px solid var(--ref-color-grey-20); }
        .title { margin: 0; font-size: var(--ref-font-size-lg); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .scroll { flex: 1; min-height: 0; overflow-y: auto; padding: var(--ref-spacing-md); display: flex; flex-direction: column; gap: var(--ref-spacing-md); }
        .empty { margin: 0; font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); }
        .day { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .day-title { margin: 0; font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); color: var(--sys-text-color-default); }
    `],
})
export class ActivityFeedComponent {
    activity = inject(ActivityService);
    private host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;

    groups = computed(() => {
        const filter = this.activity.feedFilter();
        const items: FeedItem[] = [
            ...(filter === 'history' ? [] : this.activity.messages().map(message => ({ kind: 'comment' as const, key: 'm' + message.id, minutesAgo: message.minutesAgo, message }))),
            ...(filter === 'comments' ? [] : this.activity.history().map(entry => ({ kind: 'change' as const, key: 'h' + entry.id, minutesAgo: entry.minutesAgo, entry }))),
        ];
        return byDay(items.sort((a, b) => a.minutesAgo - b.minutesAgo));
    });

    setFilter(value: string): void {
        this.activity.feedFilter.set(value as FeedFilter);
        this.activity.syncUrl();
    }

    onEscape(event: Event): void { if (ActivityService.escapeIsOurs(event, this.host)) this.activity.close(); }
}
