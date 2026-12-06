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
    /** Where the new passage starts in `text` (-1 when missing), and the passage as replaced, for the preview. */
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

/**
 * Applies the edit where the customized text holds its old passage once. Several matches are told apart by
 * widening both sides with the base's neighbouring words, so a short word like "the" lands on the right spot.
 * ponytail: one edit at a time, measured from the last sync. Two far-apart edits make one long passage that a
 * customized text rarely holds whole. `base` is the base text the edit was measured from: the preview then says "missing" and the fix stays manual.
 */
export function replayEdit(edit: TextEdit, custom: string, base: string): Replay {
    let { before, after, at } = edit;
    while (count(custom, before) > 1) {
        const left = base.slice(0, at).match(/\S+\s*$/)?.[0] ?? '';
        const right = base.slice(at + before.length).match(/^\s*\S+/)?.[0] ?? '';
        if (!left && !right) break;
        before = left + before + right;
        after = left + after + right;
        at -= left.length;
    }
    const n = count(custom, before);
    if (n === 1) {
        const i = custom.indexOf(before);
        return { status: 'applied', text: custom.slice(0, i) + after + custom.slice(i + before.length), at: i, removed: before, added: after };
    }
    const i = custom.indexOf(edit.after);
    return n === 0 && i >= 0
        ? { status: 'already', text: custom, at: i, removed: '', added: edit.after }
        : { status: 'missing', text: custom, at: -1, removed: '', added: '' };
}
