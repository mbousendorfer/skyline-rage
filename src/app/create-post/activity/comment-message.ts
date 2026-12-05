// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ActivityService, CommentMessage, relativeTime } from './activity.service';

/**
 * One comment: author, time, who can see it, the quoted message it answers, its text and its files.
 * Internal is grey and External orange: blue stays for what can be clicked (house rule).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-comment-message',
    imports: [AvatarComponent, IconButtonComponent, TagComponent, TooltipDirective, SymbolComponent],
    template: `
        <div class="head">
            <ap-avatar [username]="message().author" [size]="24"></ap-avatar>
            <div class="who">
                <span class="author">{{ message().author }}</span>
                @if (message().viaSharedCalendar) {
                    <span class="via">via shared calendar</span>
                }
                <span class="time">{{ when() }}</span>
            </div>
            <ap-tag [color]="message().audience === 'internal' ? 'grey' : 'tagOrange'"
                [apTooltip]="message().audience === 'internal' ? 'Visible to your team only' : 'Visible to your team and shared calendar viewers'"
                apTooltipPosition="top">{{ message().audience === 'internal' ? 'Internal' : 'External' }}</ap-tag>
            <ap-icon-button class="reply" type="flat" symbolId="reply" [ariaLabel]="'Reply to ' + message().author"
                [apTooltip]="'Reply to this message'" apTooltipPosition="left" [apTooltipShowDelay]="400"
                (onClick)="activity.reply(message().id)"></ap-icon-button>
        </div>
        <div class="body">
            @if (quoted(); as q) {
                <div class="quote"><strong>{{ q.author }}</strong> {{ q.text }}</div>
            }
            <div class="text">{{ message().text }}</div>
            @if (message().attachments.length) {
                <ul class="attachments">
                    @for (att of message().attachments; track att.name) {
                        <li class="attachment">
                            <ap-symbol symbolId="paper-clip" size="xs" color="basic-grey"></ap-symbol>
                            <span class="att-name ap-truncate">{{ att.name }}</span>
                            <span class="att-size">{{ att.size }}</span>
                            <ap-icon-button type="flat" symbolId="download" [ariaLabel]="'Download ' + att.name"></ap-icon-button>
                        </li>
                    }
                </ul>
            }
        </div>
    `,
    styles: [`
        :host { display: block; }
        :host(:hover) .reply, :host(:focus-within) .reply { opacity: 1; }
        .head { display: flex; align-items: center; gap: var(--ref-spacing-xxs); }
        .who { display: flex; align-items: baseline; flex-wrap: wrap; column-gap: var(--ref-spacing-xxs); flex: 1; min-width: 0; }
        .author { font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); color: var(--sys-text-color-default); }
        .via, .time { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); white-space: nowrap; }
        .reply { opacity: 0; transition: opacity 0.15s; flex-shrink: 0; }
        /* Text aligns with the author name: avatar 24 + gap 8. */
        .body { padding-left: calc(24px + var(--ref-spacing-xxs)); }
        .quote {
            margin: var(--ref-spacing-xxxs) 0; padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs);
            background: var(--ref-color-grey-bg); border: 1px solid var(--ref-color-grey-20); border-radius: var(--sys-border-radius-sm);
            font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light);
            overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            strong { color: var(--sys-text-color-default); font-weight: var(--sys-text-style-caption-bold-weight); }
        }
        .text { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); color: var(--sys-text-color-default); overflow-wrap: anywhere; }
        .attachments { list-style: none; margin: var(--ref-spacing-xxs) 0 0; padding: 0; display: flex; flex-direction: column; gap: var(--ref-spacing-xxxs); }
        .attachment {
            display: flex; align-items: center; gap: var(--ref-spacing-xxxs);
            padding: 0 0 0 var(--ref-spacing-xxs); border-radius: var(--sys-border-radius-md);
            background: var(--ref-color-grey-bg); border: 1px solid var(--ref-color-grey-20);
        }
        .att-name { flex: 1; min-width: 0; font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); color: var(--sys-text-color-default); }
        .att-size { font-size: var(--sys-text-style-caption-size); color: var(--sys-text-color-light); white-space: nowrap; }
    `],
})
export class CommentMessageComponent {
    activity = inject(ActivityService);
    message = input.required<CommentMessage>();
    quoted = computed(() => this.activity.messageById(this.message().replyToId));
    when = computed(() => relativeTime(this.message().minutesAgo));
}
