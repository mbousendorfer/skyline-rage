// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output, signal } from '@angular/core';
import { MediaItem } from '../../compose-state';
import { formatRatio, MediaCrop, ratioOf } from '../../media-rules';
import { Network, NETWORK_RULES } from '../../network-rules';

interface Preset { label: string; ratio: number; text: string }
/** Prod cropper presets (publishing-image-cropper `ngOnInit`), labels from `cropper.modal.*`. */
export const PRESETS: Record<Network, Preset[]> = {
    facebook: [{ label: 'Post', ratio: 1.91, text: '1.91:1' }, { label: 'Highlighted', ratio: 1.67, text: '1.67:1' }, { label: 'Carousel', ratio: 1, text: '1:1' }],
    instagram: [
        { label: 'Landscape', ratio: 1.91, text: '1.91:1' }, { label: 'Portrait', ratio: 4 / 5, text: '4:5' }, { label: 'Standard', ratio: 3 / 4, text: '3:4' },
        { label: 'Story', ratio: 9 / 16, text: '9:16' }, { label: 'Square', ratio: 1, text: '1:1' },
    ],
    twitter: [{ label: 'Post', ratio: 2, text: '2:1' }],
    linkedin: [{ label: 'Post', ratio: 1.91, text: '1.91:1' }],
};

/** The ratio is drawn in an 18px box: the long side fills it, the short side follows (4px minimum). */
const SHAPE = 18;

interface Chip { key: string; ratio: number | null; label: string; text: string; name: string; w: number; h: number }
interface Group { key: string; title: string | null; symbol: string | null; chips: Chip[] }

