// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MediaItem } from '../compose-state';
import { cropSize, cropStyle, formatDuration, formatRatio, formatSize, MediaCrop } from '../media-rules';
import { Network, NETWORK_RULES } from '../network-rules';

export interface MediaEditorData {
    items: MediaItem[];
    startId: number;
    networks: Network[];
    /** null: no profile selected, no limit (the field is locked). */
    altMax: number | null;
    /** Prod wording when the selected networks have different alt limits; '' otherwise. */
    altLimitNote: string;
    /** Reason the alt and the ratio are locked ('' = unlocked). */
    editLock: string;
    /** Reason the crop alone is locked (Instagram tags). */
    cropLock: string;
    /** Open with the alt field focused (the "+ALT" mark). */
    focusAlt?: boolean;
}
export type MediaEditorResult = { id: number; alt: string | undefined; crop: MediaCrop | undefined }[];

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
const STAGE = { width: 440, height: 330 };
const NO_CROP: MediaCrop = { ratio: null, x: 50, y: 50, zoom: 1 };
type Draft = { alt: string | undefined; crop: MediaCrop | undefined };

/**
 * One modal for every media of the post (v3): preview and crop on the left, alternative text and ratio on the
 * right, a filmstrip to move between media. Edits are drafts: Save writes them all, Cancel drops them.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-editor-modal',
    imports: [ModalComponent, ButtonComponent, InfoboxComponent, TooltipDirective],
    template: `
        <ng-template #headerTemplate>
            <h2 class="ed-title">Edit media</h2>
        </ng-template>

        <ng-template #mainTemplate>
            @let m = current();
            @let d = draft();
            <div class="ed-body">
                <div class="ed-left">
                    <div class="ed-stage">
                        @if (m.type === 'video') {
                            <video [src]="m.url" [muted]="true" controls preload="metadata" [attr.aria-label]="m.name ?? 'Video'"></video>
                        } @else {
                            <div class="ed-frame" [style.width.px]="frame().width" [style.height.px]="frame().height"
                                 [class.pannable]="canCrop()" [attr.tabindex]="canCrop() ? 0 : null"
                                 [attr.aria-label]="canCrop() ? 'Crop area. Drag or use the arrow keys to move the image.' : null"
                                 (pointerdown)="startPan($event)" (pointermove)="pan($event)" (pointerup)="endPan()" (pointercancel)="endPan()"
                                 (keydown)="panKey($event)">
                                <img [src]="m.url" [alt]="d.alt ?? ''" draggable="false" [style]="imgStyle()" />
                            </div>
                        }
                    </div>
                    <div class="ed-toolbar">
                        @if (m.type === 'image') {
                            <label class="ed-zoom">
                                <span class="ed-label">Zoom</span>
                                <input type="range" min="1" max="3" step="0.01" [value]="crop().zoom" [disabled]="!canCrop()"
                                       (input)="setZoom($any($event.target).valueAsNumber)" />
                            </label>
                        }
                        <span class="ed-caption">{{ meta() }}</span>
                    </div>
                    @if (data.items.length > 1) {
                        <div class="ed-strip" role="listbox" aria-label="Media" aria-orientation="horizontal">
                            @for (s of data.items; track s.id; let i = $index) {
                                <button type="button" class="ed-strip-item" role="option" [attr.aria-selected]="s.id === current().id"
                                        [attr.aria-label]="(s.type === 'video' ? 'Video ' : 'Image ') + (i + 1) + ' of ' + data.items.length"
                                        (click)="currentId.set(s.id)">
                                    @if (s.type === 'video') {
                                        <video [src]="s.url" [muted]="true" preload="metadata" aria-hidden="true"></video>
                                    } @else {
                                        <img [src]="s.url" alt="" [style]="cropStyle(drafts()[s.id].crop)" />
                                    }
                                </button>
                            }
                        </div>
                    }
                </div>

                <div class="ed-right">
                    @if (m.type === 'video') {
                        <p class="ed-caption">Alternative text and crop are available for images only.</p>
                    } @else {
                        @if (data.editLock) {
                            <ap-infobox type="info">{{ data.editLock }}</ap-infobox>
                        }
                        <section class="ed-field">
                            <div class="ed-field-head">
                                <label class="ed-label" for="ed-alt">Alternative text</label>
                                <span class="ai-wrap" apTooltip="Not available in this prototype" apTooltipPosition="top">
                                    <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" [disabled]="true">Generate with AI</ap-button>
                                </span>
                            </div>
                            <div class="ap-textarea-field">
                                <textarea id="ed-alt" rows="4" [value]="d.alt ?? ''" [attr.maxlength]="data.altMax" [disabled]="!!data.editLock"
                                          placeholder="Describe the image for people who use screen readers"
                                          (input)="setAlt($any($event.target).value)"></textarea>
                            </div>
                            @if (data.altMax; as max) {
                                <span class="ed-caption ed-counter">{{ (d.alt ?? '').length }} / {{ max }} characters</span>
                            }
                            @if (data.altLimitNote) {
                                <p class="ed-caption">{{ data.altLimitNote }}</p>
                            }
                        </section>

                        <section class="ed-field">
                            <span class="ed-label" id="ed-ratio">Ratio</span>
                            @if (data.cropLock && !data.editLock) {
                                <ap-infobox type="info">{{ data.cropLock }}</ap-infobox>
                            }
                            <div class="preset-grid" role="group" aria-labelledby="ed-ratio">
                                @for (p of presets(); track p.text) {
                                    <button type="button" class="preset" [class.active]="isRatio(p.ratio)" [disabled]="!canCrop()"
                                            [attr.aria-pressed]="isRatio(p.ratio)" [attr.title]="p.title" (click)="setRatio(p.ratio)">
                                        <span class="preset-shape" [style.width.px]="shape(p.ratio ?? naturalRatio()).w" [style.height.px]="shape(p.ratio ?? naturalRatio()).h"></span>
                                        <span class="preset-text">{{ p.text }}</span>
                                        <span class="preset-for">{{ p.for }}</span>
                                    </button>
                                }
                            </div>
                        </section>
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
        .ed-body { display: flex; gap: var(--ref-spacing-md); }
        .ed-left { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); width: 440px; flex-shrink: 0; }
        .ed-stage {
            display: flex; align-items: center; justify-content: center;
            width: 440px; height: 330px; border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-10); overflow: hidden;
            video { max-width: 100%; max-height: 100%; }
        }
        .ed-frame {
            position: relative; overflow: hidden; touch-action: none; outline: 2px solid var(--ref-color-white);
            img { width: 100%; height: 100%; object-fit: cover; display: block; user-select: none; pointer-events: none; }
            &.pannable { cursor: grab; }
            &.pannable:active { cursor: grabbing; }
            &:focus-visible { outline-color: var(--ref-color-electric-blue-100); }
        }
        .ed-toolbar { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm); min-height: 24px; }
        .ed-zoom { display: flex; align-items: center; gap: var(--ref-spacing-xxs); input { width: 160px; accent-color: var(--ref-color-electric-blue-100); } }
        .ed-strip { display: flex; gap: var(--ref-spacing-xxs); flex-wrap: wrap; padding: 2px; }
        .ed-strip-item {
            width: 56px; height: 56px; padding: 0; border: none; border-radius: var(--sys-border-radius-md); overflow: hidden; cursor: pointer; background: var(--ref-color-grey-05);
            img, video { width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; }
            &[aria-selected="true"], &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
        }
        .ed-right { display: flex; flex-direction: column; gap: var(--ref-spacing-md); width: 320px; }
        .ed-field { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .ed-field-head { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-xs); }
        .ai-wrap { display: inline-flex; }
        .ed-label {
            color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height);
        }
        .ed-caption { margin: 0; color: var(--sys-text-color-light); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); }
        .ed-counter { align-self: flex-end; }
        .preset-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--ref-spacing-xxs); }
        .preset {
            display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-xxxs);
            padding: var(--ref-spacing-xxs); cursor: pointer; background: var(--ref-color-white); font: inherit; color: var(--sys-text-color-default);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md);
            &:hover:not(:disabled), &.active { border-color: var(--ref-color-electric-blue-100); }
            &.active { background: var(--ref-color-electric-blue-10); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
            &:disabled { cursor: default; opacity: 0.5; }
        }
        .preset-shape { display: block; border: 1px solid var(--ref-color-grey-60); border-radius: var(--sys-border-radius-sm); }
        .preset-text { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); }
        .preset-for { text-align: center; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--sys-text-color-light); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); }
        .ed-footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
    `],
})
export class MediaEditorModalComponent {
    dialogRef = inject<MatDialogRef<MediaEditorModalComponent, MediaEditorResult>>(MatDialogRef);
    data = inject<MediaEditorData>(MAT_DIALOG_DATA);
    readonly cropStyle = cropStyle;

    currentId = signal(this.data.startId);
    drafts = signal<Record<number, Draft>>(Object.fromEntries(this.data.items.map(m => [m.id, { alt: m.alt, crop: m.crop }])));
    current = computed(() => this.data.items.find(m => m.id === this.currentId()) ?? this.data.items[0]);
    draft = computed(() => this.drafts()[this.current().id]);
    crop = computed<MediaCrop>(() => ({ ...NO_CROP, ...this.draft().crop }));
    canCrop = computed(() => this.current().type === 'image' && !this.data.editLock && !this.data.cropLock);

    naturalRatio = computed(() => this.current().width / this.current().height);
    frame = computed(() => {
        const r = this.crop().ratio ?? this.naturalRatio();
        const width = Math.min(STAGE.width, STAGE.height * r);
        return { width: Math.round(width), height: Math.round(width / r) };
    });
    imgStyle = computed(() => cropStyle(this.crop()));
    meta = computed(() => {
        const m = this.current();
        const size = m.type === 'image' ? cropSize(m.width, m.height, this.crop()) : { width: m.width, height: m.height };
        return [m.name, `${size.width} × ${size.height}`, m.sizeBytes ? formatSize(m.sizeBytes) : '', m.durationSec !== undefined ? formatDuration(m.durationSec) : '']
            .filter(Boolean).join(' · ');
    });

    /** Original + one button per distinct ratio of the selected networks, with who uses it. */
    presets = computed(() => {
        const seen = new Map<string, { text: string; ratio: number; uses: string[]; nets: string[] }>();
        for (const n of this.data.networks) {
            for (const p of PRESETS[n]) {
                const e = seen.get(p.text) ?? { text: p.text, ratio: p.ratio, uses: [], nets: [] };
                e.uses.push(`${NETWORK_RULES[n].label} ${p.label.toLowerCase()}`);
                if (!e.nets.includes(NETWORK_RULES[n].label)) e.nets.push(NETWORK_RULES[n].label);
                seen.set(p.text, e);
            }
        }
        return [
            { text: 'Original', ratio: null as number | null, for: formatRatio(this.naturalRatio()), title: 'Keep the image as uploaded' },
            ...[...seen.values()].map(e => ({ text: e.text, ratio: e.ratio as number | null, for: e.nets.join(', '), title: e.uses.join(', ') })),
        ];
    });

    constructor() {
        if (this.data.focusAlt) setTimeout(() => document.getElementById('ed-alt')?.focus(), 150);
    }

    isRatio(r: number | null): boolean {
        const c = this.crop().ratio;
        return r === null ? c == null : c != null && Math.abs(c - r) < 0.01;
    }
    /** Preset illustration: the ratio drawn in a 32px box. */
    shape(r: number): { w: number; h: number } {
        return r >= 1 ? { w: 32, h: Math.round(32 / r) } : { w: Math.round(32 * r), h: 32 };
    }

    private patch(p: Partial<Draft>): void {
        const id = this.current().id;
        this.drafts.update(all => ({ ...all, [id]: { ...all[id], ...p } }));
    }
    private patchCrop(p: Partial<MediaCrop>): void {
        this.patch({ crop: { ...this.crop(), ...p } });
    }
    setAlt(alt: string): void { this.patch({ alt: alt || undefined }); }
    setRatio(ratio: number | null): void { this.patchCrop({ ratio, x: 50, y: 50, zoom: 1 }); }
    setZoom(zoom: number): void { this.patchCrop({ zoom }); }

    // Pan: dragging the image right shows more of its left side, so the focal point moves left.
    private panFrom: { x: number; y: number; cx: number; cy: number } | null = null;
    startPan(e: PointerEvent): void {
        if (!this.canCrop()) return;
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
        if (!d[e.key] || !this.canCrop()) return;
        e.preventDefault();
        const c = this.crop();
        this.moveTo(c.x + d[e.key][0], c.y + d[e.key][1]);
    }
    private moveTo(x: number, y: number): void {
        const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
        this.patchCrop({ x: clamp(x), y: clamp(y) });
    }

    save(): void {
        const untouched = (c?: MediaCrop) => !c || (c.ratio == null && c.zoom === 1 && c.x === 50 && c.y === 50);
        this.dialogRef.close(this.data.items.map(m => {
            const d = this.drafts()[m.id];
            return { id: m.id, alt: d.alt?.trim() || undefined, crop: untouched(d.crop) ? undefined : d.crop };
        }));
    }
}
