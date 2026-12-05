import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SelectionDropdownComponent, SelectionDropdownItem, SelectionDropdownTriggerDirective } from '@agorapulse/ui-components/selection-dropdown';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { ComposeStateService } from '../compose-state';

/**
 * Prod `ap-tags` in the composer: a stroked `tag` icon button that opens the DS selection
 * dropdown. Red while a mandatory label rule is unmet, blue once the post has labels.
 * Divergences: group headers in sentence case (prod « REQUIRED - {rule} »), no « Manage labels ».
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-labels-select',
    imports: [IconButtonComponent, SelectionDropdownComponent, SelectionDropdownTriggerDirective, TooltipDirective],
    template: `
        <ap-icon-button #trigger type="stroked" symbolId="tag" ariaLabel="Labels" [color]="color()"
            [apSelectionDropdownTrigger]="dropdown"
            [apTooltip]="tooltip()" apTooltipPosition="bottom" [apTooltipShowDelay]="200"></ap-icon-button>
        <ap-selection-dropdown #dropdown
            [i18n]="{ title: 'Apply labels', footerButton: createText() }"
            [items]="items()"
            [(searchTerm)]="search"
            footerButtonSymbolId="plus"
            (selectionChange)="select($event)"
            (footerButtonClick)="create()"></ap-selection-dropdown>
    `,
    styles: [`:host { display: inline-flex; }`],
})
export class LabelsSelectComponent {
    private readonly state = inject(ComposeStateService);
    private readonly trigger = viewChild.required('trigger', { read: ElementRef });
    private readonly dropdown = viewChild.required<SelectionDropdownComponent>('dropdown');

    search = signal('');

    private names = computed(() => {
        const byId = new Map(this.state.labels().map(l => [l.id, l.name]));
        return this.state.postLabelIds().map(id => byId.get(id) ?? '');
    });

    color = computed(() =>
        this.state.unsatisfiedLabelRules().length > 0 ? 'red' : this.state.postLabelIds().length > 0 ? 'blue' : 'none'
    );

    tooltip = computed(() => this.names().length ? `Labels: ${this.names().join(', ')}` : 'Labels');

    /** Rule groups first, then every other label (prod order). */
    items = computed<SelectionDropdownItem[]>(() => {
        const applied = new Set(this.state.postLabelIds());
        const ruleOf = new Map(this.state.labelRules().flatMap(r => r.labelIds.map(id => [id, r.name] as const)));
        const item = (id: string, name: string, groupLabel: string): SelectionDropdownItem =>
            ({ htmlId: `label-${id}`, selected: applied.has(id), i18n: { label: name, group: groupLabel } });
        const inRules = this.state.labelRules().flatMap(r =>
            r.labelIds.map(id => item(id, this.state.labels().find(l => l.id === id)?.name ?? id, `Required - ${r.name}`)));
        const others = this.state.labels().filter(l => !ruleOf.has(l.id)).map(l => item(l.id, l.name, 'Labels'));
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
            untracked(() => {
                const el: HTMLElement = this.trigger().nativeElement;
                el.scrollIntoView({ block: 'nearest' });
                this.dropdown().open(el);
            });
        });
    }

    select(items: SelectionDropdownItem[]): void {
        this.state.postLabelIds.set(items.filter(i => i.selected).map(i => i.htmlId.replace(/^label-/, '')));
    }

    create(): void {
        this.state.createLabel(this.search().trim());
        this.search.set('');
    }
}
