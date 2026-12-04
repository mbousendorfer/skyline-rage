import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { DotStepperComponent } from '@agorapulse/ui-components/dot-stepper';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ComposeStateService, POLL_DURATIONS, Profile } from '../compose-state';
import { cropStyle, ratioOf } from '../media-rules';

/** The faux network card of one profile. Reads the effective state (customization, else base). */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-post-preview',
    imports: [AvatarComponent, DotStepperComponent, SymbolComponent, NgTemplateOutlet],
    styleUrl: './post-preview.scss',
    template: `
        @let p = profile();
        @switch (p.network) {
            @case ('facebook') {
                <div class="fb-card">
                    <div class="post-header">
                        <ap-avatar [username]="p.name" [size]="40"></ap-avatar>
                        <div class="post-meta">
                            <div class="post-author">{{ p.name }}@if (fbCollaborators()) { <span class="fb-place"> and </span>{{ fbCollaborators() }} }@if (place(); as pl) { <span class="fb-place"> is at {{ pl }}</span> }</div>
                            <div class="post-date">@if (fbType() === 'reel') { Reels · } @else if (fbType() === 'story') { Story · }27 November at 13:37 · <ap-symbol symbolId="web" size="xs" color="basic-grey"></ap-symbol></div>
                        </div>
                        <ap-symbol class="net-more" symbolId="more" size="sm" color="basic-grey"></ap-symbol>
                    </div>
                    <!-- Prod: a story shows its media alone; a video posted as a Post shows its title above the text. -->
                    @if (fbType() !== 'story') {
                        @if (videoTitle()) { <p class="fb-video-title">{{ videoTitle() }}</p> }
                        <div class="post-text">{{ text() }}</div>
                    }
                    <ng-container *ngTemplateOutlet="carousel"></ng-container>
                    @if (fbType() !== 'story') {
                    <div class="fb-engagement">
                        <span class="fb-reactions"><ap-symbol symbolId="ns-facebook_like" size="xs" color="facebook"></ap-symbol> 128</span>
                        <span class="fb-counts">12 comments · 3 shares</span>
                    </div>
                    <div class="fb-actions">
                        <span class="fb-btn"><ap-symbol symbolId="ns-facebook_like" size="sm" color="basic-grey"></ap-symbol> Like</span>
                        <span class="fb-btn"><ap-symbol symbolId="ns-facebook_comment" size="sm" color="basic-grey"></ap-symbol> Comment</span>
                        <span class="fb-btn"><ap-symbol symbolId="ns-facebook_share" size="sm" color="basic-grey"></ap-symbol> Share</span>
                    </div>
                    }
                    @if (firstComment()) {
                        <div class="first-comment-preview">
                            <ap-avatar [username]="p.name" network="facebook" [size]="24"></ap-avatar>
                            <div class="comment-bubble">{{ firstComment() }}</div>
                        </div>
                    }
                </div>
            }
            @case ('linkedin') {
                <div class="li-card">
                    <div class="post-header">
                        <ap-avatar [username]="p.name" [size]="48"></ap-avatar>
                        <div class="post-meta">
                            <div class="post-author">{{ p.name }}</div>
                            <div class="li-sub">Social media management · 12,480 followers</div>
                            <div class="post-date">1h · <ap-symbol symbolId="web" size="xs" color="basic-grey"></ap-symbol></div>
                        </div>
                        <ap-symbol class="net-more" symbolId="more" size="sm" color="basic-grey"></ap-symbol>
                    </div>
                    <div class="post-text">
                        {{ text().substring(0, 700) }}
                        @if (text().length > 700) { <span class="see-more">… see more</span> }
                    </div>
                    @if (liPoll(); as poll) {
                        <div class="li-poll">
                            <span class="li-poll-hint">You can see how people vote</span>
                            <div class="li-poll-question">{{ poll.question || 'No Poll question' }}</div>
                            @for (opt of poll.options; track $index) { <span class="li-poll-option">{{ opt || 'Option ' + ($index + 1) }}</span> }
                            <span class="li-poll-hint">0 votes · {{ poll.duration }}</span>
                        </div>
                    } @else {
                        <ng-container *ngTemplateOutlet="carousel"></ng-container>
                    }
                    <div class="li-social">
                        <span class="li-reactions"><ap-symbol symbolId="ns-linkedin_like" size="xs" color="linkedin"></ap-symbol> 88</span>
                        <span class="li-counts">14 comments · 6 reposts</span>
                    </div>
                    <div class="li-actions">
                        <span class="li-btn"><ap-symbol symbolId="ns-linkedin_like" size="sm" color="basic-grey"></ap-symbol> Like</span>
                        <span class="li-btn"><ap-symbol symbolId="ns-linkedin_comment" size="sm" color="basic-grey"></ap-symbol> Comment</span>
                        <span class="li-btn"><ap-symbol symbolId="ns-linkedin_repost" size="sm" color="basic-grey"></ap-symbol> Repost</span>
                        <span class="li-btn"><ap-symbol symbolId="ns-linkedin_share" size="sm" color="basic-grey"></ap-symbol> Send</span>
                    </div>
                    @if (firstComment()) {
                        <div class="first-comment-preview">
                            <ap-avatar [username]="p.name" network="linkedin" [size]="24"></ap-avatar>
                            <div class="comment-bubble">{{ firstComment() }}</div>
                        </div>
                    }
                </div>
            }
            @case ('instagram') {
                @let igType = igEff()?.type;
                <div class="ig-card">
                    <div class="ig-header">
                        <ap-avatar [username]="p.name" [size]="32"></ap-avatar>
                        <span class="ig-author">{{ p.name }}@if (place(); as pl) { <span class="ig-place">{{ pl }}</span> }</span>
                        @if (igType === 'reel') { <span class="ig-kind">Reels</span> } @else if (igType === 'story') { <span class="ig-kind">Story</span> }
                        <ap-symbol class="net-more" symbolId="more" size="sm" color="basic-grey"></ap-symbol>
                    </div>
                    <ng-container *ngTemplateOutlet="carousel; context: { ig: true }"></ng-container>
                    <!-- A story shows its media alone. -->
                    @if (igType !== 'story') {
                    <div class="ig-actions">
                        <div class="ig-actions-left">
                            <ap-symbol symbolId="ns-instagram_like" size="md"></ap-symbol>
                            <ap-symbol symbolId="ns-instagram_comment" size="md"></ap-symbol>
                            <ap-symbol symbolId="ns-instagram_share" size="md"></ap-symbol>
                        </div>
                        <ap-symbol symbolId="ns-instagram_bookmark" size="md"></ap-symbol>
                    </div>
                    <div class="ig-likes">1,234 likes</div>
                    @if (collaborators().length > 0) {
                        <div class="ig-collaborators">
                            <span class="ig-collab-with">With</span>
                            @for (c of collaborators(); track c.handle) {
                                <img class="ig-collab-avatar" [src]="c.avatar" [alt]="c.name" [title]="c.handle" />
                            }
                        </div>
                    }
                    <div class="ig-caption">
                        <strong>{{ p.name }}</strong>
                        {{ text().substring(0, 125) }}
                        @if (text().length > 125) { <span class="see-more">… more</span> }
                    </div>
                    @if (firstComment()) {
                        <div class="ig-first-comment"><strong>{{ p.name }}</strong> {{ firstComment() }}</div>
                    }
                    <div class="ig-postdate">2 hours ago</div>
                    }
                </div>
            }
            @case ('twitter') {
                <div class="x-card">
                    <div class="x-header">
                        <ap-avatar [username]="p.name" [size]="40"></ap-avatar>
                        <div class="x-meta">
                            <span class="x-name">{{ p.name }}</span>
                            <span class="x-handle">&#64;{{ xHandle() }} · 1h</span>
                        </div>
                        <ap-symbol class="net-more" symbolId="more" size="sm" color="basic-grey"></ap-symbol>
                    </div>
                    <div class="x-text">{{ text().length > 280 ? text().substring(0, 280) + '…' : text() }}</div>
                    <ng-container *ngTemplateOutlet="carousel; context: { x: true }"></ng-container>
                    @if (xTagged(); as tagged) { <div class="x-tagged"><ap-symbol symbolId="user" size="xs" color="basic-grey"></ap-symbol>{{ tagged }}</div> }
                    <div class="x-actions">
                        <span class="x-action"><ap-symbol symbolId="ns-x_comment" size="xs" color="basic-grey"></ap-symbol> 12</span>
                        <span class="x-action"><ap-symbol symbolId="ns-x_repost" size="xs" color="basic-grey"></ap-symbol> 4</span>
                        <span class="x-action"><ap-symbol symbolId="ns-x_like" size="xs" color="basic-grey"></ap-symbol> 86</span>
                        <span class="x-action"><ap-symbol symbolId="ns-x_view" size="xs" color="basic-grey"></ap-symbol> 2.4K</span>
                        <span class="x-action-right">
                            <ap-symbol symbolId="ns-x_bookmark" size="xs" color="basic-grey"></ap-symbol>
                            <ap-symbol symbolId="ns-x_share" size="xs" color="basic-grey"></ap-symbol>
                        </span>
                    </div>
                </div>
                <!-- The thread's next Posts, joined by X's thread line. -->
                @for (item of xThread(); track $index) {
                    <div class="x-card x-thread-item">
                        <div class="x-header">
                            <ap-avatar [username]="p.name" [size]="40"></ap-avatar>
                            <div class="x-meta">
                                <span class="x-name">{{ p.name }}</span>
                                <span class="x-handle">&#64;{{ xHandle() }} · 1h</span>
                            </div>
                        </div>
                        <div class="x-text">{{ item }}</div>
                    </div>
                }
            }
        }

        <!-- MEDIA.md §3.8: store order, real alt, crop as aspect-ratio + object-position/scale, video muted. -->
        <ng-template #carousel let-ig="ig" let-x="x">
            @let items = slides();
            @if (items.length > 0) {
                <div class="carousel" [class.ig]="ig" [class.x]="x" [style.aspect-ratio]="frameRatio()">
                    <div class="carousel-track" [style.transform]="'translateX(-' + index() * 100 + '%)'">
                        @for (s of items; track s.item.id) {
                            <div class="carousel-slide">
                                <div class="media-frame" [style.width.%]="s.w" [style.height.%]="s.h">
                                    @if (s.item.type === 'video') {
                                        <!-- Feeds autoplay muted; [muted] binds the property, the bare attribute doesn't. -->
                                        <video [src]="s.item.url" [muted]="true" autoplay loop playsinline [attr.aria-label]="s.item.alt || 'Video'"></video>
                                    } @else {
                                        <img [src]="s.item.url" [alt]="s.item.alt ?? ''" [style]="s.style" />
                                    }
                                    @if (x && s.item.alt) { <span class="x-alt-badge">ALT</span> }
                                    @if (ig && igPins().length) {
                                        @if (showTags()) {
                                            @for (p of igPins(); track p.id) { <span class="ig-tag" [style.left.%]="p.x" [style.top.%]="p.y">{{ p.username }}</span> }
                                        }
                                        <!-- Instagram's tag badge: tapping the photo shows the tags. -->
                                        <button class="ig-tag-badge" [attr.aria-label]="showTags() ? 'Hide tags' : 'Show tags'" [attr.aria-pressed]="showTags()" (click)="showTags.set(!showTags())"><ap-symbol symbolId="user" size="xs" color="white"></ap-symbol></button>
                                    }
                                </div>
                            </div>
                        }
                    </div>
                    @if (items.length > 1) {
                        <button class="carousel-btn prev" aria-label="Previous media" (click)="index.set(index() - 1)" [disabled]="index() === 0"><ap-symbol symbolId="chevron-left" size="xs" color="white"></ap-symbol></button>
                        <button class="carousel-btn next" aria-label="Next media" (click)="index.set(index() + 1)" [disabled]="index() === items.length - 1"><ap-symbol symbolId="chevron-right" size="xs" color="white"></ap-symbol></button>
                        <ap-dot-stepper class="carousel-dots" [items]="items" [index]="index()" [interactive]="true" (dotClick)="index.set($event)"></ap-dot-stepper>
                    }
                </div>
            }
        </ng-template>
    `,
})
export class PostPreviewComponent {
    private state = inject(ComposeStateService);
    profile = input.required<Profile>();

