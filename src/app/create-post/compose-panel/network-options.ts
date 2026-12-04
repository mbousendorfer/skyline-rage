import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { SegmentedControlComponent, SegmentedControlOption } from '@agorapulse/ui-components/segmented-control';
import { ToggleComponent } from '@agorapulse/ui-components/toggle';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { NgTemplateOutlet } from '@angular/common';
import { ComposeStateService, NetworkOptions, PostType } from '../compose-state';
import { Network } from '../network-rules';
import { CollabModalComponent } from './collab-modal.component';
import { TagModalComponent } from './tag-modal.component';

/**
 * The options of one network, for the base post (`profileId` null) or for one
 * customized profile. Reads and writes the store only, so the same rows serve both.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-network-options',
    imports: [ButtonComponent, IconButtonComponent, SegmentedControlComponent, ToggleComponent, SymbolComponent, NgTemplateOutlet],
    template: `
        @switch (network()) {
            @case ('facebook') {
                @let o = fb();
                <ap-segmented-control [options]="postTypeOptions" [value]="o.postType" (valueChange)="set({ postType: asPostType($event) })"></ap-segmented-control>
                <div class="field-group">
                    <label class="field-label" [for]="uid('fbVideoTitle')">Video title</label>
                    <div class="field-textarea-wrap">
                        <textarea class="field-textarea" [id]="uid('fbVideoTitle')" [value]="o.videoTitle" (input)="set({ videoTitle: value($event) })" placeholder="This is the title of the video" rows="3"></textarea>
                        <div class="field-textarea-footer">
                            <ap-icon-button symbolId="emoji" ariaLabel="Add emoji" type="flat"></ap-icon-button>
                            <ap-button [config]="{ style: 'mermaid' }" symbolId="sparkles" symbolPosition="left">Writing Assistant</ap-button>
                        </div>
                    </div>
                </div>
                <div class="option-row">
                    <div class="option-info"><span class="option-label">Boost this post</span><span class="option-hint">Text about what is post boosting</span></div>
                    <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="ad" symbolPosition="left">Boost Post</ap-button>
                </div>
                <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: o }"></ng-container>
            }
            @case ('instagram') {
                @let o = ig();
                <ap-segmented-control [options]="postTypeOptions" [value]="o.postType" (valueChange)="set({ postType: asPostType($event) })"></ap-segmented-control>
                <div class="option-row toggle-row">
                    <div class="option-info"><span class="option-label">Publish via Mobile Notification</span><span class="option-hint">We'll send a push notification from our mobile app so the selected owner can complete the action from their smartphone.</span></div>
                    <ap-toggle [name]="uid('igMobileNotif')" [checked]="o.mobileNotif" (change)="flag(\'mobileNotif\', $event)"></ap-toggle>
                </div>
                @if (o.postType === 'reel') {
                    <div class="option-row toggle-row">
                        <div class="option-info"><span class="option-label">Also share to Feed</span></div>
                        <ap-toggle [name]="uid('igShareToFeed')" [checked]="o.shareToFeed" (change)="flag(\'shareToFeed\', $event)"></ap-toggle>
                    </div>
                }
                @if (o.postType !== 'story') {
                    <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: o }"></ng-container>
                    <div class="option-row toggle-row">
                        <div class="option-info"><span class="option-label">PulseLink in Bio</span><span class="option-hint">Add a link to your content on your PulseLink</span></div>
                        <ap-toggle [name]="uid('igPulseLink')" [checked]="o.pulseLink" (change)="flag(\'pulseLink\', $event)"></ap-toggle>
                    </div>
                    @if (o.postType === 'post') {
                        <div class="option-row action-row">
                            <div class="option-info-row"><ap-symbol symbolId="user" size="md" color="basic-grey"></ap-symbol><div class="option-info"><span class="option-label">Tag users</span><span class="option-hint">No users</span></div></div>
                            <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="user--plus" symbolPosition="left" (click)="openTagModal()">{{ o.userTags.length ? 'Tag users · ' + o.userTags.length : 'Tag users' }}</ap-button>
                        </div>
                    }
                    <div class="option-row action-row">
                        <div class="option-info-row"><ap-symbol symbolId="user" size="md" color="basic-grey"></ap-symbol><div class="option-info"><span class="option-label">Invite collaborator(s)</span><span class="option-hint">No collaborator(s)</span></div></div>
                        <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="user--plus" symbolPosition="left" (click)="openCollabModal()">{{ o.collaborators.length ? 'Invite Collaborators (' + o.collaborators.length + ')' : 'Invite Collaborators' }}</ap-button>
                    </div>
                    <div class="option-row action-row">
                        <div class="option-info-row"><ap-symbol symbolId="product-tag" size="md" color="basic-grey"></ap-symbol><div class="option-info"><span class="option-label">Tag products</span><span class="option-hint">No products</span></div></div>
                        <ap-button [config]="{ style: 'stroked', color: 'grey' }" symbolId="product-tag" symbolPosition="left">Tag products</ap-button>
                    </div>
                }
            }
            @case ('linkedin') {
                <ng-container *ngTemplateOutlet="firstComment; context: { $implicit: li() }"></ng-container>
                <div class="option-section-title">Target audience settings</div>
                <div class="option-section-desc">Define the audience to display your post to</div>
                <ap-button class="audience-btn" [config]="{style:'stroked',color:'grey'}" symbolId="plus" symbolPosition="left">Add industry</ap-button>
                <ap-button class="audience-btn" [config]="{style:'stroked',color:'grey'}" symbolId="plus" symbolPosition="left">Add job function</ap-button>
                <ap-button class="audience-btn" [config]="{style:'stroked',color:'grey'}" symbolId="plus" symbolPosition="left">Add seniority</ap-button>
            }
            @case ('twitter') {
                @let o = x();
                <div class="option-row toggle-row">
                    <div class="option-info"><span class="option-label">X (Twitter) card</span><span class="option-hint">Post as an image instead of a X (Twitter) Card</span></div>
                    <ap-toggle [name]="uid('xCard')" [checked]="o.card" (change)="flag(\'card\', $event)"></ap-toggle>
                </div>
                <div class="option-row toggle-row">
                    <div class="option-info"><span class="option-label">X (Twitter) Thread</span><span class="option-hint">Publish a thread attached to your post</span></div>
                    <ap-toggle [name]="uid('xThread')" [checked]="o.thread" (change)="flag(\'thread\', $event)"></ap-toggle>
                </div>
            }
        }

        <ng-template #firstComment let-o>
            <div class="option-row toggle-row">
                <div class="option-info"><span class="option-label">First comment</span><span class="option-hint">Publish a first comment with your post</span></div>
                <ap-toggle [name]="uid('firstComment')" [checked]="o.firstComment" (change)="flag(\'firstComment\', $event)"></ap-toggle>
            </div>
            @if (o.firstComment) {
                <div class="first-comment-editor ap-textarea-field">
                    <textarea [value]="o.firstCommentText" (input)="set({ firstCommentText: value($event) })" placeholder="Write your first comment…" aria-label="First comment" rows="2"></textarea>
                </div>
            }
        </ng-template>
    `,
    styles: [`
        :host { display: block; padding: 0 0 var(--ref-spacing-xs); }
        ap-segmented-control { display: block; padding: var(--ref-spacing-sm) var(--ref-spacing-sm) 0; }
        .option-row {
            display: flex; align-items: flex-start; justify-content: space-between;
            padding: var(--ref-spacing-sm) var(--ref-spacing-xs); border-top: 1px solid var(--ref-color-grey-20); gap: var(--ref-spacing-sm);
            &.toggle-row, &.action-row { align-items: center; }
        }
        .option-info { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); flex: 1; }
        .option-info-row { display: flex; align-items: center; gap: var(--ref-spacing-xs); flex: 1; }
        .option-label { font-size: var(--sys-text-style-body-size); font-weight: var(--sys-text-style-body-weight); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); }
        .option-hint { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); line-height: var(--sys-text-style-caption-line-height); }
        /* Padded band around a DS .ap-textarea-field (css-ui). */
        .first-comment-editor {
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs) var(--ref-spacing-xs);
            border-top: 1px solid var(--ref-color-grey-20);
            background: var(--ref-color-grey-bg);
            > textarea { min-width: 0; }
        }
        .field-group {
            padding: var(--ref-spacing-xs);
            .field-label { display: block; font-family: var(--comp-forms-label-font-family); font-size: var(--comp-forms-label-size); font-weight: var(--comp-forms-label-font-weight); line-height: var(--comp-forms-label-line-height); color: var(--comp-forms-label-text-color); margin-bottom: var(--comp-forms-label-spacing-vertical); }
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
        /* LinkedIn audience targeting */
        .option-section-title {
            padding: var(--ref-spacing-xxs) var(--ref-spacing-xs) 0; font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height);
            color: var(--sys-text-color-default);
            border-top: 1px solid var(--ref-color-grey-20);
        }
        .option-section-desc { padding: 0 var(--ref-spacing-xs) var(--ref-spacing-xxxs); font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); line-height: var(--sys-text-style-caption-line-height); }
        .audience-btn { display: block; width: fit-content; margin: var(--ref-spacing-xxs) var(--ref-spacing-xs) 0; }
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

    readonly postTypeOptions: SegmentedControlOption[] = [
        { value: 'post', label: 'Post' },
        { value: 'reel', label: 'Reel', symbolId: 'video' },
        { value: 'story', label: 'Story' },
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

    value(event: Event): string { return (event.target as HTMLTextAreaElement).value; }
    asPostType(v: string): PostType { return v as PostType; }

    openTagModal(): void {
        const pid = this.profileId();
        const media = pid ? this.state.getDisplayMedia(pid) : this.state.mediaItems();
        ModalComponent.openDialog(
            this.dialog,
            { matDialogConfig: { data: { imageUrl: media.find(m => m.type === 'image')?.url ?? null, tags: this.ig().userTags } } },
            TagModalComponent,
        ).afterClosed().subscribe(result => { if (result) this.state.updateOptions('instagram', pid, { userTags: result }); });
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
