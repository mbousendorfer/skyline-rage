import { ButtonComponent } from '@agorapulse/ui-components/button';
import { SnackbarsThreadComponent, SnackbarsThreadService } from '@agorapulse/ui-components/snackbars-thread';
import { ConfirmModalComponent } from '@agorapulse/ui-components/confirm-modal';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { MatDialog } from '@angular/material/dialog';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { ActionDropdownComponent, ActionDropdownTriggerDirective, ActionDropdownItem } from '@agorapulse/ui-components/action-dropdown';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ProfilesPanelComponent } from './profiles-panel/profiles-panel';
import { LabelsHeaderComponent } from './labels/labels-header';
import { ComposePanelComponent } from './compose-panel/compose-panel';
import { PreviewPanelComponent } from './preview-panel/preview-panel';
import { ComposeStateService } from './compose-state';
import { ActivityService } from './activity/activity.service';
import { FlagService } from '../dev-flags/flags';
import { NO_DEFAULT_PROFILE } from './destination/destination.service';
import { ActivityTabsComponent } from './activity/activity-tabs';
import { SchedulingModalComponent } from './compose-panel/scheduling/scheduling-modal';
import { ScheduleDates, formatDay, formatTime } from './compose-panel/scheduling/scheduling-rules';

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-create-post',
    imports: [ButtonComponent, IconButtonComponent, ActionDropdownComponent, ActionDropdownTriggerDirective, SnackbarsThreadComponent, TooltipDirective, ProfilesPanelComponent, ComposePanelComponent, PreviewPanelComponent, ActivityTabsComponent, LabelsHeaderComponent],
    template: `
        <div class="compose-shell">
            <header class="modal-header" [class.draft]="state.isDraft()">
                <!-- Prod (publishing-composer-header): title, close on the right. History and conversation are tabs of the preview column (ACTIVITY.md). Minimize is out of scope. -->
                <div class="header-left">
                <h2 class="modal-title">{{ state.isDraft() ? 'Create draft' : 'Create post' }}</h2>
                </div>
                <app-labels-header></app-labels-header>
                    <ap-icon-button symbolId="close" ariaLabel="Close" type="flat" (onClick)="requestClose()"></ap-icon-button>
            </header>

            <div class="modal-body">
                <app-profiles-panel></app-profiles-panel>
                <app-compose-panel></app-compose-panel>
                <!-- Comments and History are tabs above the preview; while one is open the preview is hidden, not destroyed. -->
                <div class="preview-col">
                    <app-activity-tabs></app-activity-tabs>
                    <app-preview-panel [style.display]="activity.view() ? 'none' : null"></app-preview-panel>
                </div>
            </div>

            <!-- Prod's composer toolbar (publishing-composer › composer-toolbar), creation mode: everything on the right. -->
            <footer class="modal-footer">

                <div class="labelled">
                    <span class="section-label">Advocacy campaign</span>
                    <span [apTooltip]="advocacyDraftReason" [apTooltipDisabled]="!state.isDraft()" apTooltipPosition="top">
                        <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="feature-advocacy" symbolPosition="left"
                            [disabled]="state.isDraft()" [apActionDropdownTrigger]="campaignMenu">
                            {{ state.activeCampaign() || 'No campaign' }}
                        </ap-button>
                    </span>
                    <ap-action-dropdown #campaignMenu [items]="campaignItems" (itemClick)="state.activeCampaign.set($event.name === 'none' ? null : campaignName($event))"></ap-action-dropdown>
                </div>
                <div class="separator"></div>

                <!-- Approval is out of scope; the reasons are prod's. -->
                <span [apTooltip]="approvalReason()" apTooltipPosition="top">
                    <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="user--arrow-right" symbolPosition="left" [disabled]="true">Select approval type</ap-button>
                </span>
                <!-- Prod's schedulingDates button: grey, blue once dated, red ghost with a past date. -->
                @let pastDates = state.pastDateProfiles();
                <span [apTooltip]="dateReason() || (pastDates ? 'You can’t schedule your post in the past' : '')" [apTooltipDisabled]="!dateReason() && !pastDates" apTooltipPosition="top">
                    <ap-button [config]="pastDates ? { style: 'ghost', color: 'red' } : { style: 'stroked-transparent', color: state.hasScheduling() ? 'blue' : 'grey' }"
                        symbolId="calendar" symbolPosition="left" [disabled]="!!dateReason()" (click)="openScheduling()">
                        {{ dateLabel() }}
                    </ap-button>
                </span>
                <!-- D1: disabled with prod's reason while something blocks it. Prod's main group once a date is set: Schedule, then
                     Publish now in its split menu. ap-split-button imports the DS root barrel, which needs a private package
                     (@agorapulse/ngx-daterangepicker-material) this npm build can't install: Publish now stays a separate stroked button. -->
                @if (state.hasScheduling() && !state.isDraft()) {
                    @let blockers = scheduleBlockers();
                    <span [apTooltip]="ctaBlockers().join(' ')" [apTooltipDisabled]="ctaBlockers().length === 0" apTooltipPosition="top">
                        <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" [disabled]="ctaBlockers().length > 0" (click)="submit('publish')">Publish now</ap-button>
                    </span>
                    <span [apTooltip]="blockers.join(' ')" [apTooltipDisabled]="blockers.length === 0" apTooltipPosition="top">
                        <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="blockers.length > 0" (click)="submit('schedule')">Schedule</ap-button>
                    </span>
                } @else {
                    <span [apTooltip]="ctaBlockers().join(' ')" [apTooltipDisabled]="ctaBlockers().length === 0" apTooltipPosition="top">
                        <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="ctaBlockers().length > 0" (click)="submit(state.isDraft() ? 'draft' : 'publish')">
                            {{ state.isDraft() ? 'Save draft' : 'Publish now' }}
                        </ap-button>
                    </span>
                }
            </footer>

            <ap-snackbars-thread></ap-snackbars-thread>
        </div>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; height: 100vh; overflow: hidden; }

        /* The DS thread positions itself absolute (top 68 / right 32), which our
           overflow:hidden modal shell clips away — the snackbar was being created but
           never seen. Pinning the host to the viewport at zero height gives the thread
           a containing block outside the clip, without intercepting any clicks. */
        ap-snackbars-thread {
            position: fixed;
            top: 0; left: 0; right: 0; height: 0;
        }
        /* Not .modal-container: the DS modal injects a global margin on that class. */
        .compose-shell {
            display: flex; flex-direction: column;
            width: 100%; height: 100%;
            background: var(--ref-color-white);
            overflow: hidden;
        }
        .modal-header {
            display: flex; align-items: center; justify-content: space-between;
            /* Prod: 60px, padding 0 16 0 24. */
            height: 60px; padding: 0 var(--ref-spacing-sm) 0 var(--ref-spacing-md);
            border-bottom: 1px solid var(--ref-color-grey-20);
            flex-shrink: 0; background: var(--ref-color-white);
            transition: background-color 150ms ease-out;
        }
        /* Draft: the header takes the grey Status background, so the mode reads at a glance. */
        .modal-header.draft { background: var(--comp-status-grey-background-color); }
        @media (prefers-reduced-motion: reduce) { .modal-header { transition: none; } }
        .header-left { display: flex; align-items: center; gap: var(--ref-spacing-lg); }
        /* Prod 20px/800; h0 is the DS's 20px style (900). */
        .modal-title { font-size: var(--sys-text-style-h0-size); font-weight: var(--sys-text-style-h0-weight); line-height: var(--sys-text-style-h2-line-height); color: var(--sys-text-color-default); margin: 0; }

        .modal-body { display: flex; flex: 1; min-height: 0; overflow: hidden; }
        /* Prod: 60px, padding 0 24px, 16px between items, right-aligned. */
        .modal-footer {
            display: flex; align-items: center; justify-content: flex-end;
            height: 60px; padding: 0 var(--ref-spacing-md);
            border-top: 1px solid var(--ref-color-grey-20);
            flex-shrink: 0; background: var(--ref-color-white); gap: var(--ref-spacing-sm);
        }
        .labelled { display: flex; align-items: center; gap: var(--ref-spacing-xs); }
        .section-label { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); }
        .separator { width: 1px; height: var(--ref-spacing-md); background: var(--ref-color-grey-20); }


        .preview-col { display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; }
    `],
})
export class CreatePostComponent {
    state = inject(ComposeStateService);
    activity = inject(ActivityService);
    private flags = inject(FlagService);

