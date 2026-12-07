import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, output, signal, viewChild, isDevMode } from '@angular/core';
import { captionLength, Network, NETWORK_RULES, NETWORKS } from '../network-rules';
import { ComposeStateService, Mentionable } from '../compose-state';
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { EmojiPickerComponent } from './emoji-picker';
import { CustomFieldPickerComponent } from './custom-field-picker';
import { HashtagPickerComponent } from './hashtag-picker';
import { LocationPickerComponent } from './location-picker';
import { FlagService } from '../../dev-flags/flags';
import { EDITOR_EXPAND } from '../../dev-flags/flags-editor';
import type { ExpandedEditorData } from './expanded-editor-modal';
import { caretOffset, ChipLookup, nodesToText, renderText, richTextSelfCheck, setCaret, textToNodes } from './rich-text';

/** Text editor shared by the base post and every customization: chip-aware text field, toolbar, per-network counters. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-post-editor',
    host: { '[class.expanded]': 'expanded()' },
    imports: [AvatarComponent, EmojiPickerComponent, LocationPickerComponent, CustomFieldPickerComponent, HashtagPickerComponent, ButtonComponent, IconButtonComponent, TooltipDirective, SymbolComponent],
    template: `
        <div class="text-editor" [class.focused]="focused()" [class.expanded]="expanded()">
            <!-- Contenteditable, not a textarea, so mentions and custom fields show as chips (DS .ap-tag). The text
                 model is unchanged: rich-text.ts converts between the string and the DOM. -->
            <div #editor class="post-textarea" contenteditable="plaintext-only" spellcheck="true"
                role="textbox" aria-multiline="true" [attr.aria-label]="placeholder()" [attr.data-placeholder]="placeholder()"
                [class.is-empty]="!text()"
                aria-autocomplete="list" [attr.aria-expanded]="mention() !== null"
                [attr.aria-controls]="mention() !== null ? listId : null"
                [attr.aria-activedescendant]="mention() !== null && mentionResults().length ? listId + '-' + mentionIndex() : null"
                (input)="onInput()" (beforeinput)="onBeforeInput($event)" (paste)="onPaste($event)"
                (keydown)="onKeydown($event)"
                (focus)="focused.set(true)"
                (blur)="focused.set(false); mention.set(null)"></div>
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
                    <app-location-picker [networks]="networks()" [profileId]="profileId()"></app-location-picker>
                    <!-- Expanded: hashtags and custom fields sit in the modal's side column instead. -->
                    @if (!expanded()) {
                        <app-hashtag-picker (pick)="insert($event)"></app-hashtag-picker>
                        <app-custom-field-picker (pick)="insert($event)"></app-custom-field-picker>
                    }
                    @if (expanded()) {
                        <ap-icon-button type="flat" symbolId="minimize" ariaLabel="Reduce editor"
                            [apTooltip]="'Reduce editor'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                            (onClick)="collapse.emit()"></ap-icon-button>
                    } @else if (canExpand()) {
                        <ap-icon-button type="flat" symbolId="maximize" ariaLabel="Expand editor"
                            [apTooltip]="'Expand editor'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                            (onClick)="openExpanded()"></ap-icon-button>
                    }
                </div>
                <!-- Expanded: the Writing Assistant has its own block in the side column. -->
                @if (!expanded()) {
                <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="bottom" [apTooltipShowDelay]="400">
                    <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" symbolPosition="left" [disabled]="true">Writing Assistant</ap-button>
                </span>
                }
            </div>
        </div>
            <div class="editor-footer" [class.meters]="expanded()">
                @for (c of counters(); track c.symbol) {
                    @if (expanded()) {
                        <!-- Expanded: each network named, its figures, and a bar for the share of its limit used. -->
                        <div class="meter" [class.warning]="c.level === 'warning'" [class.error]="c.level === 'error'">
                            <span class="meter-name"><ap-symbol [symbolId]="c.symbol" size="xs" [color]="c.color"></ap-symbol>{{ c.label }}</span>
                            <span class="meter-value" [apTooltip]="c.tooltip" apTooltipPosition="top" [apTooltipShowDelay]="400">
                                {{ c.level === 'error' ? c.remaining.replace('-', '') + ' over' : c.used + ' / ' + c.limit }}
                            </span>
                            <span class="meter-track" aria-hidden="true"><span class="meter-fill" [style.width.%]="c.pct"></span></span>
                        </div>
                    } @else {
                    <span class="ap-textarea-counter" [class.warning]="c.level === 'warning'" [class.error]="c.level === 'error'"
                        [apTooltip]="c.tooltip" apTooltipPosition="top" [apTooltipShowDelay]="400">
                        <ap-symbol [symbolId]="c.symbol" size="xs" [color]="c.color"></ap-symbol>
                        {{ c.remaining }}
                    </span>
                    }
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
        }
        .post-textarea {
            width: 100%; padding: var(--ref-spacing-xxs) var(--comp-input-padding-horizontal); border: none; outline: none; resize: none;
            font-size: var(--comp-input-text-size); color: var(--comp-input-text-default-color);
            font-family: var(--comp-input-text-font-family); font-weight: var(--comp-input-text-font-weight);
            background: transparent; line-height: var(--comp-input-text-line-height);
            box-sizing: border-box;
            /* The field grows with its content; 144px is the floor. pre-wrap keeps the string's spaces and newlines. */
            min-height: 144px; white-space: pre-wrap; overflow-wrap: anywhere; cursor: text;
            &.is-empty::before { content: attr(data-placeholder); color: var(--comp-input-text-placeholder-color); pointer-events: none; position: absolute; }
        }
        /* Chips are built outside Angular's templates (no scoping attribute) and npm projects have no CSS-UI layer:
           this is the DS ap-tag "mini" recipe, on its own --comp-tag-* tokens. */
        .post-textarea ::ng-deep .post-chip {
            display: inline-flex; align-items: center; vertical-align: middle; margin: 0 1px; box-sizing: border-box;
            height: var(--comp-tag-mini-height); padding: 0 var(--comp-tag-mini-padding-right) 0 var(--comp-tag-mini-padding-left);
            border: 1px solid; border-radius: var(--comp-tag-border-radius); white-space: nowrap; cursor: default; user-select: all;
            font-family: var(--comp-tag-text-style-font-family); font-size: var(--comp-tag-text-style-size);
            font-weight: var(--comp-tag-text-style-font-weight); line-height: var(--comp-tag-text-style-line-height);
            &.blue { background-color: var(--comp-tag-blue-background-color); border-color: var(--comp-tag-blue-border-color); color: var(--comp-tag-blue-text-color); }
            &.grey { background-color: var(--comp-tag-grey-background-color); border-color: var(--comp-tag-grey-border-color); color: var(--comp-tag-grey-text-color); }
        }
        .text-editor { position: relative; }
        /* Expanded (modal): the field fills the height and scrolls; toolbar and counters stay pinned. */
        :host(.expanded) { display: flex; flex-direction: column; height: 100%; }
        .text-editor.expanded {
            flex: 1; min-height: 0; display: flex; flex-direction: column;
            .post-textarea { flex: 1; min-height: 0; overflow-y: auto; padding-top: var(--ref-spacing-xs); }
            /* As in the small editor, the list sits just above the toolbar (40px tall), not over the first lines.
               ponytail: fixed offset, anchor to the caret if long texts make it feel far. */
            .mention-list { bottom: 40px; }
        }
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
        /* Expanded footer: one meter per network, side by side. */
        .editor-footer.meters {
            display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--ref-spacing-xxs) var(--ref-spacing-md);
            padding: var(--ref-spacing-xs) var(--ref-spacing-sm);
        }
        .meter {
            display: grid; grid-template-columns: minmax(0, 1fr) auto; row-gap: var(--ref-spacing-xxxs); column-gap: var(--ref-spacing-xxs);
            font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
        }
        .meter-name { display: flex; align-items: center; gap: var(--ref-spacing-xxs); min-width: 0; white-space: nowrap; overflow: hidden; color: var(--sys-text-color-default); }
        .meter-value { font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--sys-text-color-light); }
        .meter-track { grid-column: 1 / -1; height: 4px; border-radius: 2px; background: var(--ref-color-grey-20); overflow: hidden; }
        .meter-fill { display: block; height: 100%; border-radius: 2px; background: var(--ref-color-grey-60); transition: width 0.2s ease-out; }
        .meter.warning { .meter-value { color: var(--ref-color-orange-100); } .meter-fill { background: var(--ref-color-orange-60); } }
        .meter.error { .meter-value { color: var(--sys-text-color-error); font-weight: var(--sys-text-style-body-bold-weight); } .meter-fill { background: var(--ref-color-red-100); } }
        @media (prefers-reduced-motion: reduce) { .meter-fill { transition: none; } }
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
    /** Rendered inside the expanded modal: no popovers for hashtags / fields, the toggle collapses. */
    expanded = input(false);
    /** Shown in the expanded modal's title, e.g. the customized profile's name. */
    title = input('Base post');
    collapse = output<void>();

    private flags = inject(FlagService);
    private dialog = inject(MatDialog);
    canExpand = computed(() => this.flags.isOn(EDITOR_EXPAND));

    focused = signal(false);
    private editor = viewChild.required<ElementRef<HTMLDivElement>>('editor');
    /** What this editor last wrote to (or read from) the model: the DOM is rebuilt only for a change from outside. */
    private lastText: string | null = null;
    /** The last caret inside the editor; popovers move focus away, inserts restore it. */
    private savedRange: Range | null = null;
    private readonly lookup: ChipLookup = {
        isMention: name => this.state.mentionables.some(m => m.name === name),
        isField: key => this.state.customFields.some(f => f.key === key),
    };

    constructor() {
        if (isDevMode()) Object.assign(window, { richTextSelfCheck });
        afterRenderEffect(() => {
            const t = this.text();
            if (t === this.lastText) return; // our own input: leave the DOM (and the caret) alone
            renderText(this.editor().nativeElement, t, this.lookup);
            this.lastText = t;
            this.history = [{ text: t, caret: t.length }];
            this.historyAt = 0;
        });
        const onSelection = () => {
            const sel = document.getSelection();
            if (sel?.rangeCount && this.editor().nativeElement.contains(sel.anchorNode)) this.savedRange = sel.getRangeAt(0).cloneRange();
        };
        document.addEventListener('selectionchange', onSelection);
        inject(DestroyRef).onDestroy(() => document.removeEventListener('selectionchange', onSelection));
    }

    /**
     * The one insert path of this editor (emoji, hashtags, custom fields, mentions): at the saved caret, or over
     * `replace` when given; tokens in `str` become chips. Then the same path as typing.
     */
    insert(str: string, replace?: Range): void {
        const el = this.editor().nativeElement;
        const range = replace ?? this.caretRange(el); // read before focus(), which can move the caret
        el.focus();
        range.deleteContents();
        const frag = textToNodes(document, str, this.lookup);
        const last = frag.lastChild;
        range.insertNode(frag);
        if (last) { range.setStartAfter(last); range.collapse(true); }
        // A final newline needs a <br> after it to show its empty line (nodesToText skips that last <br>).
        while (el.lastChild && el.lastChild !== last && el.lastChild.nodeType === Node.TEXT_NODE && !el.lastChild.nodeValue) el.lastChild.remove();
        if (el.lastChild?.nodeName !== 'BR' && nodesToText(el).endsWith('\n')) el.append(document.createElement('br'));
        const sel = document.getSelection()!;
        sel.removeAllRanges();
        sel.addRange(range);
        this.savedRange = range.cloneRange();
        this.onInput();
    }

    private caretRange(el: HTMLElement): Range {
        // The live caret first: selectionchange fires late, so savedRange can trail fast typing.
        const sel = document.getSelection();
        if (sel?.rangeCount && el.contains(sel.anchorNode)) return sel.getRangeAt(0).cloneRange();
        if (this.savedRange && el.contains(this.savedRange.startContainer)) return this.savedRange.cloneRange();
        const r = document.createRange();
        r.selectNodeContents(el);
        r.collapse(false);
        return r;
    }

    counters = computed(() => {
        const fmt = (n: number) => n.toLocaleString('en-US');
        const nets = this.networks();
        if (nets.length === 0) {
            return [{ label: 'Characters', used: fmt(this.text().length), limit: fmt(10000), pct: Math.min(100, this.text().length / 100), symbol: 'facebook', color: 'basic-grey', level: null, remaining: fmt(10000 - this.text().length), tooltip: 'Characters remaining' }];
        }
        return nets.map(n => {
            const rule = NETWORK_RULES[n];
            const len = this.lengthFor(n);
            const remaining = rule.captionMax - len;
            const level = remaining < 0 ? 'error' : remaining < rule.captionMax * 0.1 ? 'warning' : null;
            return {
                label: rule.label, used: fmt(len), limit: fmt(rule.captionMax), pct: Math.min(100, (len / rule.captionMax) * 100),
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

    /** Opens this editor's text in the large modal; the caret carries across both ways. */
    private opening = false;
    async openExpanded(): Promise<void> {
        if (this.opening) return; // a double click must not stack two modals
        this.opening = true;
        const { ExpandedEditorModalComponent } = await import('./expanded-editor-modal'); // lazy: the modal imports this editor
        const el = this.editor().nativeElement;
        const data: ExpandedEditorData = {
            text: this.text, networks: this.networks, profileId: this.profileId(), title: this.title(), placeholder: this.placeholder(),
            caret: this.savedOffset(el),
            onText: t => this.textChange.emit(t),
        };
        ModalComponent.openDialog(this.dialog, { matDialogConfig: { data, maxWidth: '95vw', autoFocus: false }, backdropCloseEnable: true }, ExpandedEditorModalComponent)
            .afterClosed().subscribe(() => {
                this.opening = false;
                // The new text arrives through [text] on the next render: place the caret after it.
                setTimeout(() => { el.focus(); setCaret(el, Math.min(data.caret, this.text().length)); });
            });
    }

    /** The caret offset the click on the toggle took away: the live caret, else the last saved one, else the end. */
    private savedOffset(el: HTMLElement): number {
        if (el.contains(document.getSelection()?.anchorNode ?? null)) return caretOffset(el);
        if (!this.savedRange || !el.contains(this.savedRange.startContainer)) return this.text().length;
        const r = document.createRange();
        r.setStart(el, 0);
        r.setEnd(this.savedRange.startContainer, this.savedRange.startOffset);
        return nodesToText(r.cloneContents()).length;
    }

    /** Replaces the whole text through the insert path, so Cmd+Z brings the previous text back. */
    replaceAll(str: string): void {
        const r = document.createRange();
        r.selectNodeContents(this.editor().nativeElement);
        this.insert(str, r);
    }

    /** Focuses the field with the caret at `offset` (used by the expanded modal on open). */
    focusAt(offset: number): void {
        const el = this.editor().nativeElement;
        el.focus();
        setCaret(el, Math.min(offset, this.text().length));
    }

    /** Current caret offset in the text. */
    caret(): number {
        return this.savedOffset(this.editor().nativeElement); // a click on a button took the live caret away
    }

    onInput(): void {
        const t = nodesToText(this.editor().nativeElement);
        this.lastText = t;
        this.textChange.emit(t);
        this.record(t);
        // An "@" at a word start, followed by 2+ characters up to the caret (in the caret's text node), opens the mention search.
        const sel = document.getSelection();
        const node = sel?.anchorNode;
        const m = node?.nodeType === Node.TEXT_NODE ? /(^|\s)@([^\s@\[]{2,})$/.exec((node.nodeValue ?? '').slice(0, sel!.anchorOffset)) : null;
        this.mention.set(m ? { node: node as Text, from: sel!.anchorOffset - m[2].length - 1, to: sel!.anchorOffset, query: m[2].toLowerCase() } : null);
        this.mentionIndex.set(0);
    }

    // ── Mentions ──
    readonly listId = `mentions-${PostEditorComponent.nextId++}`;
    private static nextId = 0;
    mention = signal<{ node: Text; from: number; to: number; query: string } | null>(null);
    mentionIndex = signal(0);
    mentionResults = computed(() => {
        const m = this.mention();
        return m ? this.state.mentionables.filter(x => x.name.toLowerCase().includes(m.query)) : [];
    });

    handlesLabel(r: Mentionable): string {
        return NETWORKS.filter(n => r.handles[n]).map(n => (n === 'instagram' || n === 'twitter' ? '@' : '') + r.handles[n]).filter((h, i, a) => a.indexOf(h) === i).join(' · ');
    }

    /**
     * Undo / redo. Our own DOM edits (Enter, pickers, chips) wipe the browser's undo stack, so the editor keeps its own:
     * one entry per pause in typing, each with its caret.
     */
    private history: { text: string; caret: number }[] = [];
    private historyAt = 0;
    private lastRecord = 0;

    private record(text: string): void {
        const entry = { text, caret: caretOffset(this.editor().nativeElement) };
        const now = Date.now();
        this.history.length = this.historyAt + 1; // a new edit drops the redo branch
        if (now - this.lastRecord < 600 && this.historyAt > 0) this.history[this.historyAt] = entry;
        else this.historyAt = this.history.push(entry) - 1;
        this.lastRecord = now;
    }

    private step(delta: -1 | 1): void {
        const at = this.historyAt + delta;
        const entry = this.history[at];
        if (!entry) return;
        this.historyAt = at;
        this.lastRecord = 0; // the next keystroke starts a new entry
        const el = this.editor().nativeElement;
        renderText(el, entry.text, this.lookup);
        // Undo lands where the undone edit was: the caret of the entry it goes back from.
        setCaret(el, delta < 0 ? Math.min(this.history[at + 1].caret, entry.text.length) : entry.caret);
        this.lastText = entry.text;
        this.mention.set(null);
        this.textChange.emit(entry.text);
    }

    /** Plain text through the insert path: pasted tokens become chips, newlines stay single. */
    onPaste(e: ClipboardEvent): void {
        e.preventDefault();
        const t = e.clipboardData?.getData('text/plain').replace(/\r\n?/g, '\n');
        if (t) this.insert(t);
    }

    onBeforeInput(e: InputEvent): void {
        if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
            e.preventDefault();
            this.step(e.inputType === 'historyUndo' ? -1 : 1);
        }
    }

    onKeydown(e: KeyboardEvent): void {
        if (this.mentionKey(e)) return;
        if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
            e.preventDefault();
            this.step(e.key.toLowerCase() === 'y' || e.shiftKey ? 1 : -1);
            return;
        }
        // Chrome's own Enter writes "\n\n" at the end of a plaintext-only field: one newline, through the insert path.
        if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.insert('\n'); }
    }

    /** Arrow, Enter, Tab and Escape drive the open mention list; true when the key was used. */
    private mentionKey(e: KeyboardEvent): boolean {
        const results = this.mentionResults();
        if (this.mention() === null) return false;
        // stopPropagation: inside a modal, Escape closes the list, not the modal.
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.mention.set(null); return true; }
        if (!results.length) return false;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            this.mentionIndex.update(i => (i + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
            return true;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            this.chooseMention(results[this.mentionIndex()].name);
            return true;
        }
        return false;
    }

    /** Replaces "@query" with the mention token, resolved per network in previews and counters. */
    chooseMention(name: string): void {
        const m = this.mention();
        if (!m) return;
        this.mention.set(null);
        const r = document.createRange();
        r.setStart(m.node, m.from);
        r.setEnd(m.node, m.to);
        this.insert(`@[${name}] `, r);
    }
}