/**
 * Crop ratio picker ("Recommended sizes by network", Figma Cropper Additions): the prod presets network by network,
 * one row each with the ratio drawn, the prod label and the ratio in a pill. One column; the rail scrolls.
 * A ratio several networks share is one value: every chip that carries it is selected.
 * Keyboard: one tab stop, arrow keys move between chips, Home / End, Enter or Space applies (roving tabindex).
 *
 * DS exception: no DS "visual choice" control (chips are filters or tags, the segmented control can't hold ten
 * options). Built from tokens per the Figma: grey-05 row, grey-20 pill; selected: blue-05 row, blue-60 border,
 * blue-150 text, blue-20 pill, blue shape. Hover: electric blue border (house card hover).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-ratio-presets',
    imports: [SymbolComponent],
    template: `
        <div class="presets" role="group" aria-label="Crop ratio" (keydown)="onKey($event)">
            @for (g of groups(); track g.key) {
                <div class="group">
                    @if (g.title) {
                        <span class="group-title"><ap-symbol [symbolId]="g.symbol!" size="sm"></ap-symbol>{{ g.title }}</span>
                    }
                    <div class="chips">
                        @for (c of g.chips; track c.key) {
                            @let on = isOn(c.ratio);
                            <button type="button" class="chip" [class.on]="on" [disabled]="disabled()"
                                    [attr.aria-pressed]="on" [attr.aria-label]="c.name + ', ' + c.text"
                                    [attr.tabindex]="c.key === focusKey() ? 0 : -1"
                                    (focus)="focused.set(c.key)" (click)="pick.emit(c.ratio)">
                                <span class="shape-box" aria-hidden="true"><span class="shape" [style.width.px]="c.w" [style.height.px]="c.h"></span></span>
                                <span class="label">{{ c.label }}</span>
                                <span class="ratio">{{ c.text }}</span>
                            </button>
                        }
                    </div>
                </div>
            }
        </div>
    `,
    styles: [`
        :host { display: block; }
        .presets { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .group { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); min-width: 0; }
        .group-title {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxs); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
        }
        .chips { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .chip {
            display: flex; align-items: center; gap: var(--ref-spacing-xs); height: 36px; padding: 0 var(--ref-spacing-xxs) 0 var(--ref-spacing-xs);
            border: 1px solid transparent; border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-05);
            font: inherit; color: var(--ref-color-grey-100); text-align: left; cursor: pointer;
            &:hover:not(:disabled) { border-color: var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 1px; }
            &.on { border-color: var(--ref-color-electric-blue-60); background: var(--ref-color-electric-blue-05); color: var(--ref-color-electric-blue-150); }
            /* Locked: no blue anywhere (blue means interactive); the current ratio keeps a darker shape. */
            &:disabled { cursor: not-allowed; border-color: transparent; background: var(--ref-color-grey-05); color: var(--ref-color-grey-60); }
        }
        .shape-box { display: flex; align-items: center; justify-content: center; width: 18px; height: 18px; flex-shrink: 0; }
        /* A filled shape, not an outline; blue once it is the crop. */
        .shape { display: block; border-radius: 2px; background: var(--ref-color-grey-40); }
        .chip.on .shape { background: var(--ref-color-electric-blue-100); }
        .chip:disabled .shape { background: var(--ref-color-grey-20); }
        .chip.on:disabled .shape { background: var(--ref-color-grey-60); }
        .label { white-space: nowrap; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); }
        .ratio {
            margin-left: auto; padding: 2px var(--ref-spacing-xxs); border-radius: var(--sys-border-radius-sm); background: var(--ref-color-grey-20);
            white-space: nowrap; color: var(--ref-color-grey-100); font-variant-numeric: tabular-nums;
            font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height);
        }
        .chip.on .ratio { background: var(--ref-color-electric-blue-20); color: var(--ref-color-electric-blue-150); }
        .chip:disabled .ratio { background: var(--ref-color-grey-10); color: var(--ref-color-grey-60); }
        @media (prefers-reduced-motion: no-preference) { .chip, .shape { transition: border-color 120ms ease-out, background-color 120ms ease-out; } }
    `],
})
export class RatioPresetsComponent {
    networks = input.required<Network[]>();
    item = input.required<MediaItem>();
    crop = input.required<MediaCrop>();
    disabled = input(false);
    pick = output<number | null>();

    private host = inject<ElementRef<HTMLElement>>(ElementRef);

    groups = computed<Group[]>(() => {
        // "Original" follows a quarter turn: a portrait rotated 90° is a landscape.
        const natural = ratioOf({ ...this.item(), crop: { ...this.crop(), ratio: null } });
        const chip = (key: string, ratio: number | null, label: string, text: string, name: string): Chip => ({ key, ratio, label, text, name, ...shape(ratio ?? natural) });
        return [
            { key: 'original', title: null, symbol: null, chips: [chip('original', null, 'Original', formatRatio(natural), 'Original')] },
            ...this.networks().map(n => ({
                key: n, title: NETWORK_RULES[n].label, symbol: NETWORK_RULES[n].symbol,
                chips: PRESETS[n].map(p => chip(`${n}-${p.label}`, p.ratio, p.label, p.text, `${NETWORK_RULES[n].label} ${p.label}`)),
            })),
        ];
    });

    /** The last focused chip; null until the list is entered. */
    focused = signal<string | null>(null);
    /** One tab stop: the last focused chip, else the first selected one, else the first. */
    focusKey = computed(() => {
        const all = this.groups().flatMap(g => g.chips);
        return (all.find(c => c.key === this.focused()) ?? all.find(c => this.isOn(c.ratio)) ?? all[0]).key;
    });

    isOn(r: number | null): boolean {
        const v = this.crop().ratio;
        return r === null ? v == null : v != null && Math.abs(v - r) < 0.01;
    }

    onKey(e: KeyboardEvent): void {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        const all = [...this.host.nativeElement.querySelectorAll<HTMLButtonElement>('button.chip')];
        const i = all.indexOf(document.activeElement as HTMLButtonElement);
        if (i < 0) return;
        let next = -1;
        if (step) next = (i + step + all.length) % all.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = all.length - 1;
        if (next < 0) return;
        e.preventDefault();
        all[next].focus();
    }
}

function shape(r: number): { w: number; h: number } {
    return r >= 1 ? { w: SHAPE, h: Math.max(4, Math.round(SHAPE / r)) } : { w: Math.max(4, Math.round(SHAPE * r)), h: SHAPE };
}
