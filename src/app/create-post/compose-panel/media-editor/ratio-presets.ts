// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output } from '@angular/core';
import { formatRatio } from '../../media-rules';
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

interface Chip { key: string; ratio: number | null; label: string; text: string; uses: string; network?: Network; nets?: Network[] }

/**
 * Crop ratio picker. "groups" lists the prod presets network by network (direction A's rail);
 * "row" shows each distinct ratio once, its uses in the tooltip (direction B's bar). A ratio several networks
 * share is one value: every chip that carries it shows as selected.
 * Keyboard: one tab stop, arrow keys move between chips, Enter or Space applies (roving tabindex).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-ratio-presets',
    imports: [NgTemplateOutlet, SymbolComponent, TooltipDirective],
    template: `
        <div class="presets" [class.row]="layout() === 'row'" [class.groups]="layout() === 'groups'" role="group" aria-label="Crop ratio" (keydown)="onKey($event)">
            @if (layout() === 'groups') {
                <div class="group wide"><ng-container *ngTemplateOutlet="chipTpl; context: { $implicit: original() }"></ng-container></div>
                @for (g of groups(); track g.network) {
                    <div class="group" [class.wide]="g.chips.length > 1">
                        <span class="group-title"><ap-symbol [symbolId]="g.symbol" size="sm"></ap-symbol>{{ g.title }}</span>
                        <div class="chips" [class.single]="g.chips.length === 1">
                            @for (c of g.chips; track c.key) { <ng-container *ngTemplateOutlet="chipTpl; context: { $implicit: c }"></ng-container> }
                        </div>
                    </div>
                }
            } @else {
                @for (c of distinct(); track c.key) { <ng-container *ngTemplateOutlet="chipTpl; context: { $implicit: c }"></ng-container> }
            }
        </div>

        <ng-template #chipTpl let-c>
            @let on = isOn(c.ratio);
            <button type="button" class="chip" [class.on]="on" [disabled]="disabled()"
                    [attr.aria-pressed]="on" [attr.tabindex]="c.key === focusKey() ? 0 : -1" [attr.data-key]="c.key"
                    [attr.aria-label]="c.text + ', ' + c.uses"
                    [apTooltip]="layout() === 'row' ? c.uses : ''" apTooltipPosition="top"
                    (click)="pick.emit(c.ratio)">
                @let sz = shape(c.ratio ?? naturalRatio());
                <span class="shape-box" aria-hidden="true"><span class="shape" [style.width.px]="sz.w" [style.height.px]="sz.h"></span></span>
                @if (layout() === 'groups') {
                    <span class="chip-label">{{ c.label }}</span>
                    <span class="chip-ratio">{{ c.text }}</span>
                } @else {
                    <span class="chip-label">{{ c.label }}</span>
                    <!-- "Best for": the networks as icons, named in the tooltip and the accessible name. -->
                    @if (c.nets?.length) {
                        <span class="nets" aria-hidden="true">@for (n of c.nets; track n) { <ap-symbol [symbolId]="symbolOf(n)" size="xs"></ap-symbol> }</span>
                    }
                }
            </button>
        </ng-template>
    `,
    styles: [`
        :host { display: block; }
        .presets { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        /* Groups with one preset (LinkedIn, X) pair up on a row: the rail stays short. */
        .presets.groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ref-spacing-xs) var(--ref-spacing-xxs); }
        .group.wide { grid-column: 1 / -1; }
        .presets.row { flex-direction: row; flex-wrap: wrap; gap: var(--ref-spacing-xxs); }
        .group { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .group-title {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxs); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height);
        }
        .chips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ref-spacing-xxs); }
        .chips.single { grid-template-columns: minmax(0, 1fr); }
        .chip {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs); min-height: 36px; padding: 0 var(--ref-spacing-xs) 0 var(--ref-spacing-xxs);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md); background: var(--ref-color-white);
            font: inherit; color: var(--sys-text-color-default); text-align: left; cursor: pointer;
            &:hover:not(:disabled) { border-color: var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
            &.on { border-color: var(--ref-color-electric-blue-100); background: var(--ref-color-electric-blue-05); }
            &:disabled { cursor: not-allowed; color: var(--ref-color-grey-60); background: var(--ref-color-grey-05); border-color: var(--ref-color-grey-20); }
        }
        .row .chip { min-height: 36px; padding: 0 var(--ref-spacing-xs) 0 var(--ref-spacing-xxs); }
        /* The ratio drawn in a 20px box: a filled shape, not a border (house rule). */
        .shape-box { display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; flex-shrink: 0; }
        .shape { display: block; border-radius: 2px; background: var(--ref-color-grey-20); }
        .chip.on:not(:disabled) .shape { background: var(--ref-color-electric-blue-100); }
        .chip:disabled .nets, .chip:disabled .chip-ratio { opacity: 0.5; }
        .chip-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); }
        .nets { display: inline-flex; gap: 2px; margin-left: var(--ref-spacing-xxxs); }
        .row .chip-label { flex: none; }
        .chip-ratio { color: var(--ref-color-grey-80); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); font-variant-numeric: tabular-nums; }
        @media (prefers-reduced-motion: no-preference) { .chip, .shape { transition: border-color 120ms ease-out, background-color 120ms ease-out; } }
    `],
})
export class RatioPresetsComponent {
    networks = input.required<Network[]>();
    /** Original ratio of the (rotated) image, for the "Original" chip. */
    naturalRatio = input.required<number>();
    value = input<number | null>(null);
    layout = input<'groups' | 'row'>('groups');
    disabled = input(false);
    pick = output<number | null>();

    private host = inject<ElementRef<HTMLElement>>(ElementRef);

    original = computed<Chip>(() => ({ key: 'original', ratio: null, label: 'Original', text: formatRatio(this.naturalRatio()), uses: 'Keep the image as uploaded' }));

    groups = computed(() => this.networks().map(n => ({
        network: n, title: NETWORK_RULES[n].label, symbol: NETWORK_RULES[n].symbol,
        chips: PRESETS[n].map<Chip>(p => ({ key: `${n}-${p.label}`, ratio: p.ratio, label: p.label, text: p.text, uses: `${NETWORK_RULES[n].label} ${p.label}`, network: n })),
    })));

    /** One chip per ratio, with every network preset that uses it. */
    distinct = computed<Chip[]>(() => {
        const seen = new Map<string, Chip>();
        for (const g of this.groups()) {
            for (const c of g.chips) {
                const e = seen.get(c.text);
                seen.set(c.text, e
                    ? { ...e, uses: `${e.uses}, ${c.uses}`, nets: e.nets!.includes(c.network!) ? e.nets : [...e.nets!, c.network!] }
                    : { ...c, key: c.text, label: c.text, nets: [c.network!] });
            }
        }
        return [{ ...this.original(), uses: 'Original, keep the image as uploaded' }, ...seen.values()];
    });

    private chips = computed(() => (this.layout() === 'row' ? this.distinct() : [this.original(), ...this.groups().flatMap(g => g.chips)]));
    /** The selected chip holds the tab stop, else the first. */
    focusKey = computed(() => (this.chips().find(c => this.isOn(c.ratio)) ?? this.chips()[0]).key);

    symbolOf(n: Network): string { return NETWORK_RULES[n].symbol; }

    /** The ratio drawn in an 18px box. */
    shape(r: number): { w: number; h: number } {
        return r >= 1 ? { w: 18, h: Math.max(4, Math.round(18 / r)) } : { w: Math.max(4, Math.round(18 * r)), h: 18 };
    }

    isOn(r: number | null): boolean {
        const v = this.value();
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
        all.forEach((b, j) => b.tabIndex = j === next ? 0 : -1);
        all[next].focus();
    }
}
