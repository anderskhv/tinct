/**
 * The super-menu's row set and the surface every V2 panel is drawn on.
 *
 * Row order and the absence of a Play row are locked on the reader-chrome
 * canvas: the menu is the other way into the things the top bar does not hold,
 * and Play already sits in the top bar. No section headers, no sub-labels.
 */

import type { LanguageCode } from '../i18n/languages'
import { readerText, type ReaderCopyKey } from '../i18n/readerCopy'

export type LabSuperMenuId = 'librarian' | 'conversation' | 'chat' | 'talk' | 'summarize' | 'catchup' | 'snip' | 'print' | 'notebook' | 'language' | 'text' | 'editions' | 'audio' | 'ai' | 'angle' | 'library' | 'account'
/** Explain a figure (`snip`) is added by the Original PDF reader itself (PdfOriginalReaderShell), never by labSuperMenuRows. */

export interface LabSuperMenuRow {
  id: LabSuperMenuId
  label: string
  /** A chevron says the row opens a layer rather than doing something. */
  chevron?: boolean
  /** A quiet state after the label (Reading angle: "Not set", or the book's angle). */
  detail?: string
  /** The rule that separates what is in this book from what is around it. */
  ruleBefore?: boolean
  /**
   * Chat · Talk share one row, with a clearly labelled button for each mode.
   */
  modes?: Array<'chat' | 'talk'>
}

/**
 * The settings groups, one model for every surface (Anders, 22 Oct 2026): the book reader's t menu and sheet
 * (LabSuperMenu.tsx, LabV2Sheet.tsx: `id`, and the sheet layer it opens) and the margin reader's
 * (public/lab/addbook/js/reader.js MENU_LABEL: `frame`). labSuperMenu.test.ts holds reader.js to these names.
 * - Appearance: font, size, alignment, spacing, margins, theme and eligible desktop layouts
 *   (Margin, Two-page, Compare). The desktop margin reader has its own top-bar Aa button.
 * - Book settings: main and compare version, a play's layout, or a PDF's Original pages
 *   (whichever source choices apply to the book).
 * - Audio settings: voice, speed, audiobook version.
 */
export const LAB_SETTINGS_GROUPS = [
  { id: 'text', frame: 'aa', layer: 'reading', label: 'Appearance' },
  { id: 'editions', frame: 'book', layer: 'editions', label: 'Book settings' },
  { id: 'audio', frame: 'audio', layer: 'audio', label: 'Audio settings' },
] as const satisfies ReadonlyArray<{ id: LabSuperMenuId; frame: string; layer: string; label: string }>

/** The reader's highlights, notes and cards: the desktop margin reader's top-bar button, the phone's t menu row. */
export const LAB_NOTEBOOK_LABEL = 'Notebook'

/**
 * AI settings (Anders, 11 Nov 2026): a row at the same level as the three groups, after Audio settings. It opens its
 * own dialog (openAiSettingsLayer.tsx), not a V2 sheet, so it is not one of LAB_SETTINGS_GROUPS' sheet layers.
 * The margin reader's t menu (reader.js MENU_LABEL.ai) carries the same name.
 */
export const LAB_AI_SETTINGS_LABEL = 'AI settings'

/**
 * The book's reading angle (Anders, 16 Nov 2026): offered once the reader has started, so it moved from the start
 * actions to the t menu, after AI settings. It opens AI settings' This book with the caret in the angle (the existing
 * flow) and says whether this book has one.
 */
export const LAB_READING_ANGLE_LABEL = 'Reading angle'
export function readingAngleRow(angle: string, lang: LanguageCode = 'en'): LabSuperMenuRow {
  return { id: 'angle', label: readerText(lang, 'menu.readingAngle'), chevron: true, detail: angle.trim() ? angle.trim() : readerText(lang, 'menu.notSet') }
}

/**
 * Sprog (Danish step 1, Anders 1 Dec 2026): the language of Tinct's answers, for readers who read in a language
 * besides English (labLanguageNotice.ts decides who). Its own row with a rule before it, ahead of the settings groups,
 * as on the approved mockup. In the menu's own language, as every row (Anders, 28 Dec 2026). The row names only
 * "Language" (Anders, 29 Dec 2026: "Follow the book" wrapped onto two lines on a phone); the current choice is shown
 * in its own menu (LabV2Sheet's language layer, NrSettings).
 */
export const LAB_LANGUAGE_LABEL = 'Language'
export function languageRow(lang: LanguageCode = 'en'): LabSuperMenuRow {
  return { id: 'language', label: labSuperMenuLabel('language', lang), chevron: true, ruleBefore: true }
}

/**
 * Each row's name in the copy table (Danish step 2, i18n/readerCopy.ts). The English column holds the names above
 * (LAB_SETTINGS_GROUPS, LAB_NOTEBOOK_LABEL, LAB_AI_SETTINGS_LABEL), which reader.js keeps in step with.
 */
const ROW_COPY: Partial<Record<LabSuperMenuId, ReaderCopyKey>> = {
  chat: 'menu.chat', talk: 'menu.talk', summarize: 'menu.summarize', catchup: 'menu.catchUp', notebook: 'menu.notebook',
  text: 'menu.appearance', editions: 'menu.bookSettings', audio: 'menu.audioSettings', ai: 'menu.aiSettings',
  angle: 'menu.readingAngle', library: 'menu.library', account: 'menu.profile', snip: 'menu.explainFigure', print: 'menu.print', language: 'menu.language',
}
/** A menu row's name in the reader's interface language. */
export function labSuperMenuLabel(id: LabSuperMenuId, lang: LanguageCode = 'en'): string {
  const key = ROW_COPY[id]
  return key ? readerText(lang, key) : ''
}