    index = signal(0);
    showTags = signal(false);
    place = computed(() => { const n = this.profile().network; return n === 'facebook' || n === 'instagram' ? this.state.placeFor(n, this.profile().id) : null; });
    private xOptions = computed(() => (this.profile().network === 'twitter' ? this.state.optionsFor('twitter', this.profile().id) : null));
    xThread = computed(() => { const o = this.xOptions(); return o?.thread ? o.threadItems.filter(t => t.trim()) : []; });
    /** X's "— with @a and n others" line, on photo posts only. */
    xTagged = computed(() => {
        const tags = this.xOptions()?.userTags ?? [];
        const m = this.media();
        if (!tags.length || !m.length || m.some(x => x.type !== 'image')) return '';
        const [first, second] = tags.map(t => '@' + t.username);
        return tags.length === 1 ? first : tags.length === 2 ? `${first} and ${second}` : `${first} and ${tags.length - 1} others`;
    });
    liPoll = computed(() => {
        if (this.profile().network !== 'linkedin') return null;
        const o = this.state.optionsFor('linkedin', this.profile().id);
        return o.poll ? { question: o.pollQuestion, options: o.pollOptions, duration: POLL_DURATIONS.find(d => d.id === o.pollDuration)!.preview } : null;
    });
    /** Users first, then products (named as in the catalog, users with their @). */
    igPins = computed(() => {
        const e = this.igEff();
        return e ? [...e.userTags.map(t => ({ ...t, username: '@' + t.username })), ...e.productTags] : [];
    });
    text = computed(() => this.state.getDisplayText(this.profile().id));
    media = computed(() => this.state.getDisplayMedia(this.profile().id));
    /**
     * The carousel takes the first media's ratio (as Instagram does), within what feeds display.
     * ponytail: one 4:5 to 1.91:1 band (2:1 on X) for every network; per-network feed rules if a review asks.
     */
    frameRatio = computed(() => {
        const first = this.media()[0];
        if (!first) return 1;
        const type = this.fbType() ?? this.igEff()?.type;
        if (type === 'reel' || type === 'story') return 9 / 16;
        const max = this.profile().network === 'twitter' ? 2 : 1.91;
        return Math.min(max, Math.max(0.8, ratioOf(first)));
    });
    /** Each media sits in the frame at its own (cropped) ratio, letterboxed when it differs. */
    slides = computed(() => {
        const f = this.frameRatio();
        return this.media().map(item => {
            const r = ratioOf(item);
            return { item, style: cropStyle(item.crop), w: r >= f ? 100 : (r / f) * 100, h: r >= f ? (f / r) * 100 : 100 };
        });
    });
    xHandle = computed(() => this.profile().name.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, ''));

    /** Facebook post type in effect (null on other networks). */
    fbType = computed(() => (this.profile().network === 'facebook' ? this.state.postTypeFor('facebook', this.profile().id) : null));
    igEff = computed(() => (this.profile().network === 'instagram' ? this.state.instagramEffective(this.profile().id) : null));
    videoTitle = computed(() => (this.profile().network === 'facebook' ? this.state.facebookVideoTitle(this.profile().id) : ''));

    firstComment = computed(() => {
        const p = this.profile();
        if (p.network === 'twitter') return '';
        if (this.fbType() === 'story') return ''; // prod: no first comment on a story
        const ig = this.igEff();
        if (ig) return ig.firstComment ? this.state.resolveText(this.state.optionsFor('instagram', p.id).firstCommentText, p.id) : '';
        const o = this.state.optionsFor(p.network, p.id);
        return o.firstComment ? o.firstCommentText : '';
    });
    /** Facebook shows the collaborating Page next to the author on a Reel. */
    fbCollaborators = computed(() => this.fbType() === 'reel' ? this.state.optionsFor('facebook', this.profile().id).collaborators.map(c => c.name).join(', ') : '');
    collaborators = computed(() =>
        this.profile().network === 'instagram' ? this.state.optionsFor('instagram', this.profile().id).collaborators : []
    );

    constructor() {
        // Keep the carousel in range when media is removed.
        effect(() => {
            const max = this.media().length - 1;
            if (this.index() > max) this.index.set(Math.max(0, max));
        });
    }
}
