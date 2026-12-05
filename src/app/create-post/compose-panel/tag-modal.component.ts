// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ChangeDetectionStrategy, Component, Inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Observable, of } from 'rxjs';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { AutocompleteComponent } from '@agorapulse/ui-components/autocomplete';
import { TagComponent } from '@agorapulse/ui-components/tag';

/** A pin on the image: a username, or a product name when tagging products. */
export interface TaggedUser { id: string; x: number; y: number; username: string; }

export const TAG_USERS = ['sarah_design', 'john_marketing', 'alex_creative', 'maya_social', 'lucas_brand'];
/** The connected catalog (mocked). */
export const CATALOG_PRODUCTS = ['Linen apron', 'Cast iron pot', 'Chef knife', 'Olive wood board', 'Ceramic bowl set', 'Copper pan'];

/** What the modal tags: users (default) or products, with prod's wording and limits. */
export interface TagModalData {
    imageUrl?: string | null;
    /** The image's (cropped) ratio and crop style, so pins sit where the preview shows them. */
    ratio?: number;
    imgStyle?: Record<string, string>;
    tags?: TaggedUser[];
    /** users / products tag positions on the image; x tags a list of users, as X does. */
    mode?: 'users' | 'products' | 'x';
    max?: number;
    /** Usernames for users mode, catalog products for products mode. */
    options?: string[];
}

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-tag-modal',
    imports: [ModalComponent, ButtonComponent, AutocompleteComponent, TagComponent],
    template: `
        <ng-template #headerTemplate>
            <h2 class="tag-modal-title">{{ products ? 'Tag products' : 'Tag users' }}</h2>
        </ng-template>

        <ng-template #mainTemplate>
            @if (list) {
                <div class="tag-modal-list">
                    <p class="tag-modal-hint">You can tag up to {{ max }} users</p>
                    <ap-autocomplete placeholder="Search username…" [disabled]="tags().length >= max" [searchFn]="searchFn" (selectOption)="addListed($event)"></ap-autocomplete>
                    <p class="tag-modal-hint">Some X accounts can't be tagged: in this case, the post will publish but the user won't be tagged natively</p>
                </div>
            } @else {
            <p class="tag-modal-hint">
                @if (tags().length >= max) { You can tag up to {{ max }} {{ products ? 'products on a single picture' : 'users' }} }
                @else { {{ products ? 'Click anywhere on the image to tag products' : 'Click on the image to start tagging public accounts' }} }
            </p>
            <div class="tag-modal-image-area" [style.aspect-ratio]="ratio" (click)="onImageClick($event)">
                @if (imageUrl) {
                    <img class="tag-modal-img" [src]="imageUrl" alt="Post image" [style]="imgStyle" />
                } @else {
                    <div class="tag-modal-no-image">No image available — add an image to the post first</div>
                }

                @for (tag of tags(); track tag.id) {
                    <div class="tag-pin" [style.left.%]="tag.x" [style.top.%]="tag.y">
                        <div class="tag-pin-dot"></div>
                        <div class="tag-pin-badge">
                            <span>{{ products ? '' : '@' }}{{ tag.username }}</span>
                        </div>
                    </div>
                }

                @if (pendingPin(); as pin) {
                    <div class="tag-pin" [style.left.%]="pin.x" [style.top.%]="pin.y" (click)="$event.stopPropagation()">
                        <div class="tag-pin-dot"></div>
                        <div class="tag-pin-autocomplete">
                            <ap-autocomplete [placeholder]="products ? 'Search for a product' : 'Search username…'" [searchFn]="searchFn" (selectOption)="onSelect($event)"></ap-autocomplete>
                        </div>
                    </div>
                }
            </div>
            }
            @if (tags().length > 0) {
                <div class="tag-list">
                    @for (tag of tags(); track tag.id) {
                        <ap-tag color="grey" [clearable]="true" (clear)="removeTag(tag.id)">{{ products ? '' : '@' }}{{ tag.username }}</ap-tag>
                    }
                </div>
            }
        </ng-template>

        <ng-template #footerTemplate>
            <div class="tag-modal-footer">
                <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="cancel()">Cancel</ap-button>
                <ap-button [config]="{ style: 'primary', color: 'orange' }" (click)="save()">{{ products ? 'Save tags' : 'Save tagged users' }}</ap-button>
            </div>
        </ng-template>

        <ap-modal
            [closable]="true"
            [headerTemplate]="headerTemplate"
            [mainTemplate]="mainTemplate"
            [footerTemplate]="footerTemplate">
        </ap-modal>
    `,
    styles: [`
        .tag-modal-title {
            font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight);
            line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); margin: 0;
        }
        .tag-modal-list { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); width: 400px; max-width: 70vw; }
        .tag-modal-list .tag-modal-hint { margin: 0; }
        .tag-modal-hint { margin: 0 0 var(--ref-spacing-xs); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .tag-modal-image-area {
            position: relative; cursor: crosshair;
            background: var(--ref-color-grey-10);
            width: 400px; max-width: 70vw; overflow: hidden;
            border-radius: var(--sys-border-radius-sm);
        }
        .tag-modal-img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .tag-modal-no-image {
            display: flex; align-items: center; justify-content: center; height: 100%;
            color: var(--sys-text-color-light); font-size: var(--sys-text-style-body-size);
            text-align: center; padding: var(--ref-spacing-md);
        }
        .tag-pin {
            position: absolute; transform: translate(-50%, -50%);
            display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-xxxs);
            z-index: 10; pointer-events: none;
        }
        .tag-pin-dot {
            width: var(--ref-spacing-xs); height: var(--ref-spacing-xs); border-radius: 50%;
            background: var(--ref-color-white); border: 2px solid var(--ref-color-grey-100);
            box-shadow: 0 1px 4px var(--net-pin-shadow);
        }
        .tag-pin-badge {
            display: flex; align-items: center; gap: var(--ref-spacing-xxxs);
            background: var(--net-pin-badge-bg); color: var(--ref-color-white);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height);
            padding: 0 var(--ref-spacing-xxxs); border-radius: var(--sys-border-radius-sm);
            pointer-events: all; white-space: nowrap;
        }
        .tag-list { display: flex; flex-wrap: wrap; gap: var(--ref-spacing-xxs); padding-top: var(--ref-spacing-xs); max-width: 400px; }
        .tag-pin-autocomplete { pointer-events: all; min-width: 200px; }
        .tag-modal-footer {
            display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs);
            padding: var(--ref-spacing-xs) var(--ref-spacing-sm);
        }
    `],
})
export class TagModalComponent {
    tags = signal<TaggedUser[]>([]);
    pendingPin = signal<{ x: number; y: number } | null>(null);
    readonly imageUrl: string | null;
    readonly products: boolean;
    readonly ratio: number;
    readonly imgStyle: Record<string, string>;
    readonly list: boolean;
    readonly max: number;
    private readonly options: string[];

