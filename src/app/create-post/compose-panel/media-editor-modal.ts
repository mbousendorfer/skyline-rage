// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MediaItem } from '../compose-state';
import { cropSize, cropStyle, formatRatio, MediaCrop } from '../media-rules';
import { Network, NETWORK_RULES } from '../network-rules';

export interface MediaEditorData {
    item: MediaItem;
    networks: Network[];
}
/** The new crop; undefined = back to the original frame. */
export type MediaEditorResult = { crop: MediaCrop | undefined };

export interface Preset { label: string; ratio: number; text: string }
// Prod cropper presets (publishing-image-cropper), labels from cropper.modal.*.
export const PRESETS: Record<Network, Preset[]> = {
    facebook: [{ label: 'Post', ratio: 1.91, text: '1.91:1' }, { label: 'Highlighted', ratio: 1.67, text: '1.67:1' }, { label: 'Carousel', ratio: 1, text: '1:1' }],
    instagram: [
        { label: 'Landscape', ratio: 1.91, text: '1.91:1' }, { label: 'Portrait', ratio: 4 / 5, text: '4:5' }, { label: 'Standard', ratio: 3 / 4, text: '3:4' },
        { label: 'Story', ratio: 9 / 16, text: '9:16' }, { label: 'Square', ratio: 1, text: '1:1' },
    ],
    twitter: [{ label: 'Post', ratio: 2, text: '2:1' }],
    linkedin: [{ label: 'Post', ratio: 1.91, text: '1.91:1' }],
};
const RATIO_RULES: Partial<Record<Network, string>> = {
    instagram: 'Instagram accepts 9:16 to 1.91:1 and recommends 4:5 or 3:4.',
};
const STAGE = { width: 440, height: 340 };
const NO_CROP: MediaCrop = { ratio: null, x: 50, y: 50, zoom: 1 };

