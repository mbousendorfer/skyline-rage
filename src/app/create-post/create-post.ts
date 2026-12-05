import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CloseButtonComponent } from '@agorapulse/ui-components/close-button';
import { SnackbarsThreadComponent, SnackbarsThreadService, generateCodeStatus } from '@agorapulse/ui-components/snackbars-thread';
import { ConfirmModalComponent } from '@agorapulse/ui-components/confirm-modal';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { MatDialog } from '@angular/material/dialog';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { SegmentedControlComponent } from '@agorapulse/ui-components/segmented-control';
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { ActionDropdownComponent, ActionDropdownTriggerDirective, ActionDropdownItem } from '@agorapulse/ui-components/action-dropdown';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { ProfilesPanelComponent } from './profiles-panel/profiles-panel';
import { ComposePanelComponent } from './compose-panel/compose-panel';
import { PreviewPanelComponent } from './preview-panel/preview-panel';
import { ComposeStateService } from './compose-state';
import { ScheduleDates, formatDay, formatTime } from './compose-panel/scheduling-modal';
import { SchedulingDemoComponent } from './compose-panel/scheduling/scheduling-demo';

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-create-post',
    imports: [ButtonComponent, CloseButtonComponent, IconButtonComponent, SegmentedControlComponent, AvatarComponent, TagComponent, ActionDropdownComponent, ActionDropdownTriggerDirective, SnackbarsThreadComponent, TooltipDirective, SymbolComponent, ProfilesPanelComponent, ComposePanelComponent, PreviewPanelComponent, SchedulingDemoComponent],
    template: `
        <div class="modal-container">
            <header class="modal-header">
                <!-- Prod (publishing-composer-header): title, then history and conversation; close on the right. Minimize is out of scope. -->
                <div class="header-left">
                <h2 class="modal-title">Create post</h2>
                <div class="header-actions">
                    <ap-icon-button
                        symbolId="history"
                        ariaLabel="Post history"
                        type="stroked"
                        [color]="rightPanel() === 'history' ? 'blue' : 'none'"
                        [apTooltip]="'Post modification history'"
                        apTooltipPosition="bottom"
                        [apTooltipShowDelay]="400"
                        (onClick)="togglePanel('history')">
                    </ap-icon-button>
                    <ap-icon-button
                        symbolId="single-chat-bubble"
                        ariaLabel="Post conversation"
                        type="stroked"
                        [color]="rightPanel() === 'conversation' ? 'blue' : 'none'"
                        [apTooltip]="'Post conversation'"
                        apTooltipPosition="bottom"
                        [apTooltipShowDelay]="400"
                        (onClick)="togglePanel('conversation')">
                    </ap-icon-button>
                </div>
                </div>
                    <ap-icon-button symbolId="close" ariaLabel="Close" type="flat" (onClick)="requestClose()"></ap-icon-button>
            </header>

            <div class="modal-body">
                <app-profiles-panel></app-profiles-panel>
                <app-compose-panel></app-compose-panel>
                <app-preview-panel></app-preview-panel>

                <!-- ── Right panel (history / conversation) ── -->
                @if (rightPanel() !== null) {
                    <aside class="right-panel">
                        <div class="right-panel-header">
                            <h3 class="right-panel-title">{{ rightPanel() === 'history' ? 'Post history' : 'Post conversation' }}</h3>
                            <ap-close-button (closed)="rightPanel.set(null)"></ap-close-button>
                        </div>

                        @if (rightPanel() === 'history') {
                            <div class="right-panel-body">
                                @for (entry of historyEntries; track entry.id) {
                                    <div class="history-entry">
                                        <ap-avatar [username]="entry.author" [size]="24"></ap-avatar>
                                        <div class="history-content">
                                            <div class="history-action">{{ entry.action }}</div>
                                            <div class="history-meta">{{ entry.author }} · {{ entry.time }}</div>
                                            @if (entry.diff) {
                                                <div class="history-diff">{{ entry.diff }}</div>
                                            }
                                        </div>
                                    </div>
                                }
                            </div>
                        }

                        @if (rightPanel() === 'conversation') {
                            @if (conversationMessages.length > 0) {
                                <div class="right-panel-body conv-body">
                                    @for (msg of conversationMessages; track msg.id) {
                                        <div class="conv-msg">
                                            <div class="conv-msg-row">
                                                <ap-avatar [username]="msg.author" [size]="24"></ap-avatar>
                                                <div class="conv-msg-meta">
                                                    <span class="conv-author">{{ msg.author }}</span>
                                                    <span class="conv-time">{{ msg.time }}</span>
                                                </div>
                                                <ap-tag [color]="msg.type === 'Internal' ? 'blue' : 'tagOrange'">{{ msg.type }}</ap-tag>
                                                <ap-icon-button class="conv-reply-btn" type="flat" symbolId="reply" ariaLabel="Reply" [apTooltip]="'Reply to this message'" apTooltipPosition="left" [apTooltipShowDelay]="400" (onClick)="replyingTo.set(msg.id)"></ap-icon-button>
                                            </div>
                                            <div class="conv-msg-content">
                                                @if (msg.replyToId) {
                                                    <div class="conv-reply-quote ap-truncate">{{ getMessageById(msg.replyToId)?.text }}</div>
                                                }
                                                <div class="conv-text">{{ msg.text }}</div>
                                                @if (msg.attachments.length) {
                                                    <div class="conv-attachments">
                                                        @for (att of msg.attachments; track att.name) {
                                                            <div class="conv-attachment">
                                                                <ap-symbol symbolId="paper-clip" size="xs" color="basic-grey"></ap-symbol>
                                                                <span class="conv-att-name ap-truncate">{{ att.name }}</span>
                                                                <span class="conv-att-size">{{ att.size }}</span>
                                                                <ap-icon-button type="flat" symbolId="download" ariaLabel="Download"></ap-icon-button>
                                                            </div>
                                                        }
                                                    </div>
                                                }
                                            </div>
                                        </div>
                                    }
                                </div>
                            } @else {
                                <div class="conv-empty">
                                    <ap-symbol symbolId="single-chat-bubble" size="lg" color="basic-grey"></ap-symbol>
                                    <p class="conv-empty-text">No comments yet, be the first to add one</p>
                                    <ap-button [config]="{style:'ghost',color:'blue'}">Add a comment</ap-button>
                                </div>
                            }
                            <div class="conv-composer">
                                @if (replyingTo()) {
                                    <div class="conv-reply-strip">
                                        <div class="conv-reply-strip-content">
                                            <ap-symbol symbolId="reply" size="xs" color="basic-grey"></ap-symbol>
                                            <span>Replying to <strong>{{ getMessageById(replyingTo()!)?.author }}</strong></span>
                                        </div>
                                        <ap-icon-button type="flat" symbolId="close" ariaLabel="Cancel reply" (onClick)="replyingTo.set(null)"></ap-icon-button>
                                    </div>
                                }
                                <ap-segmented-control class="conv-composer-tabs" [fullWidth]="true"
                                    [options]="[{ value: 'internal', label: 'Internal' }, { value: 'external', label: 'External' }]"
                                    [value]="convTab()"
                                    (valueChange)="convTab.set($event === 'external' ? 'external' : 'internal')">
                                </ap-segmented-control>
                                <div class="ap-textarea-field conv-composer-field">
                                    <textarea placeholder="Write a comment..." rows="3"></textarea>
                                </div>
                                @if (pendingAttachments().length) {
                                    <div class="conv-pending-attachments">
                                        @for (att of pendingAttachments(); track att.name; let i = $index) {
                                            <ap-tag color="grey" [clearable]="true" (clear)="removeAttachment(i)">
                                                <ap-symbol symbolId="paper-clip" size="xs" color="basic-grey"></ap-symbol>
                                                {{ att.name }}
                                            </ap-tag>
                                        }
                                    </div>
                                }
                                <div class="conv-composer-footer">
                                    <div class="conv-composer-actions">
                                        <ap-icon-button symbolId="emoji" ariaLabel="Add emoji" type="flat"></ap-icon-button>
                                        <ap-icon-button symbolId="paper-clip" ariaLabel="Attach file" type="flat" (onClick)="attachFileInput.click()"></ap-icon-button>
                                        <input #attachFileInput type="file" multiple style="display:none" (change)="onAttachFiles($event)">
                                    </div>
                                    <ap-button [config]="{ style: 'primary', color: 'blue' }">
                                        {{ convTab() === 'internal' ? 'Send internally' : 'Send externally' }}
                                    </ap-button>
                                </div>
                            </div>
                        }
                    </aside>
                }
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
                    <ap-action-dropdown #campaignMenu [items]="campaignItems" (itemClick)="state.activeCampaign.set($event.name === 'none' ? null : $event.label ?? null)"></ap-action-dropdown>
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
            <!-- Phase 1 only: scheduling directions switcher (SCHEDULING.md). -->
            <app-scheduling-demo (open)="openScheduling()"></app-scheduling-demo>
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
        .modal-container {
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
        }
        .header-left { display: flex; align-items: center; gap: var(--ref-spacing-lg); }
        /* Prod 20px/800; h0 is the DS's 20px style (900). */
        .modal-title { font-size: var(--sys-text-style-h0-size); font-weight: var(--sys-text-style-h0-weight); line-height: var(--sys-text-style-h2-line-height); color: var(--sys-text-color-default); margin: 0; }
        .header-actions { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }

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


        /* ── Right panel ── */
        .right-panel {
            width: 300px; flex-shrink: 0;
            border-left: 1px solid var(--ref-color-grey-20);
            display: flex; flex-direction: column;
            background: var(--ref-color-white);
            animation: slideIn 0.18s ease-out;
        }
        @keyframes slideIn {
            from { width: 0; opacity: 0; }
            to   { width: 300px; opacity: 1; }
        }
        .right-panel-header {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xs); border-bottom: 1px solid var(--ref-color-grey-20);
            flex-shrink: 0;
        }
        .right-panel-title { font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .right-panel-body {
            flex: 1; overflow-y: auto; padding: var(--ref-spacing-xs);
            display: flex; flex-direction: column; gap: var(--ref-spacing-sm);
        }

        /* History entries */
        .history-entry { display: flex; gap: var(--ref-spacing-xxs); align-items: flex-start; }
        .history-content { flex: 1; }
        .history-action { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-default); line-height: var(--sys-text-style-caption-bold-line-height); }
        .history-meta { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); }
        .history-diff {
            margin-top: var(--ref-spacing-xxxs); padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs); border-radius: var(--sys-border-radius-sm);
            background: var(--ref-color-grey-bg); border: 1px solid var(--ref-color-grey-20);
            font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-default); line-height: var(--sys-text-style-caption-line-height);
        }

        /* ── Conversation messages ── */
        .conv-body { gap: 0; padding: 0; }
        .conv-msg {
            padding: var(--ref-spacing-xs);
            border-bottom: 1px solid var(--ref-color-grey-05);
            &:last-child { border-bottom: none; }
            &:hover .conv-reply-btn, &:focus-within .conv-reply-btn { opacity: 1; }
        }
        .conv-msg-row { display: flex; align-items: center; gap: var(--ref-spacing-xxs); margin-bottom: var(--ref-spacing-xxxs); }
        .conv-msg-meta { display: flex; align-items: baseline; gap: var(--ref-spacing-xxxs); flex: 1; min-width: 0; }
        .conv-author { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-default); white-space: nowrap; }
        .conv-time { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); white-space: nowrap; }
        .conv-reply-btn { opacity: 0; transition: opacity 0.15s; flex-shrink: 0; }
        .conv-msg-content { padding-left: var(--ref-spacing-lg); }
        .conv-text { font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-default); line-height: var(--sys-text-style-body-line-height); }
        .conv-reply-quote {
            margin-bottom: 6px; padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs);
            border-left: 2px solid var(--ref-color-electric-blue-40);
            background: var(--ref-color-grey-bg); border-radius: 0 var(--sys-border-radius-sm) var(--sys-border-radius-sm) 0;
            font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); line-height: var(--sys-text-style-caption-line-height);
        }
        .conv-attachments { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); margin-top: var(--ref-spacing-xxs); }
        .conv-attachment {
            display: flex; align-items: center; gap: var(--ref-spacing-xxxs);
            padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs); border-radius: var(--sys-border-radius-md);
            background: var(--ref-color-grey-bg); border: 1px solid var(--ref-color-grey-20);
        }
        .conv-att-name { font-size: var(--sys-text-style-caption-bold-size); color: var(--sys-text-color-default); font-weight: var(--sys-text-style-caption-bold-weight); flex: 1; min-width: 0; }
        .conv-att-size { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); white-space: nowrap; }

        /* ── Empty state ── */
        .conv-empty {
            flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
            gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-md);
        }
        .conv-empty-text { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); text-align: center; margin: 0; line-height: var(--sys-text-style-caption-line-height); }

        /* ── Composer ── */
        .conv-composer {
            border-top: 1px solid var(--ref-color-grey-20);
            flex-shrink: 0; background: var(--ref-color-white);
        }
        .conv-reply-strip {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xxxs) var(--ref-spacing-xs);
            background: var(--ref-color-electric-blue-10);
            border-bottom: 1px solid var(--ref-color-electric-blue-20);
            font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light);
            strong { color: var(--sys-text-color-default); }
        }
        .conv-reply-strip-content { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .conv-composer-tabs { display: block; padding: var(--ref-spacing-xxs) var(--ref-spacing-xxs) 0; }
        /* DS textarea (css-ui .ap-textarea-field); the min-width is relaxed so it can
           fill the 300px side panel. */
        .conv-composer-field {
            padding: var(--ref-spacing-xxs);
            > textarea { min-width: 0; }
        }
        .conv-pending-attachments { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxxs); padding: 0 var(--ref-spacing-xs) var(--ref-spacing-xxs); }
        .conv-composer-footer {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs); border-top: 1px solid var(--ref-color-grey-20);
        }
        .conv-composer-actions { display: flex; align-items: center; }
    `],
})
export class CreatePostComponent {
    state = inject(ComposeStateService);

