// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { RadioButtonCardComponent } from '@agorapulse/ui-components/radio-button-card';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ComposeStateService } from '../compose-state';

/** Prod's "Group of posts options" modal (group-of-posts-selection-modal), on DS radio cards. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-split-option-modal',
    imports: [ModalComponent, ButtonComponent, InfoboxComponent, RadioButtonCardComponent, FormsModule],
    template: `
        <ng-template #headerTemplate>
            <div class="head">
                <span class="title">Group of posts options</span>
                <span class="subtitle">Select how you'd like posts in this group to be scheduled:</span>
            </div>
        </ng-template>
        <ng-template #mainTemplate>
            <div class="choices">
                <ap-radio-button-card name="split" value="group" mode="card" titleSymbolId="multiple-posts" title="Schedule as a group"
                    description="Best when you need to:&#10;- Quickly edit all posts in the group&#10;- Send the whole group for approval"
                    [(ngModel)]="choice"></ap-radio-button-card>
                <ap-radio-button-card name="split" value="separate" mode="card" titleSymbolId="post" title="Schedule as separate posts"
                    description="Best when you need to:&#10;- Edit each occurrence separately&#10;- Send each post for approval to different people"
                    [(ngModel)]="choice"></ap-radio-button-card>
                @if (choice === 'separate') {
                    <ap-infobox type="warning">Once they've been scheduled, separate posts can't be grouped.</ap-infobox>
                }
            </div>
        </ng-template>
        <ng-template #footerTemplate>
            <div class="footer">
                <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="ref.close()">Cancel</ap-button>
                <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="choice === initial" (click)="ref.close(choice === 'separate')">Save</ap-button>
            </div>
        </ng-template>
        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        .head { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .title { font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .subtitle { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); }
        .choices { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        /* The DS description is one line; prod lists the two "best for" cases under it. */
        .choices ::ng-deep .radio-button-card__description { white-space: pre-line; }
        .footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
    `],
})
export class SplitOptionModalComponent {
    ref = inject<MatDialogRef<SplitOptionModalComponent, boolean>>(MatDialogRef);
    initial = inject<{ splitSelected: boolean }>(MAT_DIALOG_DATA).splitSelected ? 'separate' : 'group';
    choice = this.initial;
}

/** Prod's split-option button (publishing-split-option), next to Labels. Its icon shows the current choice. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-split-option',
    imports: [IconButtonComponent, SymbolComponent, TooltipDirective],
    template: `
        <span [apTooltip]="disabledReason()" [apTooltipDisabled]="!disabledReason()">
            <ap-icon-button type="stroked" color="none" ariaLabel="Group of post options" [disabled]="!!disabledReason()"
                [apTooltip]="'Group of post options'" [apTooltipDisabled]="!!disabledReason()" apTooltipPosition="bottom" [apTooltipShowDelay]="200"
                (onClick)="open()">
                <ap-symbol [symbolId]="state.splitPosts() ? 'note' : 'multiple-posts'"></ap-symbol>
            </ap-icon-button>
        </span>
    `,
    styles: [`:host { display: inline-flex; }`],
})
export class SplitOptionComponent {
    state = inject(ComposeStateService);
    private dialog = inject(MatDialog);

    // Prod order: single post, then draft (queues: not in the proto).
    disabledReason = computed(() =>
        this.state.selectedProfiles().length <= 1 ? "You can't split a single post"
        : this.state.isDraft() ? "You can't split a draft post"
        : '');

    open(): void {
        ModalComponent.openDialog(this.dialog, { matDialogConfig: { width: '512px', data: { splitSelected: this.state.splitPosts() } } }, SplitOptionModalComponent)
            .afterClosed().subscribe(choice => { if (choice !== undefined) this.state.splitPosts.set(choice); });
    }
}
