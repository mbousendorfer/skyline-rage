// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, isDevMode, Signal, signal, untracked, viewChild } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ComposeStateService } from '../compose-state';
import { captionLength, Network, NETWORK_RULES } from '../network-rules';
import { HASHTAG_LISTS } from './hashtag-picker';
import { MediaSectionComponent } from './media-section';
import { NetworkOptionsComponent } from './network-options';
import { PostEditorComponent } from './post-editor';
import { assist, AssistAction, AssistOption, EDIT_OPTIONS, Language, LANGUAGES, TONE_OPTIONS, writingAssistantSelfCheck } from './writing-assistant';

export interface ExpandedEditorData {
    /** The small editor's text: the modal reads it live, so both stay in step. */
    text: Signal<string>;
    networks: Signal<Network[]>;
    profileId: string | null;
    title: string;
    placeholder: string;
    /** Caret offset: restored on open, updated on close for the small editor. */
    caret: number;
    onText: (text: string) => void;
}

type Assist =
    | { step: 'idle' }
    | { step: 'working'; label: string }
    | { step: 'result'; label: string; action: AssistAction; text: string; source: string };

const WORKING_LABEL: Record<AssistAction, string> = {
    shorten: 'Shortening', expand: 'Expanding', rephrase: 'Rephrasing', translate: 'Translating',
    promotional: 'Making it promotional', engaging: 'Making it engaging', catchy: 'Making it catchy', funny: 'Making it funny',
};

