import { OverflowListComponent } from '@agorapulse/ui-components/overflow-list';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, signal, viewChild } from '@angular/core';
import { FlagService } from '../../dev-flags/flags';
import { ComposeStateService, LabelRule } from '../compose-state';
import { LabelsSelectComponent } from './labels-select';

/** Flag `labels-in-header`. Call in an injection context; read the result reactively. */
export function labelsInHeader(): () => boolean {
    const flags = inject(FlagService);
    return () => flags.isOn('labels-in-header');
}

/** `?demo=labels-*` seeds the rules and the applied labels (LABELS-HEADER.md). Works with the flag off too. */
const DEMOS: Record<string, (s: ComposeStateService) => void> = {
    'labels-none': s => s.labelRules.set([]),
    'labels-empty': () => undefined,
    'labels-partial': s => s.postLabelIds.set(['black-friday-2026']),
    'labels-full': s => s.postLabelIds.set(['black-friday-2026', 'product-launch', 'educational', 'customer-story', 'employer-brand', 'behind-the-scenes']),
    'labels-draft': s => { s.isDraft.set(true); s.postLabelIds.set(['customer-story']); },
    // Five empty rules, the worst case for the header's width.
    'labels-long': s => {
        s.labels.update(l => [...l, ...['Dealer network North America and Canada', 'Corporate', 'English', 'French', 'Retail', 'Wholesale'].map(name => ({ id: name, name }))]);
        s.labelRules.update(r => [...r, { id: 'brand', name: 'Brand', labelIds: ['Dealer network North America and Canada', 'Corporate'] },
            { id: 'language', name: 'Language', labelIds: ['English', 'French'] }, { id: 'channel', name: 'Sales channel', labelIds: ['Retail', 'Wholesale'] }]);
    },
    // Free labels applied while five rules are still empty: chips and rule triggers share the width.
    'labels-mixed': s => {
        DEMOS['labels-long'](s);
        s.labels.update(l => [...l, ...['Q4 retail push', 'RV lifestyle', 'Spring open house', 'Employee advocacy'].map(name => ({ id: name, name }))]);
        s.postLabelIds.set(['customer-story', 'employer-brand', 'Q4 retail push', 'RV lifestyle', 'Spring open house', 'Employee advocacy']);
    },
    'labels-many': s => {
        s.labels.update(l => [...l, ...['Q4 retail push', 'Dealer network North America', 'RV lifestyle', 'Spring open house'].map(name => ({ id: name, name }))]);
        s.postLabelIds.set(['black-friday-2026', 'product-launch', 'spring-webinar', 'educational', 'customer-story', 'employer-brand', 'Q4 retail push', 'Dealer network North America', 'RV lifestyle', 'Spring open house']);
    },
};

/**
 * Labels in the modal header, between the title and the close button (flag `labels-in-header`): applied labels
 * as removable chips, one dropdown per unmet mandatory rule, then « Add label ». Every trigger is `app-labels-select`.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-labels-header',
    imports: [LabelsSelectComponent, OverflowListComponent],
    template: `
        @if (on()) {
            @if (chips().length) {
                <ap-overflow-list class="chips" mode="tooltip" removable [items]="chips()" [trackBy]="trackChip" (remove)="remove($event)" />
            }
            @for (rule of shownRules().slice(0, folded().length ? maxRules : undefined); track rule.id) {
                <app-labels-select trigger="button" [rules]="[rule]" (opened)="hold([rule.id], true)" (closed)="hold([rule.id], false)"></app-labels-select>
            }
            @if (folded().length) {
                <app-labels-select trigger="button" [rules]="folded()" (opened)="hold(foldedIds(), true)" (closed)="hold(foldedIds(), false)"></app-labels-select>
            }
            <app-labels-select #add class="add" trigger="button"></app-labels-select>
        }
    `,
    styles: [`
        :host { display: flex; align-items: center; justify-content: flex-end; gap: var(--ref-spacing-xs); flex: 1; min-width: 0; margin: 0 var(--ref-spacing-sm); }
        :host:empty { display: none; }
        /* The list measures its chips against the room it is given and folds the rest behind its own « +N »:
           it takes all the free width, and its row sits on the right so the chips stay next to the triggers. */
        .chips { flex: 1 1 0; min-width: 0; }
        .chips ::ng-deep .overflow-row { justify-content: flex-end; }
        .add { flex-shrink: 0; }
    `],
})
export class LabelsHeaderComponent {
    protected readonly state = inject(ComposeStateService);
    protected readonly on = labelsInHeader();
    private readonly injector = inject(Injector);
    private readonly add = viewChild<LabelsSelectComponent>('add');

    /** A rule's dropdown stays mounted while it is open, even once a pick satisfies the rule. */
    private held = signal<string[]>([]);
    shownRules = computed<LabelRule[]>(() => {
        const unmet = new Set(this.state.unsatisfiedLabelRules().map(r => r.id));
        return this.state.labelRules().filter(r => unmet.has(r.id) || this.held().includes(r.id));
    });

    chips = computed(() => {
        const byId = new Map(this.state.labels().map(l => [l.id, l.name]));
        return this.state.postLabelIds().map(id => ({ id, text: byId.get(id) ?? id }));
    });
    trackChip = (chip: { id: string }) => chip.id;

    /** ponytail: a fixed count, not a measure. Three « Rule: Required » triggers and « Add label » fit at 1280;
     *  the rest fold into one « n more rules » list. Measure the header if rule names get much longer. */
    protected readonly maxRules = 3;
    /** Two folded rules or more; a single one shows on its own. */
    folded = computed(() => this.shownRules().length > this.maxRules + 1 ? this.shownRules().slice(this.maxRules) : []);
    foldedIds = computed(() => this.folded().map(r => r.id));

    constructor() {
        const name = new URLSearchParams(location.search).get('demo') ?? '';
        DEMOS[name]?.(this.state);
    }

    hold(ruleIds: string[], open: boolean): void {
        this.held.update(ids => open ? [...ids, ...ruleIds] : ids.filter(id => !ruleIds.includes(id)));
        // Closing can unmount the trigger (rule satisfied, or the fold dissolved): refocus checks where focus landed.
        if (!open) this.refocus();
    }

    remove(chip: { id: string }): void {
        this.state.postLabelIds.update(ids => ids.filter(id => id !== chip.id));
        this.refocus();
    }

    /** The trigger or chip that had focus is gone: « Add label » takes it, so the keyboard never falls back to the page. */
    private refocus(): void {
        // Only when focus fell to the page: a click elsewhere keeps its own focus.
        afterNextRender(() => { if (document.activeElement === document.body) this.add()?.focus(); }, { injector: this.injector });
    }
}
