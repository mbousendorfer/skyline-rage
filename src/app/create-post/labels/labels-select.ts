import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SelectionDropdownComponent, SelectionDropdownItem, SelectionDropdownTriggerDirective } from '@agorapulse/ui-components/selection-dropdown';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { ComposeStateService, LabelRule } from '../compose-state';

/**
 * Prod `ap-tags` in the composer: the DS selection dropdown of labels. Main shows it as the stroked `tag`
 * icon button (red while a mandatory rule is unmet, blue once the post has labels). With the flag
 * `labels-in-header`, the header reuses it: « Add label » as a `tag--plus` icon button, a labelled button per mandatory rule, or the
 * rules that don't fit, folded into one flat list grouped by rule (ADS has no nested dropdown).
 * Divergences: group headers in sentence case (prod « REQUIRED - {rule} »), no « Manage labels ».
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-labels-select',
    imports: [ButtonComponent, IconButtonComponent, SelectionDropdownComponent, SelectionDropdownTriggerDirective, TooltipDirective],
    template: `
        @if (trigger() === 'icon' || !rules().length) {
            <ap-icon-button #anchor type="stroked" [symbolId]="trigger() === 'icon' ? 'tag' : 'tag--plus'" [ariaLabel]="trigger() === 'icon' ? 'Labels' : 'Add label'" [color]="color()"
                [apSelectionDropdownTrigger]="dropdown"
                [apTooltip]="tooltip()" apTooltipPosition="bottom" [apTooltipShowDelay]="200"></ap-icon-button>
        } @else {
            <ap-button #anchor [config]="color() === 'red' ? { style: 'stroked-transparent', color: 'red' } : { style: 'stroked', color: 'grey' }"
                symbolId="chevron-down" symbolPosition="right"
                [ariaLabel]="ariaLabel()" [apSelectionDropdownTrigger]="dropdown"
                [apTooltip]="tooltip()" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                ><span class="label"><span class="text">{{ text() }}</span>@if (status()) {<span class="status">: {{ status() }}</span>}</span></ap-button>
        }
        <ap-selection-dropdown #dropdown
            [placement]="trigger() === 'button' ? 'bottom-end' : undefined"
            [i18n]="{ title: title(), footerButton: createText() }"
            [items]="items()"
            [(searchTerm)]="search"
            footerButtonSymbolId="plus"
            (opened)="opened.emit()"
            (closed)="closed.emit()"
            (selectionChange)="select($event)"
            (footerButtonClick)="create()"></ap-selection-dropdown>
    `,
    styles: [`
        :host { display: inline-flex; min-width: 0; }
        /* Several empty rules in a narrow header: the rule name truncates, « : Required » always reads in full.
           The tooltip and the accessible name carry the whole text. */
        ap-button { display: flex; min-width: 0; max-width: 320px; }
        ap-button ::ng-deep button { min-width: 0; max-width: 100%; }
        .label { display: flex; min-width: 0; }
        .text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .status { flex-shrink: 0; white-space: pre; }
    `],
})
export class LabelsSelectComponent {
    private readonly state = inject(ComposeStateService);
    private readonly anchor = viewChild.required('anchor', { read: ElementRef });
    private readonly dropdown = viewChild.required<SelectionDropdownComponent>('dropdown');

    /** Main's icon button, or a labelled button for the header. */
    readonly trigger = input<'icon' | 'button'>('icon');
    /** Restricts the dropdown to these mandatory rules' labels: one rule, or the ones folded behind « n more rules ». */
    readonly rules = input<LabelRule[]>([]);
    private rule = computed(() => this.rules().length === 1 ? this.rules()[0] : null);
    readonly opened = output<void>();
    readonly closed = output<void>();

    search = signal('');

    private byId = computed(() => new Map(this.state.labels().map(l => [l.id, l.name])));

    /** The label ids this instance lists: one rule's, or all of them. */
    private scopeIds = computed(() => this.rules().length ? this.rules().flatMap(r => r.labelIds) : this.state.labels().map(l => l.id));

    /** Applied labels inside the scope, in the order they were applied. */
    private appliedNames = computed(() => {
        const scope = new Set(this.scopeIds());
        return this.state.postLabelIds().filter(id => scope.has(id)).map(id => this.byId().get(id) ?? id);
    });

    private ruleUnmet = computed(() => {
        const ids = new Set(this.rules().map(r => r.id));
        return this.state.unsatisfiedLabelRules().some(r => ids.has(r.id));
    });

    color = computed(() => {
        if (this.rules().length) return this.ruleUnmet() && this.state.labelsBlocking() ? 'red' : 'none';
        if (this.trigger() === 'button') return 'none'; // the header's rule triggers carry the warning
        return this.state.unsatisfiedLabelRules().length > 0 ? 'red' : this.state.postLabelIds().length > 0 ? 'blue' : 'none';
    });

    /** The part that may truncate: the rule name (empty rule), « name: labels » (filled rule), or « Add label ». */
    text = computed(() => {
        const rule = this.rule();
        if (this.rules().length > 1) return `${this.rules().length} more rules`;
        if (!rule) return 'Add label';
        const names = this.appliedNames();
        return names.length ? `${rule.name}: ${names.join(', ')}` : rule.name;
    });

    /** Never truncates, on an empty rule only: « Required » while it blocks, « None » otherwise (draft, no profile). */
    status = computed(() => this.rules().length && (this.rules().length > 1 ? this.ruleUnmet() : !this.appliedNames().length) ? (this.state.labelsBlocking() ? 'Required' : 'None') : '');

    ariaLabel = computed(() => {
        const rule = this.rule();
        if (this.rules().length > 1) return `${this.rules().length} more required label rules: ${this.rules().map(r => r.name).join(', ')}`;
        if (!rule) return this.text();
        const names = this.appliedNames();
        return `${rule.name}, required label rule: ${names.length ? names.join(', ') : 'no label applied'}`;
    });

    tooltip = computed(() => {
        const rule = this.rule();
        const names = this.appliedNames();
        if (this.rules().length > 1) return `Apply at least one label for each rule: ${this.rules().map(r => r.name).join(', ')}`;
        if (rule) return names.length ? `${rule.name}: ${names.join(', ')}` : `Apply at least one ${rule.name} label`;
        const base = this.trigger() === 'icon' ? 'Labels' : 'Add label';
        return names.length ? `${base}: ${names.join(', ')}` : base;
    });

    title = computed(() => this.rule()?.name ?? (this.rules().length ? 'Required labels' : 'Apply labels'));

    /** Rule groups first, then every other label (prod order). A rule's dropdown lists its own labels, ungrouped. */
    items = computed<SelectionDropdownItem[]>(() => {
        const applied = new Set(this.state.postLabelIds());
        const item = (id: string, groupLabel?: string): SelectionDropdownItem =>
            ({ htmlId: `label-${id}`, selected: applied.has(id), i18n: { label: this.byId().get(id) ?? id, group: groupLabel } });
        if (this.rule()) return this.scopeIds().map(id => item(id));
        const ruled = new Set(this.state.labelRules().flatMap(r => r.labelIds));
        const rules = this.rules().length ? this.rules() : this.state.labelRules();
        const inRules = rules.flatMap(r => r.labelIds.map(id => item(id, `Required - ${r.name}`)));
        if (this.rules().length) return inRules;
        const others = this.state.labels().filter(l => !ruled.has(l.id)).map(l => item(l.id, 'Labels'));
        return [...inRules, ...others];
    });

    /** No creation inside a rule: a new label would belong to no rule, so it could never satisfy it. */
    createText = computed(() => {
        if (this.rules().length) return '';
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
                // One instance answers: the first unmet rule's dropdown in the header, main's icon button otherwise.
                const first = this.state.unsatisfiedLabelRules()[0]?.id;
                if (this.rules().length ? this.rules()[0].id !== first : this.trigger() !== 'icon') return;
                const el: HTMLElement = this.anchor().nativeElement;
                el.scrollIntoView({ block: 'nearest' });
                this.dropdown().open(el);
            });
        });
    }

    /** Replaces the selection inside this instance's scope only: labels outside it stay applied. */
    select(items: SelectionDropdownItem[]): void {
        const scope = new Set(this.scopeIds());
        const picked = items.filter(i => i.selected).map(i => i.htmlId.replace(/^label-/, ''));
        if (this.trigger() === 'icon') { this.state.postLabelIds.set(picked); return; } // main, unchanged
        this.state.postLabelIds.update(ids => [
            ...ids.filter(id => !scope.has(id) || picked.includes(id)), // keeps the order labels were applied in
            ...picked.filter(id => !ids.includes(id)),
        ]);
    }

    create(): void {
        this.state.createLabel(this.search().trim());
        this.search.set('');
    }

    /** Lets the header put focus back on a trigger after its neighbour disappears. */
    focus(): void {
        const el: HTMLElement = this.anchor().nativeElement;
        (el.querySelector('button') ?? el).focus();
    }
}
