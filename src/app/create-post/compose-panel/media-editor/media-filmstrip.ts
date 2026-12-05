// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';
import { MediaItem } from '../../compose-state';
import { MediaViewComponent } from '../../media-view';
import { SeverityIconComponent } from '../../severity-icon';

export interface FilmstripState {
    edited: boolean;
    issue?: { type: 'error' | 'warning'; text: string };
}

/**
 * Every media of the post, to move between them without leaving the editor. Each thumbnail shows the draft as it
 * will publish (crop, thumbnail) and its state: edited (dot), network rule (severity icon, re-checked on the draft).
 * A tablist: one tab stop, arrow keys move and select, Home / End.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-filmstrip',
    imports: [MediaViewComponent, SeverityIconComponent, SymbolComponent, TooltipDirective],
    host: { '[class.vertical]': "orientation() === 'vertical'" },
    template: `
        <div class="strip" role="tablist" aria-label="Media of the post" [attr.aria-orientation]="orientation()" (keydown)="onKey($event)">
            @for (m of items(); track m.id; let i = $index) {
                @let st = states()[m.id];
                @let on = m.id === currentId();
                <button type="button" class="item" role="tab" [attr.aria-selected]="on" [attr.tabindex]="on ? 0 : -1"
                        [attr.aria-label]="label(m, i, st)" [apTooltip]="st?.issue?.text ?? ''" apTooltipPosition="top"
                        (click)="select.emit(m.id)">
                    <app-media-view [item]="m" altText=""></app-media-view>
                    @if (m.type === 'video') { <span class="kind" aria-hidden="true"><ap-symbol symbolId="video" size="xs"></ap-symbol></span> }
                    @if (st?.issue; as issue) { <span class="issue" aria-hidden="true"><app-severity-icon [type]="issue.type"></app-severity-icon></span> }
                    @if (st?.edited) { <span class="edited" aria-hidden="true"></span> }
                    <span class="index" aria-hidden="true">{{ i + 1 }}</span>
                </button>
            }
        </div>
    `,
    styles: [`
        :host { display: block; min-width: 0; }
        .strip { display: flex; gap: var(--ref-spacing-xxs); overflow-x: auto; padding: 3px; scrollbar-width: thin; }
        :host(.vertical) .strip { flex-direction: column; overflow-x: visible; overflow-y: auto; max-height: 100%; }
        .item {
            position: relative; flex-shrink: 0; width: 64px; height: 64px; padding: 0; border: none; cursor: pointer;
            border-radius: var(--sys-border-radius-md); overflow: hidden; background: var(--ref-color-grey-05);
            app-media-view { width: 100%; height: 100%; pointer-events: none; }
            &::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px var(--ref-color-grey-20); pointer-events: none; }
            &:hover::after { box-shadow: inset 0 0 0 1px var(--ref-color-electric-blue-100); }
            &[aria-selected="true"]::after { box-shadow: inset 0 0 0 2px var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
        }
        .issue { position: absolute; top: 2px; left: 2px; display: flex; border-radius: 50%; background: var(--ref-color-white); }
        .kind { position: absolute; bottom: 2px; right: 2px; display: flex; padding: 2px; border-radius: var(--sys-border-radius-sm); background: var(--ref-color-white); color: var(--sys-text-color-default); }
        /* Edited: a dot, the convention of unsaved documents. */
        .edited { position: absolute; top: 4px; right: 4px; width: 8px; height: 8px; border-radius: 50%; background: var(--ref-color-electric-blue-100); box-shadow: 0 0 0 2px var(--ref-color-white); }
        .index {
            position: absolute; bottom: 2px; left: 2px; min-width: 16px; padding: 0 3px; box-sizing: border-box; text-align: center;
            border-radius: var(--sys-border-radius-sm); background: var(--ref-color-white); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-caption-size); line-height: 16px; font-variant-numeric: tabular-nums;
        }
    `],
})
export class MediaFilmstripComponent {
    items = input.required<MediaItem[]>();
    currentId = input.required<number>();
    states = input<Record<number, FilmstripState>>({});
    orientation = input<'horizontal' | 'vertical'>('horizontal');
    select = output<number>();

    private host = inject<ElementRef<HTMLElement>>(ElementRef);

    label(m: MediaItem, i: number, st?: FilmstripState): string {
        const parts = [`${m.type === 'video' ? 'Video' : 'Image'} ${i + 1} of ${this.items().length}`];
        if (st?.edited) parts.push('edited');
        if (st?.issue) parts.push(st.issue.text);
        return parts.join(', ');
    }

    onKey(e: KeyboardEvent): void {
        const list = this.items();
        const i = list.findIndex(m => m.id === this.currentId());
        const back = this.orientation() === 'vertical' ? 'ArrowUp' : 'ArrowLeft';
        const fwd = this.orientation() === 'vertical' ? 'ArrowDown' : 'ArrowRight';
        const next = e.key === fwd ? i + 1 : e.key === back ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : -2;
        if (next === -2 || next < 0 || next >= list.length) return;
        e.preventDefault();
        this.select.emit(list[next].id);
        // Buttons are tracked by media id, so the nth one is the target before the selection re-renders.
        this.host.nativeElement.querySelectorAll<HTMLElement>('button.item')[next]?.focus();
    }
}
