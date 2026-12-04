import { ConnectedPosition } from '@angular/cdk/overlay';

/** Text-tool popovers: under the toolbar button, flipped above when there is no room below. */
export const POPOVER_POSITIONS: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
];
