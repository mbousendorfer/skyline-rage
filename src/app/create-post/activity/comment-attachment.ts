// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Attachment } from './activity.service';

/**
 * A file sent with a comment: a white file card that hugs its name (type glyph, name over size, download).
 * Unlike the quote it is a thing you act on, so it reads as an object, not as text.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-comment-attachment',
    imports: [IconButtonComponent, SymbolComponent],
    template: `
        <span class="glyph" aria-hidden="true"><ap-symbol [symbolId]="isImage() ? 'image' : 'file'" size="xs"></ap-symbol></span>
        <span class="meta">
            <span class="name ap-truncate" [title]="attachment().name">{{ attachment().name }}</span>
            <span class="size">{{ attachment().size }}</span>
        </span>
        <ap-icon-button type="flat" symbolId="download" [ariaLabel]="'Download ' + attachment().name"></ap-icon-button>
    `,
    styles: [`
        :host {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs);
            box-sizing: border-box; min-width: 0; max-width: 100%;
            padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxxs) var(--ref-spacing-xxxs) var(--ref-spacing-xxs);
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md);
        }
        .glyph {
            flex-shrink: 0; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;
            border-radius: var(--sys-border-radius-sm); background: var(--ref-color-grey-10); color: var(--ref-color-grey-100);
        }
        .meta { display: flex; flex-direction: column; min-width: 0; flex: 1; }
        .name { font-size: var(--sys-text-style-caption-bold-size); line-height: var(--sys-text-style-caption-bold-line-height); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--ref-color-grey-100); }
        .size { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--ref-color-grey-80); }
    `],
})
export class CommentAttachmentComponent {
    attachment = input.required<Attachment>();
    isImage = () => /\.(jpe?g|png|gif|webp|heic)$/i.test(this.attachment().name);
}
