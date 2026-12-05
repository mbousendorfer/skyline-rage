// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { LoaderComponent } from '@agorapulse/ui-animations';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { MediaItem } from '../../compose-state';
import { cropFromRect, cropRect, MediaCrop, moveCrop, zoomCrop } from '../../media-rules';
import { cropFromKey, imagePlacement, observeSize } from './stage-geometry';

type Corner = 'nw' | 'ne' | 'sw' | 'se';

/**
 * Direction B, the prod model (cropperjs): the whole image is shown and stays put; the crop is a box on it,
 * moved by dragging and resized by its four corners, its ratio locked by the preset. Outside the box is dimmed.
 * Keyboard: arrow keys move the box, + / − resize it about its centre.
 *
 * DS exception: the DS ships no cropper. Built from tokens: grey-150 stage, white box, 4 corner handles.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-crop-stage-box',
    imports: [LoaderComponent, SymbolComponent],
    template: `
        <div #stage class="stage" [class.live]="live()" [class.ready]="loaded()">
            @if (failed()) {
                <div class="state" role="alert"><ap-symbol symbolId="image" size="md"></ap-symbol><span>This image can’t be loaded.</span></div>
            } @else {
                @if (!loaded()) { <div class="state"><ap-loader [diameter]="30" color="blue"></ap-loader></div> }
                @let v = view();
                <div class="canvas" [style.left.px]="v.left" [style.top.px]="v.top" [style.width.px]="v.width" [style.height.px]="v.height"
                     (pointerdown)="down($event, 'move')" (pointermove)="drag($event)" (pointerup)="up()" (pointercancel)="up()" (wheel)="wheel($event)">
                    <img [src]="item().url" alt="" draggable="false" [style]="imgStyle()" (load)="loaded.set(true)" (error)="failed.set(true)" />
                    <div class="box" [class.disabled]="disabled()" [style.left.px]="box().left" [style.top.px]="box().top" [style.width.px]="box().width" [style.height.px]="box().height"
                         [attr.tabindex]="disabled() ? null : 0" role="group" aria-roledescription="crop box"
                         [attr.aria-label]="disabled() ? 'Crop box, locked' : 'Crop box. Drag to move, drag a corner to resize. Arrow keys move it; plus and minus keys resize it.'"
                         (keydown)="key($event)">
                        <span class="thirds" aria-hidden="true"></span>
                        @if (!disabled()) {
                            @for (c of corners; track c) {
                                <span class="handle" [class]="'handle ' + c" aria-hidden="true" (pointerdown)="down($event, c)"></span>
                            }
                        }
                    </div>
                </div>
            }
        </div>
    `,
    styles: [`
        :host { display: block; }
        .stage { position: relative; height: var(--stage-h, 420px); overflow: hidden; touch-action: none; user-select: none; border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-150); }
        .canvas { position: absolute; overflow: hidden; }
        img { position: absolute; display: block; max-width: none; pointer-events: none; opacity: 0; }
        .ready img { opacity: 1; }
        .box {
            position: absolute; box-sizing: border-box; cursor: move; outline: 1px solid var(--ref-color-white); outline-offset: -1px;
            box-shadow: 0 0 0 200vmax color-mix(in srgb, var(--ref-color-grey-150) 72%, transparent);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: -2px; }
            &.disabled { cursor: default; }
        }
        .thirds {
            position: absolute; inset: 0; opacity: 0.6; pointer-events: none;
            background:
                linear-gradient(to right, transparent calc(33.33% - 0.5px), rgb(255 255 255 / 0.5) calc(33.33% - 0.5px), rgb(255 255 255 / 0.5) calc(33.33% + 0.5px), transparent calc(33.33% + 0.5px),
                    transparent calc(66.66% - 0.5px), rgb(255 255 255 / 0.5) calc(66.66% - 0.5px), rgb(255 255 255 / 0.5) calc(66.66% + 0.5px), transparent calc(66.66% + 0.5px)),
                linear-gradient(to bottom, transparent calc(33.33% - 0.5px), rgb(255 255 255 / 0.5) calc(33.33% - 0.5px), rgb(255 255 255 / 0.5) calc(33.33% + 0.5px), transparent calc(33.33% + 0.5px),
                    transparent calc(66.66% - 0.5px), rgb(255 255 255 / 0.5) calc(66.66% - 0.5px), rgb(255 255 255 / 0.5) calc(66.66% + 0.5px), transparent calc(66.66% + 0.5px));
        }
        .live .thirds { opacity: 1; }
        /* 12px visible corner, 28px hit area. */
        .handle { position: absolute; width: 28px; height: 28px; touch-action: none; }
        .handle::after { content: ''; position: absolute; width: 12px; height: 12px; background: var(--ref-color-white); border-radius: 2px; box-shadow: 0 0 0 1px var(--ref-color-grey-150); }
        .nw { left: -14px; top: -14px; cursor: nwse-resize; } .nw::after { left: 8px; top: 8px; }
        .ne { right: -14px; top: -14px; cursor: nesw-resize; } .ne::after { right: 8px; top: 8px; }
        .sw { left: -14px; bottom: -14px; cursor: nesw-resize; } .sw::after { left: 8px; bottom: 8px; }
        .se { right: -14px; bottom: -14px; cursor: nwse-resize; } .se::after { right: 8px; bottom: 8px; }
        .state {
            position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxs);
            color: var(--ref-color-white); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
        }
        @media (prefers-reduced-motion: no-preference) {
            img { transition: opacity 160ms ease-out; }
            .ready:not(.live) .canvas, .ready:not(.live) img, .ready:not(.live) .box {
                transition: left 240ms cubic-bezier(0.22, 1, 0.36, 1), top 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1), height 240ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease-out;
            }
        }
    `],
})
export class CropStageBoxComponent {
    item = input.required<MediaItem>();
    crop = input.required<MediaCrop>();
    disabled = input(false);
    cropChange = output<MediaCrop>();

    readonly corners: Corner[] = ['nw', 'ne', 'sw', 'se'];
    private stage = viewChild<ElementRef<HTMLElement>>('stage');
    private size = observeSize(() => this.stage());
    loaded = signal(false);
    failed = signal(false);
    live = signal(false);
    private wheelTimer: ReturnType<typeof setTimeout> | undefined;

    private rect = computed(() => cropRect(this.item().width, this.item().height, this.crop()));
    /** The rotated image, fitted in the stage with a 24px margin. */
    view = computed(() => {
        const { w, h } = this.size();
        const k = this.rect();
        const pad = 24;
        const scale = Math.max(0, Math.min((w - 2 * pad) / k.imageW, (h - 2 * pad) / k.imageH));
        const width = k.imageW * scale;
        const height = k.imageH * scale;
        return { left: (w - width) / 2, top: (h - height) / 2, width, height, scale };
    });
    box = computed(() => {
        const k = this.rect();
        const s = this.view().scale;
        return { left: k.left * s, top: k.top * s, width: k.width * s, height: k.height * s };
    });
    imgStyle = computed(() => imagePlacement(this.item(), this.crop(), { left: 0, top: 0, width: this.view().width, height: this.view().height }));

    constructor() {
        effect(() => { this.item().url; this.loaded.set(false); this.failed.set(false); });
    }

    private from: { x: number; y: number; crop: MediaCrop; mode: Corner | 'move' } | null = null;
    down(e: PointerEvent, mode: Corner | 'move'): void {
        if (this.disabled() || e.button !== 0) return;
        e.stopPropagation();
        this.from = { x: e.clientX, y: e.clientY, crop: this.crop(), mode };
        this.live.set(true);
        const canvas = (e.currentTarget as HTMLElement).closest('.canvas') as HTMLElement;
        canvas.setPointerCapture(e.pointerId);
        canvas.querySelector<HTMLElement>('.box')?.focus({ preventScroll: true });
    }
    drag(e: PointerEvent): void {
        if (!this.from) return;
        const { width: W, height: H } = this.item();
        const s = this.view().scale;
        const dx = (e.clientX - this.from.x) / s;
        const dy = (e.clientY - this.from.y) / s;
        if (this.from.mode === 'move') {
            this.cropChange.emit(moveCrop(W, H, this.from.crop, dx, dy));
            return;
        }
        // Resize from a corner: the opposite corner stays, the ratio is locked.
        const k = cropRect(W, H, this.from.crop);
        const r = k.width / k.height;
        const east = this.from.mode.endsWith('e');
        const south = this.from.mode.startsWith('s');
        const grow = Math.max((east ? dx : -dx), (south ? dy : -dy) * r);
        const right = k.left + k.width;
        const bottom = k.top + k.height;
        const room = Math.min(east ? k.imageW - k.left : right, (south ? k.imageH - k.top : bottom) * r);
        const w = Math.min(room, Math.max(8, k.width + grow));
        const h = w / r;
        this.cropChange.emit(cropFromRect(W, H, this.from.crop, east ? k.left : right - w, south ? k.top : bottom - h, w));
    }
    up(): void {
        this.from = null;
        this.live.set(false);
    }
    wheel(e: WheelEvent): void {
        if (this.disabled()) return;
        e.preventDefault();
        this.live.set(true);
        clearTimeout(this.wheelTimer);
        this.wheelTimer = setTimeout(() => this.live.set(false), 150);
        this.cropChange.emit(zoomCrop(this.item().width, this.item().height, this.crop(), this.crop().zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))));
    }
    key(e: KeyboardEvent): void {
        if (this.disabled()) return;
        const next = cropFromKey(e, this.item(), this.crop());
        if (!next) return;
        e.preventDefault();
        this.cropChange.emit(next);
    }
}
