import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { ComposeStateService } from '../compose-state';

/** Base media: upload sources, drag and drop, replace and remove. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-section',
    imports: [ButtonComponent, ActionDropdownComponent, ActionDropdownTriggerDirective, IconButtonComponent, SymbolComponent],
    template: `
        <input #fileInput type="file" accept="image/*,video/*" multiple hidden (change)="onFilesSelected($event)">
        <input #replaceInput type="file" accept="image/*,video/*" hidden (change)="onReplaceSelected($event)">
        <div class="ap-accordion" [class.collapsed]="!expanded()">
            <button type="button" class="ap-accordion-header" [attr.aria-expanded]="expanded()" (click)="expanded.set(!expanded())">
                <ap-symbol symbolId="image" size="sm" color="basic-grey"></ap-symbol>
                <h4 class="ap-accordion-title">
                    Media
                    @if (!expanded() && state.mediaItems().length > 0) {
                        <span class="section-count">({{ state.mediaItems().length }})</span>
                    }
                </h4>
                <ap-symbol class="ap-accordion-toggle" symbolId="chevron-up" size="xs" color="basic-grey"></ap-symbol>
            </button>
            @if (expanded()) {
                <div class="ap-accordion-content media-drop-zone"
                     [class.drag-over]="isDraggingOver()"
                     (dragover)="onDragOver($event)"
                     (dragleave)="isDraggingOver.set(false)"
                     (drop)="onDrop($event)">
                    @if (isDraggingOver()) {
                        <div class="drop-overlay">
                            <ap-symbol symbolId="upload" size="md" color="basic-grey"></ap-symbol>
                            <span>Drop files here</span>
                        </div>
                    }
                    @if (state.mediaItems().length > 0) {
                        <div class="media-grid">
                            @for (item of state.mediaItems(); track item.id) {
                                <div class="media-thumb">
                                    <img [src]="item.url" [alt]="'Media ' + ($index + 1)" />
                                    <div class="media-overlay">
                                        <ap-icon-button class="media-overlay-btn" [apActionDropdownTrigger]="mediaMenu" type="flat" symbolId="more" ariaLabel="Media options"></ap-icon-button>
                                        <ap-action-dropdown #mediaMenu [items]="mediaMenuItems" (itemClick)="onMediaMenuAction(item.id, $event)"></ap-action-dropdown>
                                        <ap-icon-button class="media-overlay-btn" type="flat" symbolId="trash" ariaLabel="Remove media" (onClick)="state.removeMediaItem(item.id)"></ap-icon-button>
                                    </div>
                                </div>
                            }
                        </div>
                    }
                    <div class="drop-hint">
                        <span>Drag &amp; drop files anywhere</span>
                        <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="chevron-up" symbolPosition="right" [apActionDropdownTrigger]="uploadMenu">Browse files</ap-button>
                        <ap-action-dropdown #uploadMenu [items]="uploadMenuItems" (itemClick)="onUploadMenuAction($event)"></ap-action-dropdown>
                    </div>
                </div>
            }
        </div>
    `,
    styles: [`
        :host { display: block; }
        /* D5: every border grey-20 (the DS accordion ships grey-10). */
        .ap-accordion { border-color: var(--ref-color-grey-20); }
        /* The DS header is a <button> here so it is reachable and announces state. */
        button.ap-accordion-header {
            width: 100%; text-align: left; cursor: pointer;
            border: none; border-bottom: 1px solid var(--ref-color-grey-20); font-family: var(--ref-font-family);
            /* Prod: white 50px header, 16px padding, divider under it. */
            background: var(--ref-color-white); padding: var(--ref-spacing-sm);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: -2px; }
        }
        .ap-accordion.collapsed button.ap-accordion-header { border-bottom: none; }
        .ap-accordion-header .ap-accordion-title { margin: 0; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .section-count { font-size: var(--sys-text-style-caption-size); font-weight: var(--sys-text-style-caption-weight); color: var(--sys-text-color-light); }
        .media-grid { display: flex; gap: var(--ref-spacing-xxs); flex-wrap: wrap; }
        .drop-hint {
            display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-xs);
            /* Prod: 24px inside a dashed 8px-radius zone; text then button 28px apart. */
            gap: var(--ref-spacing-md);
            padding: var(--ref-spacing-md); border: 1px dashed var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
            font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default);
        }
        .media-thumb {
            position: relative; width: 96px; height: 96px; border-radius: var(--sys-border-radius-md); overflow: hidden;
            img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .media-overlay {
                position: absolute; top: 0; right: 0; display: flex; gap: var(--ref-spacing-xxxs);
                padding: var(--ref-spacing-xxxs);
                border-bottom-left-radius: var(--sys-border-radius-md);
                background: var(--ref-color-white);
                opacity: 0; transition: opacity 0.15s;
            }
            &:hover .media-overlay, &:focus-within .media-overlay { opacity: 1; }
            @media (hover: none), (max-width: 1024px) {
                .media-overlay { opacity: 1; }
            }
        }
        /* Doubles as .ap-accordion-content, so the DS owns padding + gap. */
        .media-drop-zone {
            position: relative;
            transition: background 0.15s, border-color 0.15s;
            &.drag-over {
                background: var(--ref-color-electric-blue-05);
                outline: 2px dashed var(--ref-color-electric-blue-60);
            }
        }
        .drop-overlay {
            position: absolute; inset: 0; z-index: 10;
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            gap: var(--ref-spacing-xxs); background: var(--ref-color-electric-blue-05);
            border-radius: var(--sys-border-radius-lg); pointer-events: none;
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--ref-color-electric-blue-100);
        }
    `],
})
export class MediaSectionComponent {
    state = inject(ComposeStateService);
    private fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
    private replaceInput = viewChild.required<ElementRef<HTMLInputElement>>('replaceInput');

    expanded = signal(true);
    isDraggingOver = signal(false);
    private replaceTargetId: number | null = null;

    readonly uploadMenuItems: ActionDropdownItem[] = [
        { name: 'computer', label: 'From computer', startSymbolId: 'image' },
        { name: 'library', label: 'From Library', startSymbolId: 'folder', disabled: true },
        { name: 'gdrive', label: 'Google Drive', startSymbolId: 'image', badgeLabel: 'Connect', disabled: true },
        { name: 'canva', label: 'Design with Canva', startSymbolId: 'pen', badgeLabel: 'Connect', disabled: true },
    ];
    readonly mediaMenuItems: ActionDropdownItem[] = [
        { name: 'replace', label: 'Replace', startSymbolId: 'refresh' },
        { name: 'remove', label: 'Remove', startSymbolId: 'trash', redModeEnabled: true },
    ];

    onUploadMenuAction(item: ActionDropdownItem): void {
        // Library, Google Drive and Canva are disabled until the media lot.
        if (item.name === 'computer') this.fileInput().nativeElement.click();
    }

    onMediaMenuAction(id: number, item: ActionDropdownItem): void {
        if (item.name === 'replace') {
            this.replaceTargetId = id;
            this.replaceInput().nativeElement.click();
        } else if (item.name === 'remove') {
            this.state.removeMediaItem(id);
        }
    }

    onFilesSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        Array.from(input.files ?? []).forEach(f => this.processFile(f));
        input.value = '';
        this.expanded.set(true);
    }

    onReplaceSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file || this.replaceTargetId === null) return;
        this.state.removeMediaItem(this.replaceTargetId);
        this.processFile(file);
        this.replaceTargetId = null;
        input.value = '';
    }

    onDragOver(event: DragEvent): void {
        event.preventDefault();
        this.isDraggingOver.set(true);
    }

    onDrop(event: DragEvent): void {
        event.preventDefault();
        this.isDraggingOver.set(false);
        Array.from(event.dataTransfer?.files ?? [])
            .filter(f => f.type.startsWith('image/') || f.type.startsWith('video/'))
            .forEach(f => this.processFile(f));
        this.expanded.set(true);
    }

    private processFile(file: File): void {
        const url = URL.createObjectURL(file);
        if (file.type.startsWith('video')) {
            this.state.addMediaItem({ id: Date.now(), url, type: 'video', width: 1920, height: 1080 });
            return;
        }
        const img = new Image();
        img.onload = () => this.state.addMediaItem({ id: Date.now(), url, type: 'image', width: img.naturalWidth, height: img.naturalHeight });
        img.src = url;
    }
}
