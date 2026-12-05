// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { LoaderComponent } from '@agorapulse/ui-animations';
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, DestroyRef, ElementRef, HostListener, inject, input, signal, viewChild } from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDragPlaceholder, CdkDropList } from '@angular/cdk/drag-drop';
import { MatDialog } from '@angular/material/dialog';
import { NETWORK_RULES } from '../network-rules';
import { ComposeStateService, MediaItem } from '../compose-state';
import { cropStyle, formatDuration, mediaLimitHint, UPLOAD_MAX_BYTES } from '../media-rules';
import { ComposerCardComponent } from './composer-card';
import { SeverityIconComponent } from '../severity-icon';
import { MediaLibraryModalComponent } from './media-library-modal';
import { MediaEditorData, MediaEditorModalComponent, MediaEditorResult, MediaEditorTab } from './media-editor-modal';

const MB = 1024 * 1024;
let nextId = Date.now();

const NOT_IN_PROTO = 'Not available in this prototype';
const WAIT_UPLOAD = 'Please wait for the end of the upload';

/**
 * The Media card (MEDIA.md §3.1). One component for the base (`profileId` null) and for a
 * customized profile. Writes to the store; uploads are simulated (no server), metadata is real.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-section',
    imports: [ComposerCardComponent, SeverityIconComponent, CdkDrag, CdkDragPlaceholder, CdkDropList, ActionDropdownComponent, ActionDropdownTriggerDirective, ButtonComponent, IconButtonComponent, InfoboxComponent, LoaderComponent, SymbolComponent, TooltipDirective],
    template: `
        <input #fileInput type="file" accept="image/*,video/*" multiple hidden (change)="onFilesSelected($event)">
        @if (inherited()) {
            <!-- A customized profile that uses the base media: one row, read-only (Matthieu: condense the group). -->
            @let pid = profileId()!;
            <div class="inherited-row">
                <ap-symbol symbolId="multiple-images" size="sm" color="basic-grey"></ap-symbol>
                <span class="inherited-title">Media</span>
                <span class="media-meta">Same as base post</span>
                @if (list().length) {
                    <div class="mini-thumbs" role="list" [attr.aria-label]="summary()">
                        @for (item of list().slice(0, 4); track item.id) {
                            <span class="mini-thumb" role="listitem" [apTooltip]="item.name ?? ''" apTooltipPosition="top">
                                @if (item.type === 'video') {
                                    <video [src]="item.url" [muted]="true" preload="metadata" [attr.aria-label]="item.name ?? 'Video ' + ($index + 1)"></video>
                                } @else {
                                    <img [src]="item.url" [alt]="item.alt ?? ''" [style]="cropStyle(item.crop)" />
                                }
                            </span>
                        }
                        @if (list().length > 4) { <span class="media-meta">+{{ list().length - 4 }}</span> }
                    </div>
                    @if (firstIssue(); as issue) {
                        <span [apTooltip]="issue.text" apTooltipPosition="top" [attr.aria-label]="issue.text"><app-severity-icon [type]="issue.type"></app-severity-icon></span>
                    }
                }
                <span class="push" [apTooltip]="list().length ? '' : noBaseMedia" apTooltipPosition="top">
                    <ap-button [config]="{ style: 'stroked', color: 'grey' }" [disabled]="!list().length" (click)="state.customizeMedia(pid)">Customize media</ap-button>
                </span>
            </div>
        } @else {
        <div (dragover)="onCardDragOver($event)" (drop)="onCardDrop($event)">
        <app-composer-card cardTitle="Media" symbolId="multiple-images" [meta]="list().length ? '(' + list().length + ')' : ''"
            [highlight]="dragActive()" [(expanded)]="expanded">
                <div class="ap-accordion-content media-body">
                    <!-- A customized profile shows the base media read-only until "Customize media" (Q3). -->
                    @if (profileId(); as pid) {
                        <div class="source-row">
                            @if (inherited()) {
                                <span class="media-meta">Same as base post</span>
                                <span [apTooltip]="list().length ? '' : noBaseMedia" apTooltipPosition="top">
                                    <ap-button [config]="{ style: 'stroked', color: 'grey' }" [disabled]="!list().length" (click)="state.customizeMedia(pid)">Customize media</ap-button>
                                </span>
                            } @else {
                                <span class="media-meta">Customized for this profile</span>
                                <ap-button [config]="{ style: 'ghost', color: 'blue' }" (click)="state.useBaseMedia(pid)">Use base media</ap-button>
                            }
                        </div>
                    }
                    @for (e of errors(); track e) {
                        <ap-infobox type="error" [closable]="true" (closed)="dismissError(e)">{{ e }}</ap-infobox>
                    }

                    @if (list().length === 0 && !inherited()) {
                        <div class="drop-zone">
                            <span>Drag &amp; drop files anywhere</span>
                            <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="chevron-up" symbolPosition="right" [apActionDropdownTrigger]="uploadMenu">Browse files</ap-button>
                        </div>
                        @if (limitHint()) {
                            <p class="media-meta">{{ limitHint() }}</p>
                        }
                    } @else if (list().length > 0) {
                        <div class="media-list">
                            @if (!inherited()) {
                            <span [apTooltip]="uploading() ? waitUpload : ''" apTooltipPosition="top">
                                <button type="button" class="add-tile" aria-label="Add media" [disabled]="uploading()" [apActionDropdownTrigger]="uploadMenu">
                                    <ap-symbol symbolId="plus" size="sm" color="basic-grey"></ap-symbol>
                                </button>
                            </span>
                            }
                            <div class="thumbs" role="list" [attr.aria-label]="'Media, in publishing order'"
                                 cdkDropList cdkDropListOrientation="mixed" [cdkDropListDisabled]="uploading() || inherited()"
                                 (cdkDropListDropped)="onDropped($event)">
                            @for (item of list(); track item.id) {
                                @let issue = issuesByMedia().get(item.id);
                                <div class="media-thumb" role="listitem" tabindex="0" cdkDrag [class.readonly]="inherited()"
                                     [attr.data-media-id]="item.id"
                                     [attr.aria-label]="thumbLabel(item, $index) + (issue ? '. ' + issue.text : '')"
                                     [attr.aria-describedby]="inherited() ? null : helpId()"
                                     [class.uploading]="item.upload" [class.grabbed]="grabbed() === item.id"
                                     (keydown)="onThumbKey($event, item, $index)" (blur)="onThumbBlur(item)">
                                    <div class="drag-placeholder" *cdkDragPlaceholder></div>
                                    @if (item.type === 'video') {
                                        <video [src]="item.url" [muted]="true" preload="metadata" [attr.aria-label]="item.name ?? 'Video ' + ($index + 1)"></video>
                                        @if (!item.upload) {
                                            <span class="play-badge" aria-hidden="true"><ap-symbol symbolId="play-fill" size="xs" color="white"></ap-symbol></span>
                                            @if (item.durationSec !== undefined) {
                                                <span class="duration">{{ duration(item.durationSec) }}</span>
                                            }
                                        }
                                    } @else {
                                        <img [src]="item.url" [alt]="item.alt ?? ''" [style]="cropStyle(item.crop)" />
                                    }
                                    @if (issue) {
                                        @if (issue.cropFix && item.type === 'image' && !inherited()) {
                                            <button type="button" class="issue-badge fixable" [apTooltip]="issue.text + ' · Click to crop'" apTooltipPosition="top"
                                                    [attr.aria-label]="issue.text + '. Crop image'" (click)="openEditor(item, 'crop')">
                                                <app-severity-icon [type]="issue.type"></app-severity-icon>
                                            </button>
                                        } @else {
                                            <span class="issue-badge" [apTooltip]="issue.text" apTooltipPosition="top">
                                                <app-severity-icon [type]="issue.type"></app-severity-icon>
                                            </span>
                                        }
                                    }
                                    @if (item.alt) {
                                        <span class="alt-badge" [apTooltip]="'Alternative text: ' + item.alt" apTooltipPosition="bottom">ALT</span>
                                    }
                                    @if (item.upload; as up) {
                                        <div class="upload-state" role="status">
                                            <ap-loader [diameter]="16" color="blue"></ap-loader>
                                            <span class="progress">{{ up.progress }}%</span>
                                        </div>
                                    } @else if (!inherited()) {
                                        <div class="media-overlay">
                                            <ap-icon-button class="media-overlay-btn" type="flat" symbolId="more" ariaLabel="Media options" [apActionDropdownTrigger]="mediaMenu"></ap-icon-button>
                                            <ap-action-dropdown #mediaMenu [items]="item.type === 'video' ? videoMenuItems : imageMenuItems()" (itemClick)="onMediaMenu(item, $event)"></ap-action-dropdown>
                                            <ap-icon-button class="media-overlay-btn" type="flat" symbolId="trash" [ariaLabel]="item.type === 'video' ? 'Delete video' : 'Delete image'" (onClick)="state.removeMedia(target(), item.id)"></ap-icon-button>
                                        </div>
                                    }
                                </div>
                            }
                            </div>
                        </div>
                        <p class="media-meta">{{ summary() }}@if (!inherited()) { · Drag to reorder}@if (limitHint()) { · {{ limitHint() }}}</p>
                        @if (!inherited()) { <span [id]="helpId()" class="visually-hidden">Press Space to pick up, the arrow keys to move, Space to drop, Escape to cancel.</span> }
                        <span class="visually-hidden" aria-live="polite">{{ announcement() }}</span>
                    }
                    <ap-action-dropdown #uploadMenu [items]="uploadMenuItems()" (itemClick)="onUploadMenu($event)"></ap-action-dropdown>

                    @if (dragActive()) {
                        <div class="drop-overlay" aria-hidden="true">
                            <ap-symbol symbolId="upload" size="md" color="basic-grey"></ap-symbol>
                            <span>Drag and drop files to upload</span>
                        </div>
                    }
                </div>
        </app-composer-card>
        </div>
        }
    `,
    styles: [`
        :host { display: block; }
        .media-body { position: relative; }
        .inherited-row {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs); min-height: 52px;
            padding: var(--ref-spacing-xxs) var(--ref-spacing-sm);
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
        }
        .inherited-title { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .mini-thumbs { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); margin-left: var(--ref-spacing-xxs); }
        .mini-thumb { width: 32px; height: 32px; border-radius: var(--ref-border-radius-sm); overflow: hidden; flex-shrink: 0; }
        .mini-thumb img, .mini-thumb video { width: 100%; height: 100%; object-fit: cover; display: block; }
        .push { margin-left: auto; }
        .source-row { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-xs); margin-bottom: var(--ref-spacing-xs); }
        .drop-zone {
            display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-md);
            padding: var(--ref-spacing-md); border: 1px dashed var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
            font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default);
        }
        .media-meta { margin: 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }

        /* Prod: a 102px dashed "+" tile, then 102px thumbnails 8px apart. */
        .media-list { display: flex; align-items: flex-start; gap: var(--ref-spacing-xxs); }
        .thumbs { flex: 1; display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); min-height: 102px; }
        .drag-placeholder {
            width: 102px; height: 102px; border-radius: var(--sys-border-radius-md);
            border: 1.5px dashed var(--ref-color-electric-blue-100); background: var(--ref-color-electric-blue-05);
        }
        .cdk-drag-animating, .thumbs.cdk-drop-list-dragging .media-thumb:not(.cdk-drag-placeholder) { transition: transform 200ms ease; }
        .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
        .add-tile {
            width: 102px; height: 102px; display: flex; align-items: center; justify-content: center; cursor: pointer;
            background: var(--ref-color-white); border: 1.5px dashed var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
            &:hover:not(:disabled) { border-color: var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: 2px; }
            &:disabled { cursor: default; opacity: 0.5; }
        }
        .media-thumb {
            position: relative; width: 102px; height: 102px; border-radius: var(--sys-border-radius-md); overflow: hidden;
            background: var(--ref-color-grey-05); cursor: grab;
            &.readonly { cursor: default; }
            &:focus-visible, &.grabbed { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
            &.cdk-drag-preview { cursor: grabbing; }
            img, video { width: 100%; height: 100%; object-fit: cover; display: block; }
            &.uploading img, &.uploading video { filter: blur(2px); opacity: 0.5; }
            .media-overlay {
                position: absolute; top: 0; right: 0; display: flex; gap: var(--ref-spacing-xxxs);
                padding: var(--ref-spacing-xxxs); border-bottom-left-radius: var(--sys-border-radius-md);
                background: var(--ref-color-white); opacity: 0; transition: opacity 0.15s;
            }
            &:hover .media-overlay, &:focus-within .media-overlay { opacity: 1; }
            @media (hover: none), (max-width: 1024px) { .media-overlay { opacity: 1; } }
        }
        .issue-badge, .alt-badge {
            position: absolute; display: flex; align-items: center; justify-content: center;
            background: var(--ref-color-white); border-radius: var(--sys-border-radius-sm);
        }
        .issue-badge { top: var(--ref-spacing-xxxs); left: var(--ref-spacing-xxxs); border-radius: 50%; }
        button.issue-badge { border: none; padding: 0; cursor: pointer; }
        .alt-badge {
            left: var(--ref-spacing-xxxs); bottom: var(--ref-spacing-xxxs); padding: 0 var(--ref-spacing-xxxs);
            font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight);
            line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-default);
        }
        .upload-state {
            position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxs);
        }
        .progress { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--ref-color-electric-blue-100); }
        .play-badge {
            position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
            width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
            /* Prod: slate at 60% (grey-100). */
            background: color-mix(in srgb, var(--ref-color-grey-100) 60%, transparent);
        }
        .duration {
            position: absolute; right: var(--ref-spacing-xxxs); bottom: var(--ref-spacing-xxxs);
            padding: 0 var(--ref-spacing-xxxs); border-radius: var(--sys-border-radius-sm);
            background: var(--ref-color-white); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        .drop-overlay {
            position: absolute; inset: 0; z-index: 10; pointer-events: none;
            display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxs);
            background: var(--ref-color-electric-blue-05); border-radius: var(--sys-border-radius-lg);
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

    /** null = the base post; else the customized profile whose media this card edits. */
    profileId = input<string | null>(null);
    target = computed(() => this.profileId());
    helpId = computed(() => `media-reorder-help-${this.target() ?? 'base'}`);

    expanded = signal(true);
    dragActive = signal(false);
    private dragTimer?: ReturnType<typeof setTimeout>;
    errors = signal<string[]>([]);
    readonly waitUpload = WAIT_UPLOAD;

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
    summary = computed(() => {
        const videos = this.list().filter(m => m.type === 'video').length;
        const images = this.list().length - videos;
        const part = (n: number, w: string) => (n ? `${n} ${w}${n > 1 ? 's' : ''}` : '');
        return [part(images, 'image'), part(videos, 'video')].filter(Boolean).join(', ');
    });

    uploadMenuItems = computed<ActionDropdownItem[]>(() => {
        const busy = this.uploading();
        return [
            { name: 'computer', label: 'Upload from computer', startSymbolId: 'laptop', disabled: busy, itemTooltipText: busy ? WAIT_UPLOAD : undefined },
            { name: 'library', label: 'Upload from Library', startSymbolId: 'feature-library', disabled: busy, itemTooltipText: busy ? WAIT_UPLOAD : undefined },
            { name: 'gdrive', label: 'Upload from Google Drive', startSymbolId: 'google-drive-official', disabled: true, itemTooltipText: NOT_IN_PROTO },
            { name: 'canva', label: 'Import from Canva', startSymbolId: 'canva-official', disabled: true, itemTooltipText: NOT_IN_PROTO },
        ];
    });
    /** Crop presets and the alt text limit come from the selected networks: none selected, nothing to edit against. */
    imageMenuItems = computed<ActionDropdownItem[]>(() => {
        const none = this.networks().length === 0;
        const tip = none ? 'Select a social profile first' : undefined;
        return [
            { name: 'crop', label: 'Edit image', startSymbolId: 'cropper', disabled: none, itemTooltipText: tip },
            { name: 'alt', label: 'Add alternative text', startSymbolId: 'alt-text', disabled: none, itemTooltipText: tip },
            { name: 'delete', label: 'Delete image', startSymbolId: 'trash', redModeEnabled: true },
        ];
    });
    readonly videoMenuItems: ActionDropdownItem[] = [
        { name: 'delete', label: 'Delete video', startSymbolId: 'trash', redModeEnabled: true },
    ];

    constructor() {
        inject(DestroyRef).onDestroy(() => this.timers.forEach(clearInterval));
    }

    duration = formatDuration;
    cropStyle = cropStyle;

    /**
     * Rule badges (MEDIA.md §3.1): for the base, every selected profile that shows the base media;
     * for a profile, its own. One entry per media: worst severity + "Network: title" lines.
     */
    issuesByMedia = computed(() => {
        const pid = this.target();
        const profiles = pid ? [pid] : this.state.selectedProfiles().filter(p => !this.state.hasOwnMedia(p.id)).map(p => p.id);
        const acc = new Map<number, { type: 'error' | 'warning'; lines: Set<string>; cropFix: boolean }>();
        for (const id of profiles) {
            const label = NETWORK_RULES[this.state.profileNetwork(id)].label;
            for (const issue of this.state.mediaIssuesFor(id)) {
                for (const mid of issue.mediaIds) {
                    const e = acc.get(mid) ?? { type: 'warning' as const, lines: new Set<string>(), cropFix: false };
                    if (issue.type === 'error') e.type = 'error';
                    if (issue.kind.startsWith('IMAGE_') && issue.kind.includes('RATIO')) e.cropFix = true;
                    e.lines.add(`${label}: ${issue.title}`);
                    acc.set(mid, e);
                }
            }
        }
        return new Map([...acc].map(([id, e]) => [id, { type: e.type, text: [...e.lines].join(' · '), cropFix: e.cropFix }]));
    });

    /** One-row (inherited) mode: one severity icon for all thumbnails, errors first. */
    firstIssue = computed(() => {
        const all = [...this.issuesByMedia().values()];
        if (!all.length) return null;
        return { type: all.some(i => i.type === 'error') ? 'error' as const : 'warning' as const, text: [...new Set(all.map(i => i.text))].join(' · ') };
    });

    thumbLabel(item: MediaItem, index: number): string {
        const kind = item.type === 'video' ? 'Video' : 'Image';
        return `${kind} ${index + 1} of ${this.list().length}${item.name ? ', ' + item.name : ''}`;
    }

    // ── Reorder: mouse (CDK) and keyboard (Space / arrows / Escape, announced) ──
    grabbed = signal<number | null>(null);
    announcement = signal('');
    private grabOrigin = 0;

    onDropped(e: CdkDragDrop<unknown>): void {
        this.state.reorderMedia(this.target(), e.previousIndex, e.currentIndex);
    }

    onThumbKey(e: KeyboardEvent, item: MediaItem, index: number): void {
        if (e.target !== e.currentTarget || this.uploading() || this.inherited()) return;
        const total = this.list().length;
        const name = item.type === 'video' ? 'Video' : 'Image';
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
            const el = this.host.nativeElement.querySelector(`[data-media-id="${item.id}"]`);
            if (this.grabbed() === item.id && document.activeElement !== el) this.grabbed.set(null);
        });
    }

    // Render now and refocus in the same task, so a fast key burst never lands on <body>.
    private refocus(id: number): void {
        this.cdr.detectChanges();
        (this.host.nativeElement.querySelector(`[data-media-id="${id}"]`) as HTMLElement | null)?.focus();
    }

    onUploadMenu(item: ActionDropdownItem): void {
        if (this.inherited()) return;
        if (item.name === 'computer') this.fileInput().nativeElement.click();
        if (item.name === 'library') this.openLibrary();
    }

    onMediaMenu(media: MediaItem, item: ActionDropdownItem): void {
        if (this.inherited()) return;
        if (item.name === 'delete') this.state.removeMedia(this.target(), media.id);
        if (item.name === 'crop' || item.name === 'alt') this.openEditor(media, item.name);
    }

    /** Crop + alternative text for every image of this target (MEDIA.md §3.4). */
    openEditor(media: MediaItem, tab: MediaEditorTab): void {
        if (this.inherited()) return;
        const target = this.target();
        const ids = target ? [target] : this.state.selectedProfiles().map(p => p.id);
        const cropLocked = ids.some(id => this.state.profileNetwork(id) === 'instagram'
            && (this.state.optionsFor('instagram', id).userTags.length > 0 || this.state.optionsFor('instagram', id).productTags.length > 0));
        const data: MediaEditorData = { items: this.list(), startId: media.id, tab, networks: this.networks(), cropLocked };
        ModalComponent.openDialog(this.dialog, { matDialogConfig: { data } }, MediaEditorModalComponent)
            .afterClosed().subscribe((result: MediaEditorResult | undefined) =>
                result?.forEach(({ id, ...patch }) => this.state.updateMedia(target, id, patch)));
    }

    onFilesSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        this.addFiles(Array.from(input.files ?? []));
        input.value = '';
    }

    dismissError(e: string): void {
        this.errors.update(list => list.filter(x => x !== e));
    }

    // ── Drag and drop: the card always; the whole Compose column for the base (prod "anywhere") ──
    private hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    // offsetParent: the base card sits in a hidden tab while Customized posts is shown.
    private inColumn = (e: DragEvent) => this.target() === null && this.host.nativeElement.offsetParent !== null && !!(e.target as Element | null)?.closest?.('app-compose-panel');

    private markDragging(): void {
        this.dragActive.set(true);
        this.expanded.set(true);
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

    // ── Upload ──────────────────────────────────────────────────────────────
    /** Prod upload checks (type, size), then real metadata, then a simulated progress. */
    async addFiles(files: File[]): Promise<void> {
        if (!files.length || this.inherited()) return;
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
        this.errors.set(errors);
        this.expanded.set(true);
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
                if (assets?.length) this.state.addMedia(target, assets.map(a => ({ ...a, id: ++nextId })));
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