    constructor(
        public dialogRef: MatDialogRef<TagModalComponent, TaggedUser[]>,
        @Inject(MAT_DIALOG_DATA) data: TagModalData | null,
    ) {
        this.imageUrl = data?.imageUrl ?? null;
        this.products = data?.mode === 'products';
        this.ratio = data?.ratio ?? 1;
        this.imgStyle = data?.imgStyle ?? {};
        this.list = data?.mode === 'x';
        this.max = data?.max ?? 20;
        this.options = data?.options ?? (this.products ? CATALOG_PRODUCTS : TAG_USERS);
        this.tags.set([...(data?.tags ?? [])]);
    }

    onImageClick(event: MouseEvent): void {
        if (!this.imageUrl || this.tags().length >= this.max) return;
        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        this.pendingPin.set({ x, y });
    }

    searchFn = (term: string): Observable<string[]> => {
        const q = term.toLowerCase();
        const taken = new Set(this.tags().map(t => t.username));
        return of(this.options.filter(u => u.toLowerCase().includes(q) && !taken.has(u)).slice(0, 6));
    };

    onSelect(username: unknown): void {
        const pin = this.pendingPin();
        if (!pin) return;
        this.tags.update(t => [...t, { id: crypto.randomUUID(), x: pin.x, y: pin.y, username: username as string }]);
        this.pendingPin.set(null);
    }

    addListed(username: unknown): void {
        if (this.tags().length < this.max) this.tags.update(t => [...t, { id: crypto.randomUUID(), x: 0, y: 0, username: username as string }]);
    }

    removeTag(id: string): void {
        this.tags.update(t => t.filter(x => x.id !== id));
    }

    cancel(): void { this.dialogRef.close(); }
    save(): void { this.dialogRef.close(this.tags()); }
}
