// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ComposeStateService } from '../compose-state';

/** Prod's split-option button (publishing-split-option), next to Labels. Its icon shows the current choice; it opens a
 *  menu of prod's "Group of posts options" modal choices (divergence: prod opens a modal with Cancel/Save). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-split-option',
    imports: [ActionDropdownComponent, ActionDropdownTriggerDirective, IconButtonComponent, SymbolComponent, TooltipDirective],
    template: `
        <span [apTooltip]="disabledReason()" [apTooltipDisabled]="!disabledReason()">
            <ap-icon-button type="stroked" color="none" [ariaLabel]="'Group of post options: ' + (state.splitPosts() ? 'separate posts' : 'group')"
                [disabled]="!!disabledReason()" [apActionDropdownTrigger]="menu"
                [apTooltip]="'Group of post options'" [apTooltipDisabled]="!!disabledReason()" apTooltipPosition="bottom" [apTooltipShowDelay]="200">
                <ap-symbol [symbolId]="state.splitPosts() ? 'note' : 'multiple-posts'"></ap-symbol>
            </ap-icon-button>
            <ap-action-dropdown #menu [items]="items()" (itemClick)="state.splitPosts.set($event.name === 'separate')"></ap-action-dropdown>
        </span>
    `,
    styles: [`:host { display: inline-flex; }`],
})
export class SplitOptionComponent {
    state = inject(ComposeStateService);

    /** Prod's modal choices as a menu, applied on click. The check marks the current one. */
    items = computed<ActionDropdownItem[]>(() => [
        { name: 'group', id: 'split-option-group', startSymbolId: 'multiple-posts', endSymbolId: this.state.splitPosts() ? undefined : 'check',
            i18n: { label: 'Schedule as a group', description: 'Quickly edit all posts in the group and send the whole group for approval.' } },
        { name: 'separate', startSymbolId: 'note', endSymbolId: this.state.splitPosts() ? 'check' : undefined,
            i18n: { label: 'Schedule as separate posts', description: "Edit each occurrence separately and send each post for approval to different people. Once scheduled, they can't be grouped." } },
    ]);

    // Prod order: single post, then draft (queues: not in the proto).
    disabledReason = computed(() =>
        this.state.selectedProfiles().length <= 1 ? "You can't split a single post"
        : this.state.isDraft() ? "You can't split a draft post"
        : '');
}
