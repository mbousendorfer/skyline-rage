// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CheckboxComponent } from '@agorapulse/ui-components/checkbox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { MediaItem } from '../compose-state';
import { MediaViewComponent } from '../media-view';

const photo = (id: string, name: string, width: number, height: number): Omit<MediaItem, 'id'> => ({
    // Big enough for the editor stage (≤ 1600px on the long side), the aspect ratio of the declared size.
    url: `https://images.unsplash.com/photo-${id}?w=${Math.round(width * Math.min(1, 1600 / Math.max(width, height)))}&h=${Math.round(height * Math.min(1, 1600 / Math.max(width, height)))}&fit=crop`,
    name, mime: 'image/jpeg', width, height, type: 'image',
});

/**
 * Mock Library assets. Ratios chosen to exercise the network rules: 4:5, 3:4 and 1:1 fit Instagram,
 * 9:16 is a Story, 3:1 is out of Instagram's range, 2:1 is X's post ratio.
 */
export const LIBRARY_ASSETS: Omit<MediaItem, 'id'>[] = [
    photo('1556909114-f6e7ad7d3136', 'kitchen-team.jpg', 1080, 1350),
    photo('1586023492125-27b2c045efd7', 'living-room.jpg', 1080, 1080),
    photo('1555041469-a586c61ea9bc', 'sofa-green.jpg', 1200, 628),
    photo('1567538096630-e0c55bd6374c', 'reading-chair.jpg', 1080, 1920),
    photo('1586023492125-27b2c045efd7', 'living-room-wide.jpg', 3000, 1000),
    photo('1555041469-a586c61ea9bc', 'sofa-detail.jpg', 1080, 1440),
    photo('1567538096630-e0c55bd6374c', 'reading-corner.jpg', 1600, 900),
    photo('1556909114-f6e7ad7d3136', 'kitchen-banner.jpg', 2000, 1000),
    // One image per AI notice variant of the prod cropper (cropper.modal.ai-notice.*).
    { ...photo('1618220179428-22790b461013', 'ai-living-room.jpg', 1080, 1350), aiMetadata: 'label-kept' },
    { ...photo('1600210492486-724fe5c67fb0', 'ai-bedroom-c2pa.jpg', 1600, 1200), aiMetadata: 'c2pa-removed-label-kept' },
    { ...photo('1600585154340-be6161a56a0c', 'c2pa-exterior.jpg', 2400, 1600), aiMetadata: 'c2pa-removed' },
    // A playable video (same origin, so frames can be drawn) and one the browser can't read.
    { url: 'media/showroom-tour.mp4', name: 'showroom-tour.mp4', mime: 'video/mp4', width: 1280, height: 720, durationSec: 16, sizeBytes: 752535, type: 'video' },
    { url: 'media/unreadable.mp4', name: 'interview.hevc.mp4', mime: 'video/mp4', width: 1920, height: 1080, durationSec: 42, sizeBytes: 200000, type: 'video' },
];

/** "Upload from Library" stub: picks mock assets, returns them to the media section. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-media-library-modal',
    imports: [ModalComponent, ButtonComponent, CheckboxComponent, MediaViewComponent],
    template: `
        <ng-template #headerTemplate>
            <h2 class="lib-title">Library</h2>
        </ng-template>

        <ng-template #mainTemplate>
            <p class="lib-hint">Mock assets for this prototype.</p>
            <div class="lib-grid">
                @for (a of assets; track $index) {
                    <label class="lib-tile" [class.selected]="picked().has($index)">
                        <app-media-view class="lib-media" [item]="$any(a)" altText=""></app-media-view>
                        <span class="lib-check">
                            <ap-checkbox [name]="'lib-' + $index" [checked]="picked().has($index)" [aria-label]="a.name" (change)="toggle($index, $event)"></ap-checkbox>
                        </span>
                        <span class="lib-meta">{{ a.type === 'video' ? 'Video' : a.aiMetadata ? 'AI' : '' }} {{ a.width }}×{{ a.height }}</span>
                    </label>
                }
            </div>
        </ng-template>

        <ng-template #footerTemplate>
            <div class="lib-footer">
                <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="dialogRef.close()">Cancel</ap-button>
                <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="picked().size === 0" (click)="add()">
                    {{ picked().size ? 'Add ' + picked().size + ' media' : 'Add media' }}
                </ap-button>
            </div>
        </ng-template>

        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        .lib-title {
            margin: 0; color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height);
        }
        .lib-hint { margin: 0 0 var(--ref-spacing-xs); color: var(--sys-text-color-light); font-size: var(--sys-text-style-body-size); }
        .lib-grid { display: grid; grid-template-columns: repeat(4, 120px); gap: var(--ref-spacing-xs); }
        .lib-tile {
            position: relative; display: block; width: 120px; height: 120px; cursor: pointer;
            border: 2px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-md); overflow: hidden;
            &:hover, &.selected { border-color: var(--ref-color-electric-blue-100); }
            .lib-media { width: 100%; height: 100%; }
        }
        .lib-check { position: absolute; top: var(--ref-spacing-xxxs); left: var(--ref-spacing-xxxs); }
        .lib-meta {
            position: absolute; bottom: var(--ref-spacing-xxxs); right: var(--ref-spacing-xxxs);
            padding: 0 var(--ref-spacing-xxxs); border-radius: var(--sys-border-radius-sm);
            background: var(--ref-color-white); color: var(--sys-text-color-default);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
        }
        .lib-footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
    `],
})
export class MediaLibraryModalComponent {
    dialogRef = inject<MatDialogRef<MediaLibraryModalComponent, Omit<MediaItem, 'id'>[]>>(MatDialogRef);
    readonly assets = LIBRARY_ASSETS;
    picked = signal(new Set<number>());

    // ap-checkbox's (change) also bubbles the native Event: only booleans count.
    toggle(index: number, checked: unknown): void {
        if (typeof checked !== 'boolean') return;
        const next = new Set(this.picked());
        if (checked) next.add(index); else next.delete(index);
        this.picked.set(next);
    }

    add(): void {
        this.dialogRef.close([...this.picked()].sort((a, b) => a - b).map(i => this.assets[i]));
    }
}
