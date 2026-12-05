// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { ButtonComponent } from '@agorapulse/ui-components/button';
import { InfoboxComponent } from '@agorapulse/ui-components/infobox';
import { TooltipDirective } from '@agorapulse/ui-components/tooltip';
import { LoaderComponent } from '@agorapulse/ui-animations';
import { SymbolComponent } from '@agorapulse/ui-symbol';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, input, output, signal, untracked, viewChild } from '@angular/core';
import { MediaItem } from '../../compose-state';
import { MediaThumbnail } from '../../media-rules';

interface Frame { url: string; offsetSec: number }
/** Generated frames per video URL: moving between media doesn't decode the video again. */
const FRAMES = new Map<string, Frame[]>();
const THUMB_MAX_BYTES = 8 * 1024 * 1024;

/** Prod wording, `publishing-modal.video-thumbnail-picker.*`. */
export const THUMB_COPY = {
    stateLabel: { uploaded: 'Uploaded thumbnail', picked: 'Picked from video thumbnail', predefined: 'Predefined thumbnail', none: 'No thumbnail' },
    pick: 'Choose frame from video',
    pickInfo: 'Scroll through the video and then click the button to capture the selection.',
    pickDisabled: "Thumbnail picking is disabled because we can't read the video.",
    upload: 'Upload your own',
    uploadTip: 'You can upload your own thumbnail (except on TikTok). On Instagram, this is only available for Reels.',
    uploadDisabled: 'It is not possible to upload your own thumbnail for Instagram (except in reel post type) and TikTok.',
    unreadable: 'This video format is not supported by the web browser and can\'t be read. Instead, choose a thumbnail with the "Upload your own" button and import an image.',
    predefined: 'Predefined thumbnail',
    tooLarge: (mb: number) => `The file you uploaded is too large (${mb}MB). Maximum size for images files: 8MB.`,
    or: 'or',
};

const clock = (sec: number) => {
    const s = Math.trunc(sec);
    const two = (n: number) => String(n).padStart(2, '0');
    return `${two(Math.trunc(s / 3600))}:${two(Math.trunc(s / 60) % 60)}:${two(s % 60)}`;
};

