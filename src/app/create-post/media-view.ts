// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { MediaItem } from './compose-state';
import { cropStyle, ratioOf } from './media-rules';

/**
 * One media as published: the crop (ratio, zoom, rotation, flips) for an image, the chosen thumbnail for a video.
 * Every renderer goes through it (media tray, editor filmstrip, customize, previews, tag modal) so a crop looks the
 * same everywhere. The host takes its size from the caller; the media covers it (`fit="cover"`) or sits inside it.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-view',
    imports: [SymbolComponent],
    host: { '[class.contain]': "fit() === 'contain'" },
    template: `
        <div class="frame" [style.--r]="ratio()">
            @if (failed()) {
                <span class="failed" role="img" [attr.aria-label]="item().type === 'video' ? 'Video can’t be read' : 'Image can’t be loaded'">
                    <ap-symbol [symbolId]="item().type === 'video' ? 'video' : 'image'" size="sm"></ap-symbol>
                </span>
            } @else if (item().type === 'video') {
                @if (playable()) {
                    <!-- Previews: the thumbnail is the cover until the viewer plays it, as on the networks. -->
                    <video [src]="item().url" [poster]="item().thumbnail?.url ?? ''" [muted]="true" controls playsinline preload="metadata"
                           [attr.aria-label]="alt() || 'Video'" (error)="failed.set(true)"></video>
                } @else if (item().thumbnail; as t) {
                    <img class="cover" [src]="t.url" [alt]="alt()" draggable="false" />
                } @else {
                    <video [src]="item().url" [muted]="true" preload="metadata" aria-hidden="true" (error)="failed.set(true)"></video>
                }
            } @else {
                <img [src]="item().url" [alt]="alt()" [style]="style()" draggable="false" (error)="failed.set(true)" />
            }
        </div>
    `,
    styles: [`
        :host { display: block; position: relative; overflow: hidden; container-type: size; background: var(--ref-color-grey-05); }
        /* The frame keeps the published ratio and covers (or fits) the host, centred. */
        .frame {
            position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); overflow: hidden;
            aspect-ratio: var(--r); width: max(100cqw, calc(100cqh * var(--r)));
        }
        :host(.contain) .frame { width: min(100cqw, calc(100cqh * var(--r))); }
        img, video { display: block; width: 100%; height: 100%; object-fit: cover; user-select: none; }
        .failed { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--ref-color-grey-80); }
    `],
})
export class MediaViewComponent {
    item = input.required<MediaItem>();
    fit = input<'cover' | 'contain'>('cover');
    /** Videos: real controls (previews). Otherwise the thumbnail, or the first frame. */
    playable = input(false);
    /** Defaults to the media's alt text; pass '' for a decorative copy. */
    altText = input<string | undefined>(undefined);

    failed = signal(false);
    ratio = computed(() => {
        const m = this.item();
        const r = m.type === 'video' ? m.width / m.height : ratioOf(m);
        return Number.isFinite(r) && r > 0 ? r : 16 / 9;
    });
    style = computed(() => cropStyle(this.item()));
    alt = computed(() => this.altText() ?? this.item().alt ?? '');

    constructor() {
        // A new source gets a new chance to load.
        effect(() => { this.item().url; this.failed.set(false); });
    }
}
