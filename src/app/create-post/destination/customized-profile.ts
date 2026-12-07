// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ComposeStateService, Profile } from '../compose-state';

/**
 * A customized profile, named: avatar with its network, then its name. As a link it opens that profile's
 * customized post (the reminder); as a label it only names it (the apply preview).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-customized-profile',
    imports: [AvatarComponent],
    template: `
        @let p = profile();
        @if (link()) {
            <button type="button" class="profile link" [attr.aria-label]="'Open the customized post for ' + p.name" (click)="state.openCustomization(p.id)">
                <ap-avatar [username]="p.name" [network]="p.network" [size]="24"></ap-avatar>
                <span class="name">{{ p.name }}</span>
            </button>
        } @else {
            <span class="profile">
                <ap-avatar [username]="p.name" [network]="p.network" [size]="24"></ap-avatar>
                <span class="name">{{ p.name }}</span>
            </span>
        }
    `,
    styles: [`
        :host { display: inline-flex; min-width: 0; }
        .profile { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxs); min-width: 0; }
        .name {
            min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight);
            line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default);
        }
        /* A link. DS exception: on the infobox tints electric blue text fails AA (blue-100 2.96:1, blue-150 3.80:1 on
           the info tint), so the name keeps the ink and the blue goes on its underline; it turns blue on hover. */
        .link {
            padding: 0; border: none; background: none; cursor: pointer; font-family: var(--ref-font-family); border-radius: var(--sys-border-radius-sm);
            .name { text-decoration: underline; text-decoration-color: var(--ref-color-electric-blue-100); text-underline-offset: 3px; }
            &:hover .name { color: var(--ref-color-electric-blue-150); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
        }
    `],
})
export class CustomizedProfileComponent {
    protected readonly state = inject(ComposeStateService);
    profile = input.required<Profile>();
    link = input(false);
}
