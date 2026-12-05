// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { SegmentedControlComponent, SegmentedControlOption } from '@agorapulse/ui-components/segmented-control';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MediaItem } from '../compose-state';
import { ALT_TEXT_MAX, cropSize, cropStyle, formatRatio, MediaCrop } from '../media-rules';
import { Network, NETWORK_RULES } from '../network-rules';

export type MediaEditorTab = 'crop' | 'alt';
export interface MediaEditorData {
    items: MediaItem[];
    startId: number;
    tab: MediaEditorTab;
    networks: Network[];
    /** Instagram user tags are set: prod forbids cropping. */
    cropLocked: boolean;
}
export type MediaEditorResult = { id: number; alt?: string; crop?: MediaCrop }[];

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

/** One modal for an image's crop and alternative text, with a filmstrip of the target's images (MEDIA.md §3.4). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-editor-modal',
    imports: [ModalComponent, ButtonComponent, InfoboxComponent, SegmentedControlComponent],
    template: `
        <ng-template #headerTemplate>
            <div class="ed-head">
                <h2 class="ed-title">Edit image</h2>
                <p class="ed-subtitle">{{ tab() === 'crop' ? 'Crop, resize, or select a social media ratio for your image.' : altNetworksText() }}</p>
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            <ap-segmented-control class="ed-tabs" ariaLabel="Edit" [options]="tabs" [value]="tab()" (valueChange)="tab.set($any($event))"></ap-segmented-control>
            <div class="ed-body">
                <div class="ed-left">
                    <div class="ed-stage">
                        <div class="ed-frame" [style.width.px]="frame().width" [style.height.px]="frame().height"
                             [class.pannable]="tab() === 'crop' && !data.cropLocked"
                             [attr.tabindex]="tab() === 'crop' && !data.cropLocked ? 0 : null"
                             [attr.aria-label]="tab() === 'crop' ? 'Crop area. Drag or use the arrow keys to move the image.' : null"
                             (pointerdown)="startPan($event)" (pointermove)="pan($event)" (pointerup)="endPan()" (pointercancel)="endPan()"
                             (keydown)="panKey($event)">
                            <img [src]="current().url" [alt]="draft().alt ?? ''" draggable="false" [style]="imgStyle()" />
                        </div>
                    </div>
                    @if (tab() === 'crop') {
                        <div class="ed-toolbar">
                            <label class="ed-zoom">
                                <span class="ed-label">Zoom</span>
                                <input type="range" min="1" max="3" step="0.01" [value]="draft().crop?.zoom ?? 1" [disabled]="data.cropLocked"
                                       (input)="setZoom($any($event.target).valueAsNumber)" />
                            </label>
                            <span class="ed-hint">Output size: {{ output().width }} × {{ output().height }} px</span>
                        </div>
                    }
                    @if (images().length > 1) {
                        <div class="ed-strip" role="listbox" aria-label="Images">
                            @for (m of images(); track m.id; let i = $index) {
                                <button type="button" class="ed-strip-item" role="option" [attr.aria-selected]="m.id === currentId()"
                                        [attr.aria-label]="'Image ' + (i + 1) + ' of ' + images().length" (click)="currentId.set(m.id)">
                                    <img [src]="m.url" alt="" />
                                    @if (drafts()[m.id]?.alt) { <span class="ed-alt-badge">ALT</span> }
                                </button>
                            }
                        </div>
                    }
                </div>

                <div class="ed-right">
                    @if (tab() === 'crop') {
                        @if (data.cropLocked) {
                            <ap-infobox type="info">You cannot crop an image while it has tags</ap-infobox>
                        }
                        <button type="button" class="preset" [class.active]="draft().crop?.ratio == null" [disabled]="data.cropLocked" (click)="setRatio(null)">
                            <span class="preset-shape" [style.width.px]="shape(naturalRatio()).w" [style.height.px]="shape(naturalRatio()).h"></span>
                            <span class="preset-label">Original</span>
                            <span class="preset-ratio">{{ formatRatio(naturalRatio()) }}</span>
                        </button>
                        @for (g of presetGroups(); track g.network) {
                            <h3 class="preset-group">{{ g.label }}</h3>
                            <div class="preset-grid">
                                @for (p of g.presets; track p.label) {
                                    <button type="button" class="preset" [class.active]="isRatio(p.ratio)" [disabled]="data.cropLocked" (click)="setRatio(p.ratio)">
                                        <span class="preset-shape" [style.width.px]="shape(p.ratio).w" [style.height.px]="shape(p.ratio).h"></span>
                                        <span class="preset-label">{{ p.label }}</span>
                                        <span class="preset-ratio">{{ p.text }}</span>
                                    </button>
                                }
                            </div>
                            @if (rule(g.network); as r) { <p class="ed-hint">{{ r }}</p> }
                        }
                    } @else {
                        <label class="ed-label" for="ed-alt">Alternative text</label>
                        <div class="ap-textarea-field">
                            <textarea id="ed-alt" rows="7" [value]="draft().alt ?? ''" [attr.maxlength]="altMax()"
                                      placeholder="Describe the image for people who use screen readers"
                                      (input)="setAlt($any($event.target).value)"></textarea>
                        </div>
                        <span class="ap-textarea-counter ed-counter" [class.warning]="altLeft() < 50">{{ (draft().alt ?? '').length }} / {{ altMax() }} characters</span>
                        @if (mixedLimits()) {
                            <ap-infobox type="info">{{ minLimitText() }}</ap-infobox>
                        }
                    }
                </div>
            </div>
        </ng-template>

        <ng-template #footerTemplate>
            <div class="ed-footer">
                <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="dialogRef.close()">Cancel</ap-button>
                <ap-button [config]="{ style: 'primary', color: 'orange' }" (click)="save()">Save</ap-button>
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
        .ed-tabs { display: block; margin-bottom: var(--ref-spacing-sm); }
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
        .ed-strip { display: flex; gap: var(--ref-spacing-xxs); flex-wrap: wrap; max-width: 440px; }
        .ed-strip-item {
            position: relative; width: 56px; height: 56px; padding: 0; cursor: pointer; overflow: hidden;
            border: 2px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-sm); background: none;
            img { width: 100%; height: 100%; object-fit: cover; display: block; }
            &:hover, &[aria-selected="true"] { border-color: var(--ref-color-electric-blue-100); }
        }
        .ed-alt-badge {
            position: absolute; bottom: 0; left: 0; padding: 0 var(--ref-spacing-xxxs);
            background: var(--ref-color-grey-100); color: var(--ref-color-white);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); font-weight: var(--sys-text-style-body-bold-weight);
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
            &:disabled { cursor: not-allowed; color: var(--sys-text-color-light); }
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
        .ed-counter { align-self: flex-end; }
        .ed-footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
    `],
})
export class MediaEditorModalComponent {
    dialogRef = inject<MatDialogRef<MediaEditorModalComponent, MediaEditorResult>>(MatDialogRef);
    data = inject<MediaEditorData>(MAT_DIALOG_DATA);
    readonly formatRatio = formatRatio;
    readonly tabs: SegmentedControlOption[] = [{ value: 'crop', label: 'Crop' }, { value: 'alt', label: 'Alternative text' }];

    tab = signal<MediaEditorTab>(this.data.tab);
    images = computed(() => this.data.items.filter(m => m.type === 'image'));
    currentId = signal(this.data.startId);
    current = computed(() => this.images().find(m => m.id === this.currentId()) ?? this.images()[0]);
    /** Working copy of every image's alt + crop; Save writes them all at once. */
    drafts = signal<Record<number, { alt?: string; crop?: MediaCrop }>>(
        Object.fromEntries(this.data.items.map(m => [m.id, { alt: m.alt, crop: m.crop }])),
    );
    draft = computed(() => this.drafts()[this.current().id] ?? {});

    naturalRatio = computed(() => this.current().width / this.current().height);
    ratio = computed(() => this.draft().crop?.ratio ?? this.naturalRatio());
    frame = computed(() => {
        const r = this.ratio();
        const width = Math.min(STAGE.width, STAGE.height * r);
        return { width: Math.round(width), height: Math.round(width / r) };
    });
    imgStyle = computed(() => cropStyle(this.draft().crop));
    output = computed(() => cropSize(this.current().width, this.current().height, this.draft().crop));

    presetGroups = computed(() => this.data.networks.map(n => ({ network: n, label: NETWORK_RULES[n].label, presets: PRESETS[n] })));
    altMax = computed(() => Math.min(...this.data.networks.map(n => ALT_TEXT_MAX[n])));
    altLeft = computed(() => this.altMax() - (this.draft().alt ?? '').length);
    mixedLimits = computed(() => new Set(this.data.networks.map(n => ALT_TEXT_MAX[n])).size > 1);
    // Prod wording (publishing-composer), with the network that sets the limit.
    minLimitText = computed(() => {
        const n = this.data.networks.find(x => ALT_TEXT_MAX[x] === this.altMax())!;
        return `Character limit is set to the minimum supported across selected networks (${NETWORK_RULES[n].label}: ${this.altMax()}). You can customize per profile in Previews.`;
    });
    altNetworksText = computed(() => `Alternative text is available only on these networks: ${this.data.networks.map(n => NETWORK_RULES[n].label).join(', ')}`);

    rule = (n: Network) => RATIO_RULES[n];
    isRatio = (r: number) => this.draft().crop?.ratio != null && Math.abs(this.draft().crop!.ratio! - r) < 0.01;
    /** Preset illustration: the ratio drawn in a 36px box. */
    shape(r: number): { w: number; h: number } {
        return r >= 1 ? { w: 36, h: Math.round(36 / r) } : { w: Math.round(36 * r), h: 36 };
    }

    private patch(p: { alt?: string; crop?: MediaCrop }): void {
        const id = this.current().id;
        this.drafts.update(d => ({ ...d, [id]: { ...d[id], ...p } }));
    }
    private patchCrop(p: Partial<MediaCrop>): void {
        this.patch({ crop: { ...NO_CROP, ...this.draft().crop, ...p } });
    }

    setRatio(ratio: number | null): void { this.patchCrop({ ratio, x: 50, y: 50 }); }
    setZoom(zoom: number): void { this.patchCrop({ zoom }); }
    setAlt(alt: string): void { this.patch({ alt }); }

    // Pan: dragging the image right shows more of its left side, so the focal point moves left.
    private panFrom: { x: number; y: number; cx: number; cy: number } | null = null;
    startPan(e: PointerEvent): void {
        if (this.tab() !== 'crop' || this.data.cropLocked) return;
        const c = this.draft().crop ?? NO_CROP;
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
        if (!d[e.key] || this.tab() !== 'crop' || this.data.cropLocked) return;
        e.preventDefault();
        const c = this.draft().crop ?? NO_CROP;
        this.moveTo(c.x + d[e.key][0], c.y + d[e.key][1]);
    }
    private moveTo(x: number, y: number): void {
        const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
        this.patchCrop({ x: clamp(x), y: clamp(y) });
    }

    save(): void {
        const d = this.drafts();
        this.dialogRef.close(this.data.items.map(m => ({ id: m.id, alt: d[m.id]?.alt?.trim() || undefined, crop: d[m.id]?.crop })));
    }
}
