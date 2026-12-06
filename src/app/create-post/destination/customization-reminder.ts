// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ComposeStateService } from '../compose-state';
import { ApplyEditModalComponent } from './apply-edit-modal';
import { CustomizedProfileComponent } from './customized-profile';
import { DestinationService } from './destination.service';

/**
 * Above the base editor (customization-visible), in place of prod's fixed subtitle. Names the count and each
 * customized profile, turns into a warning the moment an edit here misses them, and stays a warning when every
 * profile is customized (a warning, not a lock: the base still feeds a profile added later and every Reset).
 * aria-live: it is announced when its state changes (first keystroke of an edit), not on every keystroke.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-customization-reminder',
    imports: [InfoboxComponent, ButtonComponent, CustomizedProfileComponent],
    template: `
        @if (customized().length) {
            <div #box class="box" aria-live="polite" tabindex="-1">
                <ap-infobox [type]="dest.allCustomized() || dest.pendingEdit() ? 'warning' : 'info'"
                    [i18n]="{ title: title() }">
                    <p class="message">{{ message() }}</p>
                    <ul class="profiles" aria-label="Customized profiles">
                        @for (p of customized(); track p.id) {
                            <li><app-customized-profile [profile]="p" [link]="true"></app-customized-profile></li>
                        }
                    </ul>
                    @if (dest.pendingEdit()) {
                        <!-- Both choices side by side: the infobox's own action slot takes one button only. -->
                        <div class="actions">
                            <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" (click)="openApply()">Apply to customized posts</ap-button>
                            <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="keep()">Keep them as they are</ap-button>
                        </div>
                    }
                </ap-infobox>
            </div>
        }
    `,
    styles: [`
        :host { display: block; }
        .box:focus { outline: none; }
        .message { margin: 0; }
        .profiles { list-style: none; margin: var(--ref-spacing-xxs) 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs) var(--ref-spacing-sm); }
        .actions { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xs); margin-top: var(--ref-spacing-xs); }
    `],
})
export class CustomizationReminderComponent {
    protected readonly state = inject(ComposeStateService);
    protected readonly dest = inject(DestinationService);
    private readonly dialog = inject(MatDialog);

    protected readonly customized = this.dest.customizedProfiles;
    private readonly counts = computed(() => `${this.customized().length} of ${this.state.selectedProfiles().length}`);

    protected readonly title = computed(() => {
        const total = this.state.selectedProfiles().length;
        if (this.dest.allCustomized()) return `All ${total} profiles are customized`;
        if (this.dest.pendingEdit()) return `Your edit didn’t reach ${this.counts()} profiles`;
        return `${this.counts()} profiles are customized`;
    });

    protected readonly message = computed(() => {
        const pending = !!this.dest.pendingEdit();
        if (this.dest.allCustomized()) return pending
            ? 'This edit won’t be published unless you apply it to their posts.'
            : 'Nothing written here is published. This text is only used to customize a profile you add, or to reset a customized post.';
        return pending
            ? 'They’re customized, so they keep their own text. Apply your edit to them, or keep them as they are.'
            : 'Edits here don’t change their text or options. Open one to edit it:';
    });

    private readonly box = viewChild<ElementRef<HTMLElement>>('box');

    openApply(): void {
        ModalComponent.openDialog(this.dialog, { matDialogConfig: { width: '640px', restoreFocus: false } }, ApplyEditModalComponent)
            .afterClosed().subscribe(() => this.refocus());
    }

    keep(): void {
        this.dest.keepAsIs();
        this.refocus();
    }

    /** The buttons go away with the warning: keep keyboard focus on the reminder instead of dropping it to the page. */
    private refocus(): void {
        setTimeout(() => {
            const target = this.dest.pendingEdit() ? this.box()?.nativeElement.querySelector<HTMLElement>('.actions button') : this.box()?.nativeElement;
            target?.focus();
        });
    }
}