    private dialog = inject(MatDialog);
    private snackbars = inject(SnackbarsThreadService);

    readonly campaignItems: ActionDropdownItem[] = [
        { name: 'none', i18n: { label: 'No campaign' } },
        { name: 'summer', i18n: { label: 'Summer Promo 2025' } },
    ];
    campaignName(item: ActionDropdownItem): string | null { return typeof item.i18n.label === 'string' ? item.i18n.label : null; }

    /** Errors as the issue panel counts them: one per issue type and network. */
    private errorCount = computed(() => new Set(this.state.selectedProfiles().flatMap(p =>
        this.state.validations(p.id).filter(v => v.type === 'error').map(v => `${v.kind}-${p.network}`))).size);

    /** Prod's disabled reasons for the main CTA, in order (mandatory labels last). */
    ctaBlockers = computed(() => {
        const reasons: string[] = [];
        if (this.state.selectedProfiles().length === 0) reasons.push(this.flags.isOn(NO_DEFAULT_PROFILE)
            ? 'Select at least one profile: nothing is selected for you.'
            : 'At least one valid profile must be configured to perform the action');
        if (this.state.isDraft()) {
            if (!this.state.baseText().trim() && this.state.mediaItems().length === 0) reasons.push('A draft must contain at least a message or a media');
        } else if (this.errorCount() > 0) {
            reasons.push(`You can't perform this action. The post has ${this.errorCount()} error(s) that must to be fixed first.`);
        }
        // Prod's `policy.unsatisfied` (publishing.composer.toolbar.error.policy.unsatisfied); drafts are exempt.
        if (this.state.labelsBlocking()) reasons.push(`Add the required labels before posting. ${this.state.unsatisfiedLabelRules().length} mandatory label rule(s) are not satisfied.`);
        return reasons;
    });

