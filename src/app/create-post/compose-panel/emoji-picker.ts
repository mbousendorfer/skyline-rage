// mode: angular · design-guidelines · DS: @agorapulse/ui-components (npm @latest)
import { InputSearchComponent } from '@agorapulse/ui-components/input-search';
import { IconButtonComponent } from '@agorapulse/ui-components/icon-button';
import { CdkConnectedOverlay, CdkOverlayOrigin } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { POPOVER_POSITIONS } from './popover-positions';

interface EmojiCategory { label: string; emojis: [string, string][] }

// ponytail: a hand-picked set (prod's picker ships the full Unicode list); swap in a dataset if the proto needs it.
const CATEGORIES: EmojiCategory[] = [
    { label: 'Smileys & people', emojis: [['😀', 'grinning'], ['😂', 'joy laugh'], ['😊', 'blush smile'], ['😍', 'heart eyes love'], ['😎', 'cool sunglasses'], ['🤔', 'thinking'], ['😉', 'wink'], ['😢', 'cry sad'], ['😮', 'wow surprised'], ['🙌', 'hands raised celebrate'], ['👏', 'clap'], ['👍', 'thumbs up like'], ['🙏', 'pray thanks'], ['💪', 'muscle strong'], ['👋', 'wave hello'], ['🤝', 'handshake deal']] },
    { label: 'Animals & nature', emojis: [['🐶', 'dog'], ['🐱', 'cat'], ['🦊', 'fox'], ['🐻', 'bear'], ['🐼', 'panda'], ['🦁', 'lion'], ['🐝', 'bee'], ['🦋', 'butterfly'], ['🌸', 'blossom flower'], ['🌻', 'sunflower'], ['🌲', 'tree'], ['🍀', 'clover luck'], ['🌞', 'sun'], ['🌈', 'rainbow'], ['❄️', 'snow'], ['🔥', 'fire hot']] },
    { label: 'Food & drink', emojis: [['🍎', 'apple'], ['🍓', 'strawberry'], ['🥑', 'avocado'], ['🍕', 'pizza'], ['🍔', 'burger'], ['🌮', 'taco'], ['🍣', 'sushi'], ['🥗', 'salad'], ['🍰', 'cake'], ['🍪', 'cookie'], ['🍫', 'chocolate'], ['☕', 'coffee'], ['🍵', 'tea'], ['🍷', 'wine'], ['🍺', 'beer'], ['🥂', 'cheers toast']] },
    { label: 'Activities', emojis: [['⚽', 'soccer football'], ['🏀', 'basketball'], ['🎾', 'tennis'], ['🏆', 'trophy win'], ['🥇', 'gold medal'], ['🎉', 'party tada'], ['🎊', 'confetti'], ['🎁', 'gift present'], ['🎈', 'balloon'], ['🎵', 'music note'], ['🎬', 'movie clapper'], ['🎨', 'art palette'], ['📸', 'camera photo'], ['🎮', 'game'], ['🧩', 'puzzle'], ['🎯', 'target goal']] },
    { label: 'Travel & places', emojis: [['✈️', 'plane travel'], ['🚀', 'rocket launch'], ['🚗', 'car'], ['🚲', 'bike'], ['🏖️', 'beach'], ['🏔️', 'mountain'], ['🏙️', 'city'], ['🗼', 'tower paris'], ['🗽', 'statue liberty'], ['🏠', 'home house'], ['🏢', 'office'], ['📍', 'pin location'], ['🌍', 'globe world'], ['🗺️', 'map'], ['⛺', 'tent camping'], ['🚢', 'ship']] },
    { label: 'Objects & symbols', emojis: [['💡', 'idea bulb'], ['📣', 'megaphone announce'], ['📅', 'calendar date'], ['📈', 'chart growth'], ['💼', 'briefcase work'], ['💻', 'laptop'], ['📱', 'phone mobile'], ['✉️', 'mail email'], ['🔗', 'link'], ['✨', 'sparkles'], ['⭐', 'star'], ['❤️', 'heart love'], ['✅', 'check done'], ['❌', 'cross no'], ['⚠️', 'warning'], ['💯', 'hundred']] },
];

