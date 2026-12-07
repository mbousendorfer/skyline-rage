import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SelectionDropdownComponent, SelectionDropdownItem, SelectionDropdownTriggerDirective } from '@agorapulse/ui-components/selection-dropdown';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { ComposeStateService, LabelRule } from '../compose-state';

/**
 * Prod `ap-tags` in the composer: the DS selection dropdown of labels. Main shows it as the stroked `tag`
 * icon button (red while a mandatory rule is unmet, blue once the post has labels). The header variants
 * (flags `labels-header-*`) reuse it as a labelled button, scoped to one rule or to the labels outside every rule.
 * Divergences: group headers in sentence case (prod « REQUIRED - {rule} »), no « Manage labels ».
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-labels-select',
    // Only a filled rule may shrink: « Required » and « Labels (n) » always read in full.
    host: { '[class.fixed]': '!rule() || ruleUnmet()' },
    imports: [ButtonComponent, IconButtonComponent, SelectionDropdownComponent, SelectionDropdownTriggerDirective, TooltipDirective],
    template: `
        @if (trigger() === 'icon') {
            <ap-icon-button #anchor type="stroked" symbolId="tag" ariaLabel="Labels" [color]="color()"
                [apSelectionDropdownTrigger]="dropdown"
                [apTooltip]="tooltip()" apTooltipPosition="bottom" [apTooltipShowDelay]="200"></ap-icon-button>
        } @else {
            <ap-button #anchor [config]="{ style: 'stroked-transparent', color: color() === 'red' ? 'red' : 'grey' }"
                [symbolId]="scope() === 'all' && !rule() ? 'tag--plus' : 'chevron-down'" [symbolPosition]="scope() === 'all' && !rule() ? 'left' : 'right'"
                [ariaLabel]="ariaLabel()" [apSelectionDropdownTrigger]="dropdown"
                [apTooltip]="tooltip()" [apTooltipDisabled]="!rule()" apTooltipPosition="bottom" [apTooltipShowDelay]="400"><span class="text">{{ text() }}</span>@if (more()) { <span class="more">+{{ more() }}</span> }</ap-button>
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
        :host(.fixed) { flex-shrink: 0; }
        /* A long label name truncates instead of pushing the header apart; the tooltip carries the full value. */
        ap-button { display: flex; min-width: 0; max-width: 320px; }
        ap-button ::ng-deep button { min-width: 0; max-width: 100%; }
        .text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .more { flex-shrink: 0; margin-left: var(--ref-spacing-xxxs); }
    `],
})
export class LabelsSelectComponent {
    private readonly state = inject(ComposeStateService);
    private readonly anchor = viewChild.required('anchor', { read: ElementRef });
    private readonly dropdown = viewChild.required<SelectionDropdownComponent>('dropdown');

    /** Main's icon button, or a labelled button for the header. */
    readonly trigger = input<'icon' | 'button'>('icon');
    /** Restricts the dropdown to one mandatory rule's labels. */
    readonly rule = input<LabelRule | null>(null);
    /** Without a rule: every label (prod), or only the labels no rule owns. */
    readonly scope = input<'all' | 'others'>('all');
    readonly opened = output<void>();
    readonly closed = output<void>();

    search = signal('');

    private byId = computed(() => new Map(this.state.labels().map(l => [l.id, l.name])));
    private ruled = computed(() => new Set(this.state.labelRules().flatMap(r => r.labelIds)));

    /** The label ids this instance lists. */
    private scopeIds = computed(() => {
        const rule = this.rule();
        if (rule) return rule.labelIds;
        const all = this.state.labels().map(l => l.id);
        return this.scope() === 'others' ? all.filter(id => !this.ruled().has(id)) : all;
    });

    /** Applied labels inside the scope, in the order they were applied. */
    private appliedNames = computed(() => {
        const scope = new Set(this.scopeIds());
        return this.state.postLabelIds().filter(id => scope.has(id)).map(id => this.byId().get(id) ?? id);
    });

    protected ruleUnmet = computed(() => {
        const rule = this.rule();
        return !!rule && this.state.unsatisfiedLabelRules().some(r => r.id === rule.id);
    });

    color = computed(() => {
        if (this.rule()) return this.ruleUnmet() && this.state.labelsBlocking() ? 'red' : 'none';
        if (this.trigger() === 'button') return 'none'; // the header's rule triggers carry the warning
        return this.state.unsatisfiedLabelRules().length > 0 ? 'red' : this.state.postLabelIds().length > 0 ? 'blue' : 'none';
    });

    text = computed(() => {
        const rule = this.rule();
        const names = this.appliedNames();
        if (rule) {
            if (!names.length) return `${rule.name}: ${this.state.labelsBlocking() ? 'Required' : 'None'}`;
            return `${rule.name}: ${names[0]}`;
        }
        if (this.scope() === 'others') return names.length ? `Labels (${names.length})` : 'Labels';
        return 'Add label';
    });

    /** « +n » sits outside the truncated text, so a long first label never hides that there are more. */
    more = computed(() => this.rule() ? Math.max(this.appliedNames().length - 1, 0) : 0);

    ariaLabel = computed(() => {
        const rule = this.rule();
        if (!rule) return this.text();
        const names = this.appliedNames();
        return `${rule.name}, required label rule: ${names.length ? names.join(', ') : 'no label applied'}`;
    });

    tooltip = computed(() => {
        const rule = this.rule();
        const names = this.appliedNames();
        if (rule) return names.length ? `${rule.name}: ${names.join(', ')}` : `Apply at least one ${rule.name} label`;
        return names.length ? `Labels: ${names.join(', ')}` : 'Labels';
    });

    title = computed(() => this.rule()?.name ?? 'Apply labels');

    /** Rule groups first, then every other label (prod order). A scoped instance lists its own labels, ungrouped. */
    items = computed<SelectionDropdownItem[]>(() => {
        const applied = new Set(this.state.postLabelIds());
        const item = (id: string, groupLabel?: string): SelectionDropdownItem =>
            ({ htmlId: `label-${id}`, selected: applied.has(id), i18n: { label: this.byId().get(id) ?? id, group: groupLabel } });
        if (this.rule() || this.scope() === 'others') return this.scopeIds().map(id => item(id));
        const inRules = this.state.labelRules().flatMap(r => r.labelIds.map(id => item(id, `Required - ${r.name}`)));
        const others = this.state.labels().filter(l => !this.ruled().has(l.id)).map(l => item(l.id, 'Labels'));
        return [...inRules, ...others];
    });

    /** No creation inside a rule: a new label would belong to no rule, so it could never satisfy it. */
    createText = computed(() => {
        if (this.rule()) return '';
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
                const rule = this.rule();
                if (rule ? rule.id !== this.state.unsatisfiedLabelRules()[0]?.id : this.trigger() !== 'icon') return;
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