/**
 * The editor in a large modal (flag `editor-expand`): the same text, a field that fills the height, and a side
 * column that keeps every text tool in view: the Writing Assistant (simulated), how the text fits each network,
 * hashtag lists and custom fields. The header button reduces the modal back to the small editor.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    // A customized post is one network's post: the modal header takes that network's tint and mark.
    host: { '[class.network]': '!!rule', '[style.--xe-tint]': 'rule?.tint' },
    selector: 'app-expanded-editor-modal',
    imports: [
        ModalComponent, ButtonComponent, IconButtonComponent, TagComponent, TooltipDirective, SymbolComponent,
        ActionDropdownComponent, ActionDropdownTriggerDirective, PostEditorComponent, MediaSectionComponent, NetworkOptionsComponent,
    ],
    template: `
        <ng-template #headerTemplate>
            <div class="xe-head">
                <h2 class="xe-title">
                    @if (rule) { <ap-symbol [symbolId]="rule.symbol" [color]="rule.color" size="sm" [attr.aria-label]="rule.label" [attr.title]="rule.label"></ap-symbol> }
                    {{ data.profileId ? 'Edit post' : 'Edit text' }}: {{ data.title }}
                </h2>
                <!-- Reduce, not close: the text is already saved as typed; this goes back to the small editor. -->
                <ap-icon-button type="flat" symbolId="minimize" ariaLabel="Reduce editor"
                    [apTooltip]="'Reduce editor'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                    (onClick)="close()"></ap-icon-button>
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            <div class="xe-body">
                <div class="xe-main" [class.custom]="data.profileId">
                    <app-post-editor class="xe-editor" [expanded]="true"
                        [text]="data.text()" [networks]="data.networks()" [profileId]="data.profileId" [placeholder]="data.placeholder"
                        (textChange)="data.onText($event)" (collapse)="close()"></app-post-editor>
                    <!-- A customized post is one network's whole post: its media and options come along, as in its card. -->
                    @if (data.profileId; as pid) {
                        <!-- Media and the options as bordered blocks; the network is named by the tinted modal header. -->
                        <app-media-section class="xe-card" [profileId]="pid"></app-media-section>
                        <app-network-options class="xe-card" [network]="data.networks()[0]" [profileId]="pid"></app-network-options>
                    }
                </div>

                <!-- Tools column: grey-05, flush to the modal's right edge, one section per tool, scrolls on its own. -->
                <aside class="xe-side" aria-label="Text tools">
                    <section class="xe-section" aria-labelledby="xe-assist-title" aria-live="polite">
                        <div class="xe-head-row">
                            <h3 class="xe-h" id="xe-assist-title"><ap-symbol symbolId="sparkles-mermaid" size="sm"></ap-symbol>Writing Assistant</h3>
                            <span class="xe-caption">Uses your organization context</span>
                        </div>
                        @switch (assistState().step) {
                            @case ('idle') {
                                @if (overNames().length) {
                                    <ap-button class="xe-hug" [config]="{ style: 'stroked', color: 'blue' }" symbolId="shorten" symbolPosition="left" (click)="run(editOptions[0])">
                                        Shorten to fit {{ overNames().join(', ') }}
                                    </ap-button>
                                }
                                <div class="xe-options">
                                    @for (o of shownEditOptions(); track o.action) {
                                        <ap-button [config]="{ style: 'ghost', color: 'grey' }" [symbolId]="o.symbol!" symbolPosition="left" [disabled]="empty()" (click)="run(o)">{{ o.label }}</ap-button>
                                    }
                                    <ap-button [config]="{ style: 'ghost', color: 'grey' }" symbolId="translate" symbolPosition="left" [disabled]="empty()" [apActionDropdownTrigger]="langMenu">Translate in…</ap-button>
                                    <ap-action-dropdown #langMenu [items]="languageItems" (itemClick)="translate($event)"></ap-action-dropdown>
                                    @for (o of toneOptions; track o.action) {
                                        <ap-button [config]="{ style: 'ghost', color: 'grey' }" [disabled]="empty()" (click)="run(o)"><span class="xe-emoji" aria-hidden="true">{{ o.emoji }}</span>{{ o.label }}</ap-button>
                                    }
                                </div>
                            }
                            @case ('working') {
                                <p class="xe-text xe-working" role="status">{{ workingLabel() }}…</p>
                            }
                            @case ('result') {
                                <p class="xe-suggestion-text" tabindex="0" aria-label="Suggested text">{{ suggestion() }}</p>
                                @if (suggestionAction() === 'translate') {
                                    <p class="xe-caption">Sample text: this prototype doesn't translate your post.</p>
                                }
                                <p class="xe-text xe-fit" [class.over]="suggestionOver().length">
                                    <ap-symbol [symbolId]="suggestionOver().length ? 'info' : 'rounded-check'" size="xs"></ap-symbol>
                                    {{ suggestionOver().length ? 'Still too long for ' + suggestionOver().join(', ') : 'Fits every network' }}
                                </p>
                                <div class="xe-actions">
                                    <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="discard()">Discard</ap-button>
                                    <!-- Orange: an AI action. Through the editor's insert path, so Cmd+Z restores the text. -->
                                    <ap-button [config]="{ style: 'primary', color: 'orange' }" (click)="apply()">Replace text</ap-button>
                                </div>
                            }
                        }
                    </section>

                    <section class="xe-section" aria-labelledby="xe-length-title">
                        <h3 class="xe-h" id="xe-length-title">Character count</h3>
                        <ul class="xe-meters">
                            @for (c of counters(); track c.symbol) {
                                <li class="xe-meter" [class.warning]="c.level === 'warning'" [class.error]="c.level === 'error'">
                                    <span class="xe-meter-name"><ap-symbol [symbolId]="c.symbol" size="xs" [color]="c.color"></ap-symbol>{{ c.label }}</span>
                                    <span class="xe-meter-value ap-textarea-counter" [class.warning]="c.level === 'warning'" [class.error]="c.level === 'error'">{{ c.used }} / {{ c.limit }}@if (c.level === 'error') {<span class="xe-over">, {{ overBy(c.remaining) }} over</span>}</span>
                                    <span class="xe-track" aria-hidden="true"><span class="xe-fill" [style.width.%]="c.pct"></span></span>
                                </li>
                            }
                        </ul>
                    </section>

                    <section class="xe-section" aria-labelledby="xe-tags-title">
                        <h3 class="xe-h" id="xe-tags-title">Hashtags</h3>
                        <!-- One row per saved group: adding a group is the action, its hashtags are the description. -->
                        <div class="xe-rows">
                            @for (l of lists; track l.name) {
                                @let done = !missing(l.tags).length;
                                <button type="button" class="xe-row" [disabled]="done" (click)="insertWord(missing(l.tags).join(' '))"
                                    [attr.aria-label]="l.name + ' hashtags' + (done ? ', already in your text' : ', add to your text')"
                                    [apTooltip]="l.tags.join(' ')" apTooltipPosition="left" [apTooltipShowDelay]="400">
                                    <span class="xe-row-text">
                                        <span class="xe-row-name">{{ l.name }}</span>
                                        <span class="xe-row-desc">{{ l.tags.join(' ') }}</span>
                                    </span>
                                    <ap-symbol [symbolId]="done ? 'check' : 'plus'" size="sm"></ap-symbol>
                                </button>
                            }
                        </div>
                    </section>

                    <section class="xe-section" aria-labelledby="xe-fields-title">
                        <h3 class="xe-h" id="xe-fields-title">Custom fields</h3>
                        <div class="xe-tags">
                            @for (f of fields; track f.key) {
                                <ap-tag color="grey" [add]="true" (added)="insertWord(token(f.key))"
                                    [apTooltip]="fieldValue(f)" apTooltipPosition="top" [apTooltipShowDelay]="300">{{ token(f.key) }}</ap-tag>
                            }
                        </div>
                    </section>
                </aside>
            </div>
        </ng-template>

        <ng-template #footerTemplate>
            <div class="xe-footer">
                <!-- Blue: a routine confirm (orange is for AI / spotlight actions). The text is already saved as typed. -->
                <ap-button [config]="{ style: 'primary', color: 'blue' }" (click)="close()">Done</ap-button>
            </div>
        </ng-template>

        <ap-modal [closable]="false" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        :host { display: block; }
        /* ponytail: local overrides of ap-modal internals (they must outrank its encapsulated .modal-wrapper .x rules);
           drop if the DS exposes them. Fixed modal height so the body fills it; header and footer bands 16px top and bottom;
           the body runs flush to the footer hairline; a customized post tints the header band. */
        :host ::ng-deep ap-modal .modal-wrapper.default-layout { height: min(90vh, 990px); padding-top: 0; }
        :host ::ng-deep ap-modal .modal-wrapper.default-layout .header { padding: var(--ref-spacing-sm) var(--ref-spacing-md); }
        :host ::ng-deep ap-modal .modal-wrapper.default-layout .footer { margin-top: 0; }
        :host(.network) ::ng-deep ap-modal .modal-wrapper.default-layout .header { background: var(--xe-tint); }

        .xe-head { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm); }
        .xe-title {
            margin: 0; display: flex; align-items: center; gap: var(--ref-spacing-xxs); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
        }
        /* Full-bleed body (cancels the modal content's 24px side padding): a hairline under the header, the tools column flush right. */
        .xe-body {
            width: min(1288px, 95vw); height: 100%; box-sizing: border-box; margin: 0 calc(-1 * var(--ref-spacing-md));
            display: grid; grid-template-columns: minmax(0, 1fr) 360px; border-top: 1px solid var(--ref-color-grey-20);
        }
        .xe-main { min-width: 0; min-height: 0; display: flex; flex-direction: column; padding: var(--ref-spacing-md); }
        .xe-editor { flex: 1; min-height: 0; }
        /* Customized post: the editor fills what media and options leave (240px floor; below that the column scrolls). */
        .xe-main.custom { overflow-y: auto; gap: var(--ref-spacing-md); }
        .xe-main.custom .xe-editor { flex: 1 0 240px; height: auto; }
        .xe-card { display: block; border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg); }
        /* Side pane: sections split by full-width grey-20 hairlines, the structure of a settings pane. */
        .xe-side { min-height: 0; overflow-y: auto; display: flex; flex-direction: column; background: var(--ref-color-grey-05); border-left: 1px solid var(--ref-color-grey-20); }
        .xe-section {
            display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-md);
            & + .xe-section { border-top: 1px solid var(--ref-color-grey-20); }
        }
        .xe-head-row { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .xe-h { white-space: nowrap; }
        .xe-h {
            margin: 0; display: flex; align-items: center; gap: var(--ref-spacing-xxs); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height);
        }
        .xe-text { margin: 0; color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); }
        .xe-caption { margin: 0; color: var(--sys-text-color-light); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); }
        .xe-hug { align-self: flex-start; }

        /* Writing Assistant: ghost buttons wrap like prod's option row, without a box around each. */
        .xe-options { display: flex; flex-wrap: wrap; gap: 0 var(--ref-spacing-xxxs); margin-left: calc(-1 * var(--ref-spacing-xs)); }
        .xe-emoji { margin-right: var(--ref-spacing-xxs); }
        .xe-working { color: var(--sys-text-color-light); }
        .xe-suggestion-text {
            margin: 0; white-space: pre-wrap; overflow-wrap: anywhere;
            padding: var(--ref-spacing-xs) var(--ref-spacing-sm); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md); background: var(--ref-color-white);
            color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); }
        }
        .xe-fit { display: flex; align-items: center; gap: var(--ref-spacing-xxs); &.over { color: var(--sys-text-color-error); } }
        .xe-actions { display: flex; justify-content: flex-end; gap: var(--ref-spacing-sm); }

        /* Character count: name and figures in text; the bar (no DS equivalent) shows the share of the limit used. */
        .xe-meters { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .xe-meter {
            display: grid; grid-template-columns: minmax(0, 1fr) auto; row-gap: var(--ref-spacing-xxxs);
            font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
        }
        .xe-meter-name { display: flex; align-items: center; gap: var(--ref-spacing-xxs); color: var(--sys-text-color-default); }
        /* Warning / error colours come from the DS .ap-textarea-counter modifiers, as in the editor footer. */
        .xe-meter-value { font-variant-numeric: tabular-nums; font-size: var(--sys-text-style-body-size); &:not(.warning):not(.error) { color: var(--sys-text-color-light); } }
        .xe-over { font-weight: var(--sys-text-style-body-bold-weight); }
        .xe-track { grid-column: 1 / -1; height: var(--ref-spacing-xxxs); border-radius: var(--ref-border-radius-sm); background: var(--ref-color-grey-20); overflow: hidden; }
        .xe-fill { display: block; height: 100%; border-radius: var(--ref-border-radius-sm); background: var(--ref-color-grey-60); transition: width 0.2s ease-out; }
        .xe-meter.warning .xe-fill { background: var(--ref-color-orange-60); }
        .xe-meter.error .xe-fill { background: var(--ref-color-red-100); }
        @media (prefers-reduced-motion: reduce) { .xe-fill { transition: none; } }

        /* Hashtag groups: one compact row each (name, hashtags as a one-line description), the whole row adds the group. */
        .xe-rows { display: flex; flex-direction: column; margin: 0 calc(-1 * var(--ref-spacing-xxs)); }
        .xe-row {
            display: flex; align-items: center; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xxs);
            border: none; border-radius: var(--ref-border-radius-md); background: none; text-align: left; cursor: pointer;
            font-family: var(--ref-font-family); color: var(--sys-text-color-default);
            &:hover:not(:disabled) { background: var(--ref-color-grey-10); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); }
            &:disabled { cursor: default; color: var(--sys-text-color-light); }
        }
        .xe-row-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .xe-row-name { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); }
        .xe-row-desc {
            overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sys-text-color-light);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        /* Custom fields: DS grey tags, "+" is the tag's own add button. */
        .xe-tags { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); }
        .xe-footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-sm); }
    `],
})
export class ExpandedEditorModalComponent {
    data = inject<ExpandedEditorData>(MAT_DIALOG_DATA);
    readonly rule = this.data.profileId ? NETWORK_RULES[this.data.networks()[0]] : null;
    private dialogRef = inject<MatDialogRef<ExpandedEditorModalComponent>>(MatDialogRef);
    private state = inject(ComposeStateService);
    private editor = viewChild(PostEditorComponent);

    readonly fields = this.state.customFields;
    readonly editOptions = EDIT_OPTIONS;
    readonly toneOptions = TONE_OPTIONS;
    readonly languageItems: ActionDropdownItem[] = LANGUAGES.map(l => ({ name: l, i18n: { label: l } }));

    counters = computed(() => this.editor()?.counters() ?? []);
    /** Over a limit, "Shorten to fit …" leads and the plain Shorten would repeat it. */
    shownEditOptions = computed(() => (this.overNames().length ? EDIT_OPTIONS.filter(o => o.action !== 'shorten') : EDIT_OPTIONS));
    /** Networks the text is too long for: the Writing Assistant offers to shorten for them. */
    overNames = computed(() => this.counters().filter(c => c.level === 'error').map(c => c.label));
    overBy(remaining: string): string {
        return remaining.replace('-', '');
    }

    // ── Hashtags ──
    readonly lists = HASHTAG_LISTS.map(l => ({ name: l.name, tags: l.text.split(/\s+/) }));
    used = computed(() => new Set((this.data.text().match(/#[\p{L}\p{N}_]+/gu) ?? []).map(t => t.toLowerCase())));
    missing(tags: string[]): string[] {
        return tags.filter(t => !this.used().has(t.toLowerCase()));
    }

    // ── Custom fields ──
    token(key: string): string {
        return '{{' + key + '}}';
    }
    fieldValue(f: (typeof this.fields)[number]): string {
        if (this.data.profileId) return this.state.resolveText(this.token(f.key), this.data.profileId) || 'No value';
        return f.organizationValue || 'Varies by profile';
    }

    // ── Writing Assistant (simulated) ──
    assistState = signal<Assist>({ step: 'idle' });
    workingLabel = computed(() => { const s = this.assistState(); return s.step === 'working' ? s.label : ''; });
    suggestion = computed(() => { const s = this.assistState(); return s.step === 'result' ? s.text : ''; });
    suggestionAction = computed(() => { const s = this.assistState(); return s.step === 'result' ? s.action : null; });
    suggestionOver = computed(() => this.data.networks().filter(n => captionLength(this.suggestion(), n) > NETWORK_RULES[n].captionMax).map(n => NETWORK_RULES[n].label));
    private timer: ReturnType<typeof setTimeout> | undefined;

    private host = inject<ElementRef<HTMLElement>>(ElementRef);
    empty = computed(() => !this.data.text().trim());

    private fits = (t: string) => this.data.networks().every(n => captionLength(t, n) <= NETWORK_RULES[n].captionMax);

    run(o: AssistOption, language?: Language): void {
        clearTimeout(this.timer);
        this.assistState.set({ step: 'working', label: WORKING_LABEL[o.action] + (language ? ` in ${language}` : '') });
        const source = this.data.text();
        const text = assist(o.action, source, this.fits, language);
        // A short wait so the change reads as a result, not a flicker. Then focus the suggestion: the clicked option is gone.
        this.timer = setTimeout(() => {
            this.assistState.set({ step: 'result', label: o.label, action: o.action, text, source });
            setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.xe-suggestion-text')?.focus());
        }, 700);
    }

    translate(item: ActionDropdownItem): void {
        this.run({ action: 'translate', label: 'Translate' }, item.name as Language);
    }

    apply(): void {
        this.editor()?.replaceAll(this.suggestion());
        this.assistState.set({ step: 'idle' });
    }

    discard(): void {
        this.assistState.set({ step: 'idle' });
        const ed = this.editor();
        ed?.focusAt(ed.caret());
    }

    constructor() {
        if (isDevMode()) Object.assign(window, { writingAssistantSelfCheck });
        afterNextRender(() => this.editor()?.focusAt(this.data.caret));
        // Every close (header, Done, Escape, backdrop) leaves the caret in data for the small editor.
        this.dialogRef.beforeClosed().subscribe(() => { const c = this.editor()?.caret(); if (c !== undefined) this.data.caret = c; });
        inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
        // Typing while a suggestion is shown makes it stale: Replace would overwrite those edits.
        effect(() => {
            const t = this.data.text();
            const st = untracked(this.assistState);
            if (st.step === 'result' && st.source !== t) this.assistState.set({ step: 'idle' });
        });
    }

    /** Inserts a hashtag or field at the caret as its own word: a space is added only where a neighbour is not one. */
    insertWord(word: string): void {
        const ed = this.editor();
        if (!ed) return;
        const text = this.data.text();
        const at = Math.min(ed.caret(), text.length);
        const before = at > 0 && !/\s/.test(text[at - 1]) ? ' ' : '';
        const after = at < text.length && !/\s/.test(text[at]) ? ' ' : '';
        ed.insert(before + word + after);
    }

    close(): void {
        this.dialogRef.close();
    }
}