/** Prod's emoji picker (ap-wysiwyg-emoji-picker): search, category tabs, 8-column grid. The DS has none, hence hand-built. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-emoji-picker',
    imports: [IconButtonComponent, InputSearchComponent, FormsModule, CdkConnectedOverlay, CdkOverlayOrigin],
    template: `
        <ap-icon-button cdkOverlayOrigin #origin="cdkOverlayOrigin" symbolId="emoji" ariaLabel="Add emoji" type="flat"
            [disabled]="disabled()" (onClick)="open.set(!open())"></ap-icon-button>
        <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="open()" [cdkConnectedOverlayPositions]="positions" [cdkConnectedOverlayPush]="true"
            [cdkConnectedOverlayHasBackdrop]="true" cdkConnectedOverlayBackdropClass="cdk-overlay-transparent-backdrop"
            (backdropClick)="close()" (detach)="close()" (overlayKeydown)="$event.key === 'Escape' && close()">
            <div class="picker" role="dialog" aria-label="Emoji picker">
                <ap-input-search placeholder="Search" [clearable]="true" [(ngModel)]="query"></ap-input-search>
                @if (!query()) {
                    <div class="tabs" role="tablist">
                        @for (c of categories; track c.label; let i = $index) {
                            <button type="button" role="tab" class="tab" [class.active]="i === tab()" [attr.aria-selected]="i === tab()"
                                [attr.aria-label]="c.label" [title]="c.label" (click)="tab.set(i)">{{ c.emojis[0][0] }}</button>
                        }
                    </div>
                    <p class="section">{{ categories[tab()].label }}</p>
                }
                <div class="grid">
                    @for (e of shown(); track e[0]) {
                        <button type="button" class="emoji" [attr.aria-label]="e[1]" [title]="e[1]" (click)="choose(e[0])">{{ e[0] }}</button>
                    } @empty {
                        <p class="empty">No emoji found</p>
                    }
                </div>
            </div>
        </ng-template>
    `,
    styles: [`
        :host { display: inline-flex; }
        .picker {
            width: 296px; padding: var(--ref-spacing-xs); display: flex; flex-direction: column; gap: var(--ref-spacing-xxs);
            background: var(--ref-color-white); border: 1px solid var(--ref-color-grey-20); border-radius: var(--ref-border-radius-md);
            box-shadow: var(--comp-action-dropdown-box-shadow); /* same elevation as DS dropdowns */
        }
        .tabs { display: flex; justify-content: space-between; border-bottom: 1px solid var(--ref-color-grey-20); }
        .tab {
            flex: 1; padding: var(--ref-spacing-xxxs) 0; border: none; border-bottom: 2px solid transparent; background: none; cursor: pointer; font-size: var(--ref-font-size-md);
            &.active { border-bottom-color: var(--ref-color-electric-blue-100); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); }
        }
        .section { margin: 0; font-size: var(--sys-text-style-caption-size); line-height: var(--sys-text-style-caption-line-height); color: var(--sys-text-color-light); }
        .grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: var(--ref-spacing-xxxs); max-height: 200px; overflow-y: auto; }
        .emoji {
            aspect-ratio: 1; border: none; background: none; border-radius: var(--ref-border-radius-sm); cursor: pointer; font-size: var(--ref-font-size-xxl); line-height: 1;
            &:hover { background: var(--ref-color-grey-10); }
            &:focus-visible { outline: 2px solid var(--ref-color-electric-blue-60); }
        }
        .empty { grid-column: 1 / -1; margin: 0; padding: var(--ref-spacing-sm); text-align: center; color: var(--sys-text-color-light); font-size: var(--sys-text-style-body-size); }
    `],
})
export class EmojiPickerComponent {
    disabled = input(false);
    pick = output<string>();

    readonly categories = CATEGORIES;
    readonly positions = POPOVER_POSITIONS;
    open = signal(false);
    tab = signal(0);
    query = signal('');
    shown = computed(() => {
        const q = this.query().trim().toLowerCase();
        return q ? CATEGORIES.flatMap(c => c.emojis).filter(e => e[1].includes(q)) : CATEGORIES[this.tab()].emojis;
    });

    choose(emoji: string): void {
        this.pick.emit(emoji);
        this.close();
    }

    close(): void {
        this.open.set(false);
        this.query.set('');
    }
}
