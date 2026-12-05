// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SegmentedControlComponent } from '@agorapulse/ui-components/segmented-control';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, untracked, viewChild } from '@angular/core';
import { EmojiPickerComponent } from '../compose-panel/emoji-picker';
import { insertAtCaret } from '../compose-panel/insert-at-caret';
import { ActivityService, formatBytes } from './activity.service';

/**
 * Writes a comment. The audience is chosen first and said in words (who will see it), and the send button repeats it.
 * Sending is not wired, as before.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-comment-composer',
    imports: [ButtonComponent, IconButtonComponent, SegmentedControlComponent, TagComponent, SymbolComponent, EmojiPickerComponent],
    template: `
        @if (activity.replyingTo(); as id) {
            <div class="reply-strip">
                <ap-symbol symbolId="reply" size="xs" color="basic-grey"></ap-symbol>
                <span class="reply-text">Replying to <strong>{{ activity.messageById(id)?.author }}</strong></span>
                <ap-icon-button type="flat" symbolId="close" ariaLabel="Cancel reply" (onClick)="activity.replyingTo.set(null)"></ap-icon-button>
            </div>
        }
        <div class="audience">
            <ap-segmented-control
                [options]="[{ value: 'internal', label: 'Internal' }, { value: 'external', label: 'External' }]"
                [value]="activity.audience()"
                (valueChange)="activity.audience.set($event === 'external' ? 'external' : 'internal')">
            </ap-segmented-control>
            <span class="audience-note" aria-live="polite">{{ activity.audience() === 'internal' ? 'Visible to your team only' : 'Visible to your team and shared calendar viewers' }}</span>
        </div>
        <div class="ap-textarea-field field">
            <textarea #area [rows]="rows()" placeholder="Write a reply here..." aria-label="Comment"
                [value]="activity.draft()" (input)="activity.draft.set(area.value)"></textarea>
        </div>
        @if (activity.pendingAttachments().length) {
            <div class="pending">
                @for (att of activity.pendingAttachments(); track att.name; let i = $index) {
                    <ap-tag color="grey" [clearable]="true" (clear)="removeAttachment(i)">
                        <ap-symbol symbolId="paper-clip" size="xs" color="basic-grey"></ap-symbol>
                        {{ att.name }}
                    </ap-tag>
                }
            </div>
        }
        <div class="footer">
            <div class="tools">
                <app-emoji-picker (pick)="insert($event)"></app-emoji-picker>
                <ap-icon-button symbolId="paper-clip" ariaLabel="Attach file" type="flat" (onClick)="fileInput.click()"></ap-icon-button>
                <input #fileInput type="file" multiple hidden (change)="onAttachFiles($event)">
            </div>
            <ap-button [config]="{ style: 'primary', color: 'blue' }">
                {{ activity.audience() === 'internal' ? 'Send internally' : 'Send externally' }}
            </ap-button>
        </div>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .reply-strip {
            display: flex; align-items: center; gap: var(--ref-spacing-xxxs);
            padding-left: var(--ref-spacing-xxs); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-sm);
            background: var(--ref-color-grey-bg);
            font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light);
            strong { color: var(--sys-text-color-default); }
        }
        .reply-text { flex: 1; min-width: 0; }
        .audience { display: flex; align-items: center; flex-wrap: wrap; gap: var(--ref-spacing-xxs) var(--ref-spacing-sm); }
        .audience-note { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        /* DS textarea; its min-width is relaxed so it fits a narrow column. */
        .field > textarea { min-width: 0; width: 100%; box-sizing: border-box; }
        .pending { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxxs); }
        .footer { display: flex; align-items: center; justify-content: space-between; }
        .tools { display: flex; align-items: center; }
    `],
})
export class CommentComposerComponent {
    activity = inject(ActivityService);
    rows = input(3);
    private area = viewChild.required<ElementRef<HTMLTextAreaElement>>('area');

    constructor() {
        effect(() => {
            if (this.activity.focusComposer() === 0) return;
            untracked(() => setTimeout(() => this.area().nativeElement.focus()));
        });
    }

    insert(str: string): void { insertAtCaret(this.area().nativeElement, str); }

    removeAttachment(index: number): void { this.activity.pendingAttachments.update(a => a.filter((_, i) => i !== index)); }

    onAttachFiles(event: Event): void {
        const input = event.target as HTMLInputElement;
        const files = Array.from(input.files ?? []).map(f => ({ name: f.name, size: formatBytes(f.size) }));
        this.activity.pendingAttachments.update(a => [...a, ...files]);
        input.value = '';
    }
}
