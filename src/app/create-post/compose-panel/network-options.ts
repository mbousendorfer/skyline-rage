import { EmojiPickerComponent } from './emoji-picker';
import { FbCollabModalComponent } from './fb-collab-modal';
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { FormFieldComponent } from '@agorapulse/ui-components/form-field';
import { FormMessageComponent } from '@agorapulse/ui-components/form-message';
import { InputDirective } from '@agorapulse/ui-components/input';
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
import { ComposeStateService, FACEBOOK_VIDEO_TITLE_MAX, hashtagCount, INSTAGRAM, isValidUrl, LINKEDIN_POLL, MOBILE_OWNERS, POLL_DURATIONS, X_LIMITS, NetworkOptions, PostType } from '../compose-state';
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
    imports: [EmojiPickerComponent, FormFieldComponent, FormMessageComponent, InputDirective, InputGroupComponent, ActionDropdownComponent, ActionDropdownTriggerDirective, IconButtonComponent, ButtonComponent, SegmentedControlComponent, ToggleComponent, TooltipDirective, SymbolComponent, NgTemplateOutlet],
    template: `
        @switch (network()) {
            @case ('facebook') {
                @let o = fb();
                @let type = fbType();
                @if (fbTypes().length > 1) {
                    <div class="post-type">
                        <span class="post-type-title">Post type</span>
                        <ap-segmented-control [options]="fbTypeOptions()" [value]="type" (valueChange)="set({ postType: asPostType($event) })"></ap-segmented-control>
                    </div>
                }
                @switch (type) {
                    @case ('post') {
                        @if (fbHasVideo()) {
                            <div class="option-row column">
                                <div class="option-info"><label class="option-label" [for]="uid('fbVideoTitle')">Video Title</label><span class="option-hint">Improve your video’s distribution with a title.</span></div>
                                <div class="field-textarea-wrap">
                                    <textarea #videoTitle class="field-textarea" [id]="uid('fbVideoTitle')" [value]="o.videoTitle" (input)="set({ videoTitle: value($event) })" placeholder="This is the title of the video" rows="2"></textarea>
                                    <div class="field-textarea-footer">
                                        <app-emoji-picker (pick)="insertAt(videoTitle, $event)"></app-emoji-picker>
                                        <span class="char-counter" [class.limit-reached]="videoTitleLeft() < 0" [attr.aria-label]="videoTitleLeft() + ' characters left for the video title'">
                                            <ap-symbol symbolId="facebook-official" size="nano" color="facebook"></ap-symbol>{{ videoTitleLeft() }}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        }
                        <div class="option-row toggle-row">
                            <div class="option-info"><span class="option-label">Boost this post</span><span class="option-hint">Sponsor this post to reach a wider audience</span></div>
                            <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="top" [apTooltipShowDelay]="200"><ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="ad" symbolPosition="left" [disabled]="true">Boost Post</ap-button></span>
                        </div>
                        <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: o }"></ng-container>
                        <ng-container *ngTemplateOutlet="targeting"></ng-container>
                    }
                    @case ('reel') {
                        <div class="option-row action-row">
                            <div class="option-info">
                                <span class="option-label">Invite collaborators</span>
                                <span class="option-hint with-icon"><ap-symbol symbolId="user" size="sm" color="basic-grey"></ap-symbol>{{ o.collaborators.length ? o.collaborators.length + ' Page(s) will receive a collaboration request' : 'No collaborators' }}</span>
                            </div>
                            @if (o.collaborators.length === 0) {
                                <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="user-plus" symbolPosition="left" (click)="openFbCollabModal()">Invite collaborators</ap-button>
                            } @else {
                                <ap-icon-button symbolId="more" type="stroked" color="none" ariaLabel="Collaborators actions" [apActionDropdownTrigger]="fbCollabMenu"></ap-icon-button>
                                <ap-action-dropdown #fbCollabMenu [items]="fbCollabMenuItems" (itemClick)="$event.name === 'edit' ? openFbCollabModal() : set({ collaborators: [] })"></ap-action-dropdown>
                            }
                        </div>
                        <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: o }"></ng-container>
                    }
                    @case ('story') {
                        <div class="option-row"><span class="option-hint">No options available for Facebook Stories</span></div>
                    }
                }
            }
            @case ('instagram') {
                @let o = ig();
                @let e = igEff();
                <div class="post-type">
                    <span class="post-type-title">Post type</span>
                    <ap-segmented-control [options]="igTypeOptions()" [value]="e.type" (valueChange)="set({ postType: asPostType($event) })"></ap-segmented-control>
                </div>
                @if (igHasMedia()) {
                    <div class="option-row toggle-row">
                        <div class="option-info"><span class="option-label" [id]="uid('igMobileNotif') + '-label'">Publish via Mobile notification</span><span class="option-hint">Select the mobile owner who should receive the push notification from our mobile app to complete the publishing process from their smartphone.</span></div>
                        <span [apTooltip]="'You cannot activate mobile notification with a first comment'" [apTooltipDisabled]="!e.firstComment" apTooltipPosition="top">
                            <ap-toggle [name]="uid('igMobileNotif')" [aria-labelledby]="uid('igMobileNotif') + '-label'" [checked]="e.mobileNotif" [disabled]="e.firstComment" (change)="setMobileNotif($event)"></ap-toggle>
                        </span>
                    </div>
                    @if (e.mobileNotif) {
                        <div class="option-row column sub-row">
                            <span class="option-label">Select a Mobile Owner</span>
                            <ap-button class="owner-trigger" [config]="{ style: 'stroked', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="ownerMenu">{{ ownerName() }}</ap-button>
                            <ap-action-dropdown #ownerMenu [items]="ownerItems()" (itemClick)="set({ mobileOwner: $event.name })"></ap-action-dropdown>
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
                }
                @if (e.type === 'reel') {
                    <div class="option-row toggle-row">
                        <div class="option-info"><span class="option-label" [id]="uid('igShareToFeed') + '-label'">Also share to Feed</span></div>
                        <span [apTooltip]="'You cannot activate this option when publishing via mobile notification'" [apTooltipDisabled]="!e.mobileNotif" apTooltipPosition="top">
                            <ap-toggle [name]="uid('igShareToFeed')" [aria-labelledby]="uid('igShareToFeed') + '-label'" [checked]="e.shareToFeed" [disabled]="e.mobileNotif" (change)="flag('shareToFeed', $event)"></ap-toggle>
                        </span>
                    </div>
                }
                @if (e.type !== 'story') {
                    <div class="option-row toggle-row">
                        <div class="option-info"><span class="option-label" [id]="uid('firstComment') + '-label'">First comment</span><span class="option-hint">Publish a first comment with your post.</span></div>
                        <span [apTooltip]="'You cannot add a first comment when publishing via mobile notification'" [apTooltipDisabled]="!e.mobileNotif" apTooltipPosition="top">
                            <ap-toggle [name]="uid('firstComment')" [aria-labelledby]="uid('firstComment') + '-label'" [checked]="e.firstComment" [disabled]="e.mobileNotif" (change)="flag('firstComment', $event)"></ap-toggle>
                        </span>
                    </div>
                    @if (e.firstComment) {
                        <div class="first-comment-editor ap-textarea-field">
                            <textarea #igFirstComment [value]="o.firstCommentText" (input)="set({ firstCommentText: value($event) })" placeholder="Write a caption with text, links..." aria-label="First comment" rows="2"></textarea>
                            <div class="field-textarea-footer">
                                <app-emoji-picker (pick)="insertAt(igFirstComment, $event)"></app-emoji-picker>
                                <span class="counters">
                                    <span class="char-counter">{{ igCommentTags() }}/{{ igLimits.maxHashtags }} hashtags</span>
                                    <span class="char-counter" [class.limit-reached]="igCommentLeft() < 0" [attr.aria-label]="igCommentLeft() + ' characters left for the first comment'"><ap-symbol symbolId="instagram-official" size="nano" color="instagram"></ap-symbol>{{ igCommentLeft() }}</span>
                                </span>
                            </div>
                        </div>
                    }
                    <div class="option-row toggle-row">
                        <div class="option-info"><span class="option-label" [id]="uid('igPulseLink') + '-label'">PulseLink in bio</span><span class="option-hint">Add a link to your content on your PulseLink</span></div>
                        <span [apTooltip]="pulseLinkDisabledReason()" [apTooltipDisabled]="!pulseLinkDisabledReason()" apTooltipPosition="top">
                            <ap-toggle [name]="uid('igPulseLink')" [aria-labelledby]="uid('igPulseLink') + '-label'" [checked]="e.pulseLink" [disabled]="!!pulseLinkDisabledReason()" (change)="flag('pulseLink', $event)"></ap-toggle>
                        </span>
                    </div>
                    @if (e.pulseLink) {
                        <div class="option-row column sub-row">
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
                    @if (e.type === 'post' && igHasImage()) {
                        <div class="option-row action-row">
                            <div class="option-info-row"><ap-symbol symbolId="user" size="md" color="basic-grey"></ap-symbol><div class="option-info"><span class="option-label">Tag users</span><span class="option-hint">{{ e.userTags.length ? e.userTags.length + ' user(s)' : 'No users' }}</span></div></div>
                            @if (e.userTags.length === 0) {
                                <span [apTooltip]="tagDisabledReason()" [apTooltipDisabled]="!tagDisabledReason()" apTooltipPosition="top"><ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="user" symbolPosition="left" [disabled]="!!tagDisabledReason()" (click)="openTagModal('users')">Tag users</ap-button></span>
                            } @else {
                                <ap-icon-button symbolId="more" type="stroked" color="none" ariaLabel="Tagged users actions" [apActionDropdownTrigger]="userTagMenu"></ap-icon-button>
                                <ap-action-dropdown #userTagMenu [items]="tagMenuItems" (itemClick)="$event.name === 'edit' ? openTagModal('users') : set({ userTags: [] })"></ap-action-dropdown>
                            }
                        </div>
                    }
                    <div class="option-row action-row">
                        <div class="option-info">
                            <span class="option-label">Invite collaborators</span>
                            <span class="option-hint with-icon"><ap-symbol symbolId="user" size="sm" color="basic-grey"></ap-symbol>{{ o.collaborators.length ? o.collaborators.length + ' user(s) will receive a collaboration request' : 'No collaborators' }}</span>
                        </div>
                        <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="user-plus" symbolPosition="left" (click)="openCollabModal()">{{ o.collaborators.length ? 'Edit collaborators' : 'Invite collaborators' }}</ap-button>
                    </div>
                    @if (e.type === 'post' && igHasImage()) {
                        <div class="option-row action-row">
                            <div class="option-info-row"><ap-symbol symbolId="product-tag" size="md" color="basic-grey"></ap-symbol><div class="option-info"><span class="option-label">Tag products</span><span class="option-hint">{{ e.productTags.length ? e.productTags.length + ' product(s)' : 'No products' }}</span></div></div>
                            @if (e.productTags.length === 0) {
                                <span [apTooltip]="productDisabledReason()" [apTooltipDisabled]="!productDisabledReason()" apTooltipPosition="top"><ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="product-tag" symbolPosition="left" [disabled]="!!productDisabledReason()" (click)="openTagModal('products')">Tag products</ap-button></span>
                            } @else {
                                <ap-icon-button symbolId="more" type="stroked" color="none" ariaLabel="Tagged products actions" [apActionDropdownTrigger]="productTagMenu"></ap-icon-button>
                                <ap-action-dropdown #productTagMenu [items]="tagMenuItems" (itemClick)="$event.name === 'edit' ? openTagModal('products') : set({ productTags: [] })"></ap-action-dropdown>
                            }
                        </div>
                    }
                }
            }
            @case ('linkedin') {
                @let o = li();
                <div class="option-row toggle-row">
                    <div class="option-info"><span class="option-label" [id]="uid('liPoll') + '-label'">Poll</span><span class="option-hint">Publish a Poll</span></div>
                    <span apTooltip="You can’t use the LinkedIn Poll feature if you already have media in your post" [apTooltipDisabled]="!pollBlocked()" apTooltipPosition="top">
                        <ap-toggle [name]="uid('liPoll')" [aria-labelledby]="uid('liPoll') + '-label'" [checked]="o.poll" [disabled]="pollBlocked()" (change)="flag('poll', $event)"></ap-toggle>
                    </span>
                </div>
                @if (o.poll) {
                    <div class="option-row column sub-row">
                        <ap-form-field>
                            <label [for]="uid('liPollQ')">Poll Question</label>
                            <span class="option-hint">max. 140 characters</span>
                            <ap-input-group [class.invalid]="o.pollQuestion.length > pollLimits.questionMax">
                                <input apInput [id]="uid('liPollQ')" placeholder="Ask your question here..." [value]="o.pollQuestion" (input)="set({ pollQuestion: value($event) })" [attr.aria-invalid]="o.pollQuestion.length > pollLimits.questionMax" />
                            </ap-input-group>
                            @if (o.pollQuestion.length > pollLimits.questionMax) { <ap-form-message messageType="error" message="Maximum character length is 140"></ap-form-message> }
                        </ap-form-field>
                        <span class="option-hint">LinkedIn does not allow requests for political opinions, medical information or other sensitive data.</span>
                        <div class="option-info"><span class="option-label">Answer Options</span><span class="option-hint">max. 30 characters per option</span></div>
                        @for (opt of o.pollOptions; track $index; let i = $index) {
                            <ap-form-field>
                                <label [for]="uid('liPollOpt' + i)">Option {{ i + 1 }}*</label>
                                <div class="poll-option">
                                    <ap-input-group [class.invalid]="opt.length > pollLimits.optionMax">
                                        <input apInput [id]="uid('liPollOpt' + i)" placeholder="enter your option here" [value]="opt" (input)="setPollOption(i, value($event))" [attr.aria-invalid]="opt.length > pollLimits.optionMax" />
                                    </ap-input-group>
                                    @if (i >= pollLimits.minOptions) { <ap-icon-button type="flat" symbolId="trash" color="none" [ariaLabel]="'Remove option ' + (i + 1)" (onClick)="removePollOption(i)"></ap-icon-button> }
                                </div>
                                @if (opt.length > pollLimits.optionMax) { <ap-form-message messageType="error" message="Maximum character length is 30"></ap-form-message> }
                            </ap-form-field>
                        }
                        @if (o.pollOptions.length < pollLimits.maxOptions) {
                            <ap-button class="add-option" [config]="{ style: 'ghost', color: 'blue' }" symbolId="plus" symbolPosition="left" (click)="set({ pollOptions: [...o.pollOptions, ''] })">Add option</ap-button>
                        }
                        <span class="option-label">Poll Duration</span>
                        <ap-button class="owner-trigger" [config]="{ style: 'stroked', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="durationMenu">{{ pollDurationLabel() }}</ap-button>
                        <ap-action-dropdown #durationMenu [items]="durationItems" (itemClick)="set({ pollDuration: $any($event.name) })"></ap-action-dropdown>
                    </div>
                }
                <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: li() }"></ng-container>
                <ng-container *ngTemplateOutlet="targeting"></ng-container>
            }
            @case ('twitter') {
                @let o = x();
                <div class="option-row toggle-row">
                    <div class="option-info"><span class="option-label" [id]="uid('xCard') + '-label'">X (Twitter) card</span><span class="option-hint">Post as an image instead of a X (Twitter) Card</span></div>
                    <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="top" [apTooltipShowDelay]="200"><ap-toggle [name]="uid('xCard')" [aria-labelledby]="uid('xCard') + '-label'" [checked]="o.card" [disabled]="true"></ap-toggle></span>
                </div>
                <div class="option-row toggle-row">
                    <div class="option-info"><span class="option-label" [id]="uid('xThread') + '-label'">X (Twitter) thread</span><span class="option-hint">Publish a thread attached to your Post</span></div>
                    <ap-toggle [name]="uid('xThread')" [aria-labelledby]="uid('xThread') + '-label'" [checked]="o.thread" (change)="flag(\'thread\', $event)"></ap-toggle>
                </div>
                @if (o.thread) {
                    <div class="option-row column sub-row">
                        @for (item of o.threadItems; track $index; let i = $index) {
                            <div class="thread-item">
                                <div class="thread-item-head">
                                    <span class="option-label">#{{ i + 2 }} Post</span>
                                    @if (o.threadItems.length > 1) { <ap-icon-button type="flat" symbolId="trash" color="none" [ariaLabel]="'Delete Post #' + (i + 2)" (onClick)="set({ threadItems: o.threadItems.filter((_, j) => j !== i) })"></ap-icon-button> }
                                </div>
                                <div class="first-comment-editor ap-textarea-field">
                                    <textarea #threadText [value]="item" (input)="setThreadItem(i, value($event))" placeholder="Write a Post here" [attr.aria-label]="'Post #' + (i + 2)" rows="2"></textarea>
                                    <div class="field-textarea-footer">
                                        <app-emoji-picker (pick)="insertAt(threadText, $event); setThreadItem(i, threadText.value)"></app-emoji-picker>
                                        <span class="char-counter" [class.limit-reached]="item.length > xLimits.threadItemMax"><ap-symbol symbolId="twitter-official" size="nano" color="twitter"></ap-symbol>{{ xLimits.threadItemMax - item.length }}</span>
                                    </div>
                                </div>
                            </div>
                        }
                        <ap-button class="add-option" [config]="{ style: 'stroked-transparent', color: 'blue' }" (click)="set({ threadItems: [...o.threadItems, ''] })">Add new Post</ap-button>
                    </div>
                }
                @if (xPhoto()) {
                    <div class="option-row action-row">
                        <div class="option-info-row"><ap-symbol symbolId="user" size="md" color="basic-grey"></ap-symbol><div class="option-info"><span class="option-label">Tag users</span><span class="option-hint">{{ o.userTags.length ? o.userTags.length + ' user(s)' : 'No users' }}</span></div></div>
                        @if (o.userTags.length === 0) {
                            <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="user" symbolPosition="left" (click)="openXTagModal()">Tag users</ap-button>
                        } @else {
                            <ap-icon-button symbolId="more" type="stroked" color="none" ariaLabel="Tagged users actions" [apActionDropdownTrigger]="xTagMenu"></ap-icon-button>
                            <ap-action-dropdown #xTagMenu [items]="tagMenuItems" (itemClick)="$event.name === 'edit' ? openXTagModal() : set({ userTags: [] })"></ap-action-dropdown>
                        }
                    </div>
                }
            }
        }

        <ng-template #firstComment let-o>
            <div class="option-row toggle-row">
                <div class="option-info"><span class="option-label" [id]="uid('firstComment') + '-label'">First comment</span><span class="option-hint">Publish a first comment with your post.</span></div>
                <ap-toggle [name]="uid('firstComment')" [aria-labelledby]="uid('firstComment') + '-label'" [checked]="o.firstComment" (change)="flag(\'firstComment\', $event)"></ap-toggle>
            </div>
            @if (o.firstComment) {
                <div class="first-comment-editor ap-textarea-field">
                    <textarea #firstCommentText [value]="o.firstCommentText" (input)="set({ firstCommentText: value($event) })" placeholder="Write your first comment…" aria-label="First comment" rows="2"></textarea>
                    <app-emoji-picker (pick)="insertAt(firstCommentText, $event)"></app-emoji-picker>
                </div>
            }
        </ng-template>

        <ng-template #targeting>
            <div class="option-row toggle-row">
                <div class="option-info"><span class="option-label">Targeting options</span><span class="option-hint">Define your targeted audience</span></div>
                <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="top" [apTooltipShowDelay]="200"><ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="target" symbolPosition="left" [disabled]="true">Targeting</ap-button></span>
            </div>
        </ng-template>
    `,
    styles: [`
        :host { display: block; }
        ap-segmented-control { display: block; }
        .post-type {
            border-bottom: 1px solid var(--ref-color-grey-20);
            display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm);
        }
        .post-type-title { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .option-row.column { flex-direction: column; align-items: stretch; .field-textarea-wrap { width: 100%; } }
        .sub-row { padding-top: 0; border-top: none; gap: var(--ref-spacing-xxs); }
        .owner-trigger, .add-option { align-self: flex-start; }
        .thread-item { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .thread-item-head { display: flex; align-items: center; justify-content: space-between; min-height: 32px; }
        .poll-option { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .poll-option ap-input-group { flex: 1; }
        .counters { display: inline-flex; gap: var(--ref-spacing-xs); }
        .with-icon { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .char-counter {
            display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); padding-right: var(--ref-spacing-xxs);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light);
            &.limit-reached { color: var(--sys-text-color-error); }
        }
        .option-row {
            display: flex; align-items: flex-start; justify-content: space-between;
            /* Prod: 24px 16px. Matthieu (2026-12-04): more compact, 12px 16px. Divider between rows, control top-aligned with the title. */
            padding: var(--ref-spacing-xs) var(--ref-spacing-sm); border-top: 1px solid var(--ref-color-grey-20); gap: var(--ref-spacing-sm);
            &:first-child, .post-type + & { border-top: none; }
            &.action-row { align-items: center; }
        }
        .option-info { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); flex: 1; }
        .option-info-row { display: flex; align-items: center; gap: var(--ref-spacing-xs); flex: 1; }
        .option-label { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .option-hint { font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-light); line-height: var(--sys-text-style-body-line-height); }
        /* Padded band around a DS .ap-textarea-field (css-ui). */
        .first-comment-editor {
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs) var(--ref-spacing-xs);
            border-top: 1px solid var(--ref-color-grey-20);
            background: var(--ref-color-grey-bg);
            > textarea { min-width: 0; }
            app-emoji-picker { margin-top: var(--ref-spacing-xxxs); }
        }
        .option-row.column {
            .field-textarea {
                width: 100%; padding: var(--ref-spacing-xxs) var(--comp-input-padding-horizontal); border: 1px solid var(--comp-input-border-default-color);
                border-radius: var(--comp-input-border-radius); font-size: var(--comp-input-text-size); color: var(--comp-input-text-default-color);
                font-family: var(--comp-input-text-font-family); font-weight: var(--comp-input-text-font-weight); line-height: var(--comp-input-text-line-height);
                resize: none; outline: none;
                background: var(--comp-input-fill-color); box-sizing: border-box;
                &::placeholder { color: var(--comp-input-text-placeholder-color); }
                &:hover:not(:focus) { border-color: var(--comp-input-border-hover-color); }
                &:focus { border-color: var(--comp-input-border-focused-color); }
            }
        }
        .field-textarea-wrap { position: relative; }
        .field-textarea-footer {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xxxs); border-top: 1px solid var(--ref-color-grey-20);
            background: var(--ref-color-white);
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
        name: m.id, label: m.name, disabled: m.disabled,
        itemTooltipText: m.disabled ? 'Please connect first to your Agorapulse mobile app' : undefined,
    })));

    /** Turning the notification on picks the first owner on the mobile app, so the post is never left without one. */
    setMobileNotif(value: unknown): void {
        if (typeof value !== 'boolean') return;
        this.set({ mobileNotif: value, ...(value && !this.ig().mobileOwner ? { mobileOwner: MOBILE_OWNERS.find(m => !m.disabled)!.id } : {}) });
    }

    readonly xLimits = X_LIMITS;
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
    readonly durationItems: ActionDropdownItem[] = POLL_DURATIONS.map(d => ({ name: d.id, label: d.label }));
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
        { name: 'edit', label: 'Edit tagging', startSymbolId: 'pen' },
        { name: 'remove', label: 'Remove all', startSymbolId: 'trash', redModeEnabled: true },
    ];

    readonly fbCollabMenuItems: ActionDropdownItem[] = [
        { name: 'edit', label: 'Edit collaborators', startSymbolId: 'pen' },
        { name: 'remove', label: 'Remove all collaborators', startSymbolId: 'trash', redModeEnabled: true },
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
            imgStyle: cropStyle(img?.crop),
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
