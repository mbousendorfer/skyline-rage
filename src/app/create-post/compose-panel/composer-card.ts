// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/**
 * The collapsible card every composer block sits in (Media, "<Network> options"), for the base post
 * and for a customized profile alike. DS .ap-accordion shell; header is a <button> so it is reachable
 * and announces its state.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-composer-card',
    imports: [SymbolComponent],
    template: `
        <div class="ap-accordion" [class.collapsed]="!expanded()" [class.highlight]="highlight()">
            <button type="button" class="ap-accordion-header" [attr.aria-expanded]="expanded()" [style.background]="tint()" (click)="expanded.set(!expanded())">
                <ap-symbol [symbolId]="symbolId()" size="sm" [color]="symbolColor()"></ap-symbol>
                <h4 class="ap-accordion-title">
                    {{ cardTitle() }}
                    @if (!expanded() && meta()) {
                        <span class="meta">{{ meta() }}</span>
                    }
                </h4>
                <ap-symbol class="ap-accordion-toggle" symbolId="chevron-up" size="xs" color="basic-grey"></ap-symbol>
            </button>
            @if (expanded()) {
                <ng-content></ng-content>
            }
        </div>
    `,
    styles: [`
        :host { display: block; }
        /* D5: every border grey-20 (the DS accordion ships grey-10). */
        .ap-accordion { position: relative; overflow: hidden; border-color: var(--ref-color-grey-20); transition: border-color 0.15s; }
        .ap-accordion.highlight { border: 1px dashed var(--ref-color-electric-blue-100); }
        button.ap-accordion-header {
            width: 100%; text-align: left; cursor: pointer;
            border: none; border-bottom: 1px solid var(--ref-color-grey-20); font-family: var(--ref-font-family);
            /* 50px header, 16px padding, divider under it; a tint (network cards) is ours, prod is white. */
            background: var(--ref-color-white); padding: var(--ref-spacing-sm);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: -2px; }
        }
        .ap-accordion.collapsed button.ap-accordion-header { border-bottom: none; }
        .ap-accordion-title { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .meta { font-size: var(--sys-text-style-caption-size); font-weight: var(--sys-text-style-caption-weight); color: var(--sys-text-color-light); }
    `],
})
export class ComposerCardComponent {
    cardTitle = input.required<string>();
    symbolId = input.required<string>();
    symbolColor = input<string>('basic-grey');
    tint = input<string | null>(null);
    /** Shown after the title while collapsed, e.g. "(3)". */
    meta = input<string>('');
    /** Dashed blue border, e.g. while files are dragged over. */
    highlight = input(false);
    expanded = model(true);
}
