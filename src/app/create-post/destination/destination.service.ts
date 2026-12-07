import { SnackbarsThreadService } from '@agorapulse/ui-components/snackbars-thread';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { FlagService } from '../../dev-flags/flags';
import { ComposeStateService, Profile } from '../compose-state';
import { editBetween, Replay, replayEdit } from './text-edit';

export const NO_DEFAULT_PROFILE = 'no-default-profile';
export const CUSTOMIZATION_VISIBLE = 'customization-visible';

const LAST_SELECTION_KEY = 'compose-last-profiles';
/** Five selected profiles for the demos: one X at most, or setSelected drops the second one. */
const FIVE = ['ap-fb', 'ap-x', 'ap-ig', 'ap-li', 'g2-fb'];

/** One customized profile in the "apply your edit" preview. */
export interface EditReplay extends Replay { profile: Profile; before: string; }

/**
 * Priority 2 ("what goes out, and where"). Kept out of compose-state.ts, which another branch edits at the same
 * time: it only reads the state and writes through its existing methods.
 * Created by the profile column, so its seeding runs before create-post snapshots the opening state.
 */
@Injectable({ providedIn: 'root' })
export class DestinationService {
    private readonly state = inject(ComposeStateService);
    private readonly flags = inject(FlagService);
    private readonly snackbars = inject(SnackbarsThreadService);

    /** The profile the composer was opened from (Inbox), if any: suggested, never checked when the flag is on. */
    readonly contextProfileId = signal<string | null>(null);
    /** The last selection the user made by hand, kept across sessions. */
    readonly lastSelection = signal<string[]>(readIds());

    // ── Edit tracking: the base text as the customized posts last saw it ──
    private readonly syncedBase = signal(this.state.baseText());

    constructor() {
        this.open();
        // No customized post to miss an edit: the base is in sync by definition.
        effect(() => {
            if (this.state.activeCustomizations().length === 0) {
                const base = this.state.baseText();
                untracked(() => this.syncedBase.set(base));
            }
        });
    }

    // ── Opening ──────────────────────────────────────────────────────────────
    /**
     * Flags off: main's seed (four profiles checked), or prod's behaviour for the Inbox demo (its profile checked).
     * no-default-profile on: nothing checked; the Inbox profile and the last selection become suggestions.
     */
    private open(): void {
        const demo = new URLSearchParams(location.search).get('demo');
        if (demo === 'dest-inbox') {
            this.contextProfileId.set('ap-ig');
            this.state.setSelected(['ap-ig']);
        }
        if (this.flags.isOn(NO_DEFAULT_PROFILE)) this.state.setSelected([]);
        // The other demos stand for a selection the user already made.
        if (demo === 'dest-five' || demo === 'dest-three' || demo === 'dest-all') {
            this.state.setSelected(FIVE);
            const customized = demo === 'dest-five' ? [] : demo === 'dest-three' ? ['ap-fb', 'ap-ig', 'ap-li'] : FIVE;
            this.state.customizations.set([]);
            for (const id of customized) {
                this.state.openCustomization(id);
                this.state.updateCustomizationText(id, variant(id, this.state.baseText()));
            }
            this.state.focusedCustomizationId.set(null); // stay on the base post
        }
    }

    /** A selection made by hand in the profile column. Demos, opening and the DS echo don't go through here. */
    rememberSelection(ids: string[]): void {
        if (!ids.length) return;
        this.lastSelection.set(ids);
        localStorage.setItem(LAST_SELECTION_KEY, JSON.stringify(ids));
    }

    select(ids: string[]): void {
        this.state.setSelected(ids);
        this.rememberSelection(this.state.selectedProfiles().map(p => p.id));
    }

    profiles(ids: string[]): Profile[] {
        return ids.map(id => this.state.allProfiles().find(p => p.id === id)).filter((p): p is Profile => !!p);
    }

    // ── Customization ────────────────────────────────────────────────────────
    customizedProfiles = computed(() => this.profiles(this.state.activeCustomizations().map(c => c.profileId)));
    allCustomized = computed(() => {
        const n = this.state.selectedProfiles().length;
        return n > 0 && this.customizedProfiles().length === n;
    });

    /** The base edit the customized posts haven't received, widened to whole words; null when in sync. */
    pendingEdit = computed(() => this.customizedProfiles().length ? editBetween(this.syncedBase(), this.state.baseText()) : null);

    /** What applying the pending edit would do to each customized post. */
    replays = computed<EditReplay[]>(() => {
        const edit = this.pendingEdit();
        if (!edit) return [];
        return this.customizedProfiles().map(profile => {
            const before = this.state.getCustomization(profile.id)?.text ?? '';
            return { profile, before, ...replayEdit(edit, before, this.syncedBase()) };
        });
    });

    /** Customized posts the pending edit can be applied to, and the ones that no longer hold the passage. */
    applicable = computed(() => this.replays().filter(r => r.status === 'applied'));
    rewritten = computed(() => this.replays().filter(r => r.status === 'missing').map(r => r.profile));
    /** Customized posts the pending edit missed (already-fixed ones excluded). */
    missed = computed(() => this.applicable().length + this.rewritten().length);

    /** "Keep them as they are": the edit stays on the base only. */
    keepAsIs(): void {
        this.syncedBase.set(this.state.baseText());
    }

    /** Writes the edit into the chosen customized posts; Undo puts their text back (same pattern as Reset). */
    apply(profileIds: string[]): void {
        const chosen = this.replays().filter(r => r.status === 'applied' && profileIds.includes(r.profile.id));
        const synced = this.syncedBase();
        for (const r of chosen) this.state.updateCustomizationText(r.profile.id, r.text);
        this.keepAsIs();
        if (!chosen.length) return;
        const n = chosen.length;
        this.snackbars.add({
            i18n: { message: `Edit applied to ${n} customized post${n === 1 ? '' : 's'}`, action: 'Undo' }, snackbarType: 0,
            // Undo brings the warning back too: the edit is pending again.
            callback: () => { for (const r of chosen) this.state.updateCustomizationText(r.profile.id, r.before); this.syncedBase.set(synced); },
        }, 8000);
    }
}

function readIds(): string[] {
    try {
        const v = JSON.parse(localStorage.getItem(LAST_SELECTION_KEY) ?? '[]');
        return Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
    } catch {
        return [];
    }
}

/** Demo texts: each customized post keeps the base's typo ("Quite nice !") so a fix in the base has somewhere to land. */
function variant(id: string, base: string): string {
    const paragraphs = base.split('\n\n');
    switch (id) {
        case 'ap-fb': return `Facebook friends, a question for you 👇\n\n${base}`;
        case 'ap-ig': return `${paragraphs[0]}\n\n${paragraphs.at(-1)!.replace('Drop a comment below!', 'Tell us in the comments!')}`;
        case 'ap-li': return `${paragraphs[0].replace('Do you use Figma?', 'Does your product team use Figma?')}\n\n${paragraphs[1]}`;
        case 'ap-x': return paragraphs[0].slice(0, 230).replace(/\s\S*$/, '') + ' Quite nice !';
        default: return `${paragraphs[0]}\n\n${paragraphs[2]}`;
    }
}