/**
 * Fine crop of one image (v2): stage + zoom + presets. Alt text and the filmstrip moved to the media tray's
 * panel; the common "4:5" case is a preset button there, so this modal only opens for panning and zooming.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-editor-modal',
    imports: [ModalComponent, ButtonComponent],
    template: `
        <ng-template #headerTemplate>
            <div class="ed-head">
                <h2 class="ed-title">Edit image</h2>
                <p class="ed-subtitle">Crop, resize, or select a social media ratio for your image.</p>
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            <div class="ed-body">
                <div class="ed-left">
                    <div class="ed-stage">
                        <div class="ed-frame pannable" tabindex="0" [style.width.px]="frame().width" [style.height.px]="frame().height"
                             aria-label="Crop area. Drag or use the arrow keys to move the image."
                             (pointerdown)="startPan($event)" (pointermove)="pan($event)" (pointerup)="endPan()" (pointercancel)="endPan()"
                             (keydown)="panKey($event)">
                            <img [src]="data.item.url" [alt]="data.item.alt ?? ''" draggable="false" [style]="imgStyle()" />
                        </div>
                    </div>
                    <div class="ed-toolbar">
                        <label class="ed-zoom">
                            <span class="ed-label">Zoom</span>
                            <input type="range" min="1" max="3" step="0.01" [value]="crop().zoom" (input)="setZoom($any($event.target).valueAsNumber)" />
                        </label>
                        <span class="ed-hint">Output size: {{ output().width }} × {{ output().height }} px</span>
                    </div>
                </div>

                <div class="ed-right">
                    <button type="button" class="preset" [class.active]="crop().ratio == null" (click)="setRatio(null)">
                        <span class="preset-shape" [style.width.px]="shape(naturalRatio()).w" [style.height.px]="shape(naturalRatio()).h"></span>
                        <span class="preset-label">Original</span>
                        <span class="preset-ratio">{{ formatRatio(naturalRatio()) }}</span>
                    </button>
                    @for (g of presetGroups(); track g.network) {
                        <h3 class="preset-group">{{ g.label }}</h3>
                        <div class="preset-grid">
                            @for (p of g.presets; track p.label) {
                                <button type="button" class="preset" [class.active]="isRatio(p.ratio)" (click)="setRatio(p.ratio)">
                                    <span class="preset-shape" [style.width.px]="shape(p.ratio).w" [style.height.px]="shape(p.ratio).h"></span>
                                    <span class="preset-label">{{ p.label }}</span>
                                    <span class="preset-ratio">{{ p.text }}</span>
                                </button>
                            }
                        </div>
                        @if (rule(g.network); as r) { <p class="ed-hint">{{ r }}</p> }
                    }
                </div>
            </div>
        </ng-template>

        <ng-template #footerTemplate>
            <div class="ed-footer">
                <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="dialogRef.close()">Cancel</ap-button>
                <!-- Blue: a routine confirm (orange is for AI / spotlight actions). -->
                <ap-button [config]="{ style: 'primary', color: 'blue' }" (click)="save()">Save</ap-button>
            </div>
        </ng-template>

        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        .ed-title {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
        }
        .ed-subtitle { margin: var(--ref-spacing-xxxs) 0 0; color: var(--sys-text-color-light); font-size: var(--sys-text-style-body-size); }
        .ed-body { display: flex; gap: var(--ref-spacing-md); }
        .ed-left { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .ed-stage {
            display: flex; align-items: center; justify-content: center;
            width: 440px; height: 340px; border-radius: var(--sys-border-radius-md);
            background: var(--ref-color-grey-10);
        }
        .ed-frame {
            position: relative; overflow: hidden; touch-action: none;
            outline: 2px solid var(--ref-color-white);
            img { width: 100%; height: 100%; object-fit: cover; display: block; user-select: none; pointer-events: none; }
            &.pannable { cursor: grab; }
            &.pannable:active { cursor: grabbing; }
            &:focus-visible { outline-color: var(--ref-color-electric-blue-100); }
        }
        .ed-right { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); width: 300px; }
        .preset-group {
            margin: var(--ref-spacing-xxs) 0 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-body-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-line-height);
        }
        .preset-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--ref-spacing-xxs); }
        .preset {
            display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-xxxs);
            padding: var(--ref-spacing-xxs); cursor: pointer; background: var(--ref-color-white);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md);
            color: var(--sys-text-color-default); font: inherit;
            &:hover:not(:disabled), &.active { border-color: var(--ref-color-electric-blue-100); }
            &.active { background: var(--ref-color-electric-blue-10); }
        }
        .preset-shape { display: block; border: 1px solid var(--ref-color-grey-60); border-radius: var(--sys-border-radius-sm); }
        .preset-label { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); }
        .preset-ratio, .ed-hint {
            color: var(--sys-text-color-light);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        .ed-hint { margin: 0; }
        .ed-label { color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-size); font-weight: var(--sys-text-style-body-bold-weight); }
        .ed-toolbar { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm); }
        .ed-zoom {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs);
            input { width: 160px; accent-color: var(--ref-color-electric-blue-100); }
        }
        .ed-footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
    `],
})
export class MediaEditorModalComponent {
    dialogRef = inject<MatDialogRef<MediaEditorModalComponent, MediaEditorResult>>(MatDialogRef);
    data = inject<MediaEditorData>(MAT_DIALOG_DATA);
    readonly formatRatio = formatRatio;

    /** Working copy; Save writes it, Cancel drops it. */
    crop = signal<MediaCrop>({ ...NO_CROP, ...this.data.item.crop });

    naturalRatio = computed(() => this.data.item.width / this.data.item.height);
    ratio = computed(() => this.crop().ratio ?? this.naturalRatio());
    frame = computed(() => {
        const r = this.ratio();
        const width = Math.min(STAGE.width, STAGE.height * r);
        return { width: Math.round(width), height: Math.round(width / r) };
    });
    imgStyle = computed(() => cropStyle(this.crop()));
    output = computed(() => cropSize(this.data.item.width, this.data.item.height, this.crop()));
    presetGroups = computed(() => this.data.networks.map(n => ({ network: n, label: NETWORK_RULES[n].label, presets: PRESETS[n] })));

    rule = (n: Network) => RATIO_RULES[n];
    isRatio = (r: number) => this.crop().ratio != null && Math.abs(this.crop().ratio! - r) < 0.01;
    /** Preset illustration: the ratio drawn in a 36px box. */
    shape(r: number): { w: number; h: number } {
        return r >= 1 ? { w: 36, h: Math.round(36 / r) } : { w: Math.round(36 * r), h: 36 };
    }

    private patchCrop(p: Partial<MediaCrop>): void {
        this.crop.update(c => ({ ...c, ...p }));
    }
    setRatio(ratio: number | null): void { this.patchCrop({ ratio, x: 50, y: 50 }); }
    setZoom(zoom: number): void { this.patchCrop({ zoom }); }

    // Pan: dragging the image right shows more of its left side, so the focal point moves left.
    private panFrom: { x: number; y: number; cx: number; cy: number } | null = null;
    startPan(e: PointerEvent): void {
        const c = this.crop();
        this.panFrom = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    pan(e: PointerEvent): void {
        if (!this.panFrom) return;
        const f = this.frame();
        // ponytail: linear %-per-px approximation, exact mapping needs the rendered overflow size.
        this.moveTo(this.panFrom.cx - ((e.clientX - this.panFrom.x) / f.width) * 100, this.panFrom.cy - ((e.clientY - this.panFrom.y) / f.height) * 100);
    }
    endPan(): void { this.panFrom = null; }
    panKey(e: KeyboardEvent): void {
        const d: Record<string, [number, number]> = { ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] };
        if (!d[e.key]) return;
        e.preventDefault();
        const c = this.crop();
        this.moveTo(c.x + d[e.key][0], c.y + d[e.key][1]);
    }
    private moveTo(x: number, y: number): void {
        const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
        this.patchCrop({ x: clamp(x), y: clamp(y) });
    }

    save(): void {
        const c = this.crop();
        const untouched = c.ratio == null && c.zoom === 1 && c.x === 50 && c.y === 50;
        this.dialogRef.close({ crop: untouched ? undefined : c });
    }
}
