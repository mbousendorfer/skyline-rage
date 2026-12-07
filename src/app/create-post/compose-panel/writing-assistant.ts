/**
 * Simulated Writing Assistant for the expanded editor: deterministic text transforms, no AI call.
 * Shorten is real (it trims until the text fits the tightest network); the rest are canned rewrites.
 * ponytail: canned rewrites, swap for the real Writing Assistant API when the prototype needs live output.
 */

export type AssistAction = 'shorten' | 'expand' | 'rephrase' | 'translate' | 'promotional' | 'engaging' | 'catchy' | 'funny';

export interface AssistOption { action: AssistAction; label: string; symbol?: string; emoji?: string }

/** Prod's Writing Assistant options, in prod's order (screenshot), minus "Show more". */
export const EDIT_OPTIONS: AssistOption[] = [
    { action: 'shorten', label: 'Shorten', symbol: 'shorten' },
    { action: 'expand', label: 'Expand', symbol: 'view-list' },
    { action: 'rephrase', label: 'Rephrase', symbol: 'refresh' },
];
export const TONE_OPTIONS: AssistOption[] = [
    { action: 'promotional', label: 'Promotional', emoji: '📣' },
    { action: 'engaging', label: 'Engaging', emoji: '💬' },
    { action: 'catchy', label: 'Catchy', emoji: '🧲' },
    { action: 'funny', label: 'Funny', emoji: '😂' },
];
export const LANGUAGES = ['French', 'Spanish', 'German'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Splits off a trailing hashtag block ("… below! #a #b" or a last line of hashtags) so rewrites keep it last. */
function splitTags(text: string): { body: string; tags: string } {
    const m = /((?:\s*#[\p{L}\p{N}_]+)+)\s*$/u.exec(text);
    if (!m) return { body: text.trimEnd(), tags: '' };
    return { body: text.slice(0, m.index).trimEnd(), tags: m[1].trim() };
}
const join = (body: string, tags: string) => (tags ? `${body} ${tags}` : body);
const sentences = (p: string) => p.match(/[^.!?]+[.!?]*\s*/g)?.map(s => s.trim()).filter(Boolean) ?? [p];

/** Keeps each paragraph's first sentence and three hashtags, then drops paragraphs (then words) until `fits`. */
export function shorten(text: string, fits: (t: string) => boolean): string {
    const { body, tags } = splitTags(text);
    const keepTags = tags.split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
    let paras = body.split(/\n\s*\n/).map(p => sentences(p)[0]).filter(Boolean);
    let out = join(paras.join('\n\n'), keepTags);
    while (!fits(out) && paras.length > 1) {
        paras = paras.slice(0, -1);
        out = join(paras.join('\n\n'), keepTags);
    }
    while (!fits(out) && paras[0].includes(' ')) {
        paras = [paras[0].replace(/\s+\S+$/, '').replace(/[,;:]$/, '') + '…'];
        out = join(paras[0].replace(/…+$/, '…'), keepTags);
    }
    return out;
}

const REPHRASE: [RegExp, string][] = [
    [/\bone of the best\b/gi, 'among the top'], [/\bQuite nice\b/g, 'Pretty impressive'], [/\brevolutionized\b/g, 'transformed'],
    [/\bbeautifully\b/g, 'effortlessly'], [/\bnot as efficient as\b/g, 'less productive than'], [/\btotally free\b/g, 'completely free'],
    [/\bgreat\b/g, 'excellent'], [/\bHave you made the switch yet\?/g, 'Already switched?'], [/\bmaking it\b/g, 'turning it into'],
];

const SAMPLE_TRANSLATIONS: Record<Language, string> = {
    French: 'Vous utilisez Figma ? C’est l’un des meilleurs outils pour concevoir des écrans. Collaboration en temps réel, composants, auto-layout : Figma est devenu la référence du design produit.\n\nEt vous, vous avez fait le switch ? Dites-le-nous en commentaire 👇',
    Spanish: '¿Usas Figma? Es una de las mejores herramientas para diseñar pantallas. Colaboración en tiempo real, componentes y auto-layout: Figma se ha convertido en el estándar del diseño de producto.\n\n¿Ya te cambiaste? ¡Cuéntanos en los comentarios! 👇',
    German: 'Nutzt du Figma? Es ist eines der besten Tools für Screen-Design. Echtzeit-Zusammenarbeit, Komponenten und Auto-Layout: Figma ist zum Standard im Produktdesign geworden.\n\nSchon umgestiegen? Schreib es in die Kommentare 👇',
};

/** The simulated suggestion for one option. `fits` = the text fits every selected network. */
export function assist(action: AssistAction, text: string, fits: (t: string) => boolean, language: Language = 'French'): string {
    const { body, tags } = splitTags(text);
    switch (action) {
        case 'shorten': return shorten(text, fits);
        case 'expand': return join(`${body}\n\nWhat changed for us: fewer handoffs, faster reviews, and one shared source of truth for the whole team.`, tags);
        case 'rephrase': {
            const out = REPHRASE.reduce((t, [re, s]) => t.replace(re, s), body);
            return join(out !== body ? out : sentences(body).reverse().join(' '), tags);
        }
        // Sample text, not a translation of the post: the prototype has no translation service.
        case 'translate': return join(SAMPLE_TRANSLATIONS[language], tags);
        case 'promotional': return join(`🚀 ${body}\n\nStart your free trial today: link in bio.`, tags);
        case 'engaging': return join(`${body}\n\nWhat's your take? Tell us in the comments 👇`, tags);
        case 'catchy': return join(`Stop scrolling 👀 ${body}`, tags);
        case 'funny': return join(`Confession: we moved the same rectangle 47 times today 😅\n\n${body}`, tags);
    }
}

/** Dev self-check: `writingAssistantSelfCheck()` in the console. */
export function writingAssistantSelfCheck(): true {
    const post = 'One. Two two.\n\nThree three three. Four.\n\nFive five! #a #b #c #d';
    const s = shorten(post, t => t.length <= 40);
    console.assert(s.length <= 40 && s.endsWith('#a #b #c'), 'shorten fits and keeps 3 tags', s);
    console.assert(shorten('word '.repeat(40) + '#x', t => t.length <= 30).length <= 30, 'shorten trims words');
    console.assert(assist('engaging', post, () => true).endsWith('#a #b #c #d'), 'tags stay last');
    return true;
}
