import { afterNextRender, DestroyRef, ElementRef, inject, signal, Signal } from '@angular/core';
import { MediaItem } from '../../compose-state';
import { MediaCrop, moveCrop, zoomCrop } from '../../media-rules';

/** Size of an element, kept current (both stages fit the image to it). */
export function observeSize(el: () => ElementRef<HTMLElement> | undefined): Signal<{ w: number; h: number }> {
    const size = signal({ w: 0, h: 0 });
    const ro = new ResizeObserver(([e]) => size.set({ w: e.contentRect.width, h: e.contentRect.height }));
    afterNextRender(() => { const n = el()?.nativeElement; if (n) ro.observe(n); });
    inject(DestroyRef).onDestroy(() => ro.disconnect());
    return size;
}

/**
 * CSS for the <img> so that its rotated, flipped box covers `box` (px, in the stage). The element keeps the
 * file's orientation; a quarter turn swaps its sides.
 */
export function imagePlacement(item: MediaItem, crop: MediaCrop, box: { left: number; top: number; width: number; height: number }): Record<string, string> {
    const quarter = crop.rotate === 90 || crop.rotate === 270;
    const [w, h] = quarter ? [box.height, box.width] : [box.width, box.height];
    return {
        left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px`, width: `${w}px`, height: `${h}px`,
        transform: `translate(-50%, -50%) scale(${crop.flipX ? -1 : 1}, ${crop.flipY ? -1 : 1}) rotate(${crop.rotate ?? 0}deg)`,
    };
}

/**
 * Keyboard on the crop, the same in both directions: arrows move the crop (2 % of the image, Shift 10 %),
 * + and − zoom. Returns null for other keys.
 */
export function cropFromKey(e: KeyboardEvent, item: MediaItem, crop: MediaCrop): MediaCrop | null {
    const quarter = crop.rotate === 90 || crop.rotate === 270;
    const [W, H] = quarter ? [item.height, item.width] : [item.width, item.height];
    const f = e.shiftKey ? 0.1 : 0.02;
    const move: Record<string, [number, number]> = { ArrowLeft: [-W * f, 0], ArrowRight: [W * f, 0], ArrowUp: [0, -H * f], ArrowDown: [0, H * f] };
    if (move[e.key]) return moveCrop(item.width, item.height, crop, ...move[e.key]);
    if (e.key === '+' || e.key === '=') return zoomCrop(item.width, item.height, crop, crop.zoom * 1.1);
    if (e.key === '-' || e.key === '_') return zoomCrop(item.width, item.height, crop, crop.zoom / 1.1);
    return null;
}
