// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal } from '@angular/core';
import { HistoryChange } from './history-events';

/**
 * Proto addition, not in prod (its history events carry no diff): what an edit changed, folded by default so the log
 * stays dense. Each changed part is named; text shows removed words struck through and added words highlighted.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-history-changes',
    imports: [ButtonComponent, SymbolComponent],
    template: `
        <ap-button class="toggle" [config]="{ style: 'ghost', color: 'blue' }" (click)="open.set(!open())">
            {{ open() ? 'Hide changes' : summary() }}
            <ap-symbol size="xs" [symbolId]="open() ? 'chevron-up' : 'chevron-down'"></ap-symbol>
        </ap-button>
        @if (open()) {
            <dl class="changes">
                @for (change of changes(); track change.part) {
                    <div class="change">
                        <dt>{{ change.part }}</dt>
                        <dd>
                            @if (change.text) {
                                <span class="text">@for (seg of change.text; track $index) {@switch (seg.op) {
                                    @case ('del') {<del>{{ seg.value }}</del>}
                                    @case ('ins') {<ins>{{ seg.value }}</ins>}
                                    @default {<span>{{ seg.value }}</span>}
                                }}</span>
                            } @else {
                                {{ change.summary }}
                            }
                        </dd>
                    </div>
                }
            </dl>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; align-items: flex-start; gap: var(--ref-spacing-xxs); }
        .toggle { margin-left: calc(-1 * var(--ref-spacing-xxs)); }
        .changes {
            align-self: stretch; margin: 0; padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            display: flex; flex-direction: column; gap: var(--ref-spacing-xxs);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-sm);
        }
        dt { font-size: var(--ref-font-size-xs); line-height: var(--ref-font-line-height-xs); font-weight: var(--ref-font-weight-bold); color: var(--ref-color-grey-100); }
        dd { margin: 0; font-size: var(--ref-font-size-sm); line-height: var(--ref-font-line-height-sm); color: var(--ref-color-grey-100); overflow-wrap: anywhere; }
        del { margin-right: var(--ref-spacing-xxxs); background: var(--ref-color-red-10); text-decoration-color: var(--ref-color-red-150); }
        ins { background: var(--ref-color-green-10); text-decoration: none; }
    `],
})
export class HistoryChangesComponent {
    changes = input.required<HistoryChange[]>();
    open = signal(false);
    /** "Show changes: Text, Media" — the parts are named before opening. */
    summary = computed(() => `Show changes: ${this.changes().map(c => c.part).join(', ')}`);

    constructor() {
        // ap-button has no aria-expanded input and sets its own on the inner <button>: keep that one in step.
        const host = inject(ElementRef<HTMLElement>);
        effect(() => host.nativeElement.querySelector('.toggle button')?.setAttribute('aria-expanded', String(this.open())));
    }
}
