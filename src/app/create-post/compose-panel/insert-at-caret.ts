/**
 * The one insert path for every text tool (emoji, hashtags, custom fields, mentions) in any of the composer's
 * textareas: replaces the selection, or [from, caret) when given, then fires the same input event as typing, so
 * state, autosize and caret follow. A textarea keeps its selection after blur: a toolbar click inserts where the caret was.
 */
export function insertAtCaret(el: HTMLTextAreaElement, str: string, from?: number): void {
    el.focus();
    el.setRangeText(str, from ?? el.selectionStart, el.selectionEnd, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
}
