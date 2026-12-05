// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { TagComponent } from '@agorapulse/ui-components/tag';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AUDIENCE_NOTE, ActivityService, CommentMessage, avatarOf, fullDate, messageTime } from './activity.service';
import { CommentAttachmentComponent } from './comment-attachment';
import { CommentQuoteComponent } from './comment-quote';

/**
 * One comment, flat on the conversation's grey: photo, author, who can see it (tag right after the name), time, then the quoted
 * message, the text and the files. `continued` is a follow-up by the same person: no header, its time shows on hover or focus.
 * Internal is grey and External orange: blue stays for what can be clicked, and own messages get no tint (house rules).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-comment-message',
    imports: [AvatarComponent, IconButtonComponent, TagComponent, TooltipDirective, CommentAttachmentComponent, CommentQuoteComponent],
    host: { '[class.continued]': 'continued()', '[class.replying]': 'activity.replyingTo() === message().id' },
    template: `
        <div class="gutter">
            @if (!continued()) {
                <ap-avatar [profilePicture]="avatar()" [username]="message().author" [alt]="''" [showInitials]="true" [size]="32"></ap-avatar>
            } @else {
                <time class="time hover-time" [attr.datetime]="message().sentAt.toISOString()" [apTooltip]="full()" apTooltipPosition="top">{{ shortTime() }}</time>
            }
        </div>
        <div class="main">
            @if (!continued()) {
                <div class="head">
                    <span class="author">{{ message().author }}</span>
                    @if (message().viaSharedCalendar) {
                        <span class="meta">via shared calendar</span>
                    }
                    <ap-tag class="audience" [mini]="true" [color]="message().audience === 'internal' ? 'grey' : 'tagOrange'"
                        [apTooltip]="note()" apTooltipPosition="top">{{ message().audience === 'internal' ? 'Internal' : 'External' }}</ap-tag>
                    <span class="visually-hidden">{{ note() }}</span>
                    <time class="time" [attr.datetime]="message().sentAt.toISOString()" [apTooltip]="full()" apTooltipPosition="top">{{ when() }}</time>
                </div>
            } @else {
                <span class="visually-hidden">{{ message().author }}, {{ message().audience === 'internal' ? 'Internal' : 'External' }}, {{ note() }}, {{ when() }}</span>
            }
            @if (quoted(); as q) {
                <app-comment-quote class="quote" [message]="q"></app-comment-quote>
            }
            <p class="text">{{ message().text }}</p>
            @if (message().attachments.length) {
                <ul class="attachments" aria-label="Attachments">
                    @for (att of message().attachments; track att.name) {
                        <li><app-comment-attachment [attachment]="att"></app-comment-attachment></li>
                    }
                </ul>
            }
        </div>
        <ap-icon-button class="reply" type="flat" symbolId="reply" [ariaLabel]="'Reply to ' + message().author"
            apTooltip="Reply to this message" apTooltipPosition="left" [apTooltipShowDelay]="400"
            (onClick)="activity.reply(message().id)"></ap-icon-button>
    `,
    styles: [`
        :host {
            position: relative; display: grid; grid-template-columns: 32px minmax(0, 1fr); column-gap: var(--ref-spacing-xs);
            padding: var(--ref-spacing-xxxs) var(--ref-spacing-xxs); margin: 0 calc(-1 * var(--ref-spacing-xxs));
            border: 1px solid transparent; border-radius: var(--ref-border-radius-md);
            transition: background-color 0.2s ease-out, border-color 0.2s ease-out;
        }
        /* The message being answered stands out while the composer's reply strip is open. */
        :host(.replying) { background: var(--ref-color-white); border-color: var(--ref-color-grey-20); }
        .gutter { display: flex; justify-content: center; }
        .main { display: flex; flex-direction: column; align-items: flex-start; gap: var(--ref-spacing-xxxs); min-width: 0; padding-right: var(--ref-spacing-lg); }
        .head { display: flex; align-items: center; flex-wrap: wrap; column-gap: var(--ref-spacing-xxs); min-height: 20px; }
        .author { font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); font-weight: var(--ref-font-weight-bold); color: var(--ref-color-grey-100); }
        .meta, .time { font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--ref-color-grey-80); white-space: nowrap; }
        .text {
            margin: 0; max-width: 68ch; white-space: pre-line; overflow-wrap: anywhere; text-wrap: pretty;
            font-size: var(--sys-text-style-body-size); line-height: var(--ref-font-line-height-md); color: var(--ref-color-grey-100);
        }
        .quote { margin-bottom: var(--ref-spacing-xxxs); }
        .attachments {
            list-style: none; margin: var(--ref-spacing-xxxs) 0 0; padding: 0; width: 100%;
            display: grid; grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 260px)); gap: var(--ref-spacing-xxs);
        }
        /* A follow-up's time sits in the avatar column, on the text's first line. */
        .hover-time { padding-top: 2px; }
        .reply { position: absolute; top: var(--ref-spacing-xxxs); right: var(--ref-spacing-xxxs); }
        .reply, .hover-time { opacity: 0; transition: opacity 0.15s ease-out; }
        :host(:hover) .reply, :host(:focus-within) .reply, :host(:hover) .hover-time, :host(:focus-within) .hover-time, :host(.replying) .reply { opacity: 1; }
        .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
        @media (prefers-reduced-motion: reduce) { :host, .reply, .hover-time { transition: none; } }
    `],
})
export class CommentMessageComponent {
    activity = inject(ActivityService);
    message = input.required<CommentMessage>();
    continued = input(false);
    quoted = computed(() => this.activity.messageById(this.message().replyToId));
    avatar = computed(() => avatarOf(this.message().author));
    note = computed(() => AUDIENCE_NOTE[this.message().audience]);
    when = computed(() => messageTime(this.message().sentAt));
    shortTime = computed(() => this.message().sentAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/, ''));
    full = computed(() => fullDate(this.message().sentAt));
}
