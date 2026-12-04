// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AutocompleteComponent } from '@agorapulse/ui-components/autocomplete';
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Observable, of } from 'rxjs';
import type { FacebookPage } from '../compose-state';

/** FACEBOOK_REEL_MAX_COLLABORATORS in prod. */
export const FACEBOOK_REEL_MAX_COLLABORATORS = 1;

const PAGES: FacebookPage[] = [
    { id: 'nike', name: 'Nike' },
    { id: 'canva', name: 'Canva' },
    { id: 'hubspot', name: 'HubSpot' },
    { id: 'figma', name: 'Figma' },
    { id: 'sprout-cafe', name: 'Sprout Café Paris' },
];

/** Prod's composer-facebook-collaborators-modal: search a Page, one max, invitation info, Save. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-fb-collab-modal',
    imports: [ModalComponent, AutocompleteComponent, AvatarComponent, ButtonComponent, IconButtonComponent, InfoboxComponent, TooltipDirective, SymbolComponent],
    template: `
        <ng-template #headerTemplate>
            <div class="titles">
                <h2 class="title">Invite collaborators</h2>
                <p class="message">Invite a Facebook Page to collaborate on this Reel. Once they accept, the Reel also appears on their Page.</p>
            </div>
        </ng-template>
        <ng-template #mainTemplate>
            <div class="body">
                <div [apTooltip]="'Sorry, you can only add up to ' + max + ' collaborator(s)'" [apTooltipDisabled]="!full()">
                    <ap-autocomplete inputId="facebookReelCollaboratorSearch" optionLabel="name" label="Facebook Page"
                        placeholder="Search for a Facebook Page" [disabled]="full()" [searchFn]="searchFn" (selectOption)="add($event)"></ap-autocomplete>
                </div>
                @for (page of pages(); track page.id) {
                    <div class="row">
                        <span class="detail"><ap-avatar [username]="page.name" [size]="24"></ap-avatar>{{ page.name }}</span>
                        <ap-icon-button type="flat" symbolId="close" [ariaLabel]="'Remove ' + page.name" (onClick)="remove(page.id)"></ap-icon-button>
                    </div>
                } @empty {
                    <div class="empty">
                        <ap-symbol symbolId="user" size="xl" color="basic-grey"></ap-symbol>
                        <span>No collaborators added yet</span>
                    </div>
                }
                @if (pages().length) {
                    <ap-infobox type="info">Facebook sends the invitation once the Reel is published. The Reel is published even if the invitation cannot be sent.</ap-infobox>
                }
            </div>
        </ng-template>
        <ng-template #footerTemplate>
            <div class="footer">
                <ap-button [config]="{ style: 'ghost', color: 'grey' }" (click)="ref.close()">Cancel</ap-button>
                <ap-button [config]="{ style: 'primary', color: 'orange' }" [disabled]="!pages().length && !data.collaborators.length" (click)="ref.close(pages())">Save list of collaborators</ap-button>
            </div>
        </ng-template>
        <ap-modal [closable]="true" [headerTemplate]="headerTemplate" [mainTemplate]="mainTemplate" [footerTemplate]="footerTemplate"></ap-modal>
    `,
    styles: [`
        .titles { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .title { margin: 0; font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .message { margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-light); }
        .body { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); min-width: 420px; }
        .row { display: flex; align-items: center; justify-content: space-between; padding: var(--ref-spacing-xxs) 0; }
        .row + .row { border-top: 1px solid var(--ref-color-grey-20); }
        .detail { display: flex; align-items: center; gap: var(--ref-spacing-xs); font-size: var(--sys-text-style-body-size); color: var(--sys-text-color-default); }
        .empty { display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-md) 0; color: var(--sys-text-color-light); font-size: var(--sys-text-style-body-size); }
        .footer { display: flex; justify-content: flex-end; gap: var(--ref-spacing-xxs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
    `],
})
export class FbCollabModalComponent {
    readonly ref = inject<MatDialogRef<FbCollabModalComponent, FacebookPage[]>>(MatDialogRef);
    readonly data = inject<{ collaborators: FacebookPage[] }>(MAT_DIALOG_DATA);
    readonly max = FACEBOOK_REEL_MAX_COLLABORATORS;
    pages = signal<FacebookPage[]>([...this.data.collaborators]);
    full = computed(() => this.pages().length >= this.max);

    searchFn = (term: string): Observable<FacebookPage[]> => {
        const q = term.toLowerCase();
        return of(PAGES.filter(p => p.name.toLowerCase().includes(q) && !this.pages().some(x => x.id === p.id)));
    };

    add(page: unknown): void {
        if (!this.full()) this.pages.update(l => [...l, page as FacebookPage]);
    }

    remove(id: string): void {
        this.pages.update(l => l.filter(p => p.id !== id));
    }
}