    private dialog = inject(MatDialog);
    private snackbars = inject(SnackbarsThreadService);

    readonly campaignItems: ActionDropdownItem[] = [
        { name: 'none', label: 'No campaign' },
        { name: 'summer', label: 'Summer Promo 2025' },
    ];

    /** Errors as the issue panel counts them: one per issue type and network. */
    private errorCount = computed(() => new Set(this.state.selectedProfiles().flatMap(p =>
        this.state.validations(p.id).filter(v => v.type === 'error').map(v => `${v.kind}-${p.network}`))).size);

    /** Prod's disabled reasons for the main CTA, in order (mandatory labels last). */
    ctaBlockers = computed(() => {
        const reasons: string[] = [];
        if (this.state.selectedProfiles().length === 0) reasons.push('At least one valid profile must be configured to perform the action');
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

    private demo = viewChild.required(SchedulingDemoComponent);

    /** Phase 1: the demo bar picks the direction, and a scenario replaces the composer's data (its result is dropped). */
    openScheduling(): void {
        const scenario = this.demo().scenarioData();
        ModalComponent.openDialog(
            this.dialog,
            { matDialogConfig: { data: scenario ?? { profiles: this.state.selectedProfiles(), dates: this.state.scheduleDates() } } },
            this.demo().component(),
        ).afterClosed().subscribe((result?: ScheduleDates) => {
            if (result && !scenario) this.state.scheduleDates.update(all => ({ ...all, ...result }));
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
        afterNextRender(() => {
            this.initialSnapshot = this.snapshot();
            if (new URLSearchParams(location.search).has('scenario')) this.openScheduling();
        });
    }

    /** Prod closes the composer after the action; the proto confirms with a snackbar (invented wording) and stays. */
    submit(kind: 'publish' | 'schedule' | 'draft'): void {
        if (kind === 'schedule' && this.scheduleBlockers().length) return; // a date may have passed since the last render
        const text = { publish: 'Post published', schedule: 'Post scheduled', draft: 'Draft saved' }[kind];
        const { snackbarText, snackbarType } = generateCodeStatus(text, 'success');
        this.snackbars.add({ snackbarText, snackbarType }, 4000);
        this.initialSnapshot = this.snapshot(); // what was just saved is no longer a pending change
    }

    /** Prod's close confirmation. There is no shell to return to, so discarding reloads a fresh composer. */
    requestClose(): void {
        if (this.snapshot() === this.initialSnapshot) { location.reload(); return; }
        ConfirmModalComponent.open(this.dialog, {
            headerTitle: 'Discard your changes?',
            contentText: 'Your changes won’t be saved.',
            footerCancelButtonId: 'cancel', footerCancelButtonLabel: 'Cancel',
            footerConfirmButtonId: 'confirm', footerConfirmButtonLabel: 'Discard changes',
        }).afterClosed().subscribe(ok => ok && location.reload());
    }

    rightPanel = signal<'history' | 'conversation' | null>(null);
    convTab = signal<'internal' | 'external'>('internal');
    replyingTo = signal<number | null>(null);
    pendingAttachments = signal<{name: string, size: string}[]>([]);

    togglePanel(panel: 'history' | 'conversation'): void {
        this.rightPanel.update(current => current === panel ? null : panel);
    }

    readonly historyEntries = [
        { id: 1, author: 'Matt B.', time: '2 min ago', action: 'Post text modified', diff: '"J\'aime beaucoup cette salle de bain"' },
        { id: 2, author: 'Matt B.', time: '8 min ago', action: 'Media added', diff: null },
        { id: 3, author: 'Matt B.', time: '12 min ago', action: 'Facebook customization added', diff: null },
        { id: 4, author: 'Matt B.', time: '15 min ago', action: 'Draft saved', diff: null },
        { id: 5, author: 'Sarah W.', time: '1 hr ago', action: 'Post created', diff: null },
    ];

    readonly conversationMessages = [
        { id: 1, author: 'Sarah W.', time: '23 min ago', type: 'Internal', text: 'Can you double-check the caption for Instagram? The hashtags might need updating.', replyToId: undefined as number | undefined, attachments: [] as {name: string, size: string}[] },
        { id: 2, author: 'Matt B.',  time: '18 min ago', type: 'Internal', text: 'Good point — I\'ll update the hashtags and add a couple more relevant ones.', replyToId: 1, attachments: [{ name: 'hashtag-ideas.txt', size: '2.1 KB' }] },
        { id: 3, author: 'Sarah W.', time: '10 min ago', type: 'External', text: 'Also the Facebook boost — are we targeting the right audience?', replyToId: undefined as number | undefined, attachments: [{ name: 'audience-brief.pdf', size: '140 KB' }] },
    ];

    getMessageById(id: number) { return this.conversationMessages.find(m => m.id === id); }
    removeAttachment(index: number): void { this.pendingAttachments.update(a => a.filter((_, i) => i !== index)); }
    onAttachFiles(event: Event): void {
        const files = (event.target as HTMLInputElement).files;
        if (!files) return;
        const newAtts = Array.from(files).map(f => ({ name: f.name, size: this.formatBytes(f.size) }));
        this.pendingAttachments.update(a => [...a, ...newAtts]);
        (event.target as HTMLInputElement).value = '';
    }
    private formatBytes(bytes: number): string {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }
}
