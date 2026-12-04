import { ButtonComponent } from '@agorapulse/ui-components/button';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal } from '@angular/core';
import { ComposeStateService } from '../compose-state';
import { Network, NETWORK_RULES } from '../network-rules';
import { PostPreviewComponent } from './post-preview';

/** Preview order (differs from the compose order on purpose: it follows the feed people check first). */
const PREVIEW_ORDER: Network[] = ['facebook', 'linkedin', 'instagram', 'twitter'];

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-preview-panel',
    imports: [ButtonComponent, IconButtonComponent, InfoboxComponent, TagComponent, TooltipDirective, SymbolComponent, PostPreviewComponent],
    template: `
        <aside class="preview-panel" aria-label="Social media previews">
            <h3 class="panel-header">Social Media Previews</h3>

            <!-- Status bar — summarises every card's state and is the only way to jump
                 straight to a problem. -->
            <div class="status-bar" role="group" aria-label="Preview validation summary">
                @if (okCount() > 0) {
                    <span class="status ready">
                        <ap-symbol symbolId="rounded-check" size="xs" color="basic-grey"></ap-symbol>
                        {{ okCount() }} ready
                    </span>
                }
                @if (warnCount() > 0) {
                    <button type="button" class="status warn clickable" (click)="scrollToFirstWarning()" [apTooltip]="'Jump to the first warning'" apTooltipPosition="bottom" [apTooltipShowDelay]="400">
                        <ap-symbol symbolId="warning" size="xs" color="orange"></ap-symbol>
                        {{ warnCount() }} warning{{ warnCount() !== 1 ? 's' : '' }}
                        <ap-symbol symbolId="arrow-down" size="xs" color="orange"></ap-symbol>
                    </button>
                }
                @if (errCount() > 0) {
                    <button type="button" class="status err clickable" (click)="scrollToFirstError()" [apTooltip]="'Jump to the first error'" apTooltipPosition="bottom" [apTooltipShowDelay]="400">
                        <ap-symbol symbolId="error" size="xs" color="red"></ap-symbol>
                        {{ errCount() }} error{{ errCount() !== 1 ? 's' : '' }}
                        <ap-symbol symbolId="arrow-down" size="xs" color="red"></ap-symbol>
                    </button>
                }
                @if (dismissedCount() > 0) {
                    <button type="button" class="status hidden-count clickable" (click)="dismissed.set(emptySet())" [apTooltip]="'Show the warnings you dismissed'" apTooltipPosition="bottom" [apTooltipShowDelay]="400">
                        <ap-symbol symbolId="eye-off" size="xs" color="basic-grey"></ap-symbol>
                        {{ dismissedCount() }} hidden
                    </button>
                }
            </div>

            @if (state.selectedProfiles().length === 0) {
                <div class="empty-state">
                    <ap-symbol symbolId="eye-on" size="lg" color="basic-grey"></ap-symbol>
                    <p>Select profiles to see a preview of your post</p>
                </div>
            } @else {
                <div class="previews-list">
                    @for (n of networks(); track n) {
                        @let profiles = state.profilesByNetwork()[n];
                        <div class="network-section">
                            <button type="button" class="network-header" [attr.aria-expanded]="expanded()[n]" (click)="setExpanded(n, !expanded()[n])">
                                <div class="network-title">
                                    @if (hasErrors(n)) { <span class="net-error-dot" [apTooltip]="'This network has validation errors'" apTooltipPosition="right" [apTooltipShowDelay]="200"></span> }
                                    <ap-symbol [symbolId]="rules[n].symbol" size="sm" [color]="rules[n].color"></ap-symbol>
                                    <span>{{ rules[n].label }}</span>
                                </div>
                                <div class="network-right">
                                    <span class="posts-count">{{ profiles.length }} post(s)</span>
                                    <ap-icon-button [symbolId]="expanded()[n] ? 'chevron-up' : 'chevron-down'" ariaLabel="Toggle" type="flat"></ap-icon-button>
                                </div>
                            </button>
                            @if (expanded()[n]) {
                                <div class="preview-cards">
                                    @for (profile of profiles; track profile.id) {
                                        @let customized = state.isCustomized(profile.id);
                                        <div class="preview-card-wrapper" [id]="'pcard-' + profile.id" [class.is-customized]="customized">
                                            <div class="customize-bar" [class.is-customized]="customized">
                                                <ap-button [config]="{style:'ghost',color:'blue'}" (click)="state.openCustomization(profile.id)" [apTooltip]="customized ? 'Edit the customized post for this profile' : 'Write a different post for this profile'" apTooltipPosition="left" [apTooltipShowDelay]="600">{{ customized ? 'Edit customization' : 'Customize' }}</ap-button>
                                                @if (customized) {
                                                    <ap-tag color="blue">Customized</ap-tag>
                                                }
                                            </div>
                                            @for (v of state.validations(profile.id); track v.key) {
                                                @if (!dismissed().has(v.key)) {
                                                    <div class="validation-item">
                                                        <ap-infobox
                                                            [title]="v.title"
                                                            [type]="v.type"
                                                            [closable]="v.closable"
                                                            [buttonLabel]="v.customizeProfileId ? 'Customize this profile' : ''"
                                                            (buttonClicked)="v.customizeProfileId && openCustomization(v.customizeProfileId)"
                                                            (closed)="dismiss(v.key)">
                                                            {{ v.message }}
                                                        </ap-infobox>
                                                    </div>
                                                }
                                            }
                                            <app-post-preview [profile]="profile"></app-post-preview>
                                        </div>
                                    }
                                </div>
                            }
                        </div>
                    }
                    <div style="height: 24px; flex-shrink: 0;"></div>
                </div>
            }
        </aside>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; min-height: 0; flex: 1; }
        .preview-panel {
            display: flex; flex-direction: column;
            flex: 1; min-height: 0; min-width: 0;
            background: var(--ref-color-grey-bg); overflow: hidden;
        }
        .status-bar {
            display: flex; gap: var(--ref-spacing-sm); padding: var(--ref-spacing-xxs) var(--ref-spacing-sm); align-items: center;
            background: var(--ref-color-grey-bg); border-bottom: 1px solid var(--sys-border-color-default);
            flex-shrink: 0;
            /* Stays put while the preview list scrolls — it is the only way back to a problem. */
            position: sticky; top: 0; z-index: 3;
        }
        .status {
            display: flex; align-items: center; gap: var(--ref-spacing-xxxs); font-size: var(--sys-text-style-caption-size); font-weight: var(--sys-text-style-caption-weight);
            &.ready { color: var(--sys-text-color-light); }
            &.warn  { color: var(--ref-color-orange-100); }
            &.err   { color: var(--ref-color-red-100); }
        }
        button.status.clickable {
            background: none; border: none; cursor: pointer;
            padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs); border-radius: var(--sys-border-radius-sm);
            font-family: var(--ref-font-family); font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight);
            transition: background 0.15s;
            &.err { color: var(--ref-color-red-100);    &:hover, &:focus-visible { background: var(--ref-color-red-10); } }
            &.warn { color: var(--ref-color-orange-100); &:hover, &:focus-visible { background: var(--ref-color-orange-10); } }
            &.hidden-count { color: var(--sys-text-color-light); &:hover, &:focus-visible { background: var(--ref-color-grey-05); } }
        }

        /* The one high-impact moment on this screen: the post breaking a network rule.
           One shared entrance, applied to every validation the same way. */
        @keyframes validationIn {
            from { opacity: 0; transform: translateY(-4px); }
            to   { opacity: 1; transform: none; }
        }
        .empty-state {
            flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
            gap: var(--ref-spacing-xs); padding: var(--ref-spacing-md); text-align: center;
            p { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); margin: 0; line-height: var(--sys-text-style-caption-line-height); }
        }
        .previews-list {
            flex: 1; min-height: 0; overflow-y: auto; background: var(--ref-color-grey-bg);
            display: flex; flex-direction: column; align-items: center;
            scroll-behavior: smooth;
        }
        .network-section { width: 100%; max-width: 500px; padding: var(--ref-spacing-sm) var(--ref-spacing-sm) 0; }
        button.network-header {
            display: flex; align-items: center; justify-content: space-between;
            width: 100%; padding: 0 0 var(--ref-spacing-xs);
            background: none; border: none; cursor: pointer; font-family: var(--ref-font-family);
            border-radius: var(--sys-border-radius-sm);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); outline-offset: 2px; }
        }
        .network-title { display: flex; align-items: center; gap: var(--ref-spacing-xxs); font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .network-right { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .posts-count { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); }
        /* Kept hand-built: Badge is blue/orange only and Status renders a pill, not a bare dot. */
        .net-error-dot {
            width: var(--ref-spacing-xxs); height: var(--ref-spacing-xxs); border-radius: 50%;
            background: var(--ref-color-red-100); flex-shrink: 0;
        }

        .preview-cards { padding: 0 0 var(--ref-spacing-sm); }
        .preview-card-wrapper {
            margin-bottom: var(--ref-spacing-xxs); scroll-margin-top: var(--ref-spacing-xs); border-radius: var(--sys-border-radius-md);
            &.is-customized {
                background: var(--ref-color-electric-blue-05);
                border-radius: var(--sys-border-radius-lg);
                padding: 0 var(--ref-spacing-xxs) var(--ref-spacing-xxs);
                margin-left: calc(-1 * var(--ref-spacing-xxs)); margin-right: calc(-1 * var(--ref-spacing-xxs));
                margin-bottom: var(--ref-spacing-xxxs);
            }
        }

        /* Customize bar */
        .customize-bar {
            display: flex; align-items: center; justify-content: space-between;
            padding: var(--ref-spacing-xxs) 0;
            &.is-customized {
                background: var(--ref-color-electric-blue-10);
                border-radius: var(--sys-border-radius-lg) var(--sys-border-radius-lg) 0 0;
                padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            }
        }

        /* Infoboxes */
        .validation-item {
            margin-bottom: var(--ref-spacing-xxxs);
            animation: validationIn var(--ref-animation-short, 150ms) ease-out both;
        }

    `],
})
export class PreviewPanelComponent {
    state = inject(ComposeStateService);
    private el = inject(ElementRef);