/**
 * The prod video thumbnail picker, inside the media editor: predefined frames generated from the video, the frame
 * under the playhead ("Choose frame from video"), or an uploaded image (8 MB max). States: predefined, picked,
 * uploaded, none. An unreadable video disables picking with the prod tooltip and keeps the upload.
 *
 * "split": player on the left, choices in a 320px rail (direction A). "stacked": player on top, frames as a
 * timeline row under it (direction B).
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-video-cover-picker',
    imports: [ButtonComponent, InfoboxComponent, TooltipDirective, LoaderComponent, SymbolComponent],
    host: { '[class.split]': "layout() === 'split'", '[class.stacked]': "layout() === 'stacked'" },
    template: `
        <input #file type="file" hidden accept="image/jpg,image/jpeg,image/png,image/bmp" (click)="file.value = ''" (change)="onFile(file)" />

        <div class="player-col">
            <div class="player">
                <video #player [src]="item().url" controls controlsList="nodownload nofullscreen" preload="metadata" playsinline [muted]="true"
                       [attr.aria-label]="'Video ' + (item().name ?? '')" [poster]="poster()"
                       (loadedmetadata)="onMetadata()" (error)="unreadable.set(true)" [hidden]="unreadable()"></video>
                @if (unreadable()) {
                    @if (poster(); as p) { <img class="still" [src]="p" alt="" /> }
                    @else { <div class="state"><ap-symbol symbolId="video" size="md"></ap-symbol><span>This video can’t be played here</span></div> }
                }
            </div>
            <div class="player-bar">
                <span class="tip-wrap" [apTooltip]="unreadable() ? copy.pickDisabled : ''" apTooltipPosition="top">
                    <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="image" [disabled]="unreadable() || locked()" (click)="pickCurrent()">{{ copy.pick }}</ap-button>
                </span>
                <span class="caption">{{ copy.pickInfo }}</span>
            </div>
        </div>

        <div class="side-col">
            @if (unreadable()) { <ap-infobox type="error">{{ copy.unreadable }}</ap-infobox> }

            <section class="current" aria-label="Thumbnail">
                <div class="current-media">
                    @if (shown(); as t) { <img [src]="t.url" alt="" /> } @else { <ap-symbol symbolId="image" size="md"></ap-symbol> }
                </div>
                <div class="current-text">
                    <span class="title">Thumbnail</span>
                    <span class="caption" aria-live="polite">{{ stateLabel() }}@if (shown()?.offsetSec != null) { · {{ clock(shown()!.offsetSec!) }} }</span>
                    <span class="tip-wrap" [apTooltip]="customAllowed() ? copy.uploadTip : copy.uploadDisabled" apTooltipPosition="top">
                        <ap-button [config]="{ style: 'stroked-transparent', color: 'grey' }" symbolId="upload" [disabled]="!customAllowed() || locked()" (click)="file.click()">{{ copy.upload }}</ap-button>
                    </span>
                </div>
            </section>
            @if (sizeError()) { <p class="error" role="alert">{{ sizeError() }}</p> }

            @if (!unreadable()) {
                <section class="frames-block" aria-labelledby="vcp-frames-title">
                    <span class="title" id="vcp-frames-title">{{ copy.predefined }}</span>
                    <div class="frames" role="listbox" aria-labelledby="vcp-frames-title" [attr.aria-orientation]="layout() === 'stacked' ? 'horizontal' : null" (keydown)="onFramesKey($event)">
                        @for (f of frames(); track f.offsetSec; let i = $index) {
                            @let on = isPredefinedOn(f);
                            <button type="button" class="frame" role="option" [attr.aria-selected]="on" [attr.tabindex]="i === frameFocus() ? 0 : -1"
                                    [attr.aria-label]="'Frame ' + (i + 1) + ' of ' + frames().length + ', at ' + clock(f.offsetSec)"
                                    [apTooltip]="clock(f.offsetSec)" apTooltipPosition="bottom" [disabled]="locked()" (click)="choosePredefined(f)">
                                <img [src]="f.url" alt="" />
                                <span class="frame-index" aria-hidden="true">{{ i + 1 }}/{{ frames().length }}</span>
                            </button>
                        }
                        @if (generating()) { <span class="loading"><ap-loader [diameter]="24" color="blue"></ap-loader></span> }
                    </div>
                </section>
            }
        </div>
    `,
    styles: [`
        :host { display: grid; gap: var(--ref-spacing-md); min-height: 0; }
        :host(.split) { grid-template-columns: minmax(0, 1fr) 320px; }
        :host(.stacked) { grid-template-columns: minmax(0, 1fr); gap: var(--ref-spacing-sm); }
        .player-col { display: flex; flex-direction: column; gap: var(--ref-spacing-xs); min-width: 0; }
        .player {
            display: flex; align-items: center; justify-content: center; height: var(--stage-h, 420px);
            border-radius: var(--sys-border-radius-md); background: var(--ref-color-grey-150); overflow: hidden;
            video, .still { max-width: 100%; max-height: 100%; display: block; }
            video[hidden] { display: none; }
        }
        .state { display: flex; flex-direction: column; align-items: center; gap: var(--ref-spacing-xxs); color: var(--ref-color-white); font-size: var(--sys-text-style-body-size); line-height: var(--sys-text-style-body-line-height); }
        .player-bar { display: flex; align-items: center; gap: var(--ref-spacing-sm); min-height: 36px; }
        .tip-wrap { display: inline-flex; }
        .caption { color: var(--ref-color-grey-80); font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); }
        .title { color: var(--sys-text-color-default); font-size: var(--sys-text-style-body-bold-size); font-weight: var(--sys-text-style-body-bold-weight); line-height: var(--sys-text-style-body-bold-line-height); }
        .error { margin: 0; color: var(--ref-color-red-100); font-size: var(--sys-text-style-caption-bold-size); font-weight: var(--sys-text-style-caption-bold-weight); line-height: var(--sys-text-style-caption-bold-line-height); }

        .side-col { display: flex; flex-direction: column; gap: var(--ref-spacing-sm); min-width: 0; min-height: 0; overflow-y: auto; }
        :host(.stacked) .side-col { display: grid; grid-template-columns: 300px minmax(0, 1fr); align-items: start; overflow: visible; }
        :host(.stacked) .side-col > ap-infobox, :host(.stacked) .side-col > .error { grid-column: 1 / -1; }
        .current { display: flex; gap: var(--ref-spacing-sm); align-items: flex-start; }
        .current-media {
            width: 112px; aspect-ratio: 16 / 9; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
            border-radius: var(--sys-border-radius-md); overflow: hidden; background: var(--ref-color-grey-05); color: var(--ref-color-grey-80);
            box-shadow: inset 0 0 0 1px var(--ref-color-grey-20);
            img { width: 100%; height: 100%; object-fit: cover; display: block; }
        }
        .current-text { display: flex; flex-direction: column; align-items: flex-start; gap: var(--ref-spacing-xxxs); min-width: 0; }
        .current-text .tip-wrap { margin-top: var(--ref-spacing-xxs); }

        .frames-block { display: flex; flex-direction: column; gap: var(--ref-spacing-xxs); min-width: 0; }
        .frames { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--ref-spacing-xxs); padding: 2px; }
        :host(.stacked) .frames { display: flex; overflow-x: auto; scrollbar-width: thin; }
        .frame {
            position: relative; padding: 0; border: none; cursor: pointer; aspect-ratio: 16 / 9; border-radius: var(--sys-border-radius-sm);
            overflow: hidden; background: var(--ref-color-grey-05);
            img { width: 100%; height: 100%; object-fit: cover; display: block; }
            &::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px var(--ref-color-grey-20); }
            &:hover::after { box-shadow: inset 0 0 0 1px var(--ref-color-electric-blue-100); }
            &[aria-selected="true"]::after { box-shadow: inset 0 0 0 2px var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-100); outline-offset: 2px; }
            &:disabled { cursor: not-allowed; opacity: 0.6; }
        }
        :host(.stacked) .frame { width: 96px; flex-shrink: 0; }
        .frame-index {
            position: absolute; right: 2px; bottom: 2px; padding: 0 3px; border-radius: var(--sys-border-radius-sm);
            background: var(--ref-color-white); color: var(--sys-text-color-default); font-size: 11px; line-height: 14px; font-variant-numeric: tabular-nums;
        }
        .loading { display: flex; align-items: center; justify-content: center; min-height: 40px; }
    `],
})
export class VideoCoverPickerComponent {
    item = input.required<MediaItem>();
    thumbnail = input<MediaThumbnail | undefined>(undefined);
    layout = input<'split' | 'stacked'>('split');
    /** Prod `checkCustomThumbnailPickingEnabled`: false on an Instagram-only post that isn't a Reel. */
    customAllowed = input(true);
    lock = input('');
    thumbnailChange = output<MediaThumbnail>();

    readonly copy = THUMB_COPY;
    readonly clock = clock;
    private player = viewChild.required<ElementRef<HTMLVideoElement>>('player');

    unreadable = signal(false);
    generating = signal(false);
    frames = signal<Frame[]>([]);
    sizeError = signal('');
    frameFocus = signal(0);
    locked = computed(() => !!this.lock());

    /** What publishes: the user's choice, else the first generated frame (prod selects it on open). */
    shown = computed<MediaThumbnail | undefined>(() => this.thumbnail() ?? (this.frames()[0] ? { kind: 'predefined', ...this.frames()[0] } : undefined));
    stateLabel = computed(() => THUMB_COPY.stateLabel[this.shown()?.kind ?? 'none']);
    poster = computed(() => (this.thumbnail()?.kind === 'uploaded' ? this.thumbnail()!.url : ''));

    constructor() {
        // A new video: reset what belongs to the previous one.
        effect(() => {
            const url = this.item().url;
            untracked(() => {
                this.unreadable.set(false);
                this.sizeError.set('');
                this.frames.set(FRAMES.get(url) ?? []);
            });
        });
    }

    isPredefinedOn(f: Frame): boolean {
        const t = this.shown();
        return t?.kind === 'predefined' && t.offsetSec === f.offsetSec;
    }

    onMetadata(): void {
        const v = this.player().nativeElement;
        const t = this.thumbnail();
        if (t?.offsetSec != null && t.kind !== 'uploaded') v.currentTime = t.offsetSec;
        if (!FRAMES.has(this.item().url)) void this.generate(this.item().url, v.duration);
    }

    /** Prod: one frame per second up to 20 frames, spread over the video. */
    private async generate(url: string, duration: number): Promise<void> {
        if (!Number.isFinite(duration) || duration <= 0) return;
        this.generating.set(true);
        const n = Math.max(1, duration < 20 ? Math.floor(duration) : 20);
        const v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = url;
        const out: Frame[] = [];
        try {
            await new Promise((ok, ko) => { v.onloadeddata = ok; v.onerror = ko; });
            for (let i = 0; i < n; i++) {
                const at = Math.min(duration - 0.05, i === 0 ? 0.1 : (i * duration) / n);
                await new Promise(ok => { v.onseeked = ok; v.currentTime = at; });
                out.push({ url: this.draw(v, 320), offsetSec: Math.round(at * 10) / 10 });
                if (this.item().url === url) this.frames.set([...out]);
            }
            FRAMES.set(url, out);
        } catch {
            if (this.item().url === url) this.unreadable.set(true);
        } finally {
            this.generating.set(false);
        }
    }

    private draw(v: HTMLVideoElement, width: number): string {
        const c = document.createElement('canvas');
        c.width = width;
        c.height = Math.round((width * v.videoHeight) / v.videoWidth);
        c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.85);
    }

    choosePredefined(f: Frame): void {
        this.thumbnailChange.emit({ kind: 'predefined', url: f.url, offsetSec: f.offsetSec });
        this.player().nativeElement.currentTime = f.offsetSec;
    }

    /** "Choose frame from video": the frame under the playhead. */
    pickCurrent(): void {
        const v = this.player().nativeElement;
        v.pause();
        this.thumbnailChange.emit({ kind: 'picked', url: this.draw(v, 640), offsetSec: Math.round(v.currentTime * 10) / 10 });
    }

    onFile(input: HTMLInputElement): void {
        const f = input.files?.[0];
        this.sizeError.set('');
        if (!f) return;
        if (f.size > THUMB_MAX_BYTES) {
            this.sizeError.set(THUMB_COPY.tooLarge(Math.round((f.size / (1024 * 1024)) * 100) / 100));
            return;
        }
        const reader = new FileReader();
        reader.onload = () => this.thumbnailChange.emit({ kind: 'uploaded', url: String(reader.result) });
        reader.readAsDataURL(f);
    }

    onFramesKey(e: KeyboardEvent): void {
        const n = this.frames().length;
        const step = { ArrowRight: 1, ArrowDown: this.layout() === 'split' ? 4 : 1, ArrowLeft: -1, ArrowUp: this.layout() === 'split' ? -4 : -1 }[e.key];
        if (!step || !n) return;
        e.preventDefault();
        const list = e.currentTarget as HTMLElement;
        const next = Math.min(n - 1, Math.max(0, this.frameFocus() + step));
        this.frameFocus.set(next);
        list.querySelectorAll<HTMLElement>('.frame')[next]?.focus();
    }
}
