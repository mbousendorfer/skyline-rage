// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommentMessage } from './activity.service';

/**
 * The message a comment answers: a compact white card that hugs its text, clamped to two lines.
 * One component for the quote above a reply and for the composer's "Replying to" strip. No coloured edge (house rule).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-comment-quote',
    imports: [SymbolComponent],
    template: `
        <ap-symbol class="glyph" symbolId="reply" size="xs" color="basic-grey" aria-hidden="true"></ap-symbol>
        <p class="body">
            <span class="author">{{ label() ? label() + ' ' : '' }}{{ message().author }}</span>
            <span class="text">{{ message().text }}</span>
        </p>
    `,
    styles: [`
        :host {
            display: flex; align-items: flex-start; gap: var(--ref-spacing-xxs);
            box-sizing: border-box; width: fit-content; max-width: 100%;
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs) var(--ref-spacing-xxs) var(--ref-spacing-xxs);
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md);
        }
        /* The strip's version sits flush inside the composer card. */
        :host(.flat) { width: auto; padding: 0; border: 0; background: none; }
        .glyph { flex-shrink: 0; margin-top: 2px; }
        .body {
            margin: 0; min-width: 0;
            display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--ref-color-grey-80);
            overflow-wrap: anywhere; text-wrap: pretty;
        }
        :host(.flat) .body { -webkit-line-clamp: 1; }
        .author { font-weight: var(--sys-text-style-caption-bold-weight); color: var(--ref-color-grey-100); margin-right: var(--ref-spacing-xxxs); }
    `],
})
export class CommentQuoteComponent {
    message = input.required<CommentMessage>();
    /** Words before the author, e.g. "Replying to". */
    label = input('');
}
