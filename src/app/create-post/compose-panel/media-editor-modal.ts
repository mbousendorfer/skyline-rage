// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ConfirmModalComponent } from '@agorapulse/ui-components/confirm-modal';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MediaItem } from '../compose-state';
import { AI_NOTICES, cropSize, isNoCrop, MediaCrop, MediaThumbnail, NO_CROP } from '../media-rules';
import { Network } from '../network-rules';
import { SeverityIconComponent } from '../severity-icon';
import { AltTextFieldComponent } from './media-editor/alt-text-field';
import { CropStageFixedComponent } from './media-editor/crop-stage-fixed';
import { CropToolbarComponent } from './media-editor/crop-toolbar';
import { FilmstripState, MediaFilmstripComponent } from './media-editor/media-filmstrip';
import { RatioPresetsComponent } from './media-editor/ratio-presets';
import { VideoCoverPickerComponent } from './media-editor/video-cover-picker';

export type MediaIssueMark = { type: 'error' | 'warning'; text: string };

export interface MediaEditorData {
    items: MediaItem[];
    startId: number;
    networks: Network[];
    /** null: no profile selected, no limit (the field is locked). */
    altMax: number | null;
    /** Prod wording when the selected networks have different alt limits; '' otherwise. */
    altLimitNote: string;
    /** Reason the alt and the ratio are locked ('' = unlocked). */
    editLock: string;
    /** Reason the crop alone is locked (Instagram tags). */
    cropLock: string;
    /** Open with the alt field focused (the "+ALT" mark). */
    focusAlt?: boolean;
    /** Network rules on the drafts, per media: the filmstrip and the crop line update as the user crops. */
    issuesFor?: (items: MediaItem[]) => Map<number, MediaIssueMark>;
    /** Networks among the selected ones with no video thumbnail (Facebook / Instagram Story), by label. */
    thumbUnavailable?: string[];
    /** True when every selected profile is in that list: the picker is locked. */
    thumbAllUnavailable?: boolean;
    /** Prod: an Instagram-only post accepts an uploaded thumbnail only as a Reel. */
    customThumbAllowed?: boolean;
}
export type MediaEditorResult = { id: number; alt: string | undefined; crop: MediaCrop | undefined; thumbnail?: MediaThumbnail }[];

type Draft = { alt: string | undefined; crop: MediaCrop | undefined; thumbnail: MediaThumbnail | undefined };

