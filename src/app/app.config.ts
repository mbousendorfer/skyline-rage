import { provideAnimations } from '@angular/platform-browser/animations';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { completeIconSet, provideAgorapulseSymbols } from '@agorapulse/ui-symbol';
import { OVERLAY_DEFAULT_CONFIG } from '@angular/cdk/overlay';

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideZoneChangeDetection({ eventCoalescing: true }),
        provideAgorapulseSymbols(completeIconSet),
        // Required by DS components that animate — Snackbars Thread uses the
        // @fadeAnimation synthetic property and throws NG05105 without this.
        provideAnimations(),
        // CDK 22 puts overlays (dialogs) in the browser top layer; the DS tooltip mounts on <body>, so any tooltip inside
        // a modal rendered under it. Keep overlays in the regular overlay container, as the DS expects.
        { provide: OVERLAY_DEFAULT_CONFIG, useValue: { usePopover: false } },
    ],
};
