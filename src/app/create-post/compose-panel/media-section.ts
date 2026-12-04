// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { LoaderComponent } from '@agorapulse/ui-animations';
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, HostListener, inject, input, signal, viewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ComposeStateService, MediaItem } from '../compose-state';
import { formatDuration, mediaLimitHint, UPLOAD_MAX_BYTES } from '../media-rules';
import { MediaLibraryModalComponent } from './media-library-modal';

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
    imports: [ActionDropdownComponent, ActionDropdownTriggerDirective, ButtonComponent, IconButtonComponent, InfoboxComponent, LoaderComponent, SymbolComponent, TooltipDirective],
    template: `
        <input #fileInput type="file" accept="image/*,video/*" multiple hidden (change)="onFilesSelected($event)">
        <div class="ap-accordion" [class.collapsed]="!expanded()" [class.drag-over]="dragActive()"
             (dragover)="onCardDragOver($event)" (drop)="onCardDrop($event)">
            <button type="button" class="ap-accordion-header" [attr.aria-expanded]="expanded()" (click)="expanded.set(!expanded())">
                <ap-symbol symbolId="multiple-images" size="sm" color="basic-grey"></ap-symbol>
                <h4 class="ap-accordion-title">
                    Media
                    @if (!expanded() && list().length > 0) {
                        <span class="section-count">({{ list().length }})</span>
                    }
                </h4>
                <ap-symbol class="ap-accordion-toggle" symbolId="chevron-up" size="xs" color="basic-grey"></ap-symbol>
            </button>
            @if (expanded()) {
                <div class="ap-accordion-content media-body">
                    @for (e of errors(); track e) {
                        <ap-infobox type="error" [closable]="true" (closed)="dismissError(e)">{{ e }}</ap-infobox>
                    }

                    @if (list().length === 0) {
                        <div class="drop-zone">
                            <span>Drag &amp; drop files anywhere</span>
                            <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="chevron-up" symbolPosition="right" [apActionDropdownTrigger]="uploadMenu">Browse files</ap-button>
                        </div>
                        @if (limitHint()) {
                            <p class="media-meta">{{ limitHint() }}</p>
                        }
                    } @else {
                        <div class="media-list">
                            <span [apTooltip]="uploading() ? waitUpload : ''" apTooltipPosition="top">
                                <button type="button" class="add-tile" aria-label="Add media" [disabled]="uploading()" [apActionDropdownTrigger]="uploadMenu">
                                    <ap-symbol symbolId="plus" size="sm" color="basic-grey"></ap-symbol>
                                </button>
                            </span>
                            @for (item of list(); track item.id) {
                                <div class="media-thumb" [class.uploading]="item.upload">
                                    @if (item.type === 'video') {
                                        <video [src]="item.url" muted preload="metadata" [attr.aria-label]="item.name ?? 'Video ' + ($index + 1)"></video>
                                        @if (!item.upload) {
                                            <span class="play-badge" aria-hidden="true"><ap-symbol symbolId="play-fill" size="xs" color="white"></ap-symbol></span>
                                            @if (item.durationSec !== undefined) {
                                                <span class="duration">{{ duration(item.durationSec) }}</span>
                                            }
                                        }
                                    } @else {
                                        <img [src]="item.url" [alt]="item.alt || item.name || 'Image ' + ($index + 1)" />
                                    }
                                    @if (item.upload; as up) {
                                        <div class="upload-state" role="status">
                                            <ap-loader [diameter]="16" color="blue"></ap-loader>
                                            <span class="progress">{{ up.progress }}%</span>
                                        </div>
                                    } @else {
                                        <div class="media-overlay">
                                            <ap-icon-button class="media-overlay-btn" type="flat" symbolId="more" ariaLabel="Media options" [apActionDropdownTrigger]="mediaMenu"></ap-icon-button>
                                            <ap-action-dropdown #mediaMenu [items]="item.type === 'video' ? videoMenuItems : imageMenuItems" (itemClick)="onMediaMenu(item, $event)"></ap-action-dropdown>
                                            <ap-icon-button class="media-overlay-btn" type="flat" symbolId="trash" [ariaLabel]="item.type === 'video' ? 'Delete video' : 'Delete image'" (onClick)="state.removeMedia(target(), item.id)"></ap-icon-button>
                                        </div>
                                    }
                                </div>
                            }
                        </div>
                        <p class="media-meta">{{ summary() }}@if (limitHint()) { · {{ limitHint() }}}</p>
                    }
                    <ap-action-dropdown #uploadMenu [items]="uploadMenuItems()" (itemClick)="onUploadMenu($event)"></ap-action-dropdown>

                    @if (dragActive()) {
                        <div class="drop-overlay" aria-hidden="true">
                            <ap-symbol symbolId="upload" size="md" color="basic-grey"></ap-symbol>
                            <span>Drag and drop files to upload</span>
                        </div>
                    }
                </div>
            }
        </div>
    `,
    styles: [`
        :host { display: block; }
        /* D5: every border grey-20 (the DS accordion ships grey-10). */
        .ap-accordion { position: relative; border-color: var(--ref-color-grey-20); transition: border-color 0.15s; }
        .ap-accordion.drag-over { border: 1px dashed var(--ref-color-electric-blue-100); }
        button.ap-accordion-header {
            width: 100%; text-align: left; cursor: pointer;
            border: none; border-bottom: 1px solid var(--ref-color-grey-20); font-family: var(--ref-font-family);
            background: var(--ref-color-white); padding: var(--ref-spacing-sm);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: -2px; }
        }
        .ap-accordion.collapsed button.ap-accordion-header { border-bottom: none; }
        .ap-accordion-header .ap-accordion-title { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .section-count { font-size: var(--sys-text-style-caption-size); font-weight: var(--sys-text-style-caption-weight); color: var(--sys-text-color-light); }

        .media-body { position: relative; }
        .drop-zone {
            display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-md);
            padding: var(--ref-spacing-md); border: 1px dashed var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
            font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default);
        }
        .media-meta { margin: 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }

        /* Prod: a 102px dashed "+" tile, then 102px thumbnails 8px apart. */
        .media-list { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); }
        .add-tile {
            width: 102px; height: 102px; display: flex; align-items: center; justify-content: center; cursor: pointer;
            background: var(--ref-color-white); border: 1.5px dashed var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
            &:hover:not(:disabled) { border-color: var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: 2px; }
            &:disabled { cursor: default; opacity: 0.5; }
        }
        .media-thumb {
            position: relative; width: 102px; height: 102px; border-radius: var(--sys-border-radius-md); overflow: hidden;
            background: var(--ref-color-grey-05);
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
    private fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
    private timers = new Set<ReturnType<typeof setInterval>>();

    /** null = the base post; else the customized profile whose media this card edits. */
    profileId = input<string | null>(null);
    target = computed(() => this.profileId());

    expanded = signal(true);
    dragActive = signal(false);
    private dragTimer?: ReturnType<typeof setTimeout>;
    errors = signal<string[]>([]);
    readonly waitUpload = WAIT_UPLOAD;

    list = computed(() => this.state.mediaOf(this.target()));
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
    readonly imageMenuItems: ActionDropdownItem[] = [
        { name: 'delete', label: 'Delete image', startSymbolId: 'trash', redModeEnabled: true },
    ];
    readonly videoMenuItems: ActionDropdownItem[] = [
        { name: 'delete', label: 'Delete video', startSymbolId: 'trash', redModeEnabled: true },
    ];

    constructor() {
        inject(DestroyRef).onDestroy(() => this.timers.forEach(clearInterval));
    }

    duration = formatDuration;

    onUploadMenu(item: ActionDropdownItem): void {
        if (item.name === 'computer') this.fileInput().nativeElement.click();
        if (item.name === 'library') this.openLibrary();
    }

    onMediaMenu(media: MediaItem, item: ActionDropdownItem): void {
        if (item.name === 'delete') this.state.removeMedia(this.target(), media.id);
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
    private inColumn = (e: DragEvent) => this.target() === null && !!(e.target as Element | null)?.closest?.('app-compose-panel');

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
        this.markDragging();
    }

    onCardDrop(e: DragEvent): void {
        if (!this.hasFiles(e)) return;
        e.preventDefault();
        this.dragActive.set(false);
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
        if (!files.length) return;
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