function settingsRows(lang: LanguageCode): LabSuperMenuRow[] {
  return [
    ...LAB_SETTINGS_GROUPS.map((group, index) => ({ id: group.id, label: labSuperMenuLabel(group.id, lang), chevron: true, ...(index === 0 ? { ruleBefore: true } : {}) })),
    { id: 'ai', label: labSuperMenuLabel('ai', lang), chevron: true },
    { id: 'print', label: labSuperMenuLabel('print', lang) },
  ]
}

/**
 * The phone's t menu (iPhone feedback, 20 Oct 2026; the settings groups of 22 Oct): Chat · Talk on one row;
 * Summarize, Catch me up and Notebook (the Contents' highlights and notes); Aa, Book settings and Audio settings;
 * then Library and Profile. The phone has no top-bar Aa or Notebook, so everything is here.
 */
function phoneRows(privateBook: boolean, lang: LanguageCode): LabSuperMenuRow[] {
  return [
    { id: 'conversation', label: '', modes: ['chat', 'talk'] },
    { id: 'catchup', label: labSuperMenuLabel('catchup', lang) },
    { id: 'notebook', label: labSuperMenuLabel('notebook', lang) },
    ...settingsRows(lang),
    { id: 'library', label: privateBook ? readerText(lang, 'menu.yourBooks') : labSuperMenuLabel('library', lang), ruleBefore: true },
    { id: 'account', label: labSuperMenuLabel('account', lang), chevron: true },
  ]
}

/**
 * Chapter actions (Catch me up, approved 2026-09-30, sits right under
 * Summarize), the settings groups, then library (phone only) and account.
 */
export function labSuperMenuRows({ phone = false, privateBook = false, ownPdf = false, sharedReader = false, summarize = false, print = true, readingAngle, language, lang = 'en' }: {
  phone?: boolean; privateBook?: boolean; ownPdf?: boolean
  /** The reader's interface language (i18n/useReaderCopy.ts): the rows' names. English by default. */
  lang?: LanguageCode
  /** The reader reads a language besides English: adds the Sprog row before the settings groups. Absent: no row. */
  language?: boolean
  /** The open book's reading angle ('' for none): adds the Reading angle row after AI settings. Absent: no row. */
  readingAngle?: string
  /**
   * Summarize the whole document: the Original PDF pages reader keeps it (Christian's whole-PDF summary). The book
   * reader has none (Anders, 10 Nov 2026): its start and chapter pills hold Summary, and Catch me up is "up to here".
   */
  summarize?: boolean
  /** Print's row: a computer's only (labDesktopLayout.printsFromMenu); a phone and an iPad have it in the Notebook. */
  print?: boolean
  /** Shared source identity; Notebook uses its dedicated desktop button. */
  sharedReader?: boolean
} = {}): LabSuperMenuRow[] {
  const all: LabSuperMenuRow[] = phone ? phoneRows(privateBook, lang) : [
    // Match the phone: two explicit actions, with their existing destinations.
    { id: 'conversation', label: '', modes: ['chat', 'talk'] },
    { id: 'catchup', label: labSuperMenuLabel('catchup', lang) },
    ...settingsRows(lang),
    // Desktop has the back arrow at the top left instead of a Library row (2026-10-01).
    { id: 'account', label: labSuperMenuLabel('account', lang), chevron: true, ruleBefore: true },
  ]
  const withSummary = summarize ? all.flatMap(row => row.id === 'conversation' ? [row, { id: 'summarize' as const, label: labSuperMenuLabel('summarize', lang) }] : [row]) : all
  const withAngle = readingAngle !== undefined ? withSummary.flatMap(row => row.id === 'ai' ? [row, readingAngleRow(readingAngle, lang)] : [row]) : withSummary
  const withLanguage = language ? withAngle.flatMap(row => row.id === 'text' ? [languageRow(lang), row] : [row]) : withAngle
  const rows = print ? withLanguage : withLanguage.filter(row => row.id !== 'print')
  // A reader's own book (userBook/): Chat, Talk and Catch me up as for any
  // book (2026-10-08; its recap is built from this device's text, one chapter
  // at a time). Book settings appears only for separate source choices (PDF
  // Original pages or EPUB Margin source); desktop layout choices stay in Aa
  // even when a book has only one source. Its Audio settings stay.
  return privateBook ? rows.filter(row => !USER_BOOK_HIDDEN_ROWS.has(row.id) || (ownPdf && row.id === 'editions')) : rows
}

const USER_BOOK_HIDDEN_ROWS = new Set<LabSuperMenuId>(['editions'])

/**
 * The surface. Genuinely see-through: a fill of the paper colour over a blur
 * that lives in the panel, never on the page. The page behind gets only a
 * light dim. The fill keeps labels readable even without blur — the transport
 * and the compare card use the same values.
 */
export const LAB_PANEL_BLUR_PX = 16
/** Fill of the paper colour, on the light palette. */
export const LAB_PANEL_FILL_PAPER = 0.86
/** Night needs more fill for the labels to hold at the same legibility. */
export const LAB_PANEL_FILL_NIGHT = 0.88
/** The top of the panel is denser, so the first row's label never sits on the thinnest part. */
export const LAB_PANEL_TOP_BOOST = 0.06
/** The dim over the page. Light enough that the page is still a page. */
export const LAB_PAGE_DIM_PAPER = 0.08
export const LAB_PAGE_DIM_NIGHT = 0.14

/** Matter: a 40 px icon gutter, 18 px monoline icons, 16 px labels, 44 px rows. */
export const LAB_MENU_GUTTER_PX = 40
export const LAB_MENU_ICON_PX = 18
export const LAB_MENU_LABEL_PX = 16
export const LAB_MENU_ROW_PX = 44
