// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { LoaderComponent } from '@agorapulse/ui-animations';
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CloseButtonComponent } from '@agorapulse/ui-components/close-button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList } from '@angular/cdk/drag-drop';
import { afterNextRender, ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, DestroyRef, ElementRef, HostListener, inject, input, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { NETWORK_RULES } from '../network-rules';
import { ComposeStateService, MediaItem } from '../compose-state';
import { ALT_TEXT_MAX, formatDuration, mediaCountLine, mediaLimitHint, UPLOAD_MAX_BYTES } from '../media-rules';
import { Severity, SeverityIconComponent } from '../severity-icon';
import { ComposerCardComponent } from './composer-card';
import { MediaLibraryModalComponent } from './media-library-modal';
import { MediaViewComponent } from '../media-view';
import { demoScenario } from './media-editor/demo-scenarios';
import { MediaEditorData, MediaEditorModalComponent, MediaEditorResult } from './media-editor-modal';

const MB = 1024 * 1024;
let nextId = Date.now();

const NOT_IN_PROTO = 'Not available in this prototype';
const WAIT_UPLOAD = 'Please wait for the end of the upload';

interface StatusLine { severity?: Severity; text: string; fixId?: number }

/**
 * The Media block (v3): a bounded "Media" card like the options cards, 96px thumbnails, one status line, and
 * one DS modal to edit (crop, alternative text, ratio). On the base post it is a collapsible composer card;
 * inside a customization group (one box only) it is a flat section with the same head row.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-section',
    imports: [NgTemplateOutlet, ComposerCardComponent, SeverityIconComponent, CdkDrag, CdkDragPlaceholder, CdkDropList, ActionDropdownComponent, ActionDropdownTriggerDirective, ButtonComponent, CloseButtonComponent, LoaderComponent, SymbolComponent, TooltipDirective, MediaViewComponent],
    template: `
        <input #fileInput type="file" accept="image/*,video/*" multiple hidden (change)="onFilesSelected($event)">

        <ng-template #headActions>
            @if (profileId(); as pid) {
                @if (inherited()) {
                    <span [apTooltip]="list().length ? '' : noBaseMedia" apTooltipPosition="top">
                        <ap-button [config]="{ style: 'stroked', color: 'grey' }" [disabled]="!list().length" (click)="state.customizeMedia(pid)">Customize media</ap-button>
                    </span>
                } @else {
                    <ap-button [config]="{ style: 'ghost', color: 'blue' }" (click)="state.useBaseMedia(pid)">Use base media</ap-button>
                }
            }
        </ng-template>

        @if (profileId() === null) {
            <app-composer-card cardTitle="Media" symbolId="multiple-images" [(expanded)]="expanded" [meta]="list().length ? '(' + list().length + ')' : ''" [highlight]="dragActive()">
                <div class="body"><ng-container *ngTemplateOutlet="body"></ng-container></div>
            </app-composer-card>
        } @else {
            <!-- Inside a customization group: a flat section, same head row as the card (no box in a box). -->
            <section class="flat" [class.drag-over]="dragActive()" aria-label="Media">
                <div class="flat-head">
                    <ap-symbol symbolId="multiple-images" size="sm" color="basic-grey"></ap-symbol>
                    <h4 class="flat-title">Media</h4>
                    <span class="push"><ng-container *ngTemplateOutlet="headActions"></ng-container></span>
                </div>
                <ng-container *ngTemplateOutlet="body"></ng-container>
            </section>
        }

        <ng-template #body>
        @if (inherited()) {
            <!-- A customized profile that uses the base media: read-only (Q3). -->
            <div class="inherited">
                @if (list().length) {
                    <div class="mini-thumbs" role="list" [attr.aria-label]="summary()">
                        @for (item of list().slice(0, 6); track item.id) {
                            <span class="mini-thumb" role="listitem" [apTooltip]="item.name ?? ''" apTooltipPosition="top">
                                <app-media-view [item]="item" [altText]="item.type === 'video' ? (item.name ?? 'Video ' + ($index + 1)) : undefined"></app-media-view>
                            </span>
                        }
                        @if (list().length > 6) { <span class="caption">+{{ list().length - 6 }}</span> }
                    </div>
                }
                @if (pasteNote()) {
                    <span class="status problem" role="status"><app-severity-icon type="info"></app-severity-icon>{{ pasteNote() }}</span>
                } @else if (firstIssue(); as issue) {
                    <span class="status problem"><app-severity-icon [type]="issue.type"></app-severity-icon>{{ issue.text }}</span>
                } @else {
                    <span class="caption">{{ list().length ? 'Same media as the base post' : 'The base post has no media' }}</span>
                }
            </div>
        } @else {
        <div class="zone" (dragover)="onCardDragOver($event)" (drop)="onCardDrop($event)">
            @if (list().length === 0) {
                <!-- Empty: a real drop zone, the block's call to action. -->
                <div class="dropzone" [class.problem]="status()?.severity">
                    <ap-symbol symbolId="upload" size="md" color="basic-grey"></ap-symbol>
                    <span class="dz-title">{{ profileId() === null ? 'Drag & drop files anywhere' : 'Drag & drop files here' }}</span>
                    <ap-button [config]="{ style: 'primary', color: 'blue' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="uploadMenu">Browse files</ap-button>
                    @if (status(); as s) {
                        <span class="status problem"><app-severity-icon [type]="s.severity!"></app-severity-icon>{{ s.text }}</span>
                    } @else if (limitHint()) {
                        <span class="caption">{{ limitHint() }}</span>
                    }
                </div>
            } @else {
                <div class="thumbs" role="list" aria-label="Media, in publishing order"
                     cdkDropList cdkDropListOrientation="mixed" [cdkDropListDisabled]="uploading()"
                     (cdkDropListDropped)="onDropped($event)">
                    @for (item of list(); track item.id) {
                        @let issue = issuesByMedia().get(item.id);
                        <div class="thumb" role="listitem" tabindex="0" cdkDrag
                             [attr.data-media-id]="item.id"
                             [attr.aria-label]="thumbLabel(item, $index) + (issue ? '. ' + issue.text : '')"
                             [attr.aria-describedby]="helpId()"
                             [class.uploading]="item.upload" [class.grabbed]="grabbed() === item.id"
                             [class.sev-error]="issue?.type === 'error'" [class.sev-warning]="issue?.type === 'warning'"
                             (cdkDragStarted)="dragged = true" (cdkDragEnded)="endDrag()"
                             (click)="onThumbClick($event, item)"
                             (keydown)="onThumbKey($event, item, $index)" (blur)="onThumbBlur(item)">
                            <div class="drag-placeholder" *cdkDragPlaceholder></div>
                            <app-media-view [item]="item"></app-media-view>
                            @if (item.upload; as up) {
                                <div class="upload-state" role="status">
                                    <ap-loader [diameter]="24" color="blue"></ap-loader>
                                    <span class="progress">{{ up.progress }}%</span>
                                </div>
                            } @else {
                                @if (issue) {
                                    <span class="mark issue" [apTooltip]="issue.text" apTooltipPosition="top"><app-severity-icon [type]="issue.type"></app-severity-icon></span>
                                }
                                @if (item.type === 'image') {
                                    <!-- Alt text: "+ALT" opens the editor on the alt field (X / Bluesky convention). -->
                                    @if (item.alt) {
                                        <span class="mark alt done" [apTooltip]="'Alternative text: ' + item.alt" apTooltipPosition="bottom">
                                            <ap-symbol symbolId="alt-text" size="xs" color="basic-grey"></ap-symbol>
                                        </span>
                                    } @else {
                                        <button type="button" class="mark alt add" aria-label="Add alternative text"
                                                (click)="$event.stopPropagation(); openEditor(item, true)">+ALT</button>
                                    }
                                }
                                @if (item.type === 'video' && item.durationSec !== undefined) {
                                    <span class="mark duration">{{ duration(item.durationSec) }}</span>
                                }
                                <span class="mark delete">
                                    <ap-close-button [ariaLabel]="item.type === 'video' ? 'Delete video' : 'Delete image'" (closed)="remove(item)"></ap-close-button>
                                </span>
                            }
                        </div>
                    }
                    <span class="add-wrap" [apTooltip]="uploading() ? waitUpload : ''" apTooltipPosition="top">
                        <button type="button" class="add-tile" [disabled]="uploading()" [apActionDropdownTrigger]="uploadMenu">
                            <ap-symbol symbolId="plus" size="sm" color="basic-grey"></ap-symbol>
                            <span>Add media</span>
                        </button>
                    </span>
                </div>
                <div class="status-line">
                    @if (status(); as s) {
                        <span class="status" [class.problem]="s.severity">
                            @if (s.severity) { <app-severity-icon [type]="s.severity"></app-severity-icon> }
                            {{ s.text }}
                        </span>
                        @if (s.fixId !== undefined) {
                            <ap-button [config]="{ style: 'ghost', color: 'blue' }" (click)="openEditorById(s.fixId)">Fix</ap-button>
                        }
                    }
                </div>
                <span [id]="helpId()" class="visually-hidden">Press Enter to edit, Delete to remove. To reorder, press Space to pick up, the arrow keys to move, Space to drop, Escape to cancel.</span>
                <span class="visually-hidden" aria-live="polite">{{ announcement() }}</span>
            }
            @if (errors().length) {
                <!-- Refused files never enter the store: one line per kind of refusal, one close for all. -->
                <div class="refusals" role="alert">
                    <div class="refusal-lines">
                        @for (e of errors(); track e) {
                            <span class="status problem"><app-severity-icon type="error"></app-severity-icon>{{ e }}</span>
                        }
                    </div>
                    <ap-close-button ariaLabel="Dismiss upload errors" (closed)="errors.set([])"></ap-close-button>
                </div>
            }
            @if (dragActive()) {
                <div class="drop-overlay" aria-hidden="true">
                    <ap-symbol symbolId="upload" size="sm" color="blue"></ap-symbol>
                    <span>Drag and drop files to upload</span>
                </div>
            }
            <ap-action-dropdown #uploadMenu [items]="uploadMenuItems()" (itemClick)="onUploadMenu($event)"></ap-action-dropdown>
        </div>
        }
        </ng-template>
    `,
    styles: [`
        :host { display: block; }
        .caption { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); margin: 0; }
        .push { margin-left: auto; display: inline-flex; }
        .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

        /* Base: the composer card's body, 16px padding as the options cards. */
        .body { padding: var(--ref-spacing-sm); background: var(--ref-color-white); }
        /* Customization group: flat section, same head row, 16px padding. */
        .flat { padding: var(--ref-spacing-sm); display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .flat-head { display: flex; align-items: center; gap: var(--ref-spacing-xxs); min-height: 32px; }
        .flat-title { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }

        .zone { position: relative; display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .status { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxs); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .status.problem { color: var(--sys-text-color-default); }
        .status-line { display: flex; align-items: center; gap: var(--ref-spacing-xs); flex-wrap: wrap; min-height: 24px; }
        .status-line:empty { display: none; }
        .refusals { display: flex; align-items: flex-start; gap: var(--ref-spacing-xxs); }
        .refusal-lines { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); flex: 1; }

        /* Empty: the drop zone is the call to action. */
        .dropzone {
            display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxs);
            min-height: 160px; padding: var(--ref-spacing-md); box-sizing: border-box; text-align: center;
            border: 1px dashed var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-05);
        }
        .dz-title { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }

        .inherited { display: flex; align-items: center; gap: var(--ref-spacing-xs); flex-wrap: wrap; }
        .mini-thumbs { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .mini-thumb { width: 48px; height: 48px; border-radius: var(--sys-border-radius-md); overflow: hidden; flex-shrink: 0; }
        .mini-thumb app-media-view { width: 100%; height: 100%; }

        /* 96px thumbnails 8px apart, wrapping: never a horizontal scroll that hides media. */
        .thumbs { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); }
        .drag-placeholder {
            width: 96px; height: 96px; border-radius: var(--sys-border-radius-md); box-sizing: border-box;
            border: 1.5px dashed var(--ref-color-electric-blue-100); background: var(--ref-color-electric-blue-05);
        }
        .cdk-drag-animating, .thumbs.cdk-drop-list-dragging .thumb:not(.cdk-drag-placeholder) { transition: transform 200ms ease; }
        .add-wrap { display: inline-flex; }
        .add-tile {
            width: 96px; height: 96px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxxs);
            cursor: pointer; padding: 0; font-family: inherit; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
            background: var(--ref-color-white); border: 1px dashed var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md);
            &:hover:not(:disabled) { border-color: var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
            &:disabled { cursor: default; color: var(--sys-text-color-light); }
        }

        .thumb {
            position: relative; width: 96px; height: 96px; flex-shrink: 0; border-radius: var(--sys-border-radius-md); overflow: hidden;
            background: var(--ref-color-grey-05); cursor: pointer;
            app-media-view { width: 100%; height: 100%; pointer-events: none; }
            &::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: inset 0 0 0 1px var(--ref-color-grey-20); }
            &.sev-error::after { box-shadow: inset 0 0 0 2px var(--ref-color-red-100); }
            &.sev-warning::after { box-shadow: inset 0 0 0 2px var(--ref-color-tag-orange-150); }
            &:hover::after { box-shadow: inset 0 0 0 1px var(--ref-color-electric-blue-100); }
            &:focus-visible, &.grabbed { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
            &.cdk-drag-preview { cursor: grabbing; }
            &.uploading app-media-view { filter: blur(2px); opacity: 0.5; }
        }
        .mark { position: absolute; display: flex; align-items: center; justify-content: center; }
        .mark.issue { top: var(--ref-spacing-xxxs); left: var(--ref-spacing-xxxs); border-radius: 50%; background: var(--ref-color-white); }
        .mark.duration {
            right: var(--ref-spacing-xxxs); bottom: var(--ref-spacing-xxxs); padding: 0 var(--ref-spacing-xxxs); border-radius: var(--sys-border-radius-sm);
            background: var(--ref-color-white); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        .mark.delete { top: var(--ref-spacing-xxxs); right: var(--ref-spacing-xxxs); border-radius: 50%; background: var(--ref-color-white); opacity: 0; transition: opacity 0.15s; }
        .thumb:hover .mark.delete, .thumb:focus-within .mark.delete, .thumb:focus .mark.delete { opacity: 1; }
        @media (hover: none) { .mark.delete { opacity: 1; } }
        .upload-state { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxxs); }
        .progress { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); color: var(--ref-color-electric-blue-100); }

        /* "+ALT" is an acronym chip (X / Bluesky convention), not a styled uppercase label (house rule). */
        .mark.alt { left: var(--ref-spacing-xxxs); bottom: var(--ref-spacing-xxxs); height: 20px; border-radius: var(--sys-border-radius-sm); background: var(--ref-color-white); }
        .mark.alt.done { width: 20px; }
        .mark.alt.add {
            border: none; padding: 0 var(--ref-spacing-xxs); cursor: pointer; color: var(--ref-color-electric-blue-100);
            font-family: inherit; font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: 20px;
            &:hover { background: var(--ref-color-electric-blue-10); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 1px; }
        }

        .drop-overlay {
            position: absolute; inset: 0; z-index: 10; pointer-events: none; border-radius: var(--sys-border-radius-md);
            display: flex; align-items: center; justify-content: center; gap: var(--ref-spacing-xxs);
            background: var(--ref-color-electric-blue-05); border: 1.5px dashed var(--ref-color-electric-blue-100);
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--ref-color-electric-blue-100);
        }
    `],
})
export class MediaSectionComponent {
    state = inject(ComposeStateService);
    private dialog = inject(MatDialog);
    private host = inject(ElementRef<HTMLElement>);
    private cdr = inject(ChangeDetectorRef);
    private fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
    private timers = new Set<ReturnType<typeof setInterval>>();

    /** null = the base post; else the customized profile whose media this tray edits. */
    profileId = input<string | null>(null);
    target = computed(() => this.profileId());
    helpId = computed(() => `media-reorder-help-${this.target() ?? 'base'}`);

    dragActive = signal(false);
    /** Base card's collapsed state: re-opened when files arrive or are refused, so nothing lands out of sight. */
    expanded = signal(true);
    private dragTimer?: ReturnType<typeof setTimeout>;
    errors = signal<string[]>([]);
    readonly waitUpload = WAIT_UPLOAD;
    readonly notInProto = NOT_IN_PROTO;

    /** A customized profile that still shows the base media: read-only, every write is blocked. */
    inherited = computed(() => { const pid = this.profileId(); return pid !== null && !this.state.hasOwnMedia(pid); });
    list = computed(() => { const pid = this.target(); return this.inherited() ? this.state.getDisplayMedia(pid!) : this.state.mediaOf(pid); });
    // Prod wording (publishing-composer): a profile can't have its own media without base media.
    readonly noBaseMedia = 'It is not possible to upload a file in the Previews if there is no file uploaded in central input.';
    uploading = computed(() => this.list().some(m => m.upload));
    networks = computed(() => {
        const pid = this.target();
        return pid ? [this.state.profileNetwork(pid)] : this.state.selectedNetworks();
    });
    limitHint = computed(() => mediaLimitHint(this.networks()));
    /** Empty line: prod "Drag & drop files anywhere" on the base (the whole column takes files); a profile only takes them on its tray. */
    emptyHint = computed(() => (this.target() === null ? ['Drag & drop files anywhere', this.limitHint()] : [this.limitHint()]).filter(Boolean).join(' · '));
    summary = computed(() => {
        const videos = this.list().filter(m => m.type === 'video').length;
        const images = this.list().length - videos;
        const part = (n: number, w: string) => (n ? `${n} ${w}${n > 1 ? 's' : ''}` : '');
        return [part(images, 'image'), part(videos, 'video')].filter(Boolean).join(', ');
    });

    uploadMenuItems = computed<ActionDropdownItem[]>(() => {
        const busy = this.uploading();
        return [
            { name: 'computer', startSymbolId: 'laptop', disabled: busy, i18n: { label: 'Upload from computer', tooltip: busy ? WAIT_UPLOAD : undefined } },
            { name: 'library', startSymbolId: 'feature-library', disabled: busy, i18n: { label: 'Upload from Library', tooltip: busy ? WAIT_UPLOAD : undefined } },
            { name: 'gdrive', startSymbolId: 'google-drive-official', disabled: true, i18n: { label: 'Upload from Google Drive', tooltip: NOT_IN_PROTO } },
            { name: 'canva', startSymbolId: 'canva-official', disabled: true, i18n: { label: 'Import from Canva', tooltip: NOT_IN_PROTO } },
        ];
    });

    constructor() {
        inject(DestroyRef).onDestroy(() => this.timers.forEach(clearInterval));
        // Phase 1 demo (MEDIA-EDITOR.md): ?demo=<scenario> seeds the post and opens the editor.
        afterNextRender(() => {
            if (this.profileId() !== null) return;
            const demo = demoScenario(this.state);
            if (demo) setTimeout(() => this.openEditor(demo.item, demo.focusAlt), 300);
        });
    }

    duration = formatDuration;

    /** Profiles whose rules apply here: for the base, every selected profile that shows the base media; else this one. */
    private judgedProfiles = computed(() => {
        const pid = this.target();
        return pid ? [pid] : this.state.selectedProfiles().filter(p => !this.state.hasOwnMedia(p.id)).map(p => p.id);
    });
    /** Every issue with its network label; `items` replaces the media (the editor's drafts). */
    private issuesOf(items?: MediaItem[]) {
        return this.judgedProfiles().flatMap(id =>
            this.state.mediaIssuesFor(id, items).map(issue => ({ ...issue, network: NETWORK_RULES[this.state.profileNetwork(id)].label })));
    }
    private issues = computed(() => this.issuesOf());

    /** Thumbnail marks (MEDIA.md §3.1): one entry per media, worst severity + "Network: title" lines. */
    issuesByMedia = computed(() => this.marksOf(this.issues()));
    private marksOf(issues: ReturnType<MediaSectionComponent['issuesOf']>) {
        // One line per message, its networks grouped: "Facebook, LinkedIn: Mixed media aren't allowed".
        const acc = new Map<number, { type: 'error' | 'warning'; lines: Map<string, Set<string>> }>();
        for (const issue of issues) {
            for (const mid of issue.mediaIds) {
                const e = acc.get(mid) ?? { type: 'warning' as const, lines: new Map<string, Set<string>>() };
                if (issue.type === 'error') e.type = 'error';
                e.lines.set(issue.title, (e.lines.get(issue.title) ?? new Set<string>()).add(issue.network));
                acc.set(mid, e);
            }
        }
        const text = (lines: Map<string, Set<string>>) => [...lines].map(([title, nets]) => `${[...nets].join(', ')}: ${title}`).join(' · ');
        return new Map([...acc].map(([id, e]) => [id, { type: e.type, text: text(e.lines) }]));
    }

    /** Inherited row: one severity icon for all thumbnails, errors first. */
    firstIssue = computed(() => {
        const all = [...this.issuesByMedia().values()];
        if (!all.length) return null;
        return { type: all.some(i => i.type === 'error') ? 'error' as const : 'warning' as const, text: [...new Set(all.map(i => i.text))].join(' · ') };
    });

    /**
     * One status line, in this order: media required > rules summary > count and limit (upload refusals stack
     * apart). Ratio problems get a crop sentence and Fix; every other rule keeps its prod title (Q2).
     */
    status = computed<StatusLine | null>(() => {
        const issues = this.issues();
        if (!this.list().length) {
            return issues.some(i => i.kind === 'MEDIA_REQUIRED') ? { severity: 'error', text: 'An image or a video is required' } : null;
        }
        const ratio = (type: 'error' | 'warning') => {
            const hits = issues.filter(i => i.type === type && (i.kind === 'IMAGE_RATIO_RANGE' || i.kind === 'IMAGE_RECOMMENDED_RATIO'));
            const ids = [...new Set(hits.flatMap(i => i.mediaIds))];
            const where = [...new Set(hits.map(i => i.network))].join(', ');
            return { ids, where };
        };
        const n = (count: number) => `${count} image${count > 1 ? 's' : ''}`;
        /** Non-ratio issues grouped by prod title: "Facebook, LinkedIn: Mixed media aren't allowed". */
        const others = (type: 'error' | 'warning') => {
            const byTitle = new Map<string, string[]>();
            for (const i of issues) {
                if (i.type !== type || !i.mediaIds.length || i.kind === 'IMAGE_RATIO_RANGE' || i.kind === 'IMAGE_RECOMMENDED_RATIO') continue;
                byTitle.set(i.title, [...new Set([...(byTitle.get(i.title) ?? []), i.network])]);
            }
            return [...byTitle].map(([title, nets]) => ({ title, network: nets.join(', ') }));
        };
        const more = (rest: number) => (rest > 0 ? ` (+${rest} more)` : '');

        const crop = ratio('error');
        const errs = others('error');
        if (crop.ids.length) {
            return { severity: 'error', text: `${n(crop.ids.length)} need${crop.ids.length > 1 ? '' : 's'} cropping for ${crop.where}${more(errs.length)}`, fixId: crop.ids[0] };
        }
        if (errs.length) return { severity: 'error', text: `${errs[0].network}: ${errs[0].title}${more(errs.length - 1)}` };
        const soft = ratio('warning');
        const warns = others('warning');
        if (soft.ids.length) {
            return { severity: 'warning', text: `${n(soft.ids.length)} ${soft.ids.length > 1 ? "aren't" : "isn't"} in the recommended ratio for ${soft.where}${more(warns.length)}`, fixId: soft.ids[0] };
        }
        if (warns.length) return { severity: 'warning', text: `${warns[0].network}: ${warns[0].title}${more(warns.length - 1)}` };

        const videos = this.list().filter(m => m.type === 'video').length;
        const count = mediaCountLine(this.networks(), this.list().length - videos, videos);
        return { text: count ? `${this.summary()} · ${count}` : this.summary() };
    });

    thumbLabel(item: MediaItem, index: number): string {
        const kind = item.type === 'video' ? 'Video' : 'Image';
        return `${kind} ${index + 1} of ${this.list().length}${item.name ? ', ' + item.name : ''}`;
    }

    /** Crop presets and the alt limit come from the selected networks; an upload in flight locks every edit. */
    editLock = computed(() => {
        if (this.uploading()) return WAIT_UPLOAD;
        if (this.networks().length === 0) return 'Select a social profile first';
        return '';
    });

    /** Prod forbids cropping while an Instagram profile has user or product tags. */
    private tagged = computed(() => {
        const pid = this.target();
        const ids = pid ? [pid] : this.state.selectedProfiles().map(p => p.id);
        return ids.some(id => this.state.profileNetwork(id) === 'instagram'
            && (this.state.optionsFor('instagram', id).userTags.length > 0 || this.state.optionsFor('instagram', id).productTags.length > 0));
    });
    cropLock = computed(() => this.editLock() || (this.tagged() ? 'You cannot crop an image while it has tags' : ''));

    // No profile selected: no limit to show (the field is locked by editLock anyway).
    altMax = computed(() => (this.networks().length ? Math.min(...this.networks().map(n => ALT_TEXT_MAX[n])) : null));
    mixedLimits = computed(() => new Set(this.networks().map(n => ALT_TEXT_MAX[n])).size > 1);
    // Prod wording (publishing-composer), with the network that sets the limit.
    minLimitText = computed(() => {
        const n = this.networks().find(x => ALT_TEXT_MAX[x] === this.altMax())!;
        return `Character limit is set to the minimum supported across selected networks (${NETWORK_RULES[n].label}: ${this.altMax()}). You can customize per profile in Previews.`;
    });

    // ── Editor: one DS modal for crop, alt text and ratio, on every media of this block ──
    /** A drag can end on a click (same mouseup): skip that one, then forget the drag. */
    dragged = false;
    endDrag(): void {
        setTimeout(() => (this.dragged = false));
    }

    onThumbClick(e: MouseEvent, item: MediaItem): void {
        if (this.dragged) { this.dragged = false; return; }
        // No editing while an upload runs (deleting a half-uploaded item would let Undo bring it back stuck).
        if (this.uploading()) return;
        if ((e.target as Element).closest('ap-close-button, .mark.alt.add')) return;
        this.openEditor(item);
    }

    openEditorById(id: number): void {
        const item = this.list().find(m => m.id === id);
        if (item) this.openEditor(item);
    }

    openEditor(media: MediaItem, focusAlt = false): void {
        if (this.inherited() || this.uploading()) return;
        const target = this.target();
        const data: MediaEditorData = {
            items: this.list(), startId: media.id, networks: this.networks(), focusAlt,
            altMax: this.altMax(), altLimitNote: this.mixedLimits() ? this.minLimitText() : '',
            editLock: this.editLock(), cropLock: this.cropLock(),
            issuesFor: items => this.marksOf(this.issuesOf(items)),
            ...this.thumbAvailability(),
        };
        ModalComponent.openDialog(this.dialog, { matDialogConfig: {
            data, maxWidth: '95vw',
            // Every close goes through the editor: unsaved drafts ask "Discard changes" first.
            closePredicate: (result: unknown, _config: unknown, editor: unknown) => !editor || (editor as MediaEditorModalComponent).canClose(result),
        } }, MediaEditorModalComponent)
            .afterClosed().subscribe((result: MediaEditorResult | undefined) => {
                for (const r of result ?? []) this.state.updateMedia(target, r.id, { alt: r.alt, crop: r.crop, thumbnail: r.thumbnail });
                setTimeout(() => this.thumbEl(media.id)?.focus());
            });
    }

    /**
     * Prod `isThumbnailPickAvailable`: no video thumbnail on a Facebook or Instagram Story. Prod
     * `checkCustomThumbnailPickingEnabled`: an Instagram-only post takes an uploaded thumbnail only as a Reel.
     */
    private thumbAvailability(): Pick<MediaEditorData, 'thumbUnavailable' | 'thumbAllUnavailable' | 'customThumbAllowed'> {
        const pid = this.target();
        const ids = pid ? [pid] : this.state.selectedProfiles().map(p => p.id);
        const story = ids.filter(id => {
            const n = this.state.profileNetwork(id);
            return (n === 'facebook' || n === 'instagram') && this.state.postTypeFor(n, id) === 'story';
        });
        const nets = new Set(ids.map(id => this.state.profileNetwork(id)));
        const igOnly = nets.size === 1 && nets.has('instagram');
        return {
            thumbUnavailable: [...new Set(story.map(id => NETWORK_RULES[this.state.profileNetwork(id)].label))],
            thumbAllUnavailable: ids.length > 0 && story.length === ids.length,
            customThumbAllowed: !igOnly || ids.every(id => this.state.postTypeFor('instagram', id) === 'reel'),
        };
    }

    private thumbEl(id: number): HTMLElement | null {
        return this.host.nativeElement.querySelector(`[data-media-id="${id}"]`);
    }

    /** Q1: immediate, Undo in the snackbar. Focus goes to the next thumbnail, else the add tile. */
    remove(item: MediaItem): void {
        const list = this.list();
        const index = list.findIndex(m => m.id === item.id);
        const next = list[index + 1] ?? list[index - 1];
        this.state.removeMedia(this.target(), item.id);
        this.cdr.detectChanges();
        (next ? this.thumbEl(next.id) : this.host.nativeElement.querySelector('.add-tile, .dropzone ap-button button'))?.focus();
    }

    // ── Reorder: mouse (CDK) and keyboard (Space / arrows / Escape, announced) ──
    grabbed = signal<number | null>(null);
    announcement = signal('');
    private grabOrigin = 0;

    onDropped(e: CdkDragDrop<unknown>): void {
        this.state.reorderMedia(this.target(), e.previousIndex, e.currentIndex);
    }

    onThumbKey(e: KeyboardEvent, item: MediaItem, index: number): void {
        if (e.target !== e.currentTarget || this.uploading()) return;
        const total = this.list().length;
        const name = item.type === 'video' ? 'Video' : 'Image';
        // Q-G: Enter opens the details, Space picks up (v1 grabbed on both).
        if (e.key === 'Enter' && this.grabbed() !== item.id) {
            e.preventDefault();
            this.openEditor(item);
            return;
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && this.grabbed() !== item.id) {
            e.preventDefault();
            this.remove(item);
            return;
        }
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (this.grabbed() === item.id) {
                this.grabbed.set(null);
                this.announcement.set(`${name} dropped at position ${index + 1} of ${total}`);
            } else {
                this.grabbed.set(item.id);
                this.grabOrigin = index;
                this.announcement.set(`${name} ${index + 1} of ${total} picked up. Use the arrow keys to move it, Space to drop, Escape to cancel.`);
            }
            return;
        }
        if (this.grabbed() !== item.id) return;
        const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
        if (step) {
            e.preventDefault();
            const to = index + step;
            if (to < 0 || to >= total) return;
            this.state.reorderMedia(this.target(), index, to);
            this.announcement.set(`Moved to position ${to + 1} of ${total}`);
            this.refocus(item.id);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            this.state.reorderMedia(this.target(), index, this.grabOrigin);
            this.grabbed.set(null);
            this.announcement.set(`Reorder cancelled, ${name.toLowerCase()} back at position ${this.grabOrigin + 1}`);
            this.refocus(item.id);
        }
    }

    onThumbBlur(item: MediaItem): void {
        // Moving the node in the DOM blurs it: only drop when focus really left.
        setTimeout(() => {
            if (this.grabbed() === item.id && document.activeElement !== this.thumbEl(item.id)) this.grabbed.set(null);
        });
    }

    // Render now and refocus in the same task, so a fast key burst never lands on <body>.
    private refocus(id: number): void {
        this.cdr.detectChanges();
        this.thumbEl(id)?.focus();
    }

    onUploadMenu(item: ActionDropdownItem): void {
        if (this.inherited()) return;
        if (item.name === 'computer') this.fileInput().nativeElement.click();
        if (item.name === 'library') this.openLibrary();
    }

    onFilesSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        this.addFiles(Array.from(input.files ?? []));
        input.value = '';
    }

    // ── Drag and drop: the tray always; the whole Compose column for the base (prod "anywhere") ──
    private hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    // offsetParent: the base tray sits in a hidden tab while Customized posts is shown.
    private inColumn = (e: DragEvent) => this.target() === null && this.host.nativeElement.offsetParent !== null && !!(e.target as Element | null)?.closest?.('app-compose-panel');

    private markDragging(): void {
        this.dragActive.set(true);
        clearTimeout(this.dragTimer);
        // dragover fires every ~50ms while hovering: no dragover for 150ms means the drag left.
        this.dragTimer = setTimeout(() => this.dragActive.set(false), 150);
    }

    onCardDragOver(e: DragEvent): void {
        if (!this.hasFiles(e)) return;
        e.preventDefault();
        if (!this.inherited()) this.markDragging();
    }

    onCardDrop(e: DragEvent): void {
        if (!this.hasFiles(e)) return;
        e.preventDefault();
        this.dragActive.set(false);
        if (this.inherited()) return;
        this.addFiles(Array.from(e.dataTransfer!.files));
    }

    @HostListener('document:dragover', ['$event'])
    onColumnDragOver(e: DragEvent): void {
        if (e.defaultPrevented || !this.hasFiles(e) || !this.inColumn(e)) return;
        e.preventDefault();
        this.markDragging();
    }

    @HostListener('document:drop', ['$event'])
    onColumnDrop(e: DragEvent): void {
        if (e.defaultPrevented || !this.hasFiles(e) || !this.inColumn(e)) return;
        this.onCardDrop(e);
        this.host.nativeElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // ── Paste: files only (never text), into the tray of the editor that has focus ──
    /** Set when files are pasted on a profile that still uses the base media. */
    pasteNote = signal('');
    private pasteTimer?: ReturnType<typeof setTimeout>;

    /**
     * post-editor's onPaste prevents the default (text goes through its own insert) without stopping
     * propagation, so the paste reaches the document. Exactly one tray handles it: the base one (visible)
     * for a paste outside any customization card, else the tray of the card the paste came from.
     */
    @HostListener('document:paste', ['$event'])
    onPaste(e: ClipboardEvent): void {
        // Text with files (a copy from Excel or Word ships a picture of the cells too): the editor takes the text, no upload.
        if (e.clipboardData?.getData('text/plain').trim()) return;
        const files = Array.from(e.clipboardData?.files ?? []);
        const from = e.target as Element | null;
        if (!files.length || !from?.closest?.('app-compose-panel')) return;
        const card = from.closest('app-customization-card');
        const mine = this.target() === null
            ? card === null && this.host.nativeElement.offsetParent !== null
            : card !== null && card === this.host.nativeElement.closest('app-customization-card');
        if (!mine) return;
        if (this.inherited()) {
            this.pasteNote.set('Customize media to add files to this profile');
            clearTimeout(this.pasteTimer);
            this.pasteTimer = setTimeout(() => this.pasteNote.set(''), 6000);
            return;
        }
        this.addFiles(files);
    }

    // ── Upload ──────────────────────────────────────────────────────────────
    /** Prod upload checks (type, size), then real metadata, then a simulated progress. */
    async addFiles(files: File[]): Promise<void> {
        if (!files.length || this.inherited()) return;
        this.expanded.set(true);
        const errors: string[] = [];
        const extOf = (f: File) => f.name.split('.').pop()?.toLowerCase() ?? f.type;
        const supported = (f: File) => f.type.startsWith('image/') || f.type.startsWith('video/');
        const cap = (f: File) => (f.type.startsWith('video/') ? UPLOAD_MAX_BYTES.video : f.type === 'image/gif' ? UPLOAD_MAX_BYTES.gif : UPLOAD_MAX_BYTES.image);
        const mb = (b: number) => Math.round(b / MB);

        const refused = files.filter(f => !supported(f));
        if (refused.length === 1) errors.push(`Upload unsuccessful. This file type is not supported (${extOf(refused[0])})`);
        if (refused.length > 1) errors.push(`Upload unsuccessful. These files type are not supported (${[...new Set(refused.map(extOf))].join(', ')})`);
        const tooLarge = files.filter(f => supported(f) && f.size > cap(f));
        if (tooLarge.length === 1) errors.push(`The file you uploaded is too large (${mb(tooLarge[0].size)}MB). Maximum size: ${mb(cap(tooLarge[0]))}MB`);
        if (tooLarge.length > 1) errors.push(`${tooLarge.length} files you uploaded are too large. Maximum size: ${mb(cap(tooLarge[0]))}MB`);

        const accepted = files.filter(f => supported(f) && f.size <= cap(f));
        // Refusals stay until closed or until the next add that succeeds.
        if (errors.length || accepted.length) this.errors.set(errors);
        const target = this.target();
        for (const file of accepted) {
            try {
                const item = await readMedia(file);
                this.state.addMedia(target, [item]);
                this.simulateUpload(target, item);
            } catch {
                this.errors.update(list => [...list, 'An error has occurred during the upload']);
            }
        }
    }

    // ponytail: fake progress (~1-2.5 s by size); a real upload would report XHR progress here.
    private simulateUpload(target: string | null, item: MediaItem): void {
        const total = 900 + Math.min(((item.sizeBytes ?? 0) / MB) * 60, 1600);
        const started = Date.now();
        const timer = setInterval(() => {
            const progress = Math.min(100, Math.round(((Date.now() - started) / total) * 100));
            this.state.updateMedia(target, item.id, { upload: progress < 100 ? { progress } : undefined });
            if (progress >= 100) {
                clearInterval(timer);
                this.timers.delete(timer);
            }
        }, 100);
        this.timers.add(timer);
    }

    private openLibrary(): void {
        const target = this.target();
        ModalComponent.openDialog(this.dialog, {}, MediaLibraryModalComponent)
            .afterClosed().subscribe(assets => {
                if (assets?.length) {
                    this.errors.set([]);
                    this.state.addMedia(target, assets.map(a => ({ ...a, id: ++nextId })));
                }
            });
    }
}

/** Reads real dimensions (and duration for a video) from a local file. */
function readMedia(file: File): Promise<MediaItem> {
    const url = URL.createObjectURL(file);
    const base = { id: ++nextId, url, name: file.name, mime: file.type, sizeBytes: file.size, upload: { progress: 0 } };
    return new Promise((resolve, reject) => {
        if (file.type.startsWith('video/')) {
            const v = document.createElement('video');
            v.preload = 'metadata';
            v.onloadedmetadata = () => resolve({ ...base, type: 'video', width: v.videoWidth, height: v.videoHeight, durationSec: Number.isFinite(v.duration) ? v.duration : undefined });
            v.onerror = reject;
            v.src = url;
        } else {
            const img = new Image();
            img.onload = () => resolve({ ...base, type: 'image', width: img.naturalWidth, height: img.naturalHeight });
            img.onerror = reject;
            img.src = url;
        }
    });
}
