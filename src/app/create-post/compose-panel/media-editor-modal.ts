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
import { AltTextFieldComponent } from './media-editor/alt-text-field';
import { CropStageFixedComponent } from './media-editor/crop-stage-fixed';
import { CropToolbarComponent } from './media-editor/crop-toolbar';
import { FilmstripState, MediaFilmstripComponent } from './media-editor/media-filmstrip';
import { MediaViewComponent } from '../media-view';
import { RatioPresetsComponent } from './media-editor/ratio-presets';
import { VideoCoverPickerComponent } from './media-editor/video-cover-picker';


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
    /** One task per modal: 'crop' (thumb click; a video opens its thumbnail picker), 'alt' (the ALT mark, images only). */
    mode: 'crop' | 'alt';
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
 * The media editor, one task per modal (`data.mode`):
 * - "Crop image" (thumb click): fixed frame, the image moves and zooms under a frame at the published ratio; the rail
 *   holds the notices and the ratio presets. On a video the same modal is "Video thumbnail" (cover picker).
 * - "Alternative text" (the ALT mark): the image as it will publish and the field; steps through images only.
 * Edits are drafts: Save writes them all; Cancel, × and Escape drop them, after a "Discard changes" confirmation when
 * something changed (opener passes `closePredicate: canClose`). The filmstrip moves between media.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-editor-modal',
    imports: [
        NgTemplateOutlet, ModalComponent, ButtonComponent, IconButtonComponent, InfoboxComponent, 
        AltTextFieldComponent, CropStageFixedComponent, CropToolbarComponent,
        MediaFilmstripComponent, MediaViewComponent, RatioPresetsComponent, VideoCoverPickerComponent,
    ],
    template: `
        <ng-template #headerTemplate>
            <div class="ed-head">
                <div class="ed-titles">
                    <h2 class="ed-title">{{ title() }}</h2>
                    @if (isCropImage()) { <p class="ed-sub">Crop, resize, or select a social media ratio for your image.</p> }
                </div>
                @if (navItems().length > 1) {
                    <div class="ed-nav">
                        <ap-icon-button type="flat" symbolId="chevron-left" ariaLabel="Previous media" [disabled]="index() === 0" (onClick)="step(-1)"></ap-icon-button>
                        <span class="ed-pos" aria-live="polite">{{ positionText() }}</span>
                        <ap-icon-button type="flat" symbolId="chevron-right" ariaLabel="Next media" [disabled]="index() === navItems().length - 1" (onClick)="step(1)"></ap-icon-button>
                    </div>
                }
            </div>
        </ng-template>

        <ng-template #mainTemplate>
            @let m = current();
            <div class="ed-body" [class.alt-mode]="data.mode === 'alt'" (keydown)="onBodyKey($event)">
                @if (data.mode === 'alt') {
                    @if (data.editLock) { <ap-infobox type="info">{{ data.editLock }}</ap-infobox> }
                    @if (aiNotice(); as n) { <ap-infobox class="ai-notice" role="status" [type]="n.type">{{ n.text }}</ap-infobox> }
                    <!-- The image as it will publish (draft crop applied); decorative: the field below describes it. -->
                    <app-media-view class="alt-preview" fit="contain" altText="" [item]="liveCurrent()"></app-media-view>
                    <ng-container *ngTemplateOutlet="altTpl"></ng-container>
                    @if (navItems().length > 1) {
                        <app-media-filmstrip [items]="liveNav()" [currentId]="m.id" [states]="stripStates()" (select)="go($event)"></app-media-filmstrip>
                    }
                } @else if (m.type === 'video') {
                    <ng-container *ngTemplateOutlet="videoTpl"></ng-container>
                    @if (data.items.length > 1) {
                        <app-media-filmstrip [items]="liveNav()" [currentId]="m.id" [states]="stripStates()" (select)="go($event)"></app-media-filmstrip>
                    }
                } @else {
                    <div class="grid">
                        <aside class="rail" aria-label="Recommended sizes by network">
                            <ng-container *ngTemplateOutlet="noticesTpl"></ng-container>
                            <section class="rail-section">
                                <h3 class="section-title">Recommended sizes by network</h3>
                                <app-ratio-presets [networks]="data.networks" [item]="m" [crop]="crop()" [disabled]="!canCrop()" (pick)="setRatio($event)"></app-ratio-presets>
                            </section>
                        </aside>
                        <div class="stage-col">
                            <app-crop-stage-fixed [item]="m" [crop]="crop()" [disabled]="!canCrop()" (cropChange)="setCrop($event)"></app-crop-stage-fixed>
                            <app-crop-toolbar [crop]="crop()" [size]="outSize()" [disabled]="!canCrop()" [pristine]="isNoCrop(draft().crop)" (patch)="patchCrop($event)" (reset)="resetCrop()"></app-crop-toolbar>
                            @if (data.items.length > 1) {
                                <app-media-filmstrip [items]="liveItems()" [currentId]="m.id" [states]="stripStates()" (select)="go($event)"></app-media-filmstrip>
                            }
                        </div>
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


        <ng-template #altTpl>
            <app-alt-text-field fieldId="ed-alt" [rows]="4" [value]="draft().alt ?? ''" [max]="data.altMax" [note]="data.altLimitNote"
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
        .ed-titles { display: flex; flex-direction: column; min-width: 0; }
        .ed-sub {
            margin: 0; color: var(--ref-color-grey-80);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        .ed-title {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
        }
        .ed-nav { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .ed-pos { min-width: 56px; text-align: center; color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-size); font-variant-numeric: tabular-nums; }

        .ed-body { width: min(1100px, calc(95vw - 48px)); display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .ed-body { --stage-h: clamp(240px, calc(100vh - 430px), 560px); }

        .grid { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: var(--ref-spacing-md); }
        .stage-col { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); min-width: 0; }
        .rail {
            display: flex; flex-direction: column; gap: var(--ref-spacing-sm); min-width: 0;
            /* As tall as the stage column, never taller: contain size keeps the rail out of the row's height. */ contain: size; overflow-y: auto; scrollbar-gutter: stable; scrollbar-width: thin;
        }
        .rail-section { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
        .section-title {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-body-size); font-weight: var(--sys-text-style-body-weight); line-height: var(--sys-text-style-body-line-height);
        }

        /* Alt text: one column, narrower; the preview takes the stage's dark ground and what's left of the height. */
        .ed-body.alt-mode { width: min(640px, calc(95vw - 48px)); }
        .alt-preview { height: clamp(160px, calc(100vh - 560px), 360px); border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-150); }

        .video-wrap { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); }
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
    /** What this modal steps through: images only for the alt text, every media for the crop / thumbnail. */
    navItems = computed(() => (this.data.mode === 'alt' ? this.data.items.filter(m => m.type === 'image') : this.data.items));
    current = computed(() => this.navItems().find(m => m.id === this.currentId()) ?? this.navItems()[0]);
    index = computed(() => this.navItems().indexOf(this.current()));
    title = computed(() => (this.data.mode === 'alt' ? 'Alternative text' : this.current().type === 'video' ? 'Video thumbnail' : 'Edit your image'));
    isCropImage = computed(() => this.data.mode === 'crop' && this.current().type === 'image');
    draft = computed(() => this.drafts()[this.current().id]);
    crop = computed<MediaCrop>(() => ({ ...NO_CROP, ...this.draft().crop }));
    canCrop = computed(() => this.current().type === 'image' && !this.data.editLock && !this.data.cropLock);

    /** The media as they would publish with the drafts: filmstrip, alt preview. */
    liveItems = computed(() => this.data.items.map(m => ({ ...m, ...this.drafts()[m.id] })));
    liveNav = computed(() => this.liveItems().filter(m => this.navItems().some(n => n.id === m.id)));
    liveCurrent = computed(() => ({ ...this.current(), ...this.draft() }));
    stripStates = computed(() => {
        const out: Record<number, FilmstripState> = {};
        for (const m of this.data.items) {
            const d = this.drafts()[m.id];
            const edited = (d.alt ?? '') !== (m.alt ?? '') || JSON.stringify(d.crop ?? null) !== JSON.stringify(m.crop ?? null) || d.thumbnail !== m.thumbnail;
            out[m.id] = { edited };
        }
        return out;
    });

    outSize = computed(() => cropSize(this.current().width, this.current().height, this.crop()));
    aiNotice = computed(() => (this.current().type === 'image' && this.current().aiMetadata ? AI_NOTICES[this.current().aiMetadata!] : null));
    positionText = computed(() => `${this.index() + 1} of ${this.navItems().length}`);

    constructor() {
        // The DS modal sets disableClose (no backdrop dismissal); Escape still closes, like the Cancel button.
        // A layer inside the editor that handles Escape itself calls preventDefault and keeps the editor open.
        this.dialogRef.keydownEvents().pipe(takeUntilDestroyed()).subscribe(e => {
            if (e.key === 'Escape' && !e.defaultPrevented) this.dialogRef.close();
        });
        // Focus starts on the work: the alt field when asked, else the crop area (the DS modal turns autoFocus off).
        setTimeout(() => (this.data.mode === 'alt' ? document.getElementById('ed-alt') : document.querySelector<HTMLElement>('.ed-body [aria-roledescription]'))?.focus(), 200);
    }

    go(id: number): void { this.currentId.set(id); }
    step(by: 1 | -1): void {
        const next = this.navItems()[this.index() + by];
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
                footerCancelButtonId: 'cancel', footerConfirmButtonId: 'confirm',
                i18n: { title: 'Discard your changes?', message: 'Your changes won’t be saved.', cancel: 'Cancel', confirm: 'Discard changes' },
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
