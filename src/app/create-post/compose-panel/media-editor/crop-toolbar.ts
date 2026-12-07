// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MediaCrop, Rotation, ZOOM_MAX } from '../../media-rules';

/**
 * The image tools of the prod cropper, in one centred bar (Figma Cropper Additions): flips, zoom (fit to ×4) between a
 * small and a large image icon, rotate ±90°, reset; the output size in px sits on the right of the row.
 *
 * DS exception: the zoom is a native `<input type="range">` styled with tokens. `ap-range-slider` is a two-thumb
 * min/max control (a range of values), not a single value; the DS ships no single slider.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-crop-toolbar',
    imports: [IconButtonComponent, SymbolComponent, TooltipDirective],
    template: `
        <div class="row">
            <div class="bar" role="toolbar" aria-label="Image tools">
                <div class="group">
                    <span apTooltip="Flip horizontally" apTooltipPosition="top"><ap-icon-button type="stroked" symbolId="symmetry-vertical" ariaLabel="Flip horizontally" [disabled]="disabled()" [color]="crop().flipX ? 'blue' : 'none'" (onClick)="patch.emit({ flipX: !crop().flipX })"></ap-icon-button></span>
                    <span apTooltip="Flip vertically" apTooltipPosition="top"><ap-icon-button type="stroked" symbolId="symmetry-horizontal" ariaLabel="Flip vertically" [disabled]="disabled()" [color]="crop().flipY ? 'blue' : 'none'" (onClick)="patch.emit({ flipY: !crop().flipY })"></ap-icon-button></span>
                </div>
                <div class="zoom">
                    <ap-symbol class="zoom-icon" symbolId="image" size="sm" aria-hidden="true"></ap-symbol>
                    <input type="range" min="1" [max]="zoomMax" step="0.01" [value]="crop().zoom" [disabled]="disabled()" aria-label="Zoom"
                           [style.--fill.%]="fill()" [attr.aria-valuetext]="zoomText()"
                           (input)="patch.emit({ zoom: $any($event.target).valueAsNumber })" />
                    <ap-symbol class="zoom-icon" symbolId="image" size="md" aria-hidden="true"></ap-symbol>
                </div>
                <div class="group">
                    <span apTooltip="Rotate left" apTooltipPosition="top"><ap-icon-button type="stroked" symbolId="rotate-left" ariaLabel="Rotate left" [disabled]="disabled()" (onClick)="rotate(-90)"></ap-icon-button></span>
                    <span apTooltip="Rotate right" apTooltipPosition="top"><ap-icon-button type="stroked" symbolId="rotate-right" ariaLabel="Rotate right" [disabled]="disabled()" (onClick)="rotate(90)"></ap-icon-button></span>
                    <span apTooltip="Reset crop" apTooltipPosition="top"><ap-icon-button type="stroked" symbolId="reset" ariaLabel="Reset crop" [disabled]="disabled() || pristine()" (onClick)="reset.emit()"></ap-icon-button></span>
                </div>
            </div>
            <!-- The prod cropper's crop box size, width first. -->
            <span class="size" aria-live="polite"><span class="sr">Crop size </span>{{ size().width }} × {{ size().height }} px</span>
        </div>
    `,
    styles: [`
        :host { display: block; }
        /* The bar centred under the stage (Figma Cropper Additions); the output size on the right of the same row. */
        .row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: var(--ref-spacing-xs); }
        .bar {
            grid-column: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--ref-spacing-lg);
            padding: var(--ref-spacing-xs); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-05);
        }
        .group { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .zoom { display: flex; align-items: center; gap: var(--ref-spacing-xs); }
        .zoom-icon { color: var(--ref-color-grey-80); }
        .size {
            justify-self: end; white-space: nowrap; color: var(--ref-color-grey-80); font-variant-numeric: tabular-nums;
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        /* Narrow modal: not enough room for the size beside a centred bar; it goes under it. */
        @media (max-width: 1100px) { .row { grid-template-columns: minmax(0, 1fr); justify-items: center; } .bar { grid-column: 1; } .size { justify-self: center; } }
        .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

        input[type=range] {
            --track: 4px; width: 126px; height: 24px; margin: 0; background: transparent; cursor: pointer; appearance: none; -webkit-appearance: none;
            &:disabled { cursor: not-allowed; }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; border-radius: var(--sys-border-radius-sm); }
            &::-webkit-slider-runnable-track {
                height: var(--track); border-radius: var(--track);
                background: linear-gradient(to right, var(--ref-color-electric-blue-100) var(--fill), var(--ref-color-grey-20) var(--fill));
            }
            &::-moz-range-track { height: var(--track); border-radius: var(--track); background: var(--ref-color-grey-20); }
            &::-moz-range-progress { height: var(--track); border-radius: var(--track); background: var(--ref-color-electric-blue-100); }
            &::-webkit-slider-thumb {
                -webkit-appearance: none; width: 16px; height: 16px; margin-top: -6px; border-radius: 50%;
                background: var(--ref-color-white); border: 2px solid var(--ref-color-electric-blue-100); box-sizing: border-box;
            }
            &::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: var(--ref-color-white); border: 2px solid var(--ref-color-electric-blue-100); box-sizing: border-box; }
            &:disabled::-webkit-slider-runnable-track { background: var(--ref-color-grey-20); }
            &:disabled::-webkit-slider-thumb { border-color: var(--ref-color-grey-60); }
        }
    `],
})
export class CropToolbarComponent {
    readonly zoomMax = ZOOM_MAX;

    crop = input.required<MediaCrop>();
    size = input.required<{ width: number; height: number }>();
    disabled = input(false);
    pristine = input(false);
    patch = output<Partial<MediaCrop>>();
    reset = output<void>();

    fill = computed(() => ((this.crop().zoom - 1) / (ZOOM_MAX - 1)) * 100);
    zoomText = computed(() => `×${(Math.round(this.crop().zoom * 10) / 10).toFixed(1)}`);

    rotate(by: 90 | -90): void {
        this.patch.emit({ rotate: (((this.crop().rotate ?? 0) + by + 360) % 360) as Rotation });
    }
}
