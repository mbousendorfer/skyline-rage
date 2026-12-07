// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { TabComponent, TabsComponent } from '@agorapulse/ui-components/tabs';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { ActivityService } from './activity.service';
import { CommentComposerComponent } from './comment-composer';
import { CommentThreadComponent } from './comment-thread';
import { HistoryListComponent, HistorySortComponent } from './history-list';

/**
 * Direction A: the preview column gets prod's published-post tabs (Preview, Conversation, History). No fourth column:
 * comments and history take the preview's place while the editor stays in view, so a remark can be acted on at once.
 * Nothing shows on a new post.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-activity-tabs',
    imports: [TabsComponent, TabComponent, CommentComposerComponent, CommentThreadComponent, HistoryListComponent, HistorySortComponent],
    host: { '[class.open]': 'activity.view() !== null', '(document:keydown.escape)': 'onEscape($event)' },
    template: `
        @if (!activity.isNew()) {
            <ap-tabs class="tabs" [selectedIndex]="index()" (tabChange)="select($event.index)">
                <ap-tab label="Preview"></ap-tab>
                <ap-tab label="Conversation" [counter]="activity.messages().length || undefined"></ap-tab>
                <ap-tab label="History"></ap-tab>
            </ap-tabs>
            @switch (activity.view()) {
                @case ('comments') {
                    <div class="view" role="tabpanel" aria-labelledby="activity-title">
                        <h2 class="title" id="activity-title">Post conversation</h2>
                        <app-comment-thread class="scroll"></app-comment-thread>
                        <app-comment-composer class="composer"></app-comment-composer>
                    </div>
                }
                @case ('history') {
                    <div class="view" role="tabpanel" aria-labelledby="activity-title">
                        <div class="title-row">
                            <h2 class="title" id="activity-title">Post history</h2>
                            @if (activity.history().length) { <app-history-sort></app-history-sort> }
                        </div>
                        <app-history-list class="scroll history"></app-history-list>
                    </div>
                }
            }
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; min-height: 0; background: var(--ref-color-white); }
        :host(.open) { flex: 1; }
        .tabs { display: block; padding: 0 var(--ref-spacing-md); border-bottom: 1px solid var(--ref-color-grey-20); }
        .tabs ::ng-deep .ap-tabs__content { display: none; }
        /* Both views sit on the preview column's grey, under the same white tab bar. */
        .view { flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--ref-color-grey-bg); }
        /* Same title as the preview's "Social Media Preview" (prod wording: "Post conversation", "Post history"). */
        .title {
            flex-shrink: 0; margin: 0; padding: var(--ref-spacing-md) var(--ref-spacing-md) var(--ref-spacing-sm);
            font-size: var(--sys-text-style-h2-size); font-weight: var(--sys-text-style-h2-weight); line-height: var(--ref-spacing-md); color: var(--sys-text-color-default);
        }
        /* Compact header: the sort shares the title's line instead of its own row. */
        .title-row { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-md) var(--ref-spacing-md) var(--ref-spacing-sm); }
        .title-row .title { flex: 1; min-width: 0; padding: 0; }
        .scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 0 var(--ref-spacing-md) var(--ref-spacing-md); }
        /* The thread runs under a fade to the conversation's grey, then the composer card: no divider. */
        .composer { position: relative; padding: 0 var(--ref-spacing-md) var(--ref-spacing-md); }
        .composer::before {
            content: ''; position: absolute; left: 0; right: 0; bottom: 100%; height: var(--ref-spacing-sm); pointer-events: none;
            background: linear-gradient(to bottom, transparent, var(--ref-color-grey-bg));
        }
    `],
})
export class ActivityTabsComponent {
    activity = inject(ActivityService);
    private host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    index = computed(() => ({ comments: 1, history: 2 } as Record<string, number>)[this.activity.view() ?? ''] ?? 0);

    select(index: number): void {
        if (index === 0) this.activity.close(false);
        else this.activity.open(index === 1 ? 'comments' : 'history');
    }

    onEscape(event: Event): void { if (ActivityService.escapeIsOurs(event, this.host)) this.activity.close(); }
}
