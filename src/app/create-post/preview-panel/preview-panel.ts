// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarGroupComponent } from '@agorapulse/ui-components/avatar-group';
import { CounterComponent } from '@agorapulse/ui-components/counter';
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { ModalComponent } from '@agorapulse/ui-components/modal';
import { StatusComponent } from '@agorapulse/ui-components/status';
import { CustomTooltipAvatarItem, TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ComposeStateService, Profile, Validation } from '../compose-state';
import { Network, NETWORK_RULES } from '../network-rules';
import { SeverityIconComponent } from '../severity-icon';
import { CustomizeConfirmModalComponent, CustomizeConfirmResult } from './customize-confirm-modal';
import { PostPreviewComponent } from './post-preview';
import { FlagService } from '../../dev-flags/flags';
import { CUSTOMIZATION_VISIBLE, NO_DEFAULT_PROFILE } from '../destination/destination.service';
import { NoProfileStateComponent } from '../destination/no-profile-state';

/** Prod labels the card with the capitalised service name, not the brand label. */
const SERVICE_NAME: Record<Network, string> = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'Linkedin', twitter: 'Twitter' };
const LABELS_KEY = 'MANDATORY_LABELS_REQUIRED';
const SEVERITY_ORDER: Validation['type'][] = ['error', 'warning', 'info'];

interface IssueGroup {
    key: string;
    type: Validation['type'];
    title: string;
    detail: string;
    profiles: Profile[];
    avatars: CustomTooltipAvatarItem[];
}

