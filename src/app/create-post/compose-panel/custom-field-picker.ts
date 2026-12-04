// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InputSearchComponent } from '@agorapulse/ui-components/input-search';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ComposeStateService, CustomField } from '../compose-state';
import { POPOVER_POSITIONS } from './popover-positions';

/**
 * Prod's "Select custom field" picker (publishing-message-variable-picker): search, "{{key}}" list, and a details pane
 * with the field's values by scope. Inserts the {{key}} token; prod renders it as a chip, a textarea can't.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-custom-field-picker',
    imports: [AvatarComponent, IconButtonComponent, InputSearchComponent, TooltipDirective, FormsModule, CdkConnectedOverlay, CdkOverlayOrigin],
    template: `
        <span [apTooltip]="'Custom fields'" apTooltipPosition="top" [apTooltipShowDelay]="400">
            <ap-icon-button cdkOverlayOrigin #origin="cdkOverlayOrigin" symbolId="variable" ariaLabel="Open message variable picker button" type="flat"
                (onClick)="open.set(!open())"></ap-icon-button>
        </span>
        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="open()" [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
            [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
            (backdropClick)="close()" (detach)="close()" (overlayKeydown)="$event.key === 'Escape' && close()">
            <div class="popover" role="dialog" aria-labelledby="custom-fields-title">
                <div class="head">
                    <h4 id="custom-fields-title" class="title">Select custom field</h4>
                    <span [apTooltip]="'Not available in this prototype'" apTooltipPosition="top">
                        <button type="button" class="ap-link" disabled>Manage fields</button>
                    </span>
                </div>
                <div class="panes">
                    <div class="list-pane">
                        <ap-input-search placeholder="Search by name" [clearable]="true" [(ngModel)]="query"></ap-input-search>
                        <p class="count">{{ shown().length === 0 ? 'no custom field yet' : shown().length === 1 ? '1 field' : shown().length + ' fields' }}</p>
                        <ul class="fields">
                            @for (f of shown(); track f.key) {
                                <li>
                                    <button type="button" class="field" [class.active]="f === active()"
                                        (mouseenter)="activeKey.set(f.key)" (focus)="activeKey.set(f.key)" (click)="choose(f.key)">
                                        <span class="brace">{{ '{' + '{' }}</span>{{ f.key }}<span class="brace">{{ '}' + '}' }}</span>
                                    </button>
                                </li>
                            }
                        </ul>
                    </div>
                    @if (active(); as f) {
                        <div class="details-pane" aria-live="polite">
                            <div class="value-card">
                                <span class="value-head">Description</span>
                                <span class="value">{{ f.description }}</span>
                            </div>
                            @if (f.organizationValue) {
                                <div class="value-card">
                                    <span class="value-head">(value applying to all profiles)</span>
                                    <span class="value">{{ f.organizationValue }}</span>
                                </div>
                            }
                            @for (g of groupValues(f); track g.id) {
                                <div class="value-card">
                                    <span class="value-head">{{ g.name }}</span>
                                    <span class="value">{{ g.value }}</span>
                                </div>
                            }
                            @for (a of accountValues(f); track a.id) {
                                <div class="value-card">
                                    <span class="value-head"><ap-avatar [username]="a.name" [network]="a.network" [size]="16"></ap-avatar>{{ a.name }}</span>
                                    <span class="value">{{ a.value }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>
            </div>
        </ng-template>
    `,
    styles: [`
        :host { display: inline-flex; }
        .popover {
            width: 520px; display: flex; flex-direction: column;
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
            box-shadow: var(--comp-action-dropdown-box-shadow);
        }
        .head { display: flex; align-items: center; justify-content: space-between; padding: var(--ref-spacing-xs) var(--ref-spacing-sm); border-bottom: 1px solid var(--ref-color-grey-20); }
        .title { margin: 0; font-size: var(--sys-text-style-h4-size); font-weight: var(--sys-text-style-h4-weight); line-height: var(--sys-text-style-h4-line-height); color: var(--sys-text-color-default); }
        .panes { display: flex; min-height: 220px; }
        .list-pane { width: 220px; flex-shrink: 0; padding: var(--ref-spacing-xs); display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); border-right: 1px solid var(--ref-color-grey-20); }
        .count { margin: 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .fields { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; }
        .field {
            width: 100%; padding: var(--ref-spacing-xxs); border: none; border-radius: var(--ref-border-radius-sm); background: none; text-align: left; cursor: pointer;
            font-family: var(--ref-font-family); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default);
            &.active { background: var(--ref-color-grey-05); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); }
        }
        .brace { color: var(--sys-text-color-light); }
        .details-pane { flex: 1; min-width: 0; padding: var(--ref-spacing-xs); display: flex; flex-direction: column; gap: var(--ref-spacing-xs); overflow-y: auto; max-height: 280px; }
        .value-card { display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .value-head { display: flex; align-items: center; gap: var(--ref-spacing-xxxs); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .value { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); overflow-wrap: anywhere; }
    `],
})
export class CustomFieldPickerComponent {
    pick = output<string>();
    private state = inject(ComposeStateService);

    readonly positions = POPOVER_POSITIONS;
    open = signal(false);
    query = signal('');
    activeKey = signal<string | null>(null);
    shown = computed(() => {
        const q = this.query().trim().toLowerCase();
        return this.state.customFields.filter(f => f.key.toLowerCase().includes(q));
    });
    /** Hovered or focused field, else the first one shown (prod previews the first). */
    active = computed(() => this.shown().find(f => f.key === this.activeKey()) ?? this.shown()[0] ?? null);

    groupValues(f: CustomField) {
        // The seed's groups all share one name: the first profile tells them apart.
        return Object.entries(f.groupValues).map(([id, value]) => {
            const g = this.state.groups().find(x => x.id === id);
            const first = g?.profiles[0]?.name;
            return { id, name: g ? `${g.name}${first ? ' · ' + first + (g.profiles.length > 1 ? ' +' + (g.profiles.length - 1) : '') : ''}` : id, value };
        });
    }

    accountValues(f: CustomField) {
        return Object.entries(f.accountValues).map(([id, value]) => {
            const p = this.state.allProfiles().find(x => x.id === id);
            return { id, name: p?.name ?? id, network: p?.network, value };
        });
    }

    choose(key: string): void {
        this.pick.emit(`{{${key}}}`);
        this.close();
    }

    close(): void {
        this.open.set(false);
        this.query.set('');
        this.activeKey.set(null);
    }
}
