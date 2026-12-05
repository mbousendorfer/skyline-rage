// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ActionDropdownComponent, ActionDropdownItem, ActionDropdownTriggerDirective } from '@agorapulse/ui-components/action-dropdown';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject } from '@angular/core';
import { ComposeStateService } from '../compose-state';
import { ActivityService, Direction, PostState } from './activity.service';

const DIRECTIONS: ActionDropdownItem[] = [
    { name: 'current', label: 'Current', description: 'Two icons, a fourth column' },
    { name: 'a', label: 'A. Preview tabs', description: 'Comments and History tabs in the preview column' },
    { name: 'b', label: 'B. Activity feed', description: 'One feed in place of the form' },
    { name: 'c', label: 'C. In the post', description: 'A comments block at the end of the form' },
];
const POSTS: ActionDropdownItem[] = [
    { name: 'new', label: 'New post', description: 'Nothing yet' },
    { name: 'quiet', label: 'No comments', description: 'Saved, history only' },
    { name: 'active', label: 'With activity', description: 'Changes and team comments' },
    { name: 'client', label: 'Client replied', description: 'Latest comment from a shared calendar' },
];

/** Phase 1 only: switches direction and post, outside the composer's own UI. Removed in phase 2. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-activity-demo-bar',
    imports: [ActionDropdownComponent, ActionDropdownTriggerDirective, ButtonComponent],
    template: `
        <div class="bar" role="group" aria-label="Prototype demo">
            <span class="label">Demo</span>
            <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="dirMenu">{{ dirLabel() }}</ap-button>
            <ap-action-dropdown #dirMenu [items]="directions" (itemClick)="setDirection($event.name)"></ap-action-dropdown>
            <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="chevron-down" symbolPosition="right" [apActionDropdownTrigger]="postMenu">{{ postLabel() }}</ap-button>
            <ap-action-dropdown #postMenu [items]="posts" (itemClick)="setPost($event.name)"></ap-action-dropdown>
        </div>
    `,
    styles: [`
        :host { position: fixed; left: var(--ref-spacing-md); bottom: 12px; z-index: 2; }
        .bar { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .label { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-light); }
    `],
})
export class ActivityDemoBarComponent {
    private activity = inject(ActivityService);
    private state = inject(ComposeStateService);
    readonly directions = DIRECTIONS;
    readonly posts = POSTS;
    dirLabel = computed(() => DIRECTIONS.find(d => d.name === this.activity.direction())!.label);
    postLabel = computed(() => POSTS.find(d => d.name === this.activity.postState())!.label);

    constructor() {
        // ?custom=4: customizes the first n selected profiles, for the "4 customized profiles" scenario.
        const custom = Number(new URLSearchParams(location.search).get('custom'));
        if (custom) afterNextRender(() => {
            this.state.selectedProfiles().slice(0, custom).forEach(p => this.state.openCustomization(p.id));
            this.state.focusedCustomizationId.set(null);
        });
    }

    setDirection(name: string | undefined): void {
        this.activity.view.set(null);
        this.activity.direction.set(name as Direction);
        this.activity.syncUrl();
    }

    setPost(name: string | undefined): void {
        if (name === 'new') this.activity.view.set(null);
        this.activity.postState.set(name as PostState);
        this.activity.syncUrl();
    }
}
