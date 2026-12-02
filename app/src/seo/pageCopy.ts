/**
 * The interface words of the public reading pages (book, chapter and scene pages: scenePages.tsx, chapterPages.tsx,
 * danishPages.ts), in English and in Danish side by side. Book text, titles and authors are not here: they come from
 * the registry, the edition files and danishTitles.ts.
 *
 * The Danish table (Anders, 1 Dec 2026: "google and bing need access to danish books too … that includes danish
 * interface") reuses the words Tinct already shows in Danish where there are some (/nudansk, modernEnglishPage.ts;
 * the reader's free mode, freeMode/*), in the same plain register. Every other Danish string is listed in the PR
 * that added it. No claim is new: the Danish edition note is /nudansk's own note, sentence for sentence.
 */

export type PageLocale = 'en' | 'da'

export interface ReadingPageCopy {
  lang: PageLocale
  /** og:locale. */
  ogLocale: string
  /** The header's back link (to the library, or to /nudansk). */
  back: { label: string; title: string }
  /** "Table of contents, {chapter}" (the header's chapter link). */
  contentsAria: (chapter: string) => string
  notebook: string
  appearance: string
  /** The t button's name (LabSuperButton's `label`). */
  menu: string
  send: string
  /** The text switch: its name, the desktop's three choices and the phone's two. */
  viewAria: string
  viewDesk: { original: string; modern: string; both: string }
  viewPhone: { modern: string; original: string }
  /** The column heads in Both. */
  modernHead: string
  /** "Chapter 26 of 38": the word between. */
  of: string
  continueReading: string
  placeSaved: string
  recap: string
  quiz: string
  contents: string
  margin: string
  /** The margin's first hint: what a selection in the text offers (the page script's selection bar). */
  hint: string
  primerFor: (unit: string) => string
  /** Per kind of page: the end's name, the turns' name, the list's heading, "All 38 chapters", the ask field. */
  chapter: UnitCopy
  scene: UnitCopy
  footerAria: string
  footerLinks: ReadonlyArray<readonly [string, string]>
  /** The card at a chapter's or scene's end for signed-out visitors (pageEndBar.ts). */
  endBar: EndBarCopy
}

export interface EndBarCopy {
  title: string
  /** What a selection and the reader offer. */
  body: string
  /** The account, second. */
  account: string
  /** The link into the reader at this chapter's end. */
  reader: string
  signUp: string
  close: string
}

export interface UnitCopy {
  endAria: string
  turnsAria: string
  listHeading: string
  /** The book head's link to the list ("All 38 chapters"; "All chapters" for one). */
  all: (count: number) => string
  ask: string
  orAsk: string
}

