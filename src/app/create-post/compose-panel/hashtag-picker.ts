// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { CounterComponent } from '@agorapulse/ui-components/counter';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InputSearchComponent } from '@agorapulse/ui-components/input-search';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { POPOVER_POSITIONS } from './popover-positions';

/** The workspace's saved hashtag lists (mocked). */
const HASHTAG_LISTS = [
    { name: 'Brand', text: '#agorapulse #socialmedia #smm' },
    { name: 'Product launch', text: '#newfeature #productlaunch #saas #marketing' },
    { name: 'Events', text: '#webinar #livestream #community' },
    { name: 'Hiring', text: '#hiring #remotejobs #joinus #careers' },
];

/** Prod's hashtag lists popover (publishing composer hashtag-list): search, saved lists, click inserts ' ' + text. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-hashtag-picker',
    imports: [ButtonComponent, CounterComponent, IconButtonComponent, InputSearchComponent, TooltipDirective, FormsModule, CdkConnectedOverlay, CdkOverlayOrigin],
    template: `
        <span [apTooltip]="'Hashtag lists'" apTooltipPosition="top" [apTooltipShowDelay]="400">
            <ap-icon-button cdkOverlayOrigin #origin="cdkOverlayOrigin" symbolId="hashtag" ariaLabel="Open hashtags button" type="flat"
                (onClick)="open.set(!open())"></ap-icon-button>
        </span>
        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="open()" [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
            [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
            (backdropClick)="close()" (detach)="close()" (overlayKeydown)="$event.key === 'Escape' && close()">
            <div class="popover" role="dialog" aria-labelledby="hashtags-title">
                <h3 id="hashtags-title" class="title">Hashtags</h3>
                <div class="subtitle">Saved Hashtags lists <ap-counter color="grey">{{ lists.length }}</ap-counter></div>
                <ap-input-search placeholder="Search for a group of hashtags" [clearable]="true" [(ngModel)]="query"></ap-input-search>
                <div class="lists" role="list">
                    @for (l of shown(); track l.name) {
                        <div class="row" role="listitem">
                            <button type="button" class="row-text" [apTooltip]="l.name + ' ' + l.text" apTooltipPosition="top" [apTooltipShowDelay]="400" (click)="choose(l.text)">
                                <span class="row-name">{{ l.name }}</span>
                                <span class="row-tags">{{ l.text }}</span>
                            </button>
                            <span [apTooltip]="notInProto" apTooltipPosition="top">
                                <ap-icon-button type="stroked" color="none" symbolId="pen" ariaLabel="Edit hashtag list" [disabled]="true"></ap-icon-button>
                            </span>
                        </div>
                    } @empty {
                        <p class="empty">No hashtag list found</p>
                    }
                </div>
                <span class="footer" [apTooltip]="notInProto" apTooltipPosition="top">
                    <ap-button [config]="{ style: 'ghost', color: 'blue' }" symbolId="plus" symbolPosition="left" [disabled]="true">New hashtag list</ap-button>
                </span>
            </div>
        </ng-template>
    `,
    styles: [`
        :host { display: inline-flex; }
        .popover {
            width: 360px; padding: var(--ref-spacing-sm); display: flex; flex-direction: column; gap: var(--ref-spacing-xs);
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
            box-shadow: var(--comp-action-dropdown-box-shadow);
        }
        .title { margin: 0; font-size: var(--sys-text-style-h3-size); font-weight: var(--sys-text-style-h3-weight); line-height: var(--sys-text-style-h3-line-height); color: var(--sys-text-color-default); }
        .subtitle { display: flex; align-items: center; gap: var(--ref-spacing-xxs); font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .lists { display: flex; flex-direction: column; max-height: 240px; overflow-y: auto; }
        .row { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .row-text {
            flex: 1; min-width: 0; display: flex; gap: var(--ref-spacing-xxxs); padding: var(--ref-spacing-xxs); border: none; border-radius: var(--ref-border-radius-sm);
            background: none; text-align: left; cursor: pointer; font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height);
            &:hover { background: var(--ref-color-grey-05); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); }
        }
        .row-name { flex-shrink: 0; font-weight: var(--sys-text-style-body-bold-weight); color: var(--sys-text-color-default); }
        .row-tags { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sys-text-color-light); }
        .empty { margin: 0; padding: var(--ref-spacing-xs); text-align: center; color: var(--sys-text-color-light); font-size: var(--sys-text-style-body-size); }
        .footer { align-self: flex-start; }
    `],
})
export class HashtagPickerComponent {
    pick = output<string>();

    readonly lists = HASHTAG_LISTS;
    readonly notInProto = 'Not available in this prototype';
    readonly positions = POPOVER_POSITIONS;
    open = signal(false);
    query = signal('');
    shown = computed(() => {
        const q = this.query().trim().toLowerCase();
        return q ? this.lists.filter(l => (l.name + ' ' + l.text).toLowerCase().includes(q)) : this.lists;
    });

    choose(text: string): void {
        this.pick.emit(' ' + text); // Prod inserts ' ' + text.
        this.close();
    }

    close(): void {
        this.open.set(false);
        this.query.set('');
    }
}
