// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CheckboxComponent } from '@agorapulse/ui-components/checkbox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';

export interface CustomizeConfirmResult { confirmed: boolean; dontShowAgain: boolean }

/**
 * Prod's "You are about to customize a post" (publishing-composer.preview-edit-confirmation-modal.*).
 * The DS confirm modal has no checkbox slot, hence a plain ap-modal.
 * "Why is that?" is left out: prod's target isn't in the code we read, and a dead link is worse than none.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-customize-confirm-modal',
    imports: [ModalComponent, ButtonComponent, CheckboxComponent],
    template: `
        <ng-template #headerTemplate>
            <span class="title">You are about to customize a post</span>
        </ng-template>
        <ng-template #mainTemplate>
            <p class="body">All changes made in the central panel will only be applied to non customized posts. If you want to make changes on customized posts, you will have to customize each of them individually.</p>
        </ng-template>
        <ng-template #footerTemplate>
            <div class="footer">
                <ap-checkbox name="customizeDontShowAgain" [checked]="dontShowAgain()" (change)="typeof $event === 'boolean' && dontShowAgain.set($event)">Don't show this again</ap-checkbox>
                <div class="actions">
                    <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="close(false)">Cancel</ap-button>
                    <ap-button [config]="{ style: 'primary', color: 'orange' }" (click)="close(true)">OK, customize a post</ap-button>
                </div>
            </div>
        </ng-template>
        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        .title { font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .body { margin: 0; padding: var(--ref-spacing-xs) var(--ref-spacing-sm); max-width: 480px; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); }
        /* The checkbox is a stated left-hand exception, as in prod; the actions stay on the right. */
        .footer { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        .actions { display: flex; gap: var(--ref-spacing-xxs); }
    `],
})
export class CustomizeConfirmModalComponent {
    private ref = inject<MatDialogRef<CustomizeConfirmModalComponent, CustomizeConfirmResult>>(MatDialogRef);
    dontShowAgain = signal(false);

    close(confirmed: boolean): void {
        this.ref.close({ confirmed, dontShowAgain: confirmed && this.dontShowAgain() });
    }
}