/**
 * Right column, rebuilt on prod: title, issue panel (ap-composer-issue-panel), then one card
 * per selected profile with its network label, statuses and the "Customize post" pencil.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-preview-panel',
    imports: [SeverityIconComponent, AvatarGroupComponent, CounterComponent, ButtonComponent, StatusComponent, TooltipDirective, SymbolComponent, PostPreviewComponent, NoProfileStateComponent],
    template: `
        <aside class="preview-panel" aria-label="Social Media Preview">
            <div class="title-row">
                <h2 class="title">Social Media Preview</h2>
                @if (state.activeCustomizations().length > 0) {
                    @if (flags.isOn(customizationFlag)) {
                        @let n = state.activeCustomizations().length;
                        <!-- Same status as each card's, with the count named; the posts are reached from the reminder above the editor. -->
                        <ap-status color="blue" [dot]="true">{{ n }} customized post{{ n === 1 ? '' : 's' }}</ap-status>
                    } @else {
                        <span class="customized-count"><span class="sep">|</span>{{ state.activeCustomizations().length }} customized post(s)</span>
                    }
                }
            </div>

            @if (issueGroups().length > 0) {
                <div class="issue-lane">
                    <div class="issue-panel" [attr.data-severity]="topSeverity()">
                        <button type="button" class="panel-header" [attr.aria-expanded]="panelOpen()" (click)="panelOpen.set(!panelOpen())">
                            <app-severity-icon [type]="topSeverity()"></app-severity-icon>
                            <span class="panel-counts">
                                @for (seg of countSegments(); track seg; let last = $last) {
                                    <span>{{ seg }}</span>@if (!last) { <span class="dot-sep">•</span> }
                                }
                            </span>
                            <ap-symbol [symbolId]="panelOpen() ? 'chevron-up' : 'chevron-down'" size="sm" color="basic-grey"></ap-symbol>
                        </button>
                        @if (panelOpen()) {
                            <div class="panel-body">
                                @for (g of issueGroups(); track g.key) {
                                    <div class="issue-row">
                                        <app-severity-icon [type]="g.type"></app-severity-icon>
                                        <span class="issue-stack">
                                            <button type="button" class="issue-headline" (click)="land(g)" [apTooltip]="g.key === labelsKey ? 'Apply labels' : 'Show the post'" apTooltipPosition="left" [apTooltipShowDelay]="400">
                                                <span class="issue-title">{{ g.title }}</span>
                                                <ap-symbol symbolId="chevron-right" size="sm" color="basic-grey"></ap-symbol>
                                            </button>
                                            <span class="issue-facts">
                                                <ap-avatar-group [avatars]="g.avatars" [size]="24" [maxAvatars]="5"></ap-avatar-group>
                                                @if (cycle()[g.key] !== undefined && g.profiles.length > 1) {
                                                    <ap-counter color="grey" [background]="true">{{ cycle()[g.key]! + 1 }} / {{ g.profiles.length }}</ap-counter>
                                                }
                                                <span class="issue-detail">{{ (g.profiles.length === 1 ? '1 post' : g.profiles.length + ' posts') + (g.detail ? ' · ' + g.detail : '') + (g.type === 'info' ? ' · Won’t block publishing' : '') }}</span>
                                            </span>
                                        </span>
                                    </div>
                                }
                            </div>
                        }
                    </div>
                </div>
            }

            <div class="preview-list">
                @if (state.selectedProfiles().length === 0 && flags.isOn(noDefaultFlag)) {
                    <app-no-profile-state></app-no-profile-state>
                } @else if (state.selectedProfiles().length === 0) {
                    <p class="empty">Hey 👋 ! Select a profile and start adding content in the left panel to start.</p>
                }
                @for (p of state.selectedProfiles(); track p.id) {
                    <div class="service" [id]="'pcard-' + p.id" [class.landed]="landedId() === p.id">
                        <div class="upper">
                            <div class="net">
                                <ap-symbol [symbolId]="rules[p.network].symbol" size="sm" [color]="rules[p.network].color"></ap-symbol>
                                <p class="net-name">{{ serviceName[p.network] }}</p>
                            </div>
                            <div class="labels">
                                @if (state.isCustomized(p.id)) {
                                    <ap-status color="blue" [dot]="true">Customized</ap-status>
                                }
                                @if (needsAttention(p.id)) {
                                    <ap-status color="red" [dot]="true">Needs attention</ap-status>
                                }
                            </div>
                            <ap-button class="edit-btn" [config]="{ style: 'ghost', color: 'blue' }" symbolId="pen" symbolPosition="left"
                                (click)="edit(p.id)">Customize</ap-button>
                        </div>
                        <app-post-preview [profile]="p"></app-post-preview>
                    </div>
                }
            </div>
        </aside>
    `,
    styles: [`
        :host { display: flex; flex-direction: column; min-height: 0; flex: 1; min-width: 0; }
        .preview-panel { display: flex; flex-direction: column; flex: 1; min-height: 0; min-width: 0; background: var(--ref-color-grey-bg); overflow: hidden; }

        /* Prod: 510px title row, 24px above, 16px below. */
        .title-row {
            flex-shrink: 0; display: flex; align-items: center; gap: var(--ref-spacing-xxs);
            width: 100%; max-width: 510px; margin: 0 auto; padding: var(--ref-spacing-md) var(--ref-spacing-sm) var(--ref-spacing-sm); box-sizing: border-box;
        }
        .title { margin: 0; font-size: var(--sys-text-style-h2-size); font-weight: var(--sys-text-style-h2-weight); line-height: var(--ref-spacing-md); color: var(--sys-text-color-default); }
        .customized-count { font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); color: var(--ref-color-electric-blue-150); }
        .sep { color: var(--ref-color-grey-40); margin-right: var(--ref-spacing-xxs); }

        /* Issue panel: 500px, 8px above, 24px below; stays put while the cards scroll. */
        .issue-lane { flex-shrink: 0; padding: 0 var(--ref-spacing-sm); }
        .issue-panel {
            max-width: 500px; margin: var(--ref-spacing-xxs) auto var(--ref-spacing-md);
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-lg); overflow: hidden;
        }
        .panel-header {
            display: flex; align-items: center; gap: var(--ref-spacing-xxs); width: 100%;
            padding: var(--ref-spacing-xs); border: none; cursor: pointer; text-align: left; font-family: var(--ref-font-family);
            background: var(--ref-color-red-10);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: -2px; }
        }
        .issue-panel[data-severity='warning'] .panel-header { background: var(--ref-color-tag-orange-10); }
        .issue-panel[data-severity='info'] .panel-header { background: var(--ref-color-electric-blue-05); }
        .panel-counts { flex: 1; font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); color: var(--sys-text-color-default); }
        .dot-sep { margin: 0 var(--ref-spacing-xxs); }
        .panel-body { max-height: 30vh; overflow-y: auto; }
        .issue-row {
            display: flex; align-items: flex-start; gap: var(--ref-spacing-xs); padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            & + .issue-row { border-top: 1px solid var(--ref-color-grey-20); }
            &:hover { background: var(--ref-color-grey-05); }
        }
        .issue-stack { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .issue-headline {
            display: flex; align-items: center; justify-content: space-between; gap: var(--ref-spacing-xxs);
            padding: 0; border: none; background: none; cursor: pointer; text-align: left; font-family: var(--ref-font-family);
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
        }
        .issue-title { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); color: var(--sys-text-color-default); }
        .issue-facts { display: flex; align-items: center; gap: var(--ref-spacing-xxs); min-height: var(--ref-spacing-md); }
        .issue-detail { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }

        /* Cards: 500px, centred, 24px apart. */
        .preview-list {
            flex: 1; min-height: 0; overflow-y: auto; scroll-behavior: smooth;
            display: flex; flex-direction: column; align-items: center;
            padding: 2px var(--ref-spacing-sm) var(--ref-spacing-md); /* 2px: room for the landed outline. */
        }
        .empty { max-width: 500px; margin: 0; font-size: var(--sys-text-style-body-size); line-height: var(--ref-spacing-md); color: var(--sys-text-color-default); }
        .service {
            width: 100%; max-width: 500px; margin-bottom: var(--ref-spacing-md); border-radius: var(--sys-border-radius-lg);
            outline: 2px solid transparent; outline-offset: 2px; transition: outline-color var(--ref-animation-short, 150ms);
            scroll-margin-top: var(--ref-spacing-xs);
            &:last-child { margin-bottom: 0; }
            &.landed { outline-color: var(--ref-color-electric-blue-100); }
        }
        /* Prod: 40px label row, network on the left, statuses then the pencil on the right. */
        .upper { display: flex; align-items: center; gap: var(--ref-spacing-xxs); height: 40px; }
        .net { display: flex; align-items: center; flex: 1; min-width: 0; }
        .net-name { margin: 0; padding-left: var(--ref-spacing-xxs); font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--ref-spacing-md); color: var(--sys-text-color-default); }
        .labels { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
    `],
})
export class PreviewPanelComponent {
    state = inject(ComposeStateService);
    protected readonly flags = inject(FlagService);
    protected readonly noDefaultFlag = NO_DEFAULT_PROFILE;
    protected readonly customizationFlag = CUSTOMIZATION_VISIBLE;
    private el = inject(ElementRef);
    private dialog = inject(MatDialog);

    readonly rules = NETWORK_RULES;
    readonly serviceName = SERVICE_NAME;
    readonly labelsKey = LABELS_KEY;

    panelOpen = signal(true);
    landedId = signal<string | null>(null);
    /** Which profile each issue row last landed on, to cycle through them. */
    cycle = signal<Record<string, number>>({});
    /** "Don't show this again" in the customize confirmation; lasts for the session. */
    private skipConfirm = signal(false);

    issueGroups = computed<IssueGroup[]>(() => {
        const groups = new Map<string, IssueGroup>();
        for (const p of this.state.selectedProfiles()) {
            for (const v of this.state.validations(p.id)) {
                const key = `${v.kind}-${p.network}`;
                const g = groups.get(key) ?? { key, type: v.type, title: v.title, detail: v.detail, profiles: [], avatars: [] };
                g.profiles.push(p);
                g.avatars.push({ username: p.name, network: p.network, caption: SERVICE_NAME[p.network] });
                groups.set(key, g);
            }
        }
        // Mandatory labels: one post-level row covering every selected profile, as prod.
        const rules = this.state.unsatisfiedLabelRules();
        if (this.state.labelsBlocking()) {
            const profiles = this.state.selectedProfiles();
            groups.set(LABELS_KEY, {
                key: LABELS_KEY, type: 'error', title: 'Add the required mandatory labels',
                detail: `Posts must include at least one label for each of these rules: ${rules.map(r => r.name).join(', ')}`,
                profiles, avatars: profiles.map(p => ({ username: p.name, network: p.network, caption: SERVICE_NAME[p.network] })),
            });
        }
        return [...groups.values()].sort((a, b) => SEVERITY_ORDER.indexOf(a.type) - SEVERITY_ORDER.indexOf(b.type));
    });

    topSeverity = computed(() => this.issueGroups()[0]?.type ?? 'info');

    /** Prod counts errors and warnings ("2 errors • 1 warning"); tips are a proto addition (D2). */
    countSegments = computed(() => {
        const count = (t: Validation['type']) => this.issueGroups().filter(g => g.type === t).length;
        const seg = (n: number, one: string, many: string) => n === 0 ? [] : [n === 1 ? `1 ${one}` : `${n} ${many}`];
        return [...seg(count('error'), 'error', 'errors'), ...seg(count('warning'), 'warning', 'warnings'), ...seg(count('info'), 'tip', 'tips')];
    });

    needsAttention(profileId: string): boolean {
        return this.state.validations(profileId).some(v => v.type !== 'info');
    }

    /** Scroll to the next affected card and outline it; repeated clicks cycle through the profiles. */
    land(g: IssueGroup): void {
        if (g.key === LABELS_KEY) { this.state.labelsPickerRequested.update(n => n + 1); return; }
        const prev = this.cycle()[g.key];
        const i = prev === undefined ? 0 : (prev + 1) % g.profiles.length;
        this.cycle.update(c => ({ ...c, [g.key]: i }));
        const id = g.profiles[i].id;
        this.landedId.set(id);
        setTimeout(() => this.el.nativeElement.querySelector(`#pcard-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
        setTimeout(() => { if (this.landedId() === id) this.landedId.set(null); }, 2000);
    }

    /** Pencil: an already customized profile opens straight away, otherwise prod's confirmation first. */
    edit(profileId: string): void {
        if (this.state.isCustomized(profileId) || this.skipConfirm()) {
            this.state.openCustomization(profileId);
            return;
        }
        ModalComponent.openDialog(this.dialog, { matDialogConfig: {} }, CustomizeConfirmModalComponent)
            .afterClosed().subscribe((r?: CustomizeConfirmResult) => {
                if (!r?.confirmed) return;
                if (r.dontShowAgain) this.skipConfirm.set(true);
                this.state.openCustomization(profileId);
            });
    }
}
