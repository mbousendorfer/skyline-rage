import { OverflowListComponent } from '@agorapulse/ui-components/overflow-list';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, viewChild } from '@angular/core';
import { FlagService } from '../../dev-flags/flags';
import { ComposeStateService } from '../compose-state';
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
 * as removable chips, a « Missing: … » indication while mandatory rules are unmet, then « Add label ».
 * The indication opens the same picker as « Add label »: its « Required - … » groups come first.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-labels-header',
    imports: [ButtonComponent, LabelsSelectComponent, OverflowListComponent, TooltipDirective],
    template: `
        @if (on()) {
            @if (chips().length) {
                <ap-overflow-list class="chips" mode="tooltip" removable [items]="chips()" [trackBy]="trackChip" (remove)="remove($event)" />
            }
            @if (missing().length) {
                <ap-button class="missing" [config]="{ style: 'ghost', color: state.labelsBlocking() ? 'red' : 'grey' }" symbolId="error" symbolPosition="left"
                    [ariaLabel]="'Missing required labels: ' + missingAll()" (click)="add.open()"
                    [apTooltip]="'Apply at least one label for each: ' + missingAll()" apTooltipPosition="bottom" [apTooltipShowDelay]="400"
                    ><span class="text">Missing: {{ missingShort() }}</span></ap-button>
            }
            <app-labels-select #add class="add" trigger="button" (opened)="pickerOpen = true" (closed)="pickerClosed()"></app-labels-select>
        }
    `,
    styles: [`
        :host { display: flex; align-items: center; justify-content: flex-end; gap: var(--ref-spacing-xs); flex: 1; min-width: 0; margin: 0 var(--ref-spacing-sm); }
        :host:empty { display: none; }
        /* The list measures its chips against the room it is given and folds the rest behind its own « +N »:
           it takes all the free width, and its row sits on the right so the chips stay next to the indication. */
        .chips { flex: 1 1 0; min-width: 0; }
        .chips ::ng-deep .overflow-row { justify-content: flex-end; }
        /* Two category names at most, then « +N »; a long name truncates, the tooltip carries them all. */
        .missing { display: flex; min-width: 0; max-width: 320px; flex-shrink: 0; }
        .missing ::ng-deep button { min-width: 0; max-width: 100%; }
        .text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .add { flex-shrink: 0; }
    `],
})
export class LabelsHeaderComponent {
    protected readonly state = inject(ComposeStateService);
    protected readonly on = labelsInHeader();
    private readonly injector = inject(Injector);
    private readonly add = viewChild<LabelsSelectComponent>('add');

    chips = computed(() => {
        const byId = new Map(this.state.labels().map(l => [l.id, l.name]));
        return this.state.postLabelIds().map(id => ({ id, text: byId.get(id) ?? id }));
    });
    trackChip = (chip: { id: string }) => chip.id;

    missing = computed(() => this.state.unsatisfiedLabelRules().map(r => r.name));
    missingAll = computed(() => this.missing().join(', '));
    /** « Campaign, Content type +3 »: a third name alone shows in full rather than as « +1 ». */
    missingShort = computed(() => {
        const m = this.missing();
        return m.length > 3 ? `${m.slice(0, 2).join(', ')} +${m.length - 2}` : m.join(', ');
    });

    constructor() {
        const name = new URLSearchParams(location.search).get('demo') ?? '';
        DEMOS[name]?.(this.state);
    }

    /** The DS dropdown also emits `closed` while it initialises: only a real close moves focus. */
    protected pickerOpen = false;
    pickerClosed(): void {
        if (!this.pickerOpen) return;
        this.pickerOpen = false;
        this.refocus();
    }

    remove(chip: { id: string }): void {
        this.state.postLabelIds.update(ids => ids.filter(id => id !== chip.id));
        this.refocus();
    }

    /** The indication or chip that had focus is gone: « Add label » takes it, so the keyboard never falls back to the page. */
    private refocus(): void {
        // Only when focus fell to the page: a click elsewhere keeps its own focus.
        afterNextRender(() => { if (document.activeElement === document.body) this.add()?.focus(); }, { injector: this.injector });
    }
}