    readonly advocacyDraftReason = `You can't create an Advocacy campaign when the "This is a draft" option is enabled`;
    approvalReason = computed(() => this.state.isDraft()
        ? "It's not possible to assign a draft post. Disable draft mode to assign this post."
        : 'Not available in this prototype');

    /** Draft scheduling is prod's separate draft-scheduling modal, out of scope: the button stays off in draft mode. */
    dateReason = computed(() =>
        this.state.selectedProfiles().length === 0 ? 'No profile selected'
        : this.state.isDraft() ? 'You cannot perform this action on a draft'
        : '');

    /** Prod's selectUniqueDates: the earliest date names the button, the other distinct dates count (99 max). */
    private uniqueDates = computed(() => [...new Set(Object.values(this.state.selectedScheduleDates()).flat())].sort((a, b) => a - b));
    dateLabel = computed(() => {
        const [first] = this.uniqueDates();
        if (first === undefined) return 'Date & time';
        const more = Math.min(this.uniqueDates().length - 1, 99);
        return more ? `${formatDay(first)} +${more}` : `${formatDay(first)} at ${formatTime(first)}`;
    });

    /** Schedule adds prod's schedulingChecks to the common reasons; Publish now ignores the dates. A method, not a
     * computed, so the past-date check reads the clock again on each render and in submit(). */
    scheduleBlockers(): string[] {
        const reasons = [...this.ctaBlockers()];
        if (this.state.profilesWithoutDates()) reasons.push(`There are ${this.state.profilesWithoutDates()} profile(s) with missing scheduling date`);
        const past = this.state.pastDateProfiles();
        if (past) reasons.push(`There are ${past} profile(s) with scheduling date in the past`);
        return reasons;
    }

    openScheduling(): void {
        ModalComponent.openDialog(
            this.dialog,
            { matDialogConfig: { data: { profiles: this.state.selectedProfiles(), dates: this.state.scheduleDates() } } },
            SchedulingModalComponent,
        ).afterClosed().subscribe((result?: ScheduleDates) => {
            if (result) this.state.scheduleDates.update(all => ({ ...all, ...result }));
        });
    }

    /** Snapshot after first render, so closing an untouched composer asks nothing (U6). */
    private initialSnapshot = '';
    private snapshot = () => JSON.stringify([
        this.state.baseText(), this.state.mediaItems(), this.state.isDraft(), this.state.activeCampaign(),
        this.state.networkOptions(), this.state.customizations(), this.state.selectedProfiles().map(p => p.id),
        this.state.postLabelIds(), this.state.splitPosts(), this.state.scheduleDates(),
    ]);

    constructor() {
        afterNextRender(() => (this.initialSnapshot = this.snapshot()));
    }

    /** Prod closes the composer after the action; the proto confirms with a snackbar (invented wording) and stays. */
    submit(kind: 'publish' | 'schedule' | 'draft'): void {
        if (kind === 'schedule' && this.scheduleBlockers().length) return; // a date may have passed since the last render
        const text = { publish: 'Post published', schedule: 'Post scheduled', draft: 'Draft saved' }[kind];
        this.snackbars.success(text, { timeout: 4000 });
        this.initialSnapshot = this.snapshot(); // what was just saved is no longer a pending change
    }

    /** Prod's close confirmation. There is no shell to return to, so discarding reloads a fresh composer. */
    requestClose(): void {
        if (this.snapshot() === this.initialSnapshot) { location.reload(); return; }
        ConfirmModalComponent.open(this.dialog, {
            footerCancelButtonId: 'cancel', footerConfirmButtonId: 'confirm',
            i18n: { title: 'Discard your changes?', message: 'Your changes won’t be saved.', cancel: 'Cancel', confirm: 'Discard changes' },
        }).afterClosed().subscribe(ok => ok && location.reload());
    }
}
