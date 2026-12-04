import { ButtonComponent } from '@agorapulse/ui-components/button';
import { AutosizeTextareaDirective } from '@agorapulse/ui-components/directives';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Network, NETWORK_RULES } from '../network-rules';

/** Text editor shared by the base post and every customization: textarea, toolbar, per-network counters. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-post-editor',
    imports: [ButtonComponent, AutosizeTextareaDirective, IconButtonComponent, TooltipDirective, SymbolComponent],
    template: `
        <div class="text-editor" [class.focused]="focused()">
            <textarea
                apAutosize
                class="post-textarea"
                [value]="text()"
                (input)="onInput($event)"
                (focus)="focused.set(true)"
                (blur)="focused.set(false)"
                [placeholder]="placeholder()">
            </textarea>
            <div class="editor-toolbar">
                <div class="toolbar-icons">
                    <ap-icon-button symbolId="emoji" ariaLabel="Add emoji" type="flat" [apTooltip]="'Add an emoji'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"></ap-icon-button>
                    <ap-icon-button symbolId="pin" ariaLabel="Location" type="flat" [apTooltip]="'Tag a location'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"></ap-icon-button>
                    <ap-icon-button symbolId="hashtag" ariaLabel="Hashtag" type="flat" [apTooltip]="'Add hashtags'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"></ap-icon-button>
                    <ap-icon-button symbolId="variable" ariaLabel="Variable" type="flat" [apTooltip]="'Insert a variable'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"></ap-icon-button>
                </div>
                <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" symbolPosition="left">Writing Assistant</ap-button>
            </div>
            <div class="editor-footer">
                @for (c of counters(); track c.symbol) {
                    <span class="ap-textarea-counter" [class.warning]="c.level === 'warning'" [class.error]="c.level === 'error'"
                        [apTooltip]="c.tooltip" apTooltipPosition="top" [apTooltipShowDelay]="400">
                        <ap-symbol [symbolId]="c.symbol" size="xs" [color]="c.color"></ap-symbol>
                        {{ c.remaining }}
                    </span>
                }
            </div>
        </div>
    `,
    styles: [`
        :host { display: block; }
        .text-editor {
            border: 1px solid var(--comp-input-border-default-color); border-radius: var(--comp-input-border-radius); overflow: hidden;
            background: var(--comp-input-fill-color); transition: border-color 0.15s;
            &:hover:not(.focused) { border-color: var(--comp-input-border-hover-color); }
            &.focused { border-color: var(--comp-input-border-focused-color); }
            /* apAutosize grows the field with its content; 96px is just the floor. */
            textarea { min-height: 96px; }
        }
        .post-textarea {
            width: 100%; padding: var(--ref-spacing-xxs) var(--comp-input-padding-horizontal); border: none; outline: none; resize: none;
            font-size: var(--comp-input-text-size); color: var(--comp-input-text-default-color);
            font-family: var(--comp-input-text-font-family); font-weight: var(--comp-input-text-font-weight);
            background: transparent; line-height: var(--comp-input-text-line-height);
            box-sizing: border-box;
            &::placeholder { color: var(--comp-input-text-placeholder-color); }
        }
        .editor-toolbar {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs); border-top: 1px solid var(--sys-border-color-default);
            background: var(--ref-color-white);
        }
        .toolbar-icons { display: flex; }
        /* Per-network counters. Typography + warning/error colours come from the DS
           .ap-textarea-counter class (css-ui/_textarea); we only add the row layout
           and the network icon, which that class does not cover. */
        .editor-footer {
            display: flex; align-items: center; gap: var(--ref-spacing-xs);
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs); border-top: 1px solid var(--sys-border-color-default);
            background: var(--ref-color-grey-05);
        }
        .ap-textarea-counter {
            display: flex; align-items: center; gap: var(--ref-spacing-xxxs);
            /* :not() so the DS .warning / .error modifiers keep winning. */
            &:not(.warning):not(.error) { color: var(--sys-text-color-light); }
        }
    `],
})
export class PostEditorComponent {
    text = input.required<string>();
    /** Networks whose limit is counted. Empty = a neutral counter. */
    networks = input.required<Network[]>();
    placeholder = input('What do you want to share?');
    textChange = output<string>();

    focused = signal(false);

    counters = computed(() => {
        const len = this.text().length;
        const fmt = (n: number) => n.toLocaleString('en-US');
        const nets = this.networks();
        if (nets.length === 0) {
            return [{ symbol: 'facebook', color: 'basic-grey', level: null, remaining: fmt(10000 - len), tooltip: 'Characters remaining' }];
        }
        return nets.map(n => {
            const rule = NETWORK_RULES[n];
            const remaining = rule.captionMax - len;
            const level = remaining < 0 ? 'error' : remaining < rule.captionMax * 0.1 ? 'warning' : null;
            return {
                symbol: rule.symbol,
                color: level === 'error' ? 'red' : level === 'warning' ? 'orange' : rule.color,
                level,
                remaining: fmt(remaining),
                tooltip: `${rule.label} — ${fmt(remaining)} chars remaining (limit ${fmt(rule.captionMax)})`,
            };
        });
    });

    onInput(event: Event): void {
        this.textChange.emit((event.target as HTMLTextAreaElement).value);
    }
}
