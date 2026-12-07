// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { DropdownItemSingleOneLineComponent, SelectLabelSingleComponent, SelectSingleDirective } from '@agorapulse/ui-components/select';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgLabelTemplateDirective, NgOptionTemplateDirective, NgSelectComponent } from '@ng-select/ng-select';
import { ActivityService } from './activity.service';
import { HistoryEvent, historyDayLabel } from './history-events';
import { HistoryRowComponent } from './history-row';

type Sort = 'latest' | 'oldest';
const SORT_LABEL: Record<Sort, string> = { latest: 'Latest first', oldest: 'Oldest first' };

/**
 * Prod's redesigned post history: one white card per day (Today, Yesterday, then the date),
 * each line showing its time only. Empty state as prod, though a new post shows no History tab at all.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-history-list',
    imports: [HistoryRowComponent, SymbolComponent],
    template: `
        @for (day of days(); track day.label) {
            <section class="day" [attr.aria-label]="day.label">
                <h4 class="day-header">{{ day.label }}</h4>
                <ul class="day-card">
                    @for (event of day.events; track event.id) {
                        <li><app-history-row [event]="event"></app-history-row></li>
                    }
                </ul>
            </section>
        } @empty {
            <div class="empty">
                <div class="empty-illustration"><ap-symbol size="sm" symbolId="history"></ap-symbol></div>
                <p class="empty-title">No history</p>
                <p class="empty-hint">Every change made to this post will be listed here.</p>
            </div>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); color: var(--ref-color-grey-100); }
        .day { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        /* Sticky so the day stays named while its card scrolls (proto addition). */
        .day-header {
            position: sticky; top: 0; z-index: 1; background: var(--ref-color-grey-bg);
            margin: 0; padding: var(--ref-spacing-sm) 0 var(--ref-spacing-xxs);
            font-size: var(--ref-font-size-xs); line-height: var(--ref-font-line-height-xs); font-weight: var(--ref-font-weight-bold); color: var(--ref-color-grey-80);
        }
        .day:first-of-type .day-header { padding-top: 0; }
        .day-card {
            margin: 0; padding: var(--ref-spacing-xxxs) var(--ref-spacing-xs); list-style: none;
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
        }
        /* Divider between lines, starting after the badge (prod: left 44px). */
        .day-card > li { position: relative; }
        .day-card > li:not(:last-child)::after {
            content: ''; position: absolute; right: 0; bottom: 0; left: 44px; height: 1px; background: var(--ref-color-grey-20);
        }
        .empty { display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xl) 0; text-align: center; }
        .empty-illustration {
            display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 50%; background: var(--ref-color-grey-10);
        }
        .empty-title, .empty-hint { max-width: 420px; margin: 0; }
        .empty-title { font-size: var(--ref-font-size-sm); line-height: var(--ref-font-line-height-sm); font-weight: var(--ref-font-weight-bold); }
        .empty-hint { font-size: var(--ref-font-size-xs); line-height: var(--ref-font-line-height-xs); color: var(--ref-color-grey-80); }
    `],
})
export class HistoryListComponent {
    private activity = inject(ActivityService);
    days = computed(() => {
        const events = this.activity.historySort() === 'latest' ? this.activity.history() : [...this.activity.history()].reverse();
        const days: { label: string; events: HistoryEvent[] }[] = [];
        for (const event of events) {
            const label = historyDayLabel(event.daysAgo);
            if (days.at(-1)?.label === label) days.at(-1)!.events.push(event);
            else days.push({ label, events: [event] });
        }
        return days;
    });
}

/** The history sort, in the History header row next to the title (compact header). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-history-sort',
    imports: [FormsModule, NgSelectComponent, NgOptionTemplateDirective, NgLabelTemplateDirective,
        SelectSingleDirective, SelectLabelSingleComponent, DropdownItemSingleOneLineComponent],
    template: `
        <ng-select apSelectSingle class="sort" aria-label="Sort history" [items]="sorts" [clearable]="false" [searchable]="false"
            [ngModel]="activity.historySort()" (ngModelChange)="activity.historySort.set($event)">
            <ng-template let-item="item" let-item$="item$" ng-option-tmp>
                <ap-dropdown-item-single-one-line [text]="label(item)" [selected]="item$.selected"></ap-dropdown-item-single-one-line>
            </ng-template>
            <ng-template let-item="item" ng-label-tmp>
                <ap-select-label-single displayType="text" [text]="label(item)"></ap-select-label-single>
            </ng-template>
        </ng-select>
    `,
    styles: [`.sort { width: auto; min-width: 160px; }`],
})
export class HistorySortComponent {
    protected activity = inject(ActivityService);
    readonly sorts: Sort[] = ['latest', 'oldest'];
    label = (sort: Sort) => SORT_LABEL[sort];
}
