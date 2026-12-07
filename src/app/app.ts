import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { CreatePostComponent } from './create-post/create-post';
import { DevFlagsPanelComponent } from './dev-flags/dev-flags-panel';
import { FlagService } from './dev-flags/flags';
import { UI_2026 } from './dev-flags/flags-ui';

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-root',
    imports: [CreatePostComponent, DevFlagsPanelComponent],
    template: `<app-create-post></app-create-post><app-dev-flags-panel></app-dev-flags-panel>`,
    styles: [`:host { display: block; height: 100vh; overflow: hidden; }`],
})
export class App {
    private readonly flags = inject(FlagService);

    constructor() {
        // The UI 2026 layer (styles/ui-2026) is scoped on this attribute, so the flag off leaves main untouched.
        effect(() => {
            const root = document.documentElement;
            if (this.flags.isOn(UI_2026)) root.dataset['ui'] = '2026';
            else delete root.dataset['ui'];
        });
    }
}
