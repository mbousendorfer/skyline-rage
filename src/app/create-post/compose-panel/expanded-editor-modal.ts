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
    selector: 'app-expanded-editor-modal',
    imports: [
        ModalComponent, ButtonComponent, IconButtonComponent, TagComponent, TooltipDirective, SymbolComponent,
        ActionDropdownComponent, ActionDropdownTriggerDirective, PostEditorComponent,
    ],
    template: `
        <ng-template #headerTemplate>
            <div class="xe-head">
                <h2 class="xe-title">Edit text: {{ data.title }}</h2>
                <!-- Reduce, not close: the text is already saved as typed; this goes back to the small editor. -->
                <ap-icon-button type="flat" symbolId="minimize" ariaLabel="Reduce editor"
                    [apTooltip]="'Reduce editor'" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                    (onClick)="close()"></ap-icon-button>
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            <div class="xe-body">
                <app-post-editor class="xe-editor" [expanded]="true"
                    [text]="data.text()" [networks]="data.networks()" [profileId]="data.profileId" [placeholder]="data.placeholder"
                    (textChange)="data.onText($event)" (collapse)="close()"></app-post-editor>

                <aside class="xe-side" aria-label="Text tools">
                    <!-- Writing Assistant: the one framed block (AI), options shown directly instead of behind a button. -->
                    <section class="xe-assist" aria-labelledby="xe-assist-title" aria-live="polite">
                        <div class="xe-assist-head">
                            <ap-symbol symbolId="sparkles-mermaid" size="sm"></ap-symbol>
                            <h3 class="xe-h" id="xe-assist-title">Writing Assistant</h3>
                            <ap-symbol class="xe-info" symbolId="info" size="xs" tabindex="0" aria-label="Uses your organization context"
                                [apTooltip]="'Uses your organization context'" apTooltipPosition="left"></ap-symbol>
                        </div>
                        @switch (assistState().step) {
                            @case ('idle') {
                                @if (overNames().length) {
                                    <ap-button class="xe-hug" [config]="{ style: 'stroked', color: 'blue' }" symbolId="shorten" symbolPosition="left" (click)="run(editOptions[0])">
                                        Shorten to fit {{ overNames().join(', ') }}
                                    </ap-button>
                                }
                                <div class="xe-options">
                                    @for (o of editOptions; track o.action) {
                                        <ap-button [config]="{ style: 'stroked', color: 'grey' }" [symbolId]="o.symbol!" symbolPosition="left" [disabled]="empty()" (click)="run(o)">{{ o.label }}</ap-button>
                                    }
                                    <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="translate" symbolPosition="left" [disabled]="empty()" [apActionDropdownTrigger]="langMenu">Translate in…</ap-button>
                                    <ap-action-dropdown #langMenu [items]="languageItems" (itemClick)="translate($event)"></ap-action-dropdown>
                                    @for (o of toneOptions; track o.action) {
                                        <ap-button [config]="{ style: 'stroked', color: 'grey' }" [disabled]="empty()" (click)="run(o)"><span class="xe-emoji" aria-hidden="true">{{ o.emoji }}</span>{{ o.label }}</ap-button>
                                    }
                                </div>
                            }
                            @case ('working') {
                                <div class="xe-working" role="status">
                                    <p class="xe-working-label">{{ workingLabel() }}…</p>
                                    <span class="xe-skel"></span><span class="xe-skel"></span><span class="xe-skel short"></span>
                                </div>
                            }
                            @case ('result') {
                                <div class="xe-suggestion">
                                    <p class="xe-suggestion-text" tabindex="0" aria-label="Suggested text">{{ suggestion() }}</p>
                                    @if (suggestionAction() === 'translate') {
                                        <p class="xe-caption">Sample text: this prototype doesn't translate your post.</p>
                                    }
                                    <p class="xe-fit" [class.over]="suggestionOver().length">
                                        <ap-symbol [symbolId]="suggestionOver().length ? 'info' : 'rounded-check'" size="xs"></ap-symbol>
                                        {{ suggestionOver().length ? 'Still too long for ' + suggestionOver().join(', ') : 'Fits every network' }}
                                    </p>
                                    <div class="xe-actions">
                                        <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="discard()">Discard</ap-button>
                                        <!-- Orange: an AI action. Through the editor's insert path, so Cmd+Z restores the text. -->
                                        <ap-button [config]="{ style: 'primary', color: 'orange' }" (click)="apply()">Replace text</ap-button>
                                    </div>
                                </div>
                            }
                        }
                    </section>

                    <section class="xe-section" aria-labelledby="xe-tags-title">
                        <h3 class="xe-h" id="xe-tags-title">Hashtags</h3>
                        <!-- One wrap per saved list: its name, every tag as its own insert (ticked when already in the text), then "All". -->
                        @for (l of lists; track l.name) {
                            <div class="xe-tags" role="group" [attr.aria-label]="l.name + ' hashtags'">
                                <span class="xe-taglist-name">{{ l.name }}</span>
                                @for (t of l.tags; track t) {
                                    @if (used().has(t.toLowerCase())) {
                                        <ap-tag color="green" [mini]="true" [apTooltip]="'Already in your text'" apTooltipPosition="top" [apTooltipShowDelay]="400"><ap-symbol symbolId="check" size="xs"></ap-symbol>{{ t }}</ap-tag>
                                    } @else {
                                        <button type="button" class="xe-tag-btn" [attr.aria-label]="'Add ' + t" (click)="insertWord(t)">
                                            <ap-tag color="grey" [mini]="true"><ap-symbol symbolId="plus" size="xs"></ap-symbol>{{ t }}</ap-tag>
                                        </button>
                                    }
                                }
                                @if (missing(l.tags).length > 1) {
                                    <button type="button" class="xe-tag-btn" [attr.aria-label]="'Add all ' + l.name + ' hashtags'" (click)="insertWord(missing(l.tags).join(' '))">
                                        <ap-tag color="blue" [mini]="true"><ap-symbol symbolId="plus" size="xs"></ap-symbol>All</ap-tag>
                                    </button>
                                }
                            </div>
                        }
                    </section>

                    <section class="xe-section" aria-labelledby="xe-fields-title">
                        <h3 class="xe-h" id="xe-fields-title">Custom fields</h3>
                        <div class="xe-tags">
                            @for (f of fields; track f.key) {
                                <button type="button" class="xe-tag-btn" [attr.aria-label]="'Insert ' + token(f.key) + ', ' + fieldValue(f)" (click)="insertWord(token(f.key))"
                                    [apTooltip]="fieldValue(f)" apTooltipPosition="top" [apTooltipShowDelay]="300">
                                    <ap-tag color="grey" [mini]="true"><ap-symbol symbolId="plus" size="xs"></ap-symbol>{{ token(f.key) }}</ap-tag>
                                </button>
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
        .xe-head { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm); }
        .xe-title {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
        }
        .xe-body {
            width: min(1240px, calc(95vw - 48px)); height: clamp(420px, calc(90vh - 170px), 820px);
            display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: var(--ref-spacing-md);
        }
        .xe-editor { min-height: 0; }
        /* White, not grey-05: the mermaid / stroked buttons are drawn for white. */
        .xe-side { min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: var(--ref-spacing-sm); padding-right: var(--ref-spacing-xxxs); }
        .xe-section {
            display: flex; flex-direction: column; gap: var(--ref-spacing-xs);
            padding-top: var(--ref-spacing-sm); border-top: 1px solid var(--ref-color-grey-20);
        }
        .xe-h {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height);
        }
        .xe-caption { margin: 0; color: var(--sys-text-color-light); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); }
        .xe-hug { align-self: flex-start; }

        /* Writing Assistant: the one framed block; the mermaid sparkles mark it as AI (borders stay grey-20). */
        .xe-assist {
            display: flex; flex-direction: column; gap: var(--ref-spacing-xs);
            padding: var(--ref-spacing-sm); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
        }
        .xe-assist-head { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .xe-info { margin-left: auto; cursor: help; border-radius: 50%; &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); } }
        .xe-options { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); }
        .xe-emoji { margin-right: var(--ref-spacing-xxxs); }
        .xe-working { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .xe-working-label { margin: 0; color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); }
        .xe-skel {
            display: block; height: 10px; border-radius: var(--ref-border-radius-sm); background: var(--ref-color-grey-10);
            animation: xe-pulse 1.1s ease-in-out infinite alternate;
            &.short { width: 60%; }
        }
        @keyframes xe-pulse { from { opacity: 1; } to { opacity: 0.4; } }
        @media (prefers-reduced-motion: reduce) { .xe-skel { animation: none; } }
        .xe-suggestion { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .xe-suggestion-text {
            margin: 0; max-height: 200px; overflow-y: auto; white-space: pre-wrap; overflow-wrap: anywhere;
            padding: var(--ref-spacing-xs); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
            color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); }
        }
        .xe-fit {
            margin: 0; display: flex; align-items: center; gap: var(--ref-spacing-xxs);
            color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
            &.over { color: var(--sys-text-color-error); }
        }
        .xe-actions { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xs); }

        /* Hashtags: one block per saved list; every tag is its own insert, tags already in the text are ticked. */
        .xe-taglist-name { margin-right: var(--ref-spacing-xxxs); color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); }
        .xe-tags { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ref-spacing-xxxs); }
        .xe-tag-btn {
            display: inline-flex; padding: 0; border: none; background: none; cursor: pointer; border-radius: var(--comp-tag-border-radius);
            &:hover ::ng-deep ap-tag > div { border-color: var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: 1px; }
        }

        .xe-footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-sm); }
    `],
})
export class ExpandedEditorModalComponent {
    data = inject<ExpandedEditorData>(MAT_DIALOG_DATA);
    private dialogRef = inject<MatDialogRef<ExpandedEditorModalComponent>>(MatDialogRef);
    private state = inject(ComposeStateService);
    private editor = viewChild(PostEditorComponent);

    readonly fields = this.state.customFields;
    readonly editOptions = EDIT_OPTIONS;
    readonly toneOptions = TONE_OPTIONS;
    readonly languageItems: ActionDropdownItem[] = LANGUAGES.map(l => ({ name: l, i18n: { label: l } }));

    /** Networks the text is too long for: the Writing Assistant offers to shorten for them. */
    overNames = computed(() => (this.editor()?.counters() ?? []).filter(c => c.level === 'error').map(c => c.label));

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
