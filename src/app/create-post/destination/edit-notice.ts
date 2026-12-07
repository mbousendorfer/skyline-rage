// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ApplyEditModalComponent } from './apply-edit-modal';
import { CustomizedProfileComponent } from './customized-profile';
import { DestinationService } from './destination.service';

/**
 * Under the base editor (customization-visible): appears the moment an edit misses the customized posts. Offers
 * "Apply to customized posts" only when at least one post still holds the passage; otherwise names the rewritten
 * posts to fix by hand. Below the editor, so it never pushes the text being typed. The live region is always in
 * the DOM and its content changes once per edit burst (appear, change of case, gone), not on every keystroke.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-edit-notice',
    imports: [InfoboxComponent, ButtonComponent, CustomizedProfileComponent],
    template: `
        <div #box class="box" aria-live="polite" tabindex="-1">
            @if (visible()) {
                <ap-infobox type="warning" [i18n]="{ title: title() }">
                    <p class="message">{{ message() }}</p>
                    @if (dest.rewritten().length) {
                        <ul class="profiles" aria-label="Posts to edit by hand">
                            @for (p of dest.rewritten(); track p.id) {
                                <li><app-customized-profile [profile]="p" [link]="true"></app-customized-profile></li>
                            }
                        </ul>
                    }
                    <!-- Both choices side by side: the infobox's own action slot takes one button only. -->
                    <div class="actions">
                        @if (dest.applicable().length) {
                            <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" (click)="openApply()">Apply to customized posts</ap-button>
                        }
                        <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="keep()">{{ dest.applicable().length ? 'Keep them as they are' : 'Got it' }}</ap-button>
                    </div>
                </ap-infobox>
            }
        </div>
    `,
    styles: [`
        :host { display: block; }
        .box:focus { outline: none; }
        .box:not(:empty) { margin-top: var(--ref-spacing-sm); }
        .message { margin: 0; }
        .profiles { list-style: none; margin: var(--ref-spacing-xxs) 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs) var(--ref-spacing-sm); }
        .actions { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xs); margin-top: var(--ref-spacing-xs); }
    `],
})
export class EditNoticeComponent {
    protected readonly dest = inject(DestinationService);
    private readonly dialog = inject(MatDialog);
    private readonly box = viewChild<ElementRef<HTMLElement>>('box');

    /** Hidden when every customized post already has the edit. */
    protected readonly visible = computed(() => this.dest.missed() > 0);

    protected readonly title = computed(() => {
        const n = this.dest.missed();
        return `Your edit didn’t reach ${n} customized post${n === 1 ? '' : 's'}`;
    });
    protected readonly message = computed(() => {
        const ok = this.dest.applicable().length, hand = this.dest.rewritten().length;
        if (!ok) return `${hand === 1 ? 'This post was' : 'These posts were'} rewritten where you edited, so the edit can’t be applied for you. Edit by hand:`;
        if (!hand) return 'They keep their own text. Apply your edit to them, or keep them as they are.';
        return `It can be applied to ${ok} of them. ${hand === 1 ? 'This one was' : 'These were'} rewritten where you edited; edit by hand:`;
    });

    openApply(): void {
        ModalComponent.openDialog(this.dialog, { matDialogConfig: { width: '640px', restoreFocus: false } }, ApplyEditModalComponent)
            .afterClosed().subscribe(() => this.refocus());
    }

    keep(): void {
        this.dest.keepAsIs();
        this.refocus();
    }

    /** The buttons leave with the notice: keep keyboard focus here instead of dropping it to the page. */
    private refocus(): void {
        setTimeout(() => {
            const el = this.box()?.nativeElement;
            (this.visible() ? el?.querySelector<HTMLElement>('.actions button') : el)?.focus();
        });
    }
}
