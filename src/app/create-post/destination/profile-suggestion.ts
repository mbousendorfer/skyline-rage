// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DestinationService } from './destination.service';

/**
 * A selection offered, never applied: the profile the composer was opened from, or the user's last selection.
 * One click checks it; until then nothing is selected.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-profile-suggestion',
    imports: [AvatarComponent, ButtonComponent],
    template: `
        <div class="suggestion">
            <div class="who">
                <span class="source">{{ source() === 'inbox' ? 'Opened from the Inbox' : 'Your last selection' }}</span>
                <span class="profiles">
                    @for (p of shown(); track p.id) {
                        <ap-avatar [username]="p.name" [network]="p.network" [size]="24"></ap-avatar>
                    }
                    <span class="names">{{ names() }}</span>
                </span>
            </div>
            <ap-button [config]="{ style: 'stroked', color: 'blue' }" [attr.aria-label]="'Select ' + names()" (click)="dest.select(ids())">Select</ap-button>
        </div>
    `,
    styles: [`
        :host { display: block; }
        .suggestion {
            display: flex; align-items: center; gap: var(--ref-spacing-sm);
            padding: var(--ref-spacing-xs) var(--ref-spacing-sm);
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
        }
        .who { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); text-align: left; }
        .source { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .profiles { display: flex; align-items: center; gap: var(--ref-spacing-xxs); min-width: 0; }
        .names {
            min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight);
            line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default);
        }
    `],
})
export class ProfileSuggestionComponent {
    protected readonly dest = inject(DestinationService);

    source = input.required<'inbox' | 'last'>();
    ids = input.required<string[]>();

    private readonly list = computed(() => this.dest.profiles(this.ids()));
    protected readonly shown = computed(() => this.list().slice(0, 3));
    protected readonly names = computed(() => {
        const l = this.list();
        return l.length <= 2 ? l.map(p => p.name).join(', ') : `${l[0].name} and ${l.length - 1} more`;
    });
}
