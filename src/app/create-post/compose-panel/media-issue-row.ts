// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MediaFileIssue, mediaFixLabel, networkLabel } from '../media-rules';
import { SeverityIconComponent } from '../severity-icon';

/** Name of a file in the tray: its own, else "Image 3" / "Video 2" (seed media have none). */
export function mediaName(issue: Pick<MediaFileIssue, 'media' | 'position'>): string {
    return issue.media.name ?? `${issue.media.type === 'video' ? 'Video' : 'Image'} ${issue.position}`;
}

/**
 * One problem of one file (flag media-issue-per-file): which file, for which networks, which rule, and its fix.
 * The fix button appears only when a correction exists.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-issue-row',
    imports: [ButtonComponent, SeverityIconComponent, TooltipDirective],
    host: { role: 'listitem' },
    template: `
        <app-severity-icon [type]="issue().type"></app-severity-icon>
        <span class="text">
            <span class="headline"><span class="file">{{ name() }}</span> · {{ issue().title }} for {{ networks() }}</span>
            <span class="detail">{{ issue().detail }}{{ issue().type === 'warning' ? ' · Won’t block publishing' : '' }}</span>
        </span>
        @if (issue().fix; as fix) {
            <span class="action" [apTooltip]="lock()" apTooltipPosition="top">
                <ap-button [config]="{ style: 'ghost', color: 'blue' }" [disabled]="!!lock()" (click)="fixed.emit()">{{ label() }}</ap-button>
            </span>
        }
    `,
    styles: [`
        :host { display: flex; align-items: flex-start; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xxs) 0; }
        :host + :host { border-top: 1px solid var(--ref-color-grey-20); }
        app-severity-icon { padding-top: 2px; }
        .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .headline { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-default); overflow-wrap: anywhere; }
        .file { font-weight: var(--sys-text-style-caption-bold-weight); }
        .detail { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .action { flex-shrink: 0; display: inline-flex; }
    `],
})
export class MediaIssueRowComponent {
    issue = input.required<MediaFileIssue>();
    /** Why the fix can't run now (an upload in flight, Instagram tags block a crop); '' when it can. */
    lock = input('');
    fixed = output<void>();

    name = computed(() => mediaName(this.issue()));
    networks = computed(() => this.issue().networks.map(networkLabel).join(', '));
    label = computed(() => mediaFixLabel(this.issue().fix!));
}