    readonly rules = NETWORK_RULES;
    networks = computed(() => PREVIEW_ORDER.filter(n => this.state.profilesByNetwork()[n].length > 0));
    /** Selected profiles in preview order: the order "jump to first" walks. */
    private ordered = computed(() => PREVIEW_ORDER.flatMap(n => this.state.profilesByNetwork()[n]));

    expanded = signal<Record<Network, boolean>>({ facebook: true, instagram: true, linkedin: true, twitter: true });
    setExpanded(n: Network, open: boolean): void { this.expanded.update(e => ({ ...e, [n]: open })); }

    hasErrors(n: Network): boolean {
        return this.state.profilesByNetwork()[n].some(p => this.state.profileHasError(p.id));
    }

    // Only non-blocking validations are closable, so dismissing never hides an error.
    dismissed = signal(new Set<string>());
    emptySet(): Set<string> { return new Set(); }
    dismiss(key: string): void { this.dismissed.update(s => new Set([...s, key])); }

    private visibleTips = computed(() => {
        const d = this.dismissed();
        return this.ordered().map(p => ({ id: p.id, tips: this.state.validations(p.id).filter(v => v.type !== 'error' && !d.has(v.key)) }));
    });

    dismissedCount = computed(() => {
        const d = this.dismissed();
        return this.ordered().flatMap(p => this.state.validations(p.id)).filter(v => d.has(v.key)).length;
    });
    warnCount = computed(() => this.visibleTips().reduce((n, p) => n + p.tips.length, 0));
    errCount = computed(() => this.state.blockingErrors().length);
    okCount = computed(() => Math.max(0, this.state.selectedProfiles().length - this.errCount()));

    constructor() {
        // The footer CTA asks us to walk the user to the first blocking error.
        effect(() => {
            if (this.state.reviewErrorsRequested() === 0) return;
            this.scrollToFirstError();
        });
    }

    /** Open customization in compose panel and keep the preview card in view. */
    openCustomization(profileId: string): void {
        this.state.openCustomization(profileId);
        setTimeout(() => this.el.nativeElement.querySelector(`#pcard-${profileId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
    }

    scrollToFirstWarning(): void {
        const id = this.visibleTips().find(p => p.tips.length > 0)?.id;
        if (id) this.scrollToCard(id);
    }

    scrollToFirstError(): void {
        const id = this.ordered().find(p => this.state.profileHasError(p.id))?.id;
        if (id) this.scrollToCard(id);
    }

    private scrollToCard(profileId: string): void {
        this.setExpanded(this.state.profileNetwork(profileId), true);
        setTimeout(() => this.el.nativeElement.querySelector(`#pcard-${profileId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
}
