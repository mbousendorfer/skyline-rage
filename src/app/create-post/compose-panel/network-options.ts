import { EmojiPickerComponent } from './emoji-picker';
import { FbCollabModalComponent } from './fb-collab-modal';
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { FormFieldComponent } from '@agorapulse/ui-components/form-field';
import { FormMessageComponent } from '@agorapulse/ui-components/form-message';
import { InputDirective } from '@agorapulse/ui-components/input';
import { TextareaDirective } from '@agorapulse/ui-components/textarea';
import { InputGroupComponent } from '@agorapulse/ui-components/input-group';
import { insertAtCaret } from './insert-at-caret';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { SegmentedControlComponent, SegmentedControlOption } from '@agorapulse/ui-components/segmented-control';
import { ToggleComponent } from '@agorapulse/ui-components/toggle';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { NgTemplateOutlet } from '@angular/common';
import { ComposeStateService, FACEBOOK_VIDEO_TITLE_MAX, hashtagCount, INSTAGRAM, isValidUrl, LINKEDIN_FIRST_COMMENT_MAX, LINKEDIN_POLL, MOBILE_OWNERS, POLL_DURATIONS, X_LIMITS, NetworkOptions, PostType } from '../compose-state';
import { Network } from '../network-rules';
import { cropStyle, ratioOf } from '../media-rules';
import { CollabModalComponent } from './collab-modal.component';
import { TagModalComponent, TagModalData } from './tag-modal.component';

/** Prod: Post (view-grid), Reel (meta-reel), Story (meta-story); each network shows those its media allow. */
const TYPE_OPTIONS: SegmentedControlOption[] = [
    { value: 'post', label: 'Post', symbolId: 'view-grid' },
    { value: 'reel', label: 'Reel', symbolId: 'meta-reel' },
    { value: 'story', label: 'Story', symbolId: 'meta-story' },
];

