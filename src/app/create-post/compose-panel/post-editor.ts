import { ButtonComponent } from '@agorapulse/ui-components/button';
import { AutosizeTextareaDirective } from '@agorapulse/ui-components/directives';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { captionLength, Network, NETWORK_RULES, NETWORKS } from '../network-rules';
import { ComposeStateService, Mentionable } from '../compose-state';
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { EmojiPickerComponent } from './emoji-picker';
import { CustomFieldPickerComponent } from './custom-field-picker';
import { HashtagPickerComponent } from './hashtag-picker';
import { insertAtCaret } from './insert-at-caret';

/** Text editor shared by the base post and every customization: textarea, toolbar, per-network counters. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-post-editor',
    imports: [AvatarComponent, EmojiPickerComponent, CustomFieldPickerComponent, HashtagPickerComponent, ButtonComponent, AutosizeTextareaDirective, IconButtonComponent, TooltipDirective, SymbolComponent],
    template: `
        <div class="text-editor" [class.focused]="focused()">
            <textarea #ta
                apAutosize
                class="post-textarea"
                [value]="text()"
                (input)="onInput($event)"
                (keydown)="onKeydown($event)"
                role="combobox" aria-autocomplete="list" [attr.aria-expanded]="mention() !== null"
                [attr.aria-controls]="mention() !== null ? listId : null"
                [attr.aria-activedescendant]="mention() !== null && mentionResults().length ? listId + '-' + mentionIndex() : null"
                (focus)="focused.set(true)"
                (blur)="focused.set(false); mention.set(null)"
                [placeholder]="placeholder()">
            </textarea>
            <!-- Prod: "@" + 2 characters searches mentions; Loading / No result; avatar + name (+ handles). -->
            @if (mention(); as m) {
                <ul class="mention-list" role="listbox" [id]="listId" aria-label="Mentions">
                    @for (r of mentionResults(); track r.name; let i = $index) {
                        <li role="option" [id]="listId + '-' + i" [attr.aria-selected]="i === mentionIndex()" class="mention" [class.active]="i === mentionIndex()"
                            (mousedown)="$event.preventDefault(); chooseMention(r.name)" (mouseenter)="mentionIndex.set(i)">
                            <ap-avatar [username]="r.name" [size]="24"></ap-avatar>
                            <span class="mention-name">{{ r.name }}</span>
                            <span class="mention-handles">{{ handlesLabel(r) }}</span>
                        </li>
                    } @empty {
                        <li class="mention empty">No result</li>
                    }
                </ul>
            }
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
        .text-editor { position: relative; }
        .mention-list {
            position: absolute; left: var(--ref-spacing-xxs); right: var(--ref-spacing-xxs); z-index: 2; margin: 0; padding: var(--ref-spacing-xxxs); list-style: none;
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
            box-shadow: var(--comp-action-dropdown-box-shadow);
        }
        .mention {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xxs); border-radius: var(--ref-border-radius-sm); cursor: pointer;
            font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
            &.active { background: var(--ref-color-grey-05); }
            &.empty { cursor: default; color: var(--sys-text-color-light); }
        }
        .mention-name { font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .mention-handles { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sys-text-color-light); }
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
        return Math.max(...ids.map(id => captionLength(this.state.resolveText(this.text(), id), n)));
    }

    onInput(event: Event): void {
        const el = event.target as HTMLTextAreaElement;
        this.textChange.emit(el.value);
        // An "@" at a word start, followed by 2+ characters up to the caret, opens the mention search.
        const m = /(^|\s)@([^\s@\[]{2,})$/.exec(el.value.slice(0, el.selectionStart));
        this.mention.set(m ? { from: el.selectionStart - m[2].length - 1, query: m[2].toLowerCase() } : null);
        this.mentionIndex.set(0);
    }

    // ── Mentions ──
    readonly listId = `mentions-${PostEditorComponent.nextId++}`;
    private static nextId = 0;
    mention = signal<{ from: number; query: string } | null>(null);
    mentionIndex = signal(0);
    mentionResults = computed(() => {
        const m = this.mention();
        return m ? this.state.mentionables.filter(x => x.name.toLowerCase().includes(m.query)) : [];
    });

    handlesLabel(r: Mentionable): string {
        return NETWORKS.filter(n => r.handles[n]).map(n => (n === 'instagram' || n === 'twitter' ? '@' : '') + r.handles[n]).filter((h, i, a) => a.indexOf(h) === i).join(' · ');
    }

    onKeydown(e: KeyboardEvent): void {
        const results = this.mentionResults();
        if (this.mention() === null) return;
        if (e.key === 'Escape') { e.preventDefault(); this.mention.set(null); return; }
        if (!results.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            this.mentionIndex.update(i => (i + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
        } else if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            this.chooseMention(results[this.mentionIndex()].name);
        }
    }

    /** Replaces "@query" with the mention token, resolved per network in previews and counters. */
    chooseMention(name: string): void {
        const m = this.mention();
        if (!m) return;
        this.mention.set(null);
        insertAtCaret(this.ta().nativeElement, `@[${name}] `, m.from);
    }
}
