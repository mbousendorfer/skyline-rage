// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivityService, byDay } from './activity.service';
import { HistoryRowComponent } from './history-row';

/** The post history, newest first, under prod's day headers (Today, Yesterday, then the date). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-history-list',
    imports: [HistoryRowComponent],
    template: `
        @for (group of groups(); track group.day) {
            <section class="day">
                <h4 class="day-title">{{ group.day }}</h4>
                @for (entry of group.items; track entry.id) {
                    <app-history-row [entry]="entry"></app-history-row>
                }
            </section>
        } @empty {
            <p class="empty">No history available.</p>
        }
    `,
    styles: [`
        :host { display: flex; flex-direction: column; gap: var(--ref-spacing-md); }
        .day { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .day-title { margin: 0; font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); color: var(--sys-text-color-default); }
        .empty { margin: 0; font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); }
    `],
})
export class HistoryListComponent {
    private activity = inject(ActivityService);
    groups = computed(() => byDay(this.activity.history()));
}