/**
 * The options of one network, for the base post (`profileId` null) or for one
 * customized profile. Reads and writes the store only, so the same rows serve both.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-network-options',
    imports: [EmojiPickerComponent, TextareaDirective, FormFieldComponent, FormMessageComponent, InputDirective, InputGroupComponent, ActionDropdownComponent, ActionDropdownTriggerDirective, IconButtonComponent, ButtonComponent, SegmentedControlComponent, ToggleComponent, TooltipDirective, SymbolComponent, NgTemplateOutlet],
    template: `
        <!-- One anatomy for every option: .option = a head (label + hint, then its control) and, when the option has
             content, an inset body on grey-05 right under it. The divider sits on .option, never between head and body. -->
        @switch (network()) {
            @case ('facebook') {
                @let o = fb();
                @let type = fbType();
                @if (fbTypes().length > 1) {
                    <div class="post-type">
                        <span class="option-label">Post type</span>
                        <ap-segmented-control [options]="fbTypeOptions()" [value]="type" (valueChange)="set({ postType: asPostType($event) })"></ap-segmented-control>
                    </div>
                }
                @switch (type) {
                    @case ('post') {
                        @if (fbHasVideo()) {
                            <div class="option">
                                <div class="option-head">
                                    <div class="option-info"><label class="option-label" [for]="uid('fbVideoTitle')">Video Title</label><span class="option-hint">Improve your video’s distribution with a title.</span></div>
                                </div>
                                <div class="option-body">
                                    <ng-container *ngTemplateOutlet="editor; context: { id: uid('fbVideoTitle'), value: o.videoTitle, placeholder: 'This is the title of the video', label: 'Video Title', write: setter('videoTitle'), left: videoTitleLeft(), symbol: 'facebook-official', color: 'facebook' }"></ng-container>
                                </div>
                            </div>
                        }
                        <div class="option">
                            <div class="option-head">
                                <div class="option-info"><span class="option-label">Boost this post</span><span class="option-hint">Sponsor this post to reach a wider audience</span></div>
                                <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="top" [apTooltipShowDelay]="200"><ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="ad" symbolPosition="left" [disabled]="true">Boost Post</ap-button></span>
                            </div>
                        </div>
                        <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: o }"></ng-container>
                        <ng-container *ngTemplateOutlet="targeting"></ng-container>
                    }
                    @case ('reel') {
                        <ng-container *ngTemplateOutlet="list; context: { label: 'Invite collaborators', hint: o.collaborators.length ? o.collaborators.length + ' Page(s) will receive a collaboration request' : 'No collaborators', count: o.collaborators.length, button: 'Invite collaborators', symbol: 'user-plus', items: collabMenuItems, menuLabel: 'Collaborators actions', open: openFbCollab, clear: clearer('collaborators') }"></ng-container>
                        <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: o }"></ng-container>
                    }
                    @case ('story') {
                        <div class="option"><div class="option-head"><span class="option-hint">No options available for Facebook Stories</span></div></div>
                    }
                }
            }
            @case ('instagram') {
                @let o = ig();
                @let e = igEff();
                <div class="post-type">
                    <span class="option-label">Post type</span>
                    <ap-segmented-control [options]="igTypeOptions()" [value]="e.type" (valueChange)="set({ postType: asPostType($event) })"></ap-segmented-control>
                </div>
                @if (igHasMedia()) {
                    <div class="option">
                        <div class="option-head">
                            <div class="option-info"><span class="option-label" [id]="uid('igMobileNotif') + '-label'">Publish via Mobile notification</span><span class="option-hint">Select the mobile owner who should receive the push notification from our mobile app to complete the publishing process from their smartphone.</span></div>
                            <span [apTooltip]="'You cannot activate mobile notification with a first comment'" [apTooltipDisabled]="!e.firstComment" apTooltipPosition="top">
                                <ap-toggle [name]="uid('igMobileNotif')" [aria-labelledby]="uid('igMobileNotif') + '-label'" [checked]="e.mobileNotif" [disabled]="e.firstComment" (change)="setMobileNotif($event)"></ap-toggle>
                            </span>
                        </div>
                        @if (e.mobileNotif) {
                            <div class="option-body">
                                <div class="field">
                                    <span class="field-label">Select a Mobile Owner</span>
                                    <ap-button class="hug" [config]="{ style: 'stroked', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="ownerMenu">{{ ownerName() }}</ap-button>
                                    <ap-action-dropdown #ownerMenu [items]="ownerItems()" (itemClick)="set({ mobileOwner: $event.name })"></ap-action-dropdown>
                                </div>
                                @if (e.type === 'story') {
                                    <ap-form-field>
                                        <label [for]="uid('igSticker')">Link to copy in smartphone’s clipboard</label>
                                        <ap-input-group [class.invalid]="stickerInvalid()">
                                            <ap-symbol symbolId="link"></ap-symbol>
                                            <input apInput [id]="uid('igSticker')" placeholder="Link to copy in smartphone’s clipboard" [value]="o.stickerLink" (input)="set({ stickerLink: value($event) })" [attr.aria-invalid]="stickerInvalid()" />
                                        </ap-input-group>
                                        @if (stickerInvalid()) { <ap-form-message messageType="error" message="The URL isn’t valid. Check URL and try again"></ap-form-message> }
                                    </ap-form-field>
                                }
                            </div>
                        }
                    </div>
                }
                @if (e.type === 'reel') {
                    <div class="option">
                        <div class="option-head">
                            <div class="option-info"><span class="option-label" [id]="uid('igShareToFeed') + '-label'">Also share to Feed</span></div>
                            <span [apTooltip]="'You cannot activate this option when publishing via mobile notification'" [apTooltipDisabled]="!e.mobileNotif" apTooltipPosition="top">
                                <ap-toggle [name]="uid('igShareToFeed')" [aria-labelledby]="uid('igShareToFeed') + '-label'" [checked]="e.shareToFeed" [disabled]="e.mobileNotif" (change)="flag('shareToFeed', $event)"></ap-toggle>
                            </span>
                        </div>
                    </div>
                }
                @if (e.type !== 'story') {
                    <div class="option">
                        <div class="option-head">
                            <div class="option-info"><span class="option-label" [id]="uid('firstComment') + '-label'">First comment</span><span class="option-hint">Publish a first comment with your post.</span></div>
                            <span [apTooltip]="'You cannot add a first comment when publishing via mobile notification'" [apTooltipDisabled]="!e.mobileNotif" apTooltipPosition="top">
                                <ap-toggle [name]="uid('firstComment')" [aria-labelledby]="uid('firstComment') + '-label'" [checked]="e.firstComment" [disabled]="e.mobileNotif" (change)="flag('firstComment', $event)"></ap-toggle>
                            </span>
                        </div>
                        @if (e.firstComment) {
                            <div class="option-body">
                                <ng-container *ngTemplateOutlet="editor; context: { id: uid('igFirstComment'), value: o.firstCommentText, placeholder: 'Write a caption with text, links...', label: 'First comment', write: setter('firstCommentText'), left: igCommentLeft(), symbol: 'instagram-official', color: 'instagram', extra: igCommentTags() + '/' + igLimits.maxHashtags + ' hashtags' }"></ng-container>
                            </div>
                        }
                    </div>
                    <div class="option">
                        <div class="option-head">
                            <div class="option-info"><span class="option-label" [id]="uid('igPulseLink') + '-label'">PulseLink in bio</span><span class="option-hint">Add a link to your content on your PulseLink</span></div>
                            <span [apTooltip]="pulseLinkDisabledReason()" [apTooltipDisabled]="!pulseLinkDisabledReason()" apTooltipPosition="top">
                                <ap-toggle [name]="uid('igPulseLink')" [aria-labelledby]="uid('igPulseLink') + '-label'" [checked]="e.pulseLink" [disabled]="!!pulseLinkDisabledReason()" (change)="flag('pulseLink', $event)"></ap-toggle>
                            </span>
                        </div>
                        @if (e.pulseLink) {
                            <div class="option-body">
                                <ap-form-field>
                                    <label [for]="uid('igPulseLinkUrl')">Link to the content you would like to redirect to</label>
                                    <ap-input-group [class.invalid]="pulseLinkInvalid()">
                                        <ap-symbol symbolId="link"></ap-symbol>
                                        <input apInput [id]="uid('igPulseLinkUrl')" placeholder="yourwebsite.com/page" [value]="o.pulseLinkUrl" (input)="set({ pulseLinkUrl: value($event) })" [attr.aria-invalid]="pulseLinkInvalid()" />
                                    </ap-input-group>
                                    @if (pulseLinkInvalid()) { <ap-form-message messageType="error" message="PulseLink must be a valid URL"></ap-form-message> }
                                </ap-form-field>
                            </div>
                        }
                    </div>
                    @if (e.type === 'post' && igHasImage()) {
                        <ng-container *ngTemplateOutlet="list; context: { label: 'Tag users', hint: e.userTags.length ? e.userTags.length + ' user(s)' : 'No users', count: e.userTags.length, button: 'Tag users', symbol: 'user', items: tagMenuItems, menuLabel: 'Tagged users actions', open: openUserTags, clear: clearer('userTags'), disabledReason: tagDisabledReason() }"></ng-container>
                    }
                    <ng-container *ngTemplateOutlet="list; context: { label: 'Invite collaborators', hint: o.collaborators.length ? o.collaborators.length + ' user(s) will receive a collaboration request' : 'No collaborators', count: o.collaborators.length, button: 'Invite collaborators', symbol: 'user-plus', items: collabMenuItems, menuLabel: 'Collaborators actions', open: openIgCollab, clear: clearer('collaborators') }"></ng-container>
                    @if (e.type === 'post' && igHasImage()) {
                        <ng-container *ngTemplateOutlet="list; context: { label: 'Tag products', hint: e.productTags.length ? e.productTags.length + ' product(s)' : 'No products', count: e.productTags.length, button: 'Tag products', symbol: 'product-tag', items: tagMenuItems, menuLabel: 'Tagged products actions', open: openProductTags, clear: clearer('productTags'), disabledReason: productDisabledReason() }"></ng-container>
                    }
                }
            }
            @case ('linkedin') {
                @let o = li();
                <div class="option">
                    <div class="option-head">
                        <div class="option-info"><span class="option-label" [id]="uid('liPoll') + '-label'">Poll</span><span class="option-hint">Publish a Poll</span></div>
                        <span apTooltip="You can’t use the LinkedIn Poll feature if you already have media in your post" [apTooltipDisabled]="!pollBlocked()" apTooltipPosition="top">
                            <ap-toggle [name]="uid('liPoll')" [aria-labelledby]="uid('liPoll') + '-label'" [checked]="o.poll" [disabled]="pollBlocked()" (change)="flag('poll', $event)"></ap-toggle>
                        </span>
                    </div>
                    @if (o.poll) {
                        <div class="option-body">
                            <ap-form-field>
                                <label [for]="uid('liPollQ')">Poll Question</label>
                                <span class="field-hint">max. 140 characters</span>
                                <ap-input-group [class.invalid]="o.pollQuestion.length > pollLimits.questionMax">
                                    <input apInput [id]="uid('liPollQ')" placeholder="Ask your question here..." [value]="o.pollQuestion" (input)="set({ pollQuestion: value($event) })" [attr.aria-invalid]="o.pollQuestion.length > pollLimits.questionMax" />
                                </ap-input-group>
                                @if (o.pollQuestion.length > pollLimits.questionMax) { <ap-form-message messageType="error" message="Maximum character length is 140"></ap-form-message> }
                                <span class="field-hint">LinkedIn does not allow requests for political opinions, medical information or other sensitive data.</span>
                            </ap-form-field>
                            <div class="field">
                                <span class="field-label">Answer Options</span>
                                <span class="field-hint">max. 30 characters per option</span>
                                @for (opt of o.pollOptions; track $index; let i = $index) {
                                    <ap-form-field>
                                        <label [for]="uid('liPollOpt' + i)">Option {{ i + 1 }}*</label>
                                        <div class="field-line">
                                            <ap-input-group [class.invalid]="opt.length > pollLimits.optionMax">
                                                <input apInput [id]="uid('liPollOpt' + i)" placeholder="enter your option here" [value]="opt" (input)="setPollOption(i, value($event))" [attr.aria-invalid]="opt.length > pollLimits.optionMax" />
                                            </ap-input-group>
                                            @if (i >= pollLimits.minOptions) { <ap-icon-button type="flat" symbolId="trash" color="none" [ariaLabel]="'Remove option ' + (i + 1)" (onClick)="removePollOption(i)"></ap-icon-button> }
                                        </div>
                                        @if (opt.length > pollLimits.optionMax) { <ap-form-message messageType="error" message="Maximum character length is 30"></ap-form-message> }
                                    </ap-form-field>
                                }
                                @if (o.pollOptions.length < pollLimits.maxOptions) {
                                    <ap-button class="hug" [config]="{ style: 'ghost', color: 'blue' }" symbolId="plus" symbolPosition="left" (click)="set({ pollOptions: [...o.pollOptions, ''] })">Add option</ap-button>
                                }
                            </div>
                            <div class="field">
                                <span class="field-label">Poll Duration</span>
                                <ap-button class="hug" [config]="{ style: 'stroked', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="durationMenu">{{ pollDurationLabel() }}</ap-button>
                                <ap-action-dropdown #durationMenu [items]="durationItems" (itemClick)="set({ pollDuration: $any($event.name) })"></ap-action-dropdown>
                            </div>
                        </div>
                    }
                </div>
                <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: o, left: liCommentLeft(), symbol: 'linkedin-official', color: 'linkedin' }"></ng-container>
                <ng-container *ngTemplateOutlet="targeting"></ng-container>
            }
            @case ('twitter') {
                @let o = x();
                <div class="option">
                    <div class="option-head">
                        <div class="option-info"><span class="option-label" [id]="uid('xCard') + '-label'">X (Twitter) card</span><span class="option-hint">Post as an image instead of a X (Twitter) Card</span></div>
                        <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="top" [apTooltipShowDelay]="200"><ap-toggle [name]="uid('xCard')" [aria-labelledby]="uid('xCard') + '-label'" [checked]="o.card" [disabled]="true"></ap-toggle></span>
                    </div>
                </div>
                <div class="option">
                    <div class="option-head">
                        <div class="option-info"><span class="option-label" [id]="uid('xThread') + '-label'">X (Twitter) thread</span><span class="option-hint">Publish a thread attached to your Post</span></div>
                        <ap-toggle [name]="uid('xThread')" [aria-labelledby]="uid('xThread') + '-label'" [checked]="o.thread" (change)="flag(\'thread\', $event)"></ap-toggle>
                    </div>
                    @if (o.thread) {
                        <div class="option-body">
                            @for (item of o.threadItems; track $index; let i = $index) {
                                <div class="field">
                                    <div class="field-line">
                                        <label class="field-label" [for]="uid('xThread' + i)">#{{ i + 2 }} Post</label>
                                        @if (o.threadItems.length > 1) { <ap-icon-button type="flat" symbolId="trash" color="none" [ariaLabel]="'Delete Post #' + (i + 2)" (onClick)="removeThreadItem(i)"></ap-icon-button> }
                                    </div>
                                    <ng-container *ngTemplateOutlet="editor; context: { id: uid('xThread' + i), value: item, placeholder: 'Write a Post here', label: 'Post #' + (i + 2), write: threadWriter(i), left: xLimits.threadItemMax - item.length, symbol: 'twitter-official', color: 'twitter' }"></ng-container>
                                </div>
                            }
                            <ap-button class="hug" [config]="{ style: 'ghost', color: 'blue' }" symbolId="plus" symbolPosition="left" (click)="set({ threadItems: [...o.threadItems, ''] })">Add new Post</ap-button>
                        </div>
                    }
                </div>
                @if (xPhoto()) {
                    <ng-container *ngTemplateOutlet="list; context: { label: 'Tag users', hint: o.userTags.length ? o.userTags.length + ' user(s)' : 'No users', count: o.userTags.length, button: 'Tag users', symbol: 'user', items: tagMenuItems, menuLabel: 'Tagged users actions', open: openXTags, clear: clearer('userTags') }"></ng-container>
                }
            }
        }

        <!-- A toggle that opens a text: FB / LI first comment (IG has its own row, with its exclusions). -->
        <ng-template #firstComment let-o let-left="left" let-symbol="symbol" let-color="color">
            <div class="option">
                <div class="option-head">
                    <div class="option-info"><span class="option-label" [id]="uid('firstComment') + '-label'">First comment</span><span class="option-hint">Publish a first comment with your post.</span></div>
                    <ap-toggle [name]="uid('firstComment')" [aria-labelledby]="uid('firstComment') + '-label'" [checked]="o.firstComment" (change)="flag(\'firstComment\', $event)"></ap-toggle>
                </div>
                @if (o.firstComment) {
                    <div class="option-body">
                        <ng-container *ngTemplateOutlet="editor; context: { id: uid('firstCommentText'), value: o.firstCommentText, placeholder: 'Write your first comment…', label: 'First comment', write: setter('firstCommentText'), left, symbol, color }"></ng-container>
                    </div>
                }
            </div>
        </ng-template>

        <!-- The one text editor of the options: DS textarea, then emoji on the left and counters on the right. -->
        <ng-template #editor let-id="id" let-value="value" let-placeholder="placeholder" let-label="label" let-write="write" let-left="left" let-symbol="symbol" let-color="color" let-extra="extra">
            <div class="editor">
                <textarea #area apTextarea [id]="id" [value]="value" (input)="write(area.value)" [placeholder]="placeholder" [attr.aria-label]="label" rows="2"></textarea>
                <div class="editor-tools">
                    <app-emoji-picker (pick)="insertAt(area, $event); write(area.value)"></app-emoji-picker>
                    <span class="counters">
                        @if (extra) { <span class="char-counter">{{ extra }}</span> }
                        @if (symbol) {
                            <span class="char-counter" [class.limit-reached]="left < 0" [attr.aria-label]="left + ' characters left'"><ap-symbol [symbolId]="symbol" size="nano" [color]="color"></ap-symbol>{{ left }}</span>
                        }
                    </span>
                </div>
            </div>
        </ng-template>

        <!-- A list the user fills in a modal (tags, collaborators): a button while empty, then a "more" menu. -->
        <ng-template #list let-label="label" let-hint="hint" let-count="count" let-button="button" let-symbol="symbol" let-items="items" let-menuLabel="menuLabel" let-open="open" let-clear="clear" let-disabledReason="disabledReason">
            <div class="option">
                <div class="option-head">
                    <div class="option-info"><span class="option-label">{{ label }}</span><span class="option-hint">{{ hint }}</span></div>
                    @if (count === 0) {
                        <span [apTooltip]="disabledReason" [apTooltipDisabled]="!disabledReason" apTooltipPosition="top"><ap-button [config]="{ style: 'stroked', color: 'grey' }" [symbolId]="symbol" symbolPosition="left" [disabled]="!!disabledReason" (click)="open()">{{ button }}</ap-button></span>
                    } @else {
                        <ap-icon-button symbolId="more" type="stroked" color="none" [ariaLabel]="menuLabel" [apActionDropdownTrigger]="menu"></ap-icon-button>
                        <ap-action-dropdown #menu [items]="items" (itemClick)="$event.name === 'edit' ? open() : clear()"></ap-action-dropdown>
                    }
                </div>
            </div>
        </ng-template>

        <ng-template #targeting>
            <div class="option">
                <div class="option-head">
                    <div class="option-info"><span class="option-label">Targeting options</span><span class="option-hint">Define your targeted audience</span></div>
                    <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="top" [apTooltipShowDelay]="200"><ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="target" symbolPosition="left" [disabled]="true">Targeting</ap-button></span>
                </div>
            </div>
        </ng-template>
    `,
    styles: [`
        :host { display: block; }
        ap-segmented-control { display: block; }
        .post-type { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        /* Matthieu (2026-12-04): compact, 12px 16px. One divider per option, on the wrapper. */
        .option { border-top: 1px solid var(--ref-color-grey-20); }
        .option:first-child { border-top: none; }
        .option-head { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        .option-info { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); flex: 1; min-width: 0; }
        .option-label { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .option-hint { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        /* Inside a body, labels and hints are the DS form-field's, so a hand-labelled group matches an ap-form-field. */
        .field-label { font-size: var(--comp-forms-label-size); font-weight: var(--comp-forms-label-font-weight); line-height: var(--comp-forms-label-line-height); font-family: var(--comp-forms-label-font-family); color: var(--sys-text-color-default); }
        .field-hint { font-size: var(--comp-forms-label-description-text-size); font-weight: var(--comp-forms-label-description-text-font-weight); line-height: var(--comp-forms-label-description-text-line-height); color: var(--sys-text-color-light); }
        /* What an option opens: an inset zone (page-patterns: grey-05 inside a white surface), flush under its head. */
        .option-body { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); background: var(--ref-color-grey-05); }
        .field { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); }
        .field-line { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-xxs); }
        .field-line ap-input-group { flex: 1; }
        .hug { align-self: flex-start; }
        .editor { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .editor textarea { resize: vertical; }
        .editor-tools { display: flex; align-items: center; justify-content: space-between; }
        .counters { display: inline-flex; gap: var(--ref-spacing-xs); }
        .char-counter {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light);
            &.limit-reached { color: var(--sys-text-color-error); }
        }
    `],
})
export class NetworkOptionsComponent {
    private state = inject(ComposeStateService);
    private dialog = inject(MatDialog);

    network = input.required<Network>();
    /** null = the base options of the network. */
    profileId = input<string | null>(null);

    fb = computed(() => this.state.optionsFor('facebook', this.profileId()));
    ig = computed(() => this.state.optionsFor('instagram', this.profileId()));
    li = computed(() => this.state.optionsFor('linkedin', this.profileId()));
    x = computed(() => this.state.optionsFor('twitter', this.profileId()));

    fbTypes = computed(() => this.state.postTypesFor('facebook', this.profileId()));
    fbType = computed(() => this.state.postTypeFor('facebook', this.profileId()));
    fbHasVideo = computed(() => {
        const pid = this.profileId();
        return (pid ? this.state.getDisplayMedia(pid) : this.state.mediaItems()).some(m => m.type === 'video');
    });
    videoTitleLeft = computed(() => FACEBOOK_VIDEO_TITLE_MAX - this.fb().videoTitle.length);
    fbTypeOptions = computed<SegmentedControlOption[]>(() => TYPE_OPTIONS.filter(t => this.fbTypes().includes(t.value as PostType)));
    igEff = computed(() => this.state.instagramEffective(this.profileId()));
    private targetMedia = computed(() => { const pid = this.profileId(); return pid ? this.state.getDisplayMedia(pid) : this.state.mediaItems(); });
    igHasMedia = computed(() => this.targetMedia().length > 0);
    igHasImage = computed(() => this.targetMedia().some(m => m.type === 'image'));
    igTypeOptions = computed<SegmentedControlOption[]>(() => TYPE_OPTIONS.filter(t => this.state.postTypesFor('instagram', this.profileId()).includes(t.value as PostType)));
    readonly igLimits = INSTAGRAM;
    igCommentTags = computed(() => hashtagCount(this.ig().firstCommentText));
    igCommentLeft = computed(() => INSTAGRAM.firstCommentMax - this.ig().firstCommentText.length);
    pulseLinkInvalid = computed(() => this.ig().pulseLinkUrl !== '' && !isValidUrl(this.ig().pulseLinkUrl));
    stickerInvalid = computed(() => this.ig().stickerLink !== '' && !isValidUrl(this.ig().stickerLink));
    /** Prod: off while publishing via mobile notification, and on the base when several Instagram profiles share it. */
    pulseLinkDisabledReason = computed(() => {
        if (this.igEff().mobileNotif) return 'You cannot add a link to your PulseLink in Bio when publishing via mobile notification';
        const several = this.profileId() === null && this.state.selectedProfiles().filter(p => p.network === 'instagram' && !this.state.getCustomization(p.id)).length > 1;
        return several ? "This option isn't available when multiple Instagram profiles are selected. To add a PulseLink to each Instagram post, customize them in the Preview pane." : '';
    });
    ownerName = computed(() => MOBILE_OWNERS.find(m => m.id === this.ig().mobileOwner)?.name ?? 'Select a Mobile Owner');
    ownerItems = computed<ActionDropdownItem[]>(() => MOBILE_OWNERS.map(m => ({
        name: m.id, disabled: m.disabled,
        i18n: { label: m.name, tooltip: m.disabled ? 'Please connect first to your Agorapulse mobile app' : undefined },
    })));

    /** Turning the notification on picks the first owner on the mobile app, so the post is never left without one. */
    setMobileNotif(value: unknown): void {
        if (typeof value !== 'boolean') return;
        this.set({ mobileNotif: value, ...(value && !this.ig().mobileOwner ? { mobileOwner: MOBILE_OWNERS.find(m => !m.disabled)!.id } : {}) });
    }

    readonly xLimits = X_LIMITS;
    liCommentLeft = computed(() => LINKEDIN_FIRST_COMMENT_MAX - this.li().firstCommentText.length);

    /** Stable callbacks for the shared templates: a new function per check would rebuild the editor and drop focus. */
    private fns = new Map<string, (...a: never[]) => void>();
    private memo<T extends (...a: never[]) => void>(key: string, make: () => T): T {
        if (!this.fns.has(key)) this.fns.set(key, make());
        return this.fns.get(key) as T;
    }
    setter(key: string) { return this.memo('set-' + key, () => (v: string) => this.set({ [key]: v } as Partial<NetworkOptions[Network]>)); }
    clearer(key: string) { return this.memo('clear-' + key, () => () => this.set({ [key]: [] } as Partial<NetworkOptions[Network]>)); }
    threadWriter(i: number) { return this.memo('thread-' + i, () => (v: string) => this.setThreadItem(i, v)); }
    removeThreadItem(i: number): void { this.set({ threadItems: this.x().threadItems.filter((_, j) => j !== i) }); }
    readonly openFbCollab = () => this.openFbCollabModal();
    readonly openIgCollab = () => this.openCollabModal();
    readonly openUserTags = () => this.openTagModal('users');
    readonly openProductTags = () => this.openTagModal('products');
    readonly openXTags = () => this.openXTagModal();
    /** Prod: X user tags are for photo posts only. */
    xPhoto = computed(() => { const m = this.targetMedia(); return m.length > 0 && m.every(x => x.type === 'image'); });
    setThreadItem(i: number, v: string): void { this.set({ threadItems: this.x().threadItems.map((x, j) => (j === i ? v : x)) }); }
    openXTagModal(): void {
        const pid = this.profileId();
        const data: TagModalData = { mode: 'x', tags: this.x().userTags, max: X_LIMITS.maxUserTags };
        ModalComponent.openDialog(this.dialog, { matDialogConfig: { data } }, TagModalComponent)
            .afterClosed().subscribe(result => { if (result) this.state.updateOptions('twitter', pid, { userTags: result }); });
    }
    readonly pollLimits = LINKEDIN_POLL;
    readonly durationItems: ActionDropdownItem[] = POLL_DURATIONS.map(d => ({ name: d.id, i18n: { label: d.label } }));
    pollDurationLabel = computed(() => POLL_DURATIONS.find(d => d.id === this.li().pollDuration)!.label);
    /** Prod: no poll once the post has media (an existing poll can still be turned off). */
    pollBlocked = computed(() => !this.li().poll && (this.profileId() ? this.state.getDisplayMedia(this.profileId()!) : this.state.mediaItems()).length > 0);
    setPollOption(i: number, v: string): void { this.set({ pollOptions: this.li().pollOptions.map((x, j) => (j === i ? v : x)) }); }
    removePollOption(i: number): void { this.set({ pollOptions: this.li().pollOptions.filter((_, j) => j !== i) }); }

    /** Prod: tags need exactly one image. */
    tagDisabledReason = computed(() => this.targetMedia().length === 1 ? '' : 'Tags can only be applied when there is one image');
    /** Prod: product tags are also off on the base when several Instagram profiles share it. */
    productDisabledReason = computed(() => {
        const several = this.profileId() === null && this.state.selectedProfiles().filter(p => p.network === 'instagram' && !this.state.getCustomization(p.id)).length > 1;
        return several ? 'Multiple Instagram accounts selected, you need to customize posts to be able to tag products' : this.tagDisabledReason();
    });
    readonly tagMenuItems: ActionDropdownItem[] = [
        { name: 'edit', startSymbolId: 'pen', i18n: { label: 'Edit tagging' } },
        { name: 'remove', startSymbolId: 'trash', redModeEnabled: true, i18n: { label: 'Remove all' } },
    ];

    readonly collabMenuItems: ActionDropdownItem[] = [
        { name: 'edit', startSymbolId: 'pen', i18n: { label: 'Edit collaborators' } },
        { name: 'remove', startSymbolId: 'trash', redModeEnabled: true, i18n: { label: 'Remove all collaborators' } },
    ];


    set(patch: Partial<NetworkOptions[Network]>): void {
        this.state.updateOptions(this.network(), this.profileId(), patch as never);
    }

    /**
     * ap-toggle's (change) output shares its name with the native change event that
     * bubbles from its inner checkbox, so the handler also receives an Event: keep booleans only.
     */
    flag(key: string, value: unknown): void {
        if (typeof value === 'boolean') this.set({ [key]: value } as Partial<NetworkOptions[Network]>);
    }

    /** Unique form names/ids: the same option can be on screen for several profiles. */
    uid(name: string): string {
        return `${name}-${this.network()}-${this.profileId() ?? 'base'}`;
    }

    insertAt(el: HTMLTextAreaElement, str: string): void { insertAtCaret(el, str); }
    value(event: Event): string { return (event.target as HTMLTextAreaElement).value; }
    asPostType(v: string): PostType { return v as PostType; }

    openTagModal(mode: 'users' | 'products'): void {
        const pid = this.profileId();
        const key = mode === 'users' ? 'userTags' : 'productTags';
        const img = this.targetMedia().find(m => m.type === 'image');
        const data: TagModalData = {
            mode,
            imageUrl: img?.url ?? null,
            ratio: img ? ratioOf(img) : 1,
            imgStyle: img ? cropStyle(img) : {},
            tags: this.ig()[key],
            max: mode === 'users' ? INSTAGRAM.maxUserTags : INSTAGRAM.maxProductTags,
        };
        ModalComponent.openDialog(this.dialog, { matDialogConfig: { data } }, TagModalComponent)
            .afterClosed().subscribe(result => { if (result) this.state.updateOptions('instagram', pid, { [key]: result }); });
    }

    openFbCollabModal(): void {
        const pid = this.profileId();
        ModalComponent.openDialog(
            this.dialog,
            { matDialogConfig: { data: { collaborators: this.fb().collaborators } } },
            FbCollabModalComponent,
        ).afterClosed().subscribe(result => { if (result) this.state.updateOptions('facebook', pid, { collaborators: result }); });
    }

    openCollabModal(): void {
        const pid = this.profileId();
        ModalComponent.openDialog(
            this.dialog,
            { matDialogConfig: { data: { collaborators: this.ig().collaborators } } },
            CollabModalComponent,
        ).afterClosed().subscribe(result => { if (result) this.state.updateOptions('instagram', pid, { collaborators: result }); });
    }
}
