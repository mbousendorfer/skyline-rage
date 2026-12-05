// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, input, model, output, viewChild } from '@angular/core';

/** Under the toolbar button, flipped above when there is no room below. */
const POSITIONS: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
];

/**
 * The one shell of the editor's text tools (emoji, hashtags, custom fields): toolbar icon button, popover box,
 * outside click and Escape to close. Focus moves into the popover on open and goes back to the button on close.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-text-tool-popover',
    imports: [IconButtonComponent, TooltipDirective, CdkConnectedOverlay, CdkOverlayOrigin, CdkTrapFocus],
    template: `
        <span [apTooltip]="tooltip()" [apTooltipDisabled]="!tooltip()" apTooltipPosition="top" [apTooltipShowDelay]="400">
            <ap-icon-button cdkOverlayOrigin #origin="cdkOverlayOrigin" [symbolId]="symbolId()" [ariaLabel]="ariaLabel()" type="flat"
                [disabled]="disabled()" (onClick)="open.set(!open())"></ap-icon-button>
        </span>
        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="open()"
            [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
            [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
            (backdropClick)="close()" (detach)="close()" (overlayKeydown)="$event.key === 'Escape' && close()">
            <div class="popover" role="dialog" [attr.aria-label]="tooltip() || ariaLabel()" [style.width.px]="width()" cdkTrapFocus [cdkTrapFocusAutoCapture]="true">
                <ng-content></ng-content>
            </div>
        </ng-template>
    `,
    styles: [`
        :host { display: inline-flex; }
        .popover {
            display: flex; flex-direction: column;
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
            box-shadow: var(--comp-action-dropdown-box-shadow); /* same elevation as DS dropdowns */
        }
    `],
})
export class TextToolPopoverComponent {
    symbolId = input.required<string>();
    ariaLabel = input.required<string>();
    tooltip = input('');
    width = input(296);
    disabled = input(false);
    open = model(false);
    closed = output<void>();

    readonly positions = POSITIONS;

    private origin = viewChild.required(CdkOverlayOrigin);

    /** Escape or outside click: back to the toolbar button (picking an item focuses the text field instead). */
    close(): void {
        if (!this.open()) return;
        this.open.set(false);
        this.closed.emit();
        (this.origin().elementRef.nativeElement as HTMLElement).querySelector('button')?.focus();
    }
}
