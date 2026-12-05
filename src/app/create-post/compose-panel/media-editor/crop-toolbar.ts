// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MediaCrop, Rotation, ZOOM_MAX } from '../../media-rules';

/**
 * The image tools of the prod cropper, in one bar: zoom (fit to ×4), rotate ±90°, flip horizontal and vertical,
 * reset, and the output size in px. Shared by both directions.
 *
 * DS exception: the zoom is a native `<input type="range">` styled with tokens. `ap-range-slider` is a two-thumb
 * min/max control (a range of values), not a single value; the DS ships no single slider.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-crop-toolbar',
    imports: [IconButtonComponent, TooltipDirective],
    template: `
        <div class="bar" role="toolbar" aria-label="Image tools">
            <div class="zoom">
                <label class="label" [attr.for]="id + '-zoom'">Zoom</label>
                <input [id]="id + '-zoom'" type="range" min="1" [max]="zoomMax" step="0.01" [value]="crop().zoom" [disabled]="disabled()"
                       [style.--fill.%]="fill()" [attr.aria-valuetext]="zoomText()"
                       (input)="patch.emit({ zoom: $any($event.target).valueAsNumber })" />
                <output class="value" [attr.for]="id + '-zoom'">{{ zoomText() }}</output>
            </div>
            <span class="sep" aria-hidden="true"></span>
            <span apTooltip="Rotate left" apTooltipPosition="top"><ap-icon-button type="flat" symbolId="rotate-left" ariaLabel="Rotate left" [disabled]="disabled()" (onClick)="rotate(-90)"></ap-icon-button></span>
            <span apTooltip="Rotate right" apTooltipPosition="top"><ap-icon-button type="flat" symbolId="rotate-right" ariaLabel="Rotate right" [disabled]="disabled()" (onClick)="rotate(90)"></ap-icon-button></span>
            <span apTooltip="Flip horizontally" apTooltipPosition="top"><ap-icon-button type="flat" symbolId="symmetry-vertical" ariaLabel="Flip horizontally" [disabled]="disabled()" [color]="crop().flipX ? 'blue' : 'none'" (onClick)="patch.emit({ flipX: !crop().flipX })"></ap-icon-button></span>
            <span apTooltip="Flip vertically" apTooltipPosition="top"><ap-icon-button type="flat" symbolId="symmetry-horizontal" ariaLabel="Flip vertically" [disabled]="disabled()" [color]="crop().flipY ? 'blue' : 'none'" (onClick)="patch.emit({ flipY: !crop().flipY })"></ap-icon-button></span>
            <span class="sep" aria-hidden="true"></span>
            <span apTooltip="Reset crop" apTooltipPosition="top"><ap-icon-button type="flat" symbolId="reset" ariaLabel="Reset crop" [disabled]="disabled() || pristine()" (onClick)="reset.emit()"></ap-icon-button></span>
            <!-- The prod cropper's crop box size, width first. -->
            <span class="size" aria-live="polite"><span class="sr">Crop size </span>{{ size().width }} × {{ size().height }} px</span>
        </div>
    `,
    styles: [`
        :host { display: block; }
        /* Wraps in a narrow modal (under ~1000px) rather than running under the rail. */
        .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ref-spacing-xxxs); min-height: 36px; }
        .zoom { display: flex; align-items: center; gap: var(--ref-spacing-xs); }
        .label, .value, .size { color: var(--sys-text-color-default); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); }
        .value, .size { font-variant-numeric: tabular-nums; }
        .value { min-width: 32px; color: var(--ref-color-grey-80); }
        .size { margin-left: auto; padding-left: var(--ref-spacing-xs); color: var(--ref-color-grey-80); white-space: nowrap; }
        .sep { width: 1px; height: 20px; margin: 0 var(--ref-spacing-xxs); background: var(--ref-color-grey-20); }
        .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

        input[type=range] {
            --track: 4px; width: 140px; height: 24px; margin: 0; background: transparent; cursor: pointer; appearance: none; -webkit-appearance: none;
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
    private static seq = 0;
    readonly id = `crop-tools-${++CropToolbarComponent.seq}`;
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
