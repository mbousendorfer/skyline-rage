import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SelectionDropdownComponent, SelectionDropdownItem, SelectionDropdownTriggerDirective } from '@agorapulse/ui-components/selection-dropdown';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { ComposeStateService } from '../compose-state';

/**
 * Prod `ap-tags` in the composer: the DS selection dropdown of labels. Main shows it as the stroked `tag`
 * icon button (red while a mandatory rule is unmet, blue once the post has labels). With the flag
 * `labels-in-header`, the header reuses it as « Add label », a `tag--plus` icon button.
 * Divergences: group headers in sentence case (prod « REQUIRED - {rule} »), no « Manage labels ».
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-labels-select',
    imports: [IconButtonComponent, SelectionDropdownComponent, SelectionDropdownTriggerDirective, TooltipDirective],
    template: `
        <ap-icon-button #anchor type="stroked" [symbolId]="trigger() === 'icon' ? 'tag' : 'tag--plus'" [ariaLabel]="trigger() === 'icon' ? 'Labels' : 'Add label'" [color]="color()"
            [apSelectionDropdownTrigger]="dropdown"
            [apTooltip]="tooltip()" apTooltipPosition="bottom" [apTooltipShowDelay]="200"></ap-icon-button>
        <ap-selection-dropdown #dropdown
            [placement]="trigger() === 'button' ? 'bottom-end' : undefined"
            [i18n]="{ title: 'Apply labels', footerButton: createText() }"
            [items]="items()"
            [(searchTerm)]="search"
            footerButtonSymbolId="plus"
            (opened)="opened.emit()"
            (closed)="closed.emit()"
            (selectionChange)="select($event)"
            (footerButtonClick)="create()"></ap-selection-dropdown>
    `,
    styles: [`:host { display: inline-flex; }`],
})
export class LabelsSelectComponent {
    private readonly state = inject(ComposeStateService);
    private readonly anchor = viewChild.required('anchor', { read: ElementRef });
    private readonly dropdown = viewChild.required<SelectionDropdownComponent>('dropdown');

    /** Main's `tag` icon button, or the header's « Add label ». */
    readonly trigger = input<'icon' | 'button'>('icon');
    readonly opened = output<void>();
    readonly closed = output<void>();

    search = signal('');

    private byId = computed(() => new Map(this.state.labels().map(l => [l.id, l.name])));

    color = computed(() => {
        if (this.trigger() === 'button') return 'none'; // the header's « Missing » indication carries the warning
        return this.state.unsatisfiedLabelRules().length > 0 ? 'red' : this.state.postLabelIds().length > 0 ? 'blue' : 'none';
    });

    tooltip = computed(() => {
        const names = this.state.postLabelIds().map(id => this.byId().get(id) ?? id);
        const base = this.trigger() === 'icon' ? 'Labels' : 'Add label';
        return names.length && this.trigger() === 'icon' ? `${base}: ${names.join(', ')}` : base;
    });

    /** Rule groups first, then every other label (prod order). */
    items = computed<SelectionDropdownItem[]>(() => {
        const applied = new Set(this.state.postLabelIds());
        const item = (id: string, groupLabel: string): SelectionDropdownItem =>
            ({ htmlId: `label-${id}`, selected: applied.has(id), i18n: { label: this.byId().get(id) ?? id, group: groupLabel } });
        const ruled = new Set(this.state.labelRules().flatMap(r => r.labelIds));
        const inRules = this.state.labelRules().flatMap(r => r.labelIds.map(id => item(id, `Required - ${r.name}`)));
        const others = this.state.labels().filter(l => !ruled.has(l.id)).map(l => item(l.id, 'Labels'));
        return [...inRules, ...others];
    });

    createText = computed(() => {
        const term = this.search().trim();
        const exists = this.state.labels().some(l => l.name.toLowerCase() === term.toLowerCase());
        return term && !exists ? `Create label "${term}"` : '';
    });

    constructor() {
        // Only requests made after this instance exists: switching tabs must not reopen it.
        const seen = this.state.labelsPickerRequested();
        effect(() => {
            if (this.state.labelsPickerRequested() === seen) return;
            // Only one instance is mounted: main's icon button, or the header's « Add label » with the flag on.
            untracked(() => this.open());
        });
    }

    open(): void {
        const el: HTMLElement = this.anchor().nativeElement;
        el.scrollIntoView({ block: 'nearest' });
        this.dropdown().open(el);
    }

    select(items: SelectionDropdownItem[]): void {
        const picked = items.filter(i => i.selected).map(i => i.htmlId.replace(/^label-/, ''));
        if (this.trigger() === 'icon') { this.state.postLabelIds.set(picked); return; } // main, unchanged
        // The header's chips keep the order labels were applied in.
        this.state.postLabelIds.update(ids => [...ids.filter(id => picked.includes(id)), ...picked.filter(id => !ids.includes(id))]);
    }

    create(): void {
        this.state.createLabel(this.search().trim());
        this.search.set('');
    }

    /** Lets the header put focus back on « Add label » after its neighbour disappears. */
    focus(): void {
        const el: HTMLElement = this.anchor().nativeElement;
        (el.querySelector('button') ?? el).focus();
    }
}
