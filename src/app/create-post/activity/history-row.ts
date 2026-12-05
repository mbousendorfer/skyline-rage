// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { avatarOf } from './activity.service';
import { HistoryChangesComponent } from './history-changes';
import { BADGE, HistoryEvent, SYSTEM_TYPES, VERB, historyTime } from './history-events';

/**
 * One line of the post history, as prod's redesign (publishing-activity-history): a toned badge, a sentence
 * (actor, verb in the tone, account), the time on the right, then the quoted text and the meta lines.
 * House-rule deviations from prod: the Internal tag is grey as in the Conversation tab (prod: blue status), and quotes
 * sit in the Conversation tab's grey box instead of a left bar (red bar for a failure in prod).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-history-row',
    imports: [AvatarComponent, TagComponent, TooltipDirective, SymbolComponent, HistoryChangesComponent],
    host: { '[attr.data-tone]': 'badge().tone' },
    template: `
        <div class="badge"><ap-symbol size="sm" [symbolId]="$any(badge().symbolId)"></ap-symbol></div>
        <div class="body">
            <div class="head">
                <p class="sentence">
                    @if (showActor()) {
                        <span class="person"><ap-avatar [username]="event().actor!" [profilePicture]="avatar(event().actor!)" [showInitials]="true" [alt]="''" [size]="16"></ap-avatar>{{ event().actor }}</span>
                    }
                    <span class="verb">{{ verb() }}</span>
                    @for (name of event().assigned ?? []; track name; let last = $last) {
                        <span class="person entity"><ap-avatar [username]="name" [profilePicture]="avatar(name)" [showInitials]="true" [alt]="''" [size]="16"></ap-avatar>{{ name }}{{ last ? '' : ',' }}</span>
                    }
                    @if (event().unassigned?.length) {
                        @if (event().assigned?.length) { <span class="separator">·</span> }
                        <span class="verb">unassigned</span>
                        @for (name of event().unassigned!; track name; let last = $last) {
                            <span class="person entity"><ap-avatar [username]="name" [profilePicture]="avatar(name)" [showInitials]="true" [alt]="''" [size]="16"></ap-avatar>{{ name }}{{ last ? '' : ',' }}</span>
                        }
                    }
                    @if (event().account; as account) {
                        <span class="person entity"><ap-avatar [username]="account.name" [network]="account.network" [size]="16"></ap-avatar>{{ account.name }}</span>
                    }
                    @if (event().recipient; as recipient) {
                        <span>to</span><span class="person entity"><ap-avatar [username]="recipient" [profilePicture]="avatar(recipient)" [showInitials]="true" [alt]="''" [size]="16"></ap-avatar>{{ recipient }}</span>
                    }
                </p>
                <div class="trailing">
                    @if (event().quote?.audience; as audience) {
                        <ap-tag [color]="audience === 'internal' ? 'grey' : 'tagOrange'"
                            [apTooltip]="audience === 'internal' ? 'Visible to your team only' : 'Visible to your team and shared calendar viewers'"
                            apTooltipPosition="top">{{ audience === 'internal' ? 'Internal' : 'External' }}</ap-tag>
                    }
                    <time class="time">{{ time() }}</time>
                </div>
            </div>
            @if (event().quote; as quote) {
                <blockquote class="quote" [class.danger]="quote.tone === 'danger'">{{ quote.text }}</blockquote>
            }
            @if (event().changes?.length) {
                <app-history-changes [changes]="event().changes!"></app-history-changes>
            }
            @if (event().restored) {
                <p class="meta">restored from previous version</p>
            }
            @if (event().workflow?.length && event().type !== 'REJECT') {
                <p class="meta workflow" aria-label="Approval workflow">
                    @for (step of event().workflow!; track step; let last = $last) {
                        <span>{{ step }}</span>
                        @if (!last) { <ap-symbol size="xs" symbolId="chevron-right" color="basic-grey"></ap-symbol> }
                    }
                </p>
            }
        </div>
    `,
    styles: [`
        :host {
            --tone-surface: var(--ref-color-grey-10);
            --tone-ink: var(--ref-color-grey-100);
            display: flex; align-items: flex-start; gap: var(--ref-spacing-xs);
            padding: var(--ref-spacing-xs) 0;
        }
        :host([data-tone='info']) { --tone-surface: var(--ref-color-menthol-10); --tone-ink: var(--ref-color-menthol-150); }
        :host([data-tone='success']) { --tone-surface: var(--ref-color-green-10); --tone-ink: var(--ref-color-green-150); }
        :host([data-tone='warning']) { --tone-surface: var(--ref-color-tag-orange-10); --tone-ink: var(--ref-color-tag-orange-150); }
        :host([data-tone='danger']) { --tone-surface: var(--ref-color-red-10); --tone-ink: var(--ref-color-red-150); }
        .badge {
            display: flex; flex-shrink: 0; align-items: center; justify-content: center;
            width: 32px; height: 32px; border-radius: 50%;
            background: var(--tone-surface); color: var(--tone-ink);
            --comp-symbol-color: var(--tone-ink);
        }
        .badge ap-symbol { color: var(--tone-ink); }
        .body { display: flex; flex: 1; flex-direction: column; gap: var(--ref-spacing-xxxs); min-width: 0; padding-top: var(--ref-spacing-xxs); }
        .head { display: flex; align-items: flex-start; gap: var(--ref-spacing-xs); }
        .sentence {
            display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: var(--ref-spacing-xxxs); min-width: 0; margin: 0;
            font-size: var(--ref-font-size-sm); line-height: var(--ref-font-line-height-sm); color: var(--ref-color-grey-100);
        }
        .person { display: inline-flex; align-items: center; gap: var(--ref-spacing-xxxs); }
        .verb { font-weight: var(--ref-font-weight-bold); color: var(--tone-ink); }
        .entity { font-weight: var(--ref-font-weight-bold); }
        .separator { color: var(--ref-color-grey-80); }
        .trailing {
            display: flex; flex-shrink: 0; align-items: center; justify-content: flex-end; gap: var(--ref-spacing-xxs);
            min-width: 56px; height: var(--ref-font-line-height-sm);
        }
        .time { font-size: var(--ref-font-size-xs); line-height: var(--ref-font-line-height-xs); color: var(--ref-color-grey-80); white-space: nowrap; }
        .quote {
            margin: var(--ref-spacing-xxxs) 0 0; padding: var(--ref-spacing-xxs) var(--ref-spacing-xs);
            border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-sm); background: var(--ref-color-grey-bg);
            font-size: var(--ref-font-size-sm); line-height: var(--ref-font-line-height-sm); color: var(--ref-color-grey-100);
            font-style: normal; overflow-wrap: anywhere; white-space: pre-line;
        }
        .quote.danger { border-color: var(--ref-color-red-10); background: var(--ref-color-red-10); color: var(--ref-color-red-150); }
        .meta { margin: 0; font-size: var(--ref-font-size-xs); line-height: var(--ref-font-line-height-xs); color: var(--ref-color-grey-80); }
        .workflow { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ref-spacing-xxxs); }
    `],
})
export class HistoryRowComponent {
    event = input.required<HistoryEvent>();
    badge = computed(() => BADGE[this.event().type]);
    verb = computed(() => VERB[this.event().type]);
    /** Same photos as the conversation, so a person looks the same in both tabs. */
    avatar = avatarOf;
    showActor = computed(() => !!this.event().actor && !SYSTEM_TYPES.includes(this.event().type));
    time = computed(() => historyTime(this.event().minuteOfDay));
}
