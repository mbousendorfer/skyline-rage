/**
 * Replays an edit of the base text onto a customized text. The edit is the passage that changed between two
 * versions of the base, widened to whole words; it applies where the customized text still holds the old passage.
 * Never copies the base: the rest of the customized text is kept as written.
 */
export interface TextEdit { before: string; after: string; /** Where `before` starts in the old base. */ at: number; }
export type ReplayStatus = 'applied' | 'already' | 'missing';
export interface Replay {
    status: ReplayStatus;
    text: string;
    /** Where the new passage starts in `text` (-1 when missing), and the passage as replaced, without its anchors, for the preview. */
    at: number;
    removed: string;
    added: string;
}

const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c);

/** The changed passage between two texts, widened to whole words; null when nothing changed. */
export function editBetween(oldText: string, newText: string): TextEdit | null {
    if (oldText === newText) return null;
    let start = 0;
    while (start < oldText.length && start < newText.length && oldText[start] === newText[start]) start++;
    let end = 0; // length of the common suffix, never overlapping the prefix
    while (end < oldText.length - start && end < newText.length - start && oldText[oldText.length - 1 - end] === newText[newText.length - 1 - end]) end++;
    // Widen to word edges on both sides; the prefix and suffix are shared, so both texts move together.
    while (start > 0 && !isSpace(oldText[start - 1])) start--;
    while (end > 0 && !isSpace(oldText[oldText.length - end])) end--;
    // A pure insertion or deletion at a space needs a word around it to be found again.
    if (oldText.length - end - start === 0 || newText.length - end - start === 0) {
        while (start > 0 && isSpace(oldText[start - 1])) start--;
        while (start > 0 && !isSpace(oldText[start - 1])) start--;
    }
    return { before: oldText.slice(start, oldText.length - end), after: newText.slice(start, newText.length - end), at: start };
}

const count = (text: string, part: string) => (part ? text.split(part).length - 1 : 0);

/** A passage this long is specific enough to be found, or recognised as already fixed, without its neighbours. */
const SPECIFIC = 12;

/**
 * Applies the edit where the customized text holds the old passage exactly once, anchored on the base's neighbouring
 * words (both, then the left one, then the right one), so a short word like "the" never lands on an unrelated match.
 * A passage of SPECIFIC characters or more may also match on its own. "Already" follows the same rule, so a deletion
 * that leaves "big" doesn't call a rewritten post fixed.
 * ponytail: one edit at a time, measured from the last sync. Two far-apart edits make one long passage that a
 * customized text rarely holds whole: the preview then says "missing" and the fix stays manual.
 * `base` is the base text the edit was measured from.
 */
export function replayEdit(edit: TextEdit, custom: string, base: string): Replay {
    const { before, after, at } = edit;
    const left = base.slice(0, at).match(/\S+\s*$/)?.[0] ?? '';
    const right = base.slice(at + before.length).match(/^\s*\S+/)?.[0] ?? '';
    const anchors: [string, string][] = [[left, right], [left, ''], ['', right]];
    if (before.trim().length >= SPECIFIC) anchors.push(['', '']);
    for (const [l, r] of anchors) {
        const old = l + before + r;
        if (count(custom, old) === 1) {
            const i = custom.indexOf(old);
            return { status: 'applied', text: custom.slice(0, i) + l + after + r + custom.slice(i + old.length), at: i + l.length, removed: before, added: after };
        }
    }
    for (const [l, r] of after.trim().length >= SPECIFIC ? [...anchors, ['', ''] as [string, string]] : anchors) {
        const i = custom.indexOf(l + after + r);
        if ((l || r || after.trim().length >= SPECIFIC) && i >= 0) return { status: 'already', text: custom, at: i + l.length, removed: '', added: after };
    }
    return { status: 'missing', text: custom, at: -1, removed: '', added: '' };
}
