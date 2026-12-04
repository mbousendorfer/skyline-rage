import { ButtonComponent } from '@agorapulse/ui-components/button';
import { AutosizeTextareaDirective } from '@agorapulse/ui-components/directives';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { captionLength, Network, NETWORK_RULES } from '../network-rules';
import { ComposeStateService } from '../compose-state';
import { EmojiPickerComponent } from './emoji-picker';
import { CustomFieldPickerComponent } from './custom-field-picker';
import { HashtagPickerComponent } from './hashtag-picker';
import { insertAtCaret } from './insert-at-caret';

/** Text editor shared by the base post and every customization: textarea, toolbar, per-network counters. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-post-editor',
    imports: [EmojiPickerComponent, CustomFieldPickerComponent, HashtagPickerComponent, ButtonComponent, AutosizeTextareaDirective, IconButtonComponent, TooltipDirective, SymbolComponent],
    template: `
        <div class="text-editor" [class.focused]="focused()">
            <textarea #ta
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
                    <app-emoji-picker (pick)="insert($event)"></app-emoji-picker>
                    <!-- Still dead: each wrapper carries its own tooltip. -->
                    <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="bottom" [apTooltipShowDelay]="400">
                        <ap-icon-button symbolId="pin" ariaLabel="Location" type="flat" [disabled]="true"></ap-icon-button>
                    </span>
                    <app-hashtag-picker (pick)="insert($event)"></app-hashtag-picker>
                    <app-custom-field-picker (pick)="insert($event)"></app-custom-field-picker>
                </div>
                <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="bottom" [apTooltipShowDelay]="400">
                    <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" symbolPosition="left" [disabled]="true">Writing Assistant</ap-button>
                </span>
            </div>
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
    `,
    styles: [`
        :host { display: block; }
        /* Prod: the editor box and the counters strip are two stacked blocks,
           rounded 8 8 0 0 and 0 0 8 8. */
        .text-editor {
            border: 1px solid var(--comp-input-border-default-color);
            border-radius: var(--sys-border-radius-lg) var(--sys-border-radius-lg) 0 0;
            background: var(--comp-input-fill-color); transition: border-color 0.15s;
            &:hover:not(.focused) { border-color: var(--comp-input-border-hover-color); }
            &.focused { border-color: var(--comp-input-border-focused-color); }
            /* apAutosize grows the field with its content; this is just the floor. */
            textarea { min-height: 144px; }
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
            /* Prod: 0 8px 4px. */
            padding: 0 var(--ref-spacing-xxs) var(--ref-spacing-xxxs);
        }
        .toolbar-icons { display: flex; }
        /* Per-network counters. Typography + warning/error colours come from the DS
           .ap-textarea-counter class (css-ui/_textarea); we only add the row layout
           and the network icon, which that class does not cover. */
        .editor-footer {
            display: flex; align-items: center; gap: var(--ref-spacing-xxxs);
            padding: var(--ref-spacing-xxs);
            border: 1px solid var(--ref-color-grey-20); border-top: none;
            border-radius: 0 0 var(--sys-border-radius-lg) var(--sys-border-radius-lg);
            background: var(--ref-color-grey-05);
        }
        .ap-textarea-counter {
            /* Prod: 14px figures, 12px network icon, 2px 6px around each counter. */
            display: flex; align-items: center; gap: var(--ref-spacing-xxxs);
            padding: calc(var(--ref-spacing-xxxs) / 2) calc(var(--ref-spacing-xxxs) * 1.5);
            font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); font-weight: var(--sys-text-style-body-weight);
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
    /** The customized profile this editor writes for; null for the base post. */
    profileId = input<string | null>(null);
    private state = inject(ComposeStateService);
    textChange = output<string>();

    focused = signal(false);
    private ta = viewChild.required<ElementRef<HTMLTextAreaElement>>('ta');

    insert(str: string, from?: number): void {
        insertAtCaret(this.ta().nativeElement, str, from);
    }

    counters = computed(() => {
        const fmt = (n: number) => n.toLocaleString('en-US');
        const nets = this.networks();
        if (nets.length === 0) {
            return [{ symbol: 'facebook', color: 'basic-grey', level: null, remaining: fmt(10000 - this.text().length), tooltip: 'Characters remaining' }];
        }
        return nets.map(n => {
            const rule = NETWORK_RULES[n];
            const len = this.lengthFor(n);
            const remaining = rule.captionMax - len;
            const level = remaining < 0 ? 'error' : remaining < rule.captionMax * 0.1 ? 'warning' : null;
            return {
                // Prod (publishing-editor): the brand '-official' icon; the counter text carries warning / error.
                symbol: n === 'twitter' ? 'x-official' : `${n}-official`,
                color: '',
                level,
                remaining: fmt(remaining),
                tooltip: `${rule.label} — ${fmt(remaining)} chars remaining (limit ${fmt(rule.captionMax)})`,
            };
        });
    });

    /**
     * The count the validator will see: custom fields resolved and the network's own length rule. The base editor
     * stands for every non-customized profile of the network, so it shows the longest of them.
     */
    private lengthFor(n: Network): number {
        const pid = this.profileId();
        const ids = pid ? [pid] : this.state.selectedProfiles().filter(p => p.network === n && !this.state.isCustomized(p.id)).map(p => p.id);
        if (!ids.length) return captionLength(this.text(), n);
        return Math.max(...ids.map(id => captionLength(this.state.resolveFields(this.text(), id), n)));
    }

    onInput(event: Event): void {
        this.textChange.emit((event.target as HTMLTextAreaElement).value);
    }
}
