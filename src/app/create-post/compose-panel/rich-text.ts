/**
 * The post text stays one string: mentions are `@[Name]`, custom fields `{{key}}`. The editor shows them as chips;
 * these two functions are the only bridge between the string and the editor's DOM.
 */

const TOKEN = /@\[([^\]]+)\]|\{\{([\w-]+)\}\}/g;

export interface ChipLookup {
    isMention(name: string): boolean;
    isField(key: string): boolean;
}

/** String → nodes. Known mentions and fields become chips styled as the DS mini tag; anything else stays text, as in the resolver. */
export function textToNodes(doc: Document, text: string, lookup: ChipLookup): DocumentFragment {
    const frag = doc.createDocumentFragment();
    let last = 0;
    for (const m of text.matchAll(TOKEN)) {
        const [token, name, key] = m;
        const known = name !== undefined ? lookup.isMention(name) : lookup.isField(key);
        if (!known) continue;
        if (m.index > last) frag.append(doc.createTextNode(text.slice(last, m.index)));
        const chip = doc.createElement('span');
        chip.className = name !== undefined ? 'post-chip blue' : 'post-chip grey';
        chip.contentEditable = 'false';
        chip.dataset['token'] = token;
        chip.textContent = name ?? key;
        chip.setAttribute('aria-label', name !== undefined ? `Mention ${name}` : `Custom field ${key}`);
        frag.append(chip);
        last = m.index + token.length;
    }
    if (last < text.length) frag.append(doc.createTextNode(text.slice(last)));
    return frag;
}

/** Nodes → string. A <br> is a line break, except the one the browser keeps at the very end to show an empty last line. */
export function nodesToText(root: Node): string {
    let out = '';
    root.childNodes.forEach((n, i, all) => {
        if (n.nodeType === Node.TEXT_NODE) out += n.nodeValue ?? '';
        else if (n instanceof HTMLElement && n.dataset['token']) out += n.dataset['token'];
        else if (n.nodeName === 'BR') { if (!isLast(all, i)) out += '\n'; }
        else if (n.nodeName === 'DIV' || n.nodeName === 'P') out += (out && !out.endsWith('\n') ? '\n' : '') + nodesToText(n);
        else out += nodesToText(n);
    });
    return out;
}

/** Last child, ignoring the empty text nodes Chrome leaves behind (e.g. "<br>" + "" after deleting everything). */
function isLast(all: NodeListOf<ChildNode>, i: number): boolean {
    for (let j = i + 1; j < all.length; j++) if (all[j].nodeType !== Node.TEXT_NODE || all[j].nodeValue) return false;
    return true;
}

/** Fills the editor; a trailing <br> keeps a final empty line visible. */
export function renderText(el: HTMLElement, text: string, lookup: ChipLookup): void {
    el.replaceChildren(textToNodes(el.ownerDocument, text, lookup));
    if (text.endsWith('\n')) el.append(el.ownerDocument.createElement('br'));
}

/** The caret as an offset in the string (a chip counts as its whole token). */
export function caretOffset(el: HTMLElement): number {
    const sel = el.ownerDocument.getSelection();
    if (!sel?.rangeCount || !el.contains(sel.anchorNode)) return nodesToText(el).length;
    const r = el.ownerDocument.createRange();
    r.setStart(el, 0);
    r.setEnd(sel.anchorNode!, sel.anchorOffset);
    return nodesToText(r.cloneContents()).length;
}

/** Puts the caret at a string offset; an offset inside a chip's token lands after the chip. */
export function setCaret(el: HTMLElement, offset: number): void {
    const doc = el.ownerDocument;
    const r = doc.createRange();
    r.selectNodeContents(el);
    r.collapse(false);
    let acc = 0;
    for (const n of Array.from(el.childNodes)) {
        const len = n.nodeType === Node.TEXT_NODE ? (n.nodeValue ?? '').length
            : n.nodeName === 'BR' ? 1
            : n instanceof HTMLElement && n.dataset['token'] ? n.dataset['token'].length
            : nodesToText(n).length;
        if (offset <= acc + len) {
            if (n.nodeType === Node.TEXT_NODE) r.setStart(n, offset - acc); else r.setStartAfter(n);
            r.collapse(true);
            break;
        }
        acc += len;
    }
    const sel = doc.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(r);
}

/** Round-trip self-check; run `richTextSelfCheck()` from the browser console. */
export function richTextSelfCheck(): true {
    const lookup: ChipLookup = { isMention: n => n === 'Canva', isField: k => k === 'website' };
    const el = document.createElement('div');
    for (const t of ['', 'plain', '@[Canva]', '{{website}}@[Canva]', 'a\nb\n', '@[Canva] at start\n\nmiddle {{website}}\nend @[Canva]', '@[Unknown] {{nope}}']) {
        renderText(el, t, lookup);
        const back = nodesToText(el);
        if (back !== t) throw new Error(`rich-text round trip: ${JSON.stringify(t)} → ${JSON.stringify(back)}`);
    }
    el.replaceChildren(document.createElement('br'), document.createTextNode(''));
    if (nodesToText(el) !== '') throw new Error('rich-text: a lone <br> + empty text is an empty field');
    renderText(el, '@[Canva]{{website}} @[Unknown]', lookup);
    if (el.querySelectorAll('.post-chip').length !== 2) throw new Error('rich-text: known tokens only become chips');
    return true;
}
