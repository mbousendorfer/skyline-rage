// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SegmentedControlComponent } from '@agorapulse/ui-components/segmented-control';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, untracked, viewChild } from '@angular/core';
import { EmojiPickerComponent } from '../compose-panel/emoji-picker';
import { insertAtCaret } from '../compose-panel/insert-at-caret';
import { AUDIENCE_NOTE, ActivityService, formatBytes } from './activity.service';
import { CommentQuoteComponent } from './comment-quote';

/**
 * Writes a comment, in one white card like prod's shared-calendar comment box: what it answers, who will see it (said in
 * words, repeated by the send button), the text, its files, then tools and Send. Sending is not wired, as before.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-comment-composer',
    imports: [ButtonComponent, IconButtonComponent, SegmentedControlComponent, TagComponent, SymbolComponent, EmojiPickerComponent, CommentQuoteComponent],
    template: `
        <div class="card">
            @if (replyingTo(); as msg) {
                <div class="reply-strip">
                    <app-comment-quote class="flat" label="Replying to" [message]="msg"></app-comment-quote>
                    <ap-icon-button type="flat" symbolId="close" ariaLabel="Cancel reply" (onClick)="cancelReply()"></ap-icon-button>
                </div>
            }
            <div class="audience">
                <ap-segmented-control ariaLabel="Who can see this comment"
                    [options]="[{ value: 'internal', label: 'Internal' }, { value: 'external', label: 'External' }]"
                    [value]="activity.audience()"
                    (valueChange)="activity.audience.set($event === 'external' ? 'external' : 'internal')">
                </ap-segmented-control>
                <span class="audience-note" aria-live="polite">{{ note() }}</span>
            </div>
            <textarea #area class="field" rows="1" placeholder="Write a reply here..." aria-label="Comment"
                [value]="activity.draft()" (input)="activity.draft.set(area.value)"></textarea>
            @if (activity.pendingAttachments().length) {
                <div class="pending" role="list" aria-label="Files to send">
                    @for (att of activity.pendingAttachments(); track $index; let i = $index) {
                        <ap-tag role="listitem" color="grey" [clearable]="true" (clear)="removeAttachment(i)">
                            <ap-symbol symbolId="paper-clip" size="xs" color="basic-grey"></ap-symbol>
                            {{ att.name }} · {{ att.size }}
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
        </div>
    `,
    styles: [`
        :host { display: block; }
        .card {
            display: flex; flex-direction: column;
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
            transition: border-color 0.15s ease-out;
        }
        /* Writing lights the card (the field itself has no border); focus on Send or a tool does not. */
        .card:has(.field:focus) { border-color: var(--ref-color-electric-blue-100); }
        .reply-strip {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs);
            padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxxs) var(--ref-spacing-xxxs) var(--ref-spacing-xs);
            border-bottom: 1px solid var(--ref-color-grey-20);
            animation: strip-in 0.18s ease-out;
        }
        .reply-strip app-comment-quote { flex: 1; }
        @keyframes strip-in { from { opacity: 0; transform: translateY(4px); } }
        .audience {
            display: flex; align-items: center; gap: var(--ref-spacing-xs);
            padding: var(--ref-spacing-xs) var(--ref-spacing-xs) 0;
        }
        .audience ap-segmented-control { flex-shrink: 0; }
        /* The longer External phrase wraps beside the control rather than under it: the card keeps its height. */
        .audience-note { flex: 1; min-width: 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--ref-color-grey-80); }
        .field {
            display: block; box-sizing: border-box; width: 100%; margin: 0; resize: none; field-sizing: content;
            min-height: calc(var(--ref-font-line-height-md) + 2 * var(--ref-spacing-xxs)); max-height: 200px;
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs); border: 0; outline: none; background: none;
            font-family: inherit; font-size: var(--sys-text-style-body-size); line-height: var(--ref-font-line-height-md); color: var(--ref-color-grey-100);
        }
        .field::placeholder { color: var(--ref-color-grey-80); }
        .pending { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxxs); padding: 0 var(--ref-spacing-xs) var(--ref-spacing-xxs); }
        .footer { display: flex; align-items: center; justify-content: space-between; padding: 0 var(--ref-spacing-xs) var(--ref-spacing-xs) var(--ref-spacing-xxxs); }
        .tools { display: flex; align-items: center; }
        @media (prefers-reduced-motion: reduce) { .card { transition: none; } .reply-strip { animation: none; } }
    `],
})
export class CommentComposerComponent {
    activity = inject(ActivityService);
    private area = viewChild.required<ElementRef<HTMLTextAreaElement>>('area');
    replyingTo = computed(() => this.activity.messageById(this.activity.replyingTo() ?? undefined));
    note = computed(() => AUDIENCE_NOTE[this.activity.audience()]);

    constructor() {
        effect(() => {
            if (this.activity.focusComposer() === 0) return;
            untracked(() => setTimeout(() => this.area().nativeElement.focus()));
        });
    }

    insert(str: string): void { insertAtCaret(this.area().nativeElement, str); }

    /** The close button disappears with the strip: focus goes back to the text. */
    cancelReply(): void {
        this.activity.replyingTo.set(null);
        this.area().nativeElement.focus();
    }

    /** The removed tag takes its clear button with it: focus goes back to the text. */
    removeAttachment(index: number): void {
        this.activity.pendingAttachments.update(a => a.filter((_, i) => i !== index));
        this.area().nativeElement.focus();
    }

    onAttachFiles(event: Event): void {
        const input = event.target as HTMLInputElement;
        const files = Array.from(input.files ?? []).map(f => ({ name: f.name, size: formatBytes(f.size) }));
        this.activity.pendingAttachments.update(a => [...a, ...files]);
        input.value = '';
    }
}
