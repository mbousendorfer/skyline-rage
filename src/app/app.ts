import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CreatePostComponent } from './create-post/create-post';
import { DevFlagsPanelComponent } from './dev-flags/dev-flags-panel';

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-root',
    imports: [CreatePostComponent, DevFlagsPanelComponent],
    template: `<app-create-post></app-create-post><app-dev-flags-panel></app-dev-flags-panel>`,
    styles: [`:host { display: block; height: 100vh; overflow: hidden; }`],
})
export class App {}