/**
 * "Edit media": crop (prod cropper parity), alternative text and video thumbnail for every media of the post, in
 * one DS modal. Edits are drafts: Save writes them all; Cancel, × and Escape drop them, after a
 * "Discard changes" confirmation when something changed (opener passes `closePredicate: canClose`).
 *
 * Fixed frame: the image moves and zooms under a frame that stays at the published ratio. The rail beside it holds
 * the notices, the ratio presets with the live network rule, and the alt text; the filmstrip moves between media.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-editor-modal',
    imports: [
        NgTemplateOutlet, ModalComponent, ButtonComponent, IconButtonComponent, InfoboxComponent, 
        SeverityIconComponent, AltTextFieldComponent, CropStageFixedComponent, CropToolbarComponent,
        MediaFilmstripComponent, RatioPresetsComponent, VideoCoverPickerComponent,
    ],
    template: `
        <ng-template #headerTemplate>
            <div class="ed-head">
                <h2 class="ed-title">Edit media</h2>
                @if (data.items.length > 1) {
                    <div class="ed-nav">
                        <ap-icon-button type="flat" symbolId="chevron-left" ariaLabel="Previous media" [disabled]="index() === 0" (onClick)="step(-1)"></ap-icon-button>
                        <span class="ed-pos" aria-live="polite">{{ positionText() }}</span>
                        <ap-icon-button type="flat" symbolId="chevron-right" ariaLabel="Next media" [disabled]="index() === data.items.length - 1" (onClick)="step(1)"></ap-icon-button>
                    </div>
                }
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            @let m = current();
            <div class="ed-body" (keydown)="onBodyKey($event)">
                @if (m.type === 'video') {
                    <ng-container *ngTemplateOutlet="videoTpl"></ng-container>
                    @if (data.items.length > 1) {
                        <app-media-filmstrip [items]="liveItems()" [currentId]="m.id" [states]="stripStates()" (select)="go($event)"></app-media-filmstrip>
                    }
                } @else {
                    <div class="grid">
                        <div class="stage-col">
                            <app-crop-stage-fixed [item]="m" [crop]="crop()" [disabled]="!canCrop()" (cropChange)="setCrop($event)"></app-crop-stage-fixed>
                            <app-crop-toolbar [crop]="crop()" [size]="outSize()" [disabled]="!canCrop()" [pristine]="isNoCrop(draft().crop)" (patch)="patchCrop($event)" (reset)="resetCrop()"></app-crop-toolbar>
                            @if (data.items.length > 1) {
                                <app-media-filmstrip [items]="liveItems()" [currentId]="m.id" [states]="stripStates()" (select)="go($event)"></app-media-filmstrip>
                            }
                        </div>
                        <aside class="rail" aria-label="Crop ratio and alternative text">
                            <ng-container *ngTemplateOutlet="noticesTpl"></ng-container>
                            <section class="rail-section">
                                <h3 class="section-title">Crop ratio</h3>
                                <app-ratio-presets [networks]="data.networks" [item]="m" [crop]="crop()" [disabled]="!canCrop()" (pick)="setRatio($event)"></app-ratio-presets>
                                <ng-container *ngTemplateOutlet="issueTpl"></ng-container>
                            </section>
                            <hr class="rule" />
                            <ng-container *ngTemplateOutlet="altTpl"></ng-container>
                        </aside>
                    </div>
                }
            </div>
        </ng-template>

        <ng-template #noticesTpl>
            @if (data.editLock) {
                <ap-infobox type="info">{{ data.editLock }}</ap-infobox>
            } @else if (data.cropLock) {
                <ap-infobox type="info">{{ data.cropLock }}</ap-infobox>
            }
            @if (aiNotice(); as n) { <ap-infobox class="ai-notice" role="status" [type]="n.type">{{ n.text }}</ap-infobox> }
        </ng-template>

        <ng-template #issueTpl>
            @if (currentIssue(); as issue) {
                <p class="issue-line" aria-live="polite"><app-severity-icon [type]="issue.type"></app-severity-icon><span>{{ issue.text }}</span></p>
            }
        </ng-template>

        <ng-template #altTpl>
            <app-alt-text-field fieldId="ed-alt" [rows]="3" [value]="draft().alt ?? ''" [max]="data.altMax" [note]="data.altLimitNote"
                                [lock]="data.editLock" (valueChange)="setAlt($event)"></app-alt-text-field>
        </ng-template>

        <ng-template #videoTpl>
            <div class="video-wrap">
                @if (data.editLock) { <ap-infobox type="info">{{ data.editLock }}</ap-infobox> }
                @else if (data.thumbAllUnavailable) { <ap-infobox type="info">Video thumbnails are not available for {{ data.thumbUnavailable!.join(', ') }}</ap-infobox> }
                @else if (data.thumbUnavailable?.length) { <ap-infobox type="info">Thumbnail customization not available on these networks: {{ data.thumbUnavailable!.join(', ') }}</ap-infobox> }
                <app-video-cover-picker [item]="current()" [thumbnail]="draft().thumbnail" [customAllowed]="data.customThumbAllowed ?? true"
                                        [lock]="data.editLock || (data.thumbAllUnavailable ? 'unavailable' : '')" (thumbnailChange)="setThumbnail($event)"></app-video-cover-picker>
            </div>
        </ng-template>

        <ng-template #footerTemplate>
            <div class="ed-footer">
                <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="dialogRef.close()">Cancel</ap-button>
                <!-- Blue: a routine confirm (orange is for AI / spotlight actions). -->
                <ap-button [config]="{ style: 'primary', color: 'blue' }" (click)="save()">Save</ap-button>
            </div>
        </ng-template>

        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        :host { display: block; }
        .ed-head { display: flex; align-items: center; gap: var(--ref-spacing-sm); padding-right: var(--ref-spacing-xl); }
        .ed-title {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
        }
        .ed-nav { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .ed-pos { min-width: 56px; text-align: center; color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-size); font-variant-numeric: tabular-nums; }

        .ed-body { width: min(1100px, calc(95vw - 48px)); display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .ed-body { --stage-h: clamp(240px, calc(100vh - 430px), 560px); }

        .grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: var(--ref-spacing-md); }
        .stage-col { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); min-width: 0; }
        .rail {
            display: flex; flex-direction: column; gap: var(--ref-spacing-sm); min-width: 0;
            /* As tall as the stage column, never taller: contain size keeps the rail out of the row's height. */ contain: size; overflow-y: auto; scrollbar-gutter: stable; scrollbar-width: thin;
        }
        .rail-section { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .section-title {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height);
        }
        .rule { width: 100%; margin: 0; border: none; border-top: 1px solid var(--ref-color-grey-20); }

        .video-wrap { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .issue-line {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs); margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        .ed-footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-sm); }
    `],
})
export class MediaEditorModalComponent {
    dialogRef = inject<MatDialogRef<MediaEditorModalComponent, MediaEditorResult>>(MatDialogRef);
    data = inject<MediaEditorData>(MAT_DIALOG_DATA);
    private dialog = inject(MatDialog);
    readonly isNoCrop = isNoCrop;

    currentId = signal(this.data.startId);
    drafts = signal<Record<number, Draft>>(Object.fromEntries(this.data.items.map(m => [m.id, { alt: m.alt, crop: m.crop, thumbnail: m.thumbnail }])));
    current = computed(() => this.data.items.find(m => m.id === this.currentId()) ?? this.data.items[0]);
    index = computed(() => this.data.items.indexOf(this.current()));
    draft = computed(() => this.drafts()[this.current().id]);
    crop = computed<MediaCrop>(() => ({ ...NO_CROP, ...this.draft().crop }));
    canCrop = computed(() => this.current().type === 'image' && !this.data.editLock && !this.data.cropLock);

    /** The media as they would publish with the drafts: filmstrip, live rules, alt preview. */
    liveItems = computed(() => this.data.items.map(m => ({ ...m, ...this.drafts()[m.id] })));
    private liveIssues = computed(() => this.data.issuesFor?.(this.liveItems()) ?? new Map<number, { type: 'error' | 'warning'; text: string }>());
    currentIssue = computed(() => this.liveIssues().get(this.current().id) ?? null);
    stripStates = computed(() => {
        const out: Record<number, FilmstripState> = {};
        for (const m of this.data.items) {
            const d = this.drafts()[m.id];
            const edited = (d.alt ?? '') !== (m.alt ?? '') || JSON.stringify(d.crop ?? null) !== JSON.stringify(m.crop ?? null) || d.thumbnail !== m.thumbnail;
            out[m.id] = { edited, issue: this.liveIssues().get(m.id) };
        }
        return out;
    });

    outSize = computed(() => cropSize(this.current().width, this.current().height, this.crop()));
    aiNotice = computed(() => (this.current().type === 'image' && this.current().aiMetadata ? AI_NOTICES[this.current().aiMetadata!] : null));
    positionText = computed(() => `${this.index() + 1} of ${this.data.items.length}`);

    constructor() {
        // The DS modal sets disableClose (no backdrop dismissal); Escape still closes, like the Cancel button.
        // A layer inside the editor that handles Escape itself calls preventDefault and keeps the editor open.
        this.dialogRef.keydownEvents().pipe(takeUntilDestroyed()).subscribe(e => {
            if (e.key === 'Escape' && !e.defaultPrevented) this.dialogRef.close();
        });
        // Focus starts on the work: the alt field when asked, else the crop area (the DS modal turns autoFocus off).
        setTimeout(() => (this.data.focusAlt ? document.getElementById('ed-alt') : document.querySelector<HTMLElement>('.ed-body [aria-roledescription]'))?.focus(), 200);
    }

    go(id: number): void { this.currentId.set(id); }
    step(by: 1 | -1): void {
        const next = this.data.items[this.index() + by];
        if (next) this.currentId.set(next.id);
    }
    /** PageUp / PageDown change media from anywhere in the editor (the filmstrip also takes arrow keys). */
    onBodyKey(e: KeyboardEvent): void {
        if (e.key === 'PageDown' || e.key === 'PageUp') {
            e.preventDefault();
            this.step(e.key === 'PageDown' ? 1 : -1);
        }
    }

    private patch(p: Partial<Draft>): void {
        const id = this.current().id;
        this.drafts.update(all => ({ ...all, [id]: { ...all[id], ...p } }));
    }
    setCrop(c: MediaCrop): void { this.patch({ crop: c }); }
    patchCrop(p: Partial<MediaCrop>): void { this.patch({ crop: { ...this.crop(), ...p } }); }
    /** A new ratio starts centred at full size; rotation and flips stay. */
    setRatio(ratio: number | null): void { this.patchCrop({ ratio, x: 50, y: 50, zoom: 1 }); }
    resetCrop(): void { this.patch({ crop: undefined }); }
    setAlt(alt: string): void { this.patch({ alt: alt || undefined }); }
    setThumbnail(t: MediaThumbnail): void { this.patch({ thumbnail: t }); }

    /** What Save writes: trimmed alt, no crop object when nothing is cropped. */
    private result(drafts: Record<number, Draft>): MediaEditorResult {
        return this.data.items.map(m => {
            const d = drafts[m.id];
            return { id: m.id, alt: d.alt?.trim() || undefined, crop: isNoCrop(d.crop) ? undefined : d.crop, thumbnail: d.thumbnail };
        });
    }
    private readonly initial = JSON.stringify(this.result(this.drafts()));
    /** Changed in what Save would write: a ratio picked then set back to Original is no change. */
    dirty = computed(() => JSON.stringify(this.result(this.drafts())) !== this.initial);

    save(): void { this.dialogRef.close(this.result(this.drafts())); }

    private confirming = false;
    private discarding = false;
    /** `closePredicate` for every close (×, Cancel, Escape): unsaved changes ask first (interaction-patterns §7). */
    canClose(result: unknown): boolean {
        if (result !== undefined || this.discarding || !this.dirty()) return true;
        if (!this.confirming) {
            this.confirming = true;
            ConfirmModalComponent.open(this.dialog, {
                headerTitle: 'Discard your changes?',
                contentText: 'Your changes won’t be saved.',
                footerCancelButtonId: 'cancel', footerCancelButtonLabel: 'Cancel',
                footerConfirmButtonId: 'confirm', footerConfirmButtonLabel: 'Discard changes',
            }).afterClosed().subscribe(ok => {
                this.confirming = false;
                if (!ok) return;
                this.discarding = true;
                this.dialogRef.close();
            });
        }
        return false;
    }
}
