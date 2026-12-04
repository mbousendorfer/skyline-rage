import { AvatarComponent } from '@agorapulse/ui-components/avatar';
import { DotStepperComponent } from '@agorapulse/ui-components/dot-stepper';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ComposeStateService, Profile } from '../compose-state';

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
                <div class="fb-card" [class.has-error]="hasError()">
                    <div class="post-header">
                        <ap-avatar [username]="p.name" [size]="40"></ap-avatar>
                        <div class="post-meta">
                            <div class="post-author">{{ p.name }}</div>
                            <div class="post-date">27 November at 13:37 · <ap-symbol symbolId="web" size="xs" color="basic-grey"></ap-symbol></div>
                        </div>
                        <ap-symbol class="net-more" symbolId="more" size="sm" color="basic-grey"></ap-symbol>
                    </div>
                    <div class="post-text">{{ text() }}</div>
                    <ng-container *ngTemplateOutlet="carousel"></ng-container>
                    <div class="fb-engagement">
                        <span class="fb-reactions"><ap-symbol symbolId="ns-facebook_like" size="xs" color="facebook"></ap-symbol> 128</span>
                        <span class="fb-counts">12 comments · 3 shares</span>
                    </div>
                    <div class="fb-actions">
                        <button class="fb-btn"><ap-symbol symbolId="ns-facebook_like" size="sm" color="basic-grey"></ap-symbol> Like</button>
                        <button class="fb-btn"><ap-symbol symbolId="ns-facebook_comment" size="sm" color="basic-grey"></ap-symbol> Comment</button>
                        <button class="fb-btn"><ap-symbol symbolId="ns-facebook_share" size="sm" color="basic-grey"></ap-symbol> Share</button>
                    </div>
                    @if (firstComment()) {
                        <div class="first-comment-preview">
                            <ap-avatar [username]="p.name" network="facebook" [size]="24"></ap-avatar>
                            <div class="comment-bubble">{{ firstComment() }}</div>
                        </div>
                    }
                </div>
            }
            @case ('linkedin') {
                <div class="li-card" [class.has-error]="hasError()">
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
                    <ng-container *ngTemplateOutlet="carousel"></ng-container>
                    <div class="li-social">
                        <span class="li-reactions"><ap-symbol symbolId="ns-linkedin_like" size="xs" color="linkedin"></ap-symbol> 88</span>
                        <span class="li-counts">14 comments · 6 reposts</span>
                    </div>
                    <div class="li-actions">
                        <button class="li-btn"><ap-symbol symbolId="ns-linkedin_like" size="sm" color="basic-grey"></ap-symbol> Like</button>
                        <button class="li-btn"><ap-symbol symbolId="ns-linkedin_comment" size="sm" color="basic-grey"></ap-symbol> Comment</button>
                        <button class="li-btn"><ap-symbol symbolId="ns-linkedin_repost" size="sm" color="basic-grey"></ap-symbol> Repost</button>
                        <button class="li-btn"><ap-symbol symbolId="ns-linkedin_share" size="sm" color="basic-grey"></ap-symbol> Send</button>
                    </div>
                </div>
            }
            @case ('instagram') {
                <div class="ig-card" [class.has-error]="hasError()">
                    <div class="ig-header">
                        <ap-avatar [username]="p.name" [size]="32"></ap-avatar>
                        <span class="ig-author">{{ p.name }}</span>
                        <ap-symbol class="net-more" symbolId="more" size="sm" color="basic-grey"></ap-symbol>
                    </div>
                    <ng-container *ngTemplateOutlet="carousel; context: { ig: true }"></ng-container>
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
                </div>
            }
            @case ('twitter') {
                <div class="x-card" [class.has-error]="hasError()">
                    <div class="x-header">
                        <ap-avatar [username]="p.name" [size]="40"></ap-avatar>
                        <div class="x-meta">
                            <span class="x-name">{{ p.name }}</span>
                            <span class="x-handle">&#64;{{ xHandle() }} · 1h</span>
                        </div>
                        <ap-symbol class="net-more" symbolId="more" size="sm" color="basic-grey"></ap-symbol>
                    </div>
                    <div class="x-text">{{ text().length > 280 ? text().substring(0, 280) + '…' : text() }}</div>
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
            }
        }

        <ng-template #carousel let-ig="ig">
            @let items = media();
            @if (items.length > 0) {
                <div class="carousel" [class.ig]="ig">
                    <div class="carousel-track" [style.transform]="'translateX(-' + index() * 100 + '%)'">
                        @for (img of items; track img.id) {
                            <div class="carousel-slide"><img [src]="img.url" alt="Post" /></div>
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
    text = computed(() => this.state.getDisplayText(this.profile().id));
    media = computed(() => this.state.getDisplayMedia(this.profile().id));
    hasError = computed(() => this.state.profileHasError(this.profile().id));
    xHandle = computed(() => this.profile().name.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, ''));

    firstComment = computed(() => {
        const p = this.profile();
        if (p.network !== 'facebook' && p.network !== 'instagram') return '';
        const o = this.state.optionsFor(p.network, p.id);
        return o.firstComment ? o.firstCommentText : '';
    });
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
