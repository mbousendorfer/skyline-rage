// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { CloseButtonComponent } from '@agorapulse/ui-components/close-button';
import { ChangeDetectionStrategy, Component, ElementRef, inject } from '@angular/core';
import { ActivityService } from './activity.service';
import { CommentComposerComponent } from './comment-composer';
import { CommentThreadComponent } from './comment-thread';
import { HistoryListComponent } from './history-list';

/** Today's layout ("Current" in the demo): a 300px fourth column showing one view at a time. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-activity-panel',
    imports: [CloseButtonComponent, CommentComposerComponent, CommentThreadComponent, HistoryListComponent],
    host: { '(document:keydown.escape)': 'onEscape($event)' },
    template: `
        <aside class="panel" [attr.aria-label]="title()">
            <div class="header">
                <h3 class="title">{{ title() }}</h3>
                <ap-close-button (closed)="activity.close()"></ap-close-button>
            </div>
            @if (activity.view() === 'history') {
                <app-history-list class="body"></app-history-list>
            } @else {
                <app-comment-thread class="body"></app-comment-thread>
                <app-comment-composer class="composer"></app-comment-composer>
            }
        </aside>
    `,
    styles: [`
        :host { display: flex; width: 300px; flex-shrink: 0; }
        .panel { display: flex; flex-direction: column; flex: 1; min-width: 0; border-left: 1px solid var(--ref-color-grey-20); background: var(--ref-color-white); }
        .header { display: flex; align-items: center; justify-content: space-between; padding: var(--ref-spacing-xs); border-bottom: 1px solid var(--ref-color-grey-20); }
        .title { margin: 0; font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .body { flex: 1; min-height: 0; overflow-y: auto; padding: var(--ref-spacing-xs); }
        .composer { padding: var(--ref-spacing-xs); border-top: 1px solid var(--ref-color-grey-20); }
    `],
})
export class ActivityPanelComponent {
    activity = inject(ActivityService);
    private host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    title = () => (this.activity.view() === 'history' ? 'Post history' : 'Post conversation');
    onEscape(event: Event): void { if (ActivityService.escapeIsOurs(event, this.host)) this.activity.close(); }
}
