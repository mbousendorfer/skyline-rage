// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HistoryEntry, relativeTime } from './activity.service';

/** One change in the post history: who, what, when, and the changed text when there is one. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-history-row',
    imports: [AvatarComponent],
    template: `
        <ap-avatar [username]="entry().author" [size]="24"></ap-avatar>
        <div class="content">
            <div class="action">{{ entry().action }}</div>
            <div class="meta">{{ entry().author }}, {{ when() }}</div>
            @if (entry().diff) {
                <div class="diff">{{ entry().diff }}</div>
            }
        </div>
    `,
    styles: [`
        :host { display: flex; gap: var(--ref-spacing-xxs); align-items: flex-start; }
        .content { flex: 1; min-width: 0; }
        .action { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); color: var(--sys-text-color-default); }
        .meta { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .diff {
            margin-top: var(--ref-spacing-xxxs); padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs); border-radius: var(--sys-border-radius-sm);
            background: var(--ref-color-grey-bg); border: 1px solid var(--ref-color-grey-20);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-default);
        }
    `],
})
export class HistoryRowComponent {
    entry = input.required<HistoryEntry>();
    when = () => relativeTime(this.entry().minutesAgo);
}