export const EN_PAGE_COPY: ReadingPageCopy = {
  lang: 'en',
  ogLocale: 'en_US',
  back: { label: 'Back to library', title: 'Library' },
  contentsAria: chapter => `Table of contents, ${chapter}`,
  notebook: 'Notebook',
  appearance: 'Reading appearance',
  menu: 'Menu',
  send: 'Send',
  viewAria: 'Text shown',
  viewDesk: { original: 'Original', modern: 'Modern', both: 'Both' },
  viewPhone: { modern: 'Modern English', original: 'Original' },
  modernHead: 'Modern English',
  of: 'of',
  continueReading: 'Continue reading',
  placeSaved: 'Your place is saved on this device. No account needed.',
  recap: 'Recap',
  quiz: 'Quiz me',
  contents: 'Contents',
  margin: 'Margin',
  hint: 'Highlight any passage to have it explained, simplified, or to ask about it.',
  primerFor: unit => `Primer for ${unit}`,
  chapter: {
    endAria: 'End of the chapter', turnsAria: 'Chapters', listHeading: 'Chapters',
    all: count => count === 1 ? 'All chapters' : `All ${count} chapters`,
    ask: 'Ask about this chapter', orAsk: 'Or ask about this chapter',
  },
  scene: {
    endAria: 'End of the scene', turnsAria: 'Scenes', listHeading: 'Scenes',
    all: count => `All ${count} scenes`,
    ask: 'Ask about this scene', orAsk: 'Or ask about this scene',
  },
  footerAria: 'Tinct',
  footerLinks: [
    ['/about', 'About'], ['/read/', 'Library'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/credits', 'Credits'],
    ['/copyright', 'Copyright'], ['mailto:contact@tinct.app', 'contact@tinct.app'],
  ],
  endBar: {
    title: 'Ask about any line',
    body: 'Highlight a passage and Tinct explains it, simplifies it or answers your question. It can read the text aloud too.',
    account: 'Free to try. With a free account, your place is kept on every device.',
    reader: 'Keep reading in the reader',
    signUp: 'Create a free account',
    close: 'Close',
  },
}

/**
 * The Danish words. Reused: "Nudansk" and "Original" (the reader's free-mode switch), "Klassikere på nudansk",
 * "Om Tinct", "Privatliv", "Vilkår", "Kilder" (/nudansk), "Menu" and "Send" (the same words in Danish).
 */
export const DA_PAGE_COPY: ReadingPageCopy = {
  lang: 'da',
  ogLocale: 'da_DK',
  back: { label: 'Tilbage til Klassikere på nudansk', title: 'Klassikere på nudansk' },
  contentsAria: chapter => `Indhold, ${chapter}`,
  notebook: 'Notesbog',
  appearance: 'Udseende',
  menu: 'Menu',
  send: 'Send',
  viewAria: 'Vist tekst',
  viewDesk: { original: 'Original', modern: 'Nudansk', both: 'Begge' },
  viewPhone: { modern: 'Nudansk', original: 'Original' },
  modernHead: 'Nudansk',
  of: 'af',
  continueReading: 'Læs videre',
  placeSaved: 'Dit sted er gemt på denne enhed. Du behøver ingen konto.',
  recap: 'Resumé',
  quiz: 'Quiz mig',
  contents: 'Indhold',
  margin: 'Margen',
  hint: 'Markér et stykke tekst for at få det forklaret eller forenklet, eller for at spørge om det.',
  primerFor: unit => `Introduktion til ${unit.charAt(0).toLowerCase()}${unit.slice(1)}`,
  chapter: {
    endAria: 'Kapitlets slutning', turnsAria: 'Kapitler', listHeading: 'Kapitler',
    all: count => count === 1 ? 'Alle kapitler' : `Alle ${count} kapitler`,
    ask: 'Spørg om dette kapitel', orAsk: 'Eller spørg om dette kapitel',
  },
  scene: {
    endAria: 'Scenens slutning', turnsAria: 'Scener', listHeading: 'Scener',
    all: count => `Alle ${count} scener`,
    ask: 'Spørg om denne scene', orAsk: 'Eller spørg om denne scene',
  },
  footerAria: 'Tinct',
  footerLinks: [
    ['/nudansk', 'Klassikere på nudansk'], ['/about', 'Om Tinct'], ['/privacy', 'Privatliv'], ['/terms', 'Vilkår'],
    ['/credits', 'Kilder'], ['mailto:contact@tinct.app', 'contact@tinct.app'],
  ],
  endBar: {
    title: 'Spørg om enhver linje',
    body: 'Markér et stykke tekst, så forklarer Tinct det, forenkler det eller svarer på dit spørgsmål. Tinct kan også læse teksten højt.',
    account: 'Gratis at prøve. Med en gratis konto er dit sted gemt på alle dine enheder.',
    reader: 'Læs videre i læseren',
    signUp: 'Opret en gratis konto',
    close: 'Luk',
  },
}

/**
 * The Danish pages' own words beyond the shared template: the book head, the edition note, titles and descriptions,
 * the breadcrumb.
 */
export const DA_WORDS = {
  /** The breadcrumb's first step and the back link: /nudansk. */
  hub: 'Klassikere på nudansk',
  /** The edition note's lead (the English pages: "How this edition was made."). */
  noteLead: 'Sådan er udgaven lavet.',
  /** /nudansk's own note, sentence for sentence (modernEnglishPage.ts COPY.da.note and sub). */
  note: 'Lavet med AI ud fra Tincts moderne engelske udgave. En vej ind, ikke en videnskabelig oversættelse.',
  noteOriginal: 'Originalen er altid ét tryk væk.',
  /** "på nudansk, gratis at læse, med originalen ét tryk væk": /nudansk's own description, for one book. */
  free: 'på nudansk, gratis at læse',
  withOriginal: 'med originalen ét tryk væk',
  /** "Kapitel 3 af 41" in a short title. */
  chapterShort: 'kap.',
} as const

/**
 * The languages of the originals beside the Danish text, by edition-key suffix (original-en, original-da …), in
 * Danish: the text switch's name for the other text ("Nudansk | Engelsk").
 */
const DANISH_LANGUAGE_NAMES: Readonly<Record<string, string>> = {
  en: 'Engelsk', da: 'Dansk', de: 'Tysk', fr: 'Fransk', it: 'Italiensk', ru: 'Russisk', el: 'Græsk', grc: 'Græsk',
  la: 'Latin', es: 'Spansk', no: 'Norsk', sv: 'Svensk',
}
/** The switch's name for an original in `lang` (an edition-key suffix), or "Original" for a language not listed. */
export function danishLanguageName(lang: string): string {
  return DANISH_LANGUAGE_NAMES[lang] ?? DA_PAGE_COPY.viewPhone.original
}

/** "Tinct's" words a Danish page must never show: every English interface string of the template (the leak check). */
export function englishInterfaceStrings(): string[] {
  const copy = EN_PAGE_COPY
  const fromUnits = (unit: UnitCopy) => [unit.endAria, unit.turnsAria, unit.listHeading, unit.all(0).replace('0', '#'), unit.ask, unit.orAsk]
  return [
    copy.back.label, copy.contentsAria(''), copy.notebook, copy.appearance, copy.viewAria,
    copy.viewDesk.modern, copy.viewDesk.both, copy.viewPhone.modern, copy.continueReading, copy.placeSaved,
    copy.recap, copy.quiz, copy.contents, copy.margin, copy.hint, copy.primerFor(''), 'Shelves:',
    copy.endBar.title, copy.endBar.body, copy.endBar.account, copy.endBar.reader,
    copy.endBar.signUp,
    ...fromUnits(copy.chapter), ...fromUnits(copy.scene),
    ...copy.footerLinks.filter(([href]) => !href.startsWith('mailto:')).map(([, label]) => label),
    'How this edition was made', 'in modern English', 'Read the full text', 'No sign-up', 'Selection', 'Explain', 'Simplify',
    'Continue at',
  ].map(text => text.trim().replace(/[:,]$/, '')).filter(Boolean)
}

/**
 * The English interface strings a built Danish page shows (the leak check): the page with its book text left out
 * (the modern and original paragraphs, the original column, the structured data), searched for every English
 * interface string as a whole word. Empty when the page is all Danish.
 */
export function englishLeaksIn(html: string): string[] {
  const ui = html
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<p id="(?:lab|orig)-p-\d+"[\s\S]*?<\/p>/g, '')
    .replace(/<p class="lab-hearing-line[^"]*"[^>]*><\/p>/g, '')
    .replace(/<div class="chapter-col chapter-col-original"[\s\S]*?<\/div>/g, '')
    .replace(/<svg\b[\s\S]*?<\/svg>/g, '')
    // Chapter titles are book text too ("Much Ado About Nothing — Meget postyr for ingenting"): the list, the name
    // under the heading, and the title the header's chapter link and the page root carry.
    .replace(/<li><a href="[^"]*" data-scene-keep>[^<]*<\/a><\/li>/g, '')
    .replace(/<p class="chapter-name">[^<]*<\/p>/g, '')
    .replace(/ data-scene-title="[^"]*"/g, '')
    .replace(/(<a class="lab-header-chapter"[^>]*aria-label="[^",]*),[^"]*"/g, '$1"')
  const word = (text: string) => new RegExp(`(?<![\\p{L}])${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('#', '\\d+')}(?![\\p{L}])`, 'u')
  return englishInterfaceStrings().filter(text => word(text).test(ui))
}
