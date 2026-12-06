// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ComposeStateService } from '../compose-state';
import { CustomizedProfileComponent } from './customized-profile';
import { DestinationService } from './destination.service';

/**
 * Above the base editor (customization-visible), in place of prod's fixed subtitle: the count, named, and each
 * customized profile one click away. A warning when every profile is customized (a warning, not a lock: the base
 * still feeds a profile added later and every Reset). It never changes while the user types, so the editor below
 * never moves under the caret. During an edit only its title and colour change (still one line); the actions are
 * in the edit notice, under the editor.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-customization-reminder',
    imports: [InfoboxComponent, CustomizedProfileComponent],
    template: `
        @if (customized().length) {
            <ap-infobox [type]="dest.allCustomized() || dest.missed() ? 'warning' : 'info'" [i18n]="{ title: title() }">
                <p class="message">{{ message() }}</p>
                <ul class="profiles" aria-label="Customized profiles">
                    @for (p of customized(); track p.id) {
                        <li><app-customized-profile [profile]="p" [link]="true"></app-customized-profile></li>
                    }
                </ul>
            </ap-infobox>
        }
    `,
    styles: [`
        :host { display: block; }
        .message { margin: 0; }
        .profiles { list-style: none; margin: var(--ref-spacing-xxs) 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs) var(--ref-spacing-sm); }
    `],
})
export class CustomizationReminderComponent {
    protected readonly dest = inject(DestinationService);
    private readonly state = inject(ComposeStateService);

    protected readonly customized = this.dest.customizedProfiles;
    protected readonly title = computed(() => {
        const total = this.state.selectedProfiles().length;
        // Same one line, so the editor below doesn't move; what to do about it is in the edit notice under the editor.
        if (this.dest.missed()) return `Your edit didn’t reach ${this.dest.missed()} of ${total} profiles`;
        return this.dest.allCustomized() ? `All ${total} profiles are customized` : `${this.customized().length} of ${total} profiles are customized`;
    });
    protected readonly message = computed(() => this.dest.allCustomized()
        ? 'Nothing written here is published. This text is only used to customize a profile you add, or to reset a customized post.'
        : 'Edits here don’t change their text or options. Open one to edit it:');
}
