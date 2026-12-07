// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { InputSearchComponent } from '@agorapulse/ui-components/input-search';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Signal, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ComposeStateService } from '../compose-state';
import { Network } from '../network-rules';
import { HASHTAG_LISTS } from './hashtag-picker';
import { PostEditorComponent } from './post-editor';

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

/**
 * The editor in a large modal (flag `editor-expand`): the same text, a field that fills the height, and a side
 * column where hashtags, custom fields, character counts and the Writing Assistant are always visible.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-expanded-editor-modal',
    imports: [ModalComponent, ButtonComponent, InputSearchComponent, TooltipDirective, SymbolComponent, FormsModule, PostEditorComponent],
    template: `
        <ng-template #headerTemplate>
            <h2 class="xe-title">Edit text: {{ data.title }}</h2>
        </ng-template>

        <ng-template #mainTemplate>
            <div class="xe-body">
                <app-post-editor class="xe-editor" [expanded]="true"
                    [text]="data.text()" [networks]="data.networks()" [profileId]="data.profileId" [placeholder]="data.placeholder"
                    (textChange)="data.onText($event)" (collapse)="close()"></app-post-editor>

                <aside class="xe-side" aria-label="Text tools">
                    <section class="xe-section">
                        <h3 class="xe-h">Hashtags</h3>
                        <ap-input-search placeholder="Search hashtag lists" [clearable]="true" [(ngModel)]="query"></ap-input-search>
                        <div class="xe-list">
                            @for (l of hashtags(); track l.name) {
                                <button type="button" class="xe-row" (click)="insert(' ' + l.text)">
                                    <span class="xe-row-name">{{ l.name }}</span>
                                    <span class="xe-row-sub">{{ l.text }}</span>
                                </button>
                            } @empty {
                                <p class="xe-empty">No hashtag list found</p>
                            }
                        </div>
                    </section>

                    <section class="xe-section">
                        <h3 class="xe-h">Custom fields</h3>
                        <div class="xe-fields">
                            @for (f of fields; track f.key) {
                                <button type="button" class="xe-row" [apTooltip]="f.description" apTooltipPosition="left" [apTooltipShowDelay]="400"
                                    (click)="insert(token(f.key))">
                                    <span class="xe-row-name">{{ token(f.key) }}</span>
                                </button>
                            }
                        </div>
                    </section>

                    <section class="xe-section">
                        <h3 class="xe-h">Character counts</h3>
                        <ul class="xe-counts">
                            @for (c of counters(); track c.symbol) {
                                <li class="xe-count">
                                    <ap-symbol [symbolId]="c.symbol" size="xs" [color]="c.color"></ap-symbol>
                                    <span class="xe-count-name">{{ c.label }}</span>
                                    <span class="xe-count-value ap-textarea-counter" [class.warning]="c.level === 'warning'" [class.error]="c.level === 'error'">
                                        {{ c.used }} / {{ c.limit }}
                                    </span>
                                </li>
                            }
                        </ul>
                    </section>

                    <section class="xe-section">
                        <h3 class="xe-h">Writing Assistant</h3>
                        <p class="xe-note">Rewrite, shorten or change the tone of your text.</p>
                        <span class="xe-hug" [apTooltip]="'Not available in this prototype'" apTooltipPosition="top" [apTooltipShowDelay]="400">
                            <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" symbolPosition="left" [disabled]="true">Writing Assistant</ap-button>
                        </span>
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

        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        :host { display: block; }
        .xe-title {
            margin: 0; padding-right: var(--ref-spacing-xl); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
        }
        .xe-body {
            width: min(1100px, calc(95vw - 48px)); height: clamp(360px, calc(85vh - 160px), 720px);
            display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: var(--ref-spacing-md);
        }
        .xe-editor { min-height: 0; }
        /* White, not grey-05: the mermaid button only renders on white. */
        .xe-side {
            min-height: 0; overflow-y: auto; display: flex; flex-direction: column;
            border-left: 1px solid var(--ref-color-grey-20); padding-left: var(--ref-spacing-md);
        }
        .xe-section {
            display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-sm) 0;
            & + .xe-section { border-top: 1px solid var(--ref-color-grey-20); }
            &:first-child { padding-top: 0; }
        }
        .xe-h {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height);
        }
        .xe-list { display: flex; flex-direction: column; }
        .xe-fields { display: flex; flex-wrap: wrap; gap: 0 var(--ref-spacing-xxxs); }
        /* One line per row: name, then the tags (ellipsis), so the four sections fit without scrolling. */
        .xe-row {
            display: flex; gap: var(--ref-spacing-xxxs); min-width: 0; padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs);
            border: none; border-radius: var(--ref-border-radius-sm); background: none; text-align: left; cursor: pointer;
            font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
            &:hover { background: var(--ref-color-grey-05); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); }
        }
        .xe-row-name { flex-shrink: 0; font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .xe-row-sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sys-text-color-light); }
        .xe-empty, .xe-note { margin: 0; color: var(--sys-text-color-light); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); }
        .xe-counts { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .xe-count {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs);
            font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
        }
        .xe-count-name { flex: 1; color: var(--sys-text-color-default); }
        .xe-count-value {
            /* Warning / error colours come from the DS .ap-textarea-counter modifiers, as in the small editor. */
            font-variant-numeric: tabular-nums; font-size: var(--sys-text-style-body-size);
            &:not(.warning):not(.error) { color: var(--sys-text-color-light); }
        }
        .xe-hug { align-self: flex-start; }
        .xe-footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-sm); }
    `],
})
export class ExpandedEditorModalComponent {
    data = inject<ExpandedEditorData>(MAT_DIALOG_DATA);
    private dialogRef = inject<MatDialogRef<ExpandedEditorModalComponent>>(MatDialogRef);
    private state = inject(ComposeStateService);
    private editor = viewChild(PostEditorComponent);

    readonly fields = this.state.customFields;
    query = signal('');
    hashtags = computed(() => {
        const q = this.query().trim().toLowerCase();
        return q ? HASHTAG_LISTS.filter(l => (l.name + ' ' + l.text).toLowerCase().includes(q)) : HASHTAG_LISTS;
    });
    counters = computed(() => this.editor()?.counters() ?? []);

    constructor() {
        afterNextRender(() => this.editor()?.focusAt(this.data.caret));
        // Every close (Done, the X, Escape, backdrop) leaves the caret in data for the small editor.
        this.dialogRef.beforeClosed().subscribe(() => { const c = this.editor()?.caret(); if (c !== undefined) this.data.caret = c; });
    }

    /** The custom field token the editor turns into a chip. */
    token(key: string): string {
        return '{{' + key + '}}';
    }

    insert(str: string): void {
        this.editor()?.insert(str);
    }

    close(): void {
        this.dialogRef.close();
    }
}
