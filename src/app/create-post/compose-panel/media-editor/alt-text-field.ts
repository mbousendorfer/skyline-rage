// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Alternative text of one image: textarea, counter against the strictest selected network, the prod note when
 * networks have different limits, and "Generate with AI" (stub). Locked with the reason when editing isn't possible.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-alt-text-field',
    imports: [ButtonComponent, TooltipDirective],
    template: `
        <div class="field">
            <div class="head">
                <label class="label" [attr.for]="fieldId()">Alternative text</label>
                <span class="ai" apTooltip="Not available in this prototype" apTooltipPosition="top">
                    <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" [disabled]="true">Generate with AI</ap-button>
                </span>
            </div>
            <div class="ap-textarea-field">
                <textarea [id]="fieldId()" [rows]="rows()" [value]="value()" [attr.maxlength]="max()" [disabled]="!!lock()"
                          [attr.aria-describedby]="fieldId() + '-count'"
                          placeholder="Describe the image for people who use screen readers"
                          (input)="valueChange.emit($any($event.target).value)"></textarea>
            </div>
            <div class="foot">
                @if (note()) { <p class="caption">{{ note() }}</p> }
                @if (max(); as m) {
                    <span class="caption count" [id]="fieldId() + '-count'" [class.near]="value().length > m * 0.9">{{ value().length }} / {{ m }}<span class="sr"> characters</span></span>
                }
            </div>
        </div>
    `,
    styles: [`
        :host { display: block; }
        .field { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .head { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-xs); }
        .ai { display: inline-flex; }
        .label { color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); }
        textarea { resize: vertical; }
        .foot { display: flex; align-items: flex-start; gap: var(--ref-spacing-xs); }
        .caption { margin: 0; color: var(--ref-color-grey-80); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); }
        .count { margin-left: auto; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .count.near { color: var(--sys-text-color-default); font-weight: var(--sys-text-style-caption-bold-weight); }
        .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    `],
})
export class AltTextFieldComponent {
    fieldId = input('ed-alt');
    value = input('');
    max = input<number | null>(null);
    note = input('');
    lock = input('');
    rows = input(4);
    valueChange = output<string>();

}
