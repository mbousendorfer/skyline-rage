// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { LoaderComponent } from '@agorapulse/ui-animations';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { MediaItem } from '../../compose-state';
import { cropRect, MediaCrop, moveCrop, zoomCrop } from '../../media-rules';
import { cropFromKey, imagePlacement, observeSize } from './stage-geometry';

/**
 * Direction A: the frame stays put, centred at the published ratio; the image moves and zooms under it. What the
 * crop cuts stays visible, dimmed, around the frame. Drag (or arrow keys) to move, wheel or pinch (or + / −) to zoom.
 * Ratio, rotation and zoom changes animate; a drag follows the pointer with no easing.
 *
 * DS exception: the DS ships no cropper. Built from tokens: grey-150 stage, white frame with corner marks, thirds always
 * shown (brighter while dragging).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-crop-stage-fixed',
    imports: [LoaderComponent, SymbolComponent],
    template: `
        <div #stage class="stage" [class.live]="live()" [class.ready]="loaded()" [class.disabled]="disabled()"
             (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointercancel)="up()" (wheel)="wheel($event)">
            @if (failed()) {
                <div class="state" role="alert"><ap-symbol symbolId="image" size="md"></ap-symbol><span>This image can’t be loaded.</span></div>
            } @else {
                @if (!loaded()) { <div class="state"><ap-loader [diameter]="30" color="blue"></ap-loader></div> }
                <img [src]="item().url" alt="" draggable="false" [style]="imgStyle()" (load)="loaded.set(true)" (error)="failed.set(true)" />
                <div class="frame" [style.left.px]="frame().left" [style.top.px]="frame().top" [style.width.px]="frame().width" [style.height.px]="frame().height"
                     [attr.tabindex]="disabled() ? null : 0" role="group" aria-roledescription="crop area"
                     [attr.aria-label]="disabled() ? 'Crop area, locked' : 'Crop area. Drag the image or use the arrow keys to move the crop; plus and minus keys zoom.'"
                     (keydown)="key($event)">
                    <span class="thirds" aria-hidden="true"></span>
                    <span class="corner tl" aria-hidden="true"></span><span class="corner tr" aria-hidden="true"></span>
                    <span class="corner bl" aria-hidden="true"></span><span class="corner br" aria-hidden="true"></span>
                </div>
            }
        </div>
    `,
    styles: [`
        :host { display: block; }
        .stage {
            position: relative; height: var(--stage-h, 420px); overflow: hidden; touch-action: none; user-select: none;
            border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-150); cursor: grab;
            &.live { cursor: grabbing; }
            &.disabled { cursor: default; }
        }
        img { position: absolute; display: block; max-width: none; pointer-events: none; opacity: 0; }
        .ready img { opacity: 1; }
        /* Everything outside the frame is dimmed: the user sees what the crop cuts. */
        .frame {
            position: absolute; box-sizing: border-box; outline: 1px solid var(--ref-color-white); outline-offset: -1px;
            box-shadow: 0 0 0 200vmax color-mix(in srgb, var(--ref-color-grey-150) 72%, transparent);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: -2px; }
        }
        .thirds {
            position: absolute; inset: 0; opacity: 0.6; pointer-events: none;
            background:
                linear-gradient(to right, transparent calc(33.33% - 0.5px), rgb(255 255 255 / 0.5) calc(33.33% - 0.5px), rgb(255 255 255 / 0.5) calc(33.33% + 0.5px), transparent calc(33.33% + 0.5px),
                    transparent calc(66.66% - 0.5px), rgb(255 255 255 / 0.5) calc(66.66% - 0.5px), rgb(255 255 255 / 0.5) calc(66.66% + 0.5px), transparent calc(66.66% + 0.5px)),
                linear-gradient(to bottom, transparent calc(33.33% - 0.5px), rgb(255 255 255 / 0.5) calc(33.33% - 0.5px), rgb(255 255 255 / 0.5) calc(33.33% + 0.5px), transparent calc(33.33% + 0.5px),
                    transparent calc(66.66% - 0.5px), rgb(255 255 255 / 0.5) calc(66.66% - 0.5px), rgb(255 255 255 / 0.5) calc(66.66% + 0.5px), transparent calc(66.66% + 0.5px));
        }
        .live .thirds, .frame:focus-visible .thirds { opacity: 1; }
        /* Corner marks: decorative (the frame is fixed; the image moves under it). */
        .corner { position: absolute; width: 12px; height: 12px; border: 0 solid var(--ref-color-white); pointer-events: none; }
        .corner.tl { top: -2px; left: -2px; border-top-width: 2px; border-left-width: 2px; }
        .corner.tr { top: -2px; right: -2px; border-top-width: 2px; border-right-width: 2px; }
        .corner.bl { bottom: -2px; left: -2px; border-bottom-width: 2px; border-left-width: 2px; }
        .corner.br { bottom: -2px; right: -2px; border-bottom-width: 2px; border-right-width: 2px; }
        .disabled .corner { display: none; }
        .state {
            position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ref-spacing-xxs);
            color: var(--ref-color-white); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
        }
        @media (prefers-reduced-motion: no-preference) {
            img { transition: opacity 160ms ease-out; }
            .ready:not(.live) img, .ready:not(.live) .frame { transition: left 240ms cubic-bezier(0.22, 1, 0.36, 1), top 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1), height 240ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease-out; }
            .thirds { transition: opacity 120ms ease-out; }
        }
    `],
})
export class CropStageFixedComponent {
    item = input.required<MediaItem>();
    crop = input.required<MediaCrop>();
    disabled = input(false);
    cropChange = output<MediaCrop>();

    private stage = viewChild<ElementRef<HTMLElement>>('stage');
    private size = observeSize(() => this.stage());
    loaded = signal(false);
    failed = signal(false);
    live = signal(false);
    private wheelTimer: ReturnType<typeof setTimeout> | undefined;

    private rect = computed(() => cropRect(this.item().width, this.item().height, this.crop()));
    /** The frame: the crop's ratio, as large as the stage allows with a 24px margin. */
    frame = computed(() => {
        const { w, h } = this.size();
        const k = this.rect();
        const r = k.width / k.height;
        const pad = 24;
        const width = Math.max(0, Math.min(w - 2 * pad, (h - 2 * pad) * r));
        const height = width / r;
        return { left: (w - width) / 2, top: (h - height) / 2, width, height, scale: width / k.width };
    });
    imgStyle = computed(() => {
        const f = this.frame();
        const k = this.rect();
        return imagePlacement(this.item(), this.crop(), { left: f.left - k.left * f.scale, top: f.top - k.top * f.scale, width: k.imageW * f.scale, height: k.imageH * f.scale });
    });

    constructor() {
        effect(() => { this.item().url; this.loaded.set(false); this.failed.set(false); });
    }

    private from: { x: number; y: number; crop: MediaCrop } | null = null;
    down(e: PointerEvent): void {
        if (this.disabled() || this.failed() || e.button !== 0) return;
        this.from = { x: e.clientX, y: e.clientY, crop: this.crop() };
        this.live.set(true);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        (e.currentTarget as HTMLElement).querySelector<HTMLElement>('.frame')?.focus({ preventScroll: true });
    }
    /** Dragging the image right moves the crop left on the image. */
    move(e: PointerEvent): void {
        if (!this.from) return;
        const s = this.frame().scale;
        this.cropChange.emit(moveCrop(this.item().width, this.item().height, this.from.crop, -(e.clientX - this.from.x) / s, -(e.clientY - this.from.y) / s));
    }
    up(): void {
        this.from = null;
        this.live.set(false);
    }
    wheel(e: WheelEvent): void {
        if (this.disabled() || this.failed()) return;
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
