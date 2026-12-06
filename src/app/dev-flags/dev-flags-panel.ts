import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { ToggleComponent } from '@agorapulse/ui-components/toggle';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { FLAG_GROUPS, FlagService } from './flags';

/** Prototype-only switchboard. Shift+D opens it from anywhere except a text field; Escape closes it. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-dev-flags-panel',
    imports: [ToggleComponent, ButtonComponent, IconButtonComponent],
    template: `
        @if (open()) {
            <section #panel class="panel" role="dialog" aria-modal="false" aria-labelledby="dev-flags-title" tabindex="-1">
                <header>
                    <h2 id="dev-flags-title">Prototype features</h2>
                    <ap-icon-button symbolId="close" ariaLabel="Close" type="flat" (onClick)="close()"></ap-icon-button>
                </header>
                <div class="body">
                    @for (group of groups; track group.title) {
                        <div class="group">
                            <h3>{{ group.title }}</h3>
                            @for (flag of group.flags; track flag.key) {
                                <div class="flag">
                                    <ap-toggle [name]="'flag-' + flag.key" labelPosition="right" [checked]="flags.isOn(flag.key)"
                                        (change)="typeof $event === 'boolean' && flags.set(flag.key, $event)">{{ flag.label }}</ap-toggle>
                                    @if (flag.description) { <p>{{ flag.description }}</p> }
                                </div>
                            } @empty {
                                <p class="empty">No feature yet.</p>
                            }
                        </div>
                    }
                </div>
                <footer>
                    <span class="hint">Shift+D to open or close</span>
                    <ap-button [config]="{ style: 'ghost', color: 'grey' }" [disabled]="!flags.activeCount()" (click)="flags.reset()">Turn all off</ap-button>
                </footer>
            </section>
        }
    `,
    styles: [`
        .panel {
            position: fixed; right: var(--ref-spacing-md); bottom: var(--ref-spacing-md); z-index: 2000;
            width: 360px; max-height: calc(100vh - 2 * var(--ref-spacing-md)); display: flex; flex-direction: column;
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg);
            box-shadow: 0 8px 24px color-mix(in srgb, var(--ref-color-grey-150) 16%, transparent);
            font-family: var(--ref-font-family); color: var(--ref-color-grey-100);
        }
        .panel:focus { outline: none; }
        header, footer { display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xs) var(--ref-spacing-sm); }
        header { border-bottom: 1px solid var(--ref-color-grey-20); }
        footer { border-top: 1px solid var(--ref-color-grey-20); }
        h2 { margin: 0; font-size: var(--ref-font-size-md); line-height: var(--ref-font-line-height-md); font-weight: var(--ref-font-weight-bold); }
        h3 { margin: 0 0 var(--ref-spacing-xxs); font-size: var(--ref-font-size-sm); line-height: var(--ref-font-line-height-sm); font-weight: var(--ref-font-weight-bold); }
        .body { overflow: auto; padding: var(--ref-spacing-sm); display: flex; flex-direction: column; gap: var(--ref-spacing-sm); }
        .flag { padding: var(--ref-spacing-xxs) 0; }
        p { margin: var(--ref-spacing-xxxs) 0 0; font-size: var(--ref-font-size-xs); line-height: var(--ref-font-line-height-xs); color: var(--ref-color-grey-80); }
        .flag p { padding-left: 44px; }
        .hint { font-size: var(--ref-font-size-xs); color: var(--ref-color-grey-80); }
    `],
})
export class DevFlagsPanelComponent {
    protected readonly flags = inject(FlagService);
    protected readonly groups = FLAG_GROUPS;
    protected readonly open = signal(false);
    private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
    private returnFocus: HTMLElement | null = null;

    constructor() {
        // Capture phase: runs before the bubbling document listeners (activity drawer), so Escape closes only this panel.
        const listener = (e: KeyboardEvent) => this.onKey(e);
        document.addEventListener('keydown', listener, true);
        inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', listener, true));
    }

    private onKey(event: KeyboardEvent): void {
        if (event.key === 'Escape' && this.open() && !document.querySelector('.cdk-overlay-backdrop')) { this.close(event); return; }
        if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || event.key.toLowerCase() !== 'd') return;
        const t = event.target;
        if (t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, select'))) return;
        event.preventDefault();
        if (this.open()) { this.close(); return; }
        this.returnFocus = document.activeElement as HTMLElement | null;
        this.open.set(true);
        setTimeout(() => this.panel()?.nativeElement.focus());
    }

    /** preventDefault tells the activity drawer the Escape is taken. */
    close(event?: Event): void {
        event?.preventDefault();
        this.open.set(false);
        this.returnFocus?.focus?.();
        this.returnFocus = null;
    }
}
