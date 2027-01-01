/** The shape of a reader's own book once converted (epubEdition.ts). Types and constants only. */
import type { Chapter, ParagraphKind } from '../../types'

export const USER_EDITION_FORMAT = 'tinct-user-edition-v1'
/**
 * The conversion rules a new conversion uses (epubEdition.ts `rules`). Rules
 * that cut chapters or paragraphs differently get a new number here, used for
 * books converted from then on only: a book converted earlier keeps its
 * stored conversion, and when it must be converted again on a device it is
 * converted under the rules it was first converted with
 * (userBookStore.ts `conversionRules`), so its chapters, paragraphs and every
 * reading place stay exactly as they are. A fix that changes no chapter or
 * paragraph is applied in memory on read instead (chapterAuthors.ts
 * `healUserEdition`).
 *
 * 6 (2026-10-08): act, part and story titles kept, contents labels for bare
 * numbers, verse and poem titles, speakers, footnote backlinks and Wikisource
 * export pages left out.
 *
 * 7 (2026-10-09): a document that holds the printed contents and the book's text
 * together (a short book of poems in one document) is kept, not left out as a
 * contents page (epubEdition.ts contentsMatter).
 */
// 8 (28 Oct 2026): join wrapped continuations without flattening other verse lines.
// 9 (28 Oct 2026): rejoin source-corroborated printed word wraps in prose.
// 10 (30 Oct 2026): an Internet Archive scan's EPUB (hocr-to-epub, a page a document) is rebuilt from its pages:
// running heads, page numbers and accuracy banners out, pages run together, chapters as printed (archiveEpub.ts).
// 11 (31 Oct 2026): Archive EPUBs: a contents without numerals or under another heading, a play's acts, chapters where
// their own running head first stands, chapter numbers that only go up (archiveEpub.ts).
// 12 (4 Nov 2026): prose in one document without a contents (a pasted web article): a piece under 2,500 words is one
// chapter; only top-level headings start chapters, sub-sections ("i.", h3 under h2) stay inside; a section under 300
// words opens the chapter after it (epubEdition.ts splitAtHeadings).
// 13 (2 Dec 2026): a part or section title page (a heading and under 25 words, above the next contents entry or
// named Part, Book or Volume) is no chapter of its own: it stands above the next chapter's heading (`dividers`); a
// short dedication or epigraph before the first contents entry stands between the book's title and the first
// chapter's heading (`front`), no longer the first chapter's opening paragraph (epubEdition.ts piecesFromContents).
// 14 (16 Dec 2026): preformatted text (`<pre>`, a play or poem set in lines: Project Gutenberg's Doctor Faustus) keeps
// its lines and its blank-line paragraphs instead of running into one paragraph; a producer's note about the e-text
// ("Transcriber's Notes", "Original Comments on the preparation of the E-Text") is left out like Gutenberg's header;
// a table or list whose every row is one link within the book (a printed contents set in a page) is left out
// (epubEdition.ts producerNote, contentsLinks); four or more `<br/>` lines, under a third of them running on in lower
// case, stay verse lines (a capitalised word after a comma no longer runs a sonnet or a speech into prose). Every
// other word converts as under 13.
export const USER_EDITION_CONVERTER = 14
/** The rules every book converted before USER_EDITION_CONVERTER was converted with. */
export const LEGACY_EDITION_CONVERTER = 5
/** Every rule set a stored conversion may have been made with; each stays readable as it is. */
export const USER_EDITION_CONVERTERS: readonly number[] = [LEGACY_EDITION_CONVERTER, 6, 7, 8, 9, 10, 11, 12, 13, USER_EDITION_CONVERTER]
/**
 * Where an edition's text comes from: an EPUB's own text (the default, when
 * absent), a text PDF's text layer (public/lab/addbook/js/pdf-text.js, "Tinct
 * text"), or text recognised from a scanned PDF's page images (OCR, R2).
 */
export type UserEditionSource = 'epub' | 'pdf' | 'ocr'
/**
 * The rules a PDF's Tinct text is converted with (pdf-text.js
 * PDF_TEXT_CONVERTER). The same file converts to the same chapters, paragraphs
 * and words on every device; rules that change any of them get a new number,
 * and a place records the number it was read under, like an EPUB's.
 * 2 (16 Oct 2026): an indented abstract runs on as one paragraph, numbered
 * subheadings stand alone, figure labels and table cells leave the text. A
 * conversion under 1 is made again; a place read in it moves by its PDF page
 * (pdfEditions.ts readPdfTextPlace).
 * 3 (16 Oct 2026): formulas, figures and tables stand in the text as crops of
 * their page (`figures`, kept on this device like an EPUB's pictures).
 */
// 4 (28 Oct 2026): sloped OCR lines and wrapped headings are reconstructed before conversion.
// 5 (29 Oct 2026): a two-column page with a narrow gutter is read column by column, not line by line across.
// 6 (29 Oct 2026): paragraphs indented on their first line are not a hanging-indent list; a heading past a
// page's first 40 lines starts its chapter; a figure inside a paragraph's run follows the paragraph.
// 7 (30 Oct 2026): scanned books read as printed: OCR lines, running heads, chapters, drop caps (pdf-text.js).
// 8 (31 Oct 2026): scans: page numbers as OCR misreads them, a chapter's label line opens it, drop caps read from the page.
// 9: opening verse, ornaments and scanned initials. Existing v8 books retain their text anchors.
// 10 (27 Dec 2026): footnote numbers stay on their words as raised digits (they were lost, or glued on as plain figures);
// a line that stops on "and", "of" or a comma runs on before a capital. Books converted earlier keep their paragraphs.
// 11 (30 Dec 2026): in an English text, hyphens an earlier layout left inside lines are joined ("lit-erary", "some-thing")
// and its compounds kept ("lean-to"), with the book's own words and the reader's English hyphenation patterns
// (pdf-text.js staleHyphens, enBreaks); a contents of "Part One" and "Chapter 1" labels gives the chapters, its parts stand above their first
// chapter's heading (`dividers`) and the contents leaves the text; a dedication page before the first chapter is a
// section of its own, "Dedication", headed without a number. Books converted under 8 to 10 keep their stored conversion, and are converted again under their own
// rules (userBookStore.ts conversionRules), so their chapters, paragraphs, notes and places stay as they are.
// 12 (31 Dec 2026): a browser's line-end hyphen (U+2010, "pub‐" | "lic") and a word in capitals broken at a line's end
// ("SO-" | "TOMAYOR") are joined by the rule of 11, the book's compounds kept; a line set in synthetic italic is text, not
// left out as turned; a line repeated inside the page but not from page to page (a letter's heading, "To Mrs. Saville,
// England.") is text, not a running head (pdf-text.js joinDash, pdf-scan.js textRows `shear` and furniture `runs`). Books
// converted under 8 to 11 keep their stored conversion and are converted again under their own rules.
export const PDF_TEXT_CONVERTER = 12
/**
 * The format of a recognised (OCR) edition assembled in the account (§3 of the PDF editions plan).
 * 2 (15 Oct 2026): captions and algorithm boxes kept, a paper's numbered sections as chapters.
 * Editions assembled under 1 stay readable as they are.
 */
export const OCR_EDITION_FORMAT = 2
/** The rule sets each source's stored editions may have been made with. */
export const EDITION_CONVERTERS: Readonly<Record<UserEditionSource, readonly number[]>> = {
  epub: USER_EDITION_CONVERTERS,
  pdf: [8, 9, 10, 11, PDF_TEXT_CONVERTER],
  ocr: [1, OCR_EDITION_FORMAT],
}
/** The rules a new conversion from each source uses. */
export const CURRENT_CONVERTER: Readonly<Record<UserEditionSource, number>> = { epub: USER_EDITION_CONVERTER, pdf: PDF_TEXT_CONVERTER, ocr: OCR_EDITION_FORMAT }
/** An edition's source; an edition without one is an EPUB's. */
export const editionSource = (edition: { source?: unknown } | null | undefined): UserEditionSource =>
  edition?.source === 'pdf' || edition?.source === 'ocr' ? edition.source : 'epub'

/** The general paragraph kinds every edition may carry (types/index.ts). */
export type UserBookParagraphKind = ParagraphKind

/**
 * Rules 13: a part or section title page the chapter opens under ("Part Two" over a one-line motto): its title and
 * the lines set under it. Drawn above the chapter's heading, never one of its paragraphs.
 */
export interface ChapterDivider { title: string; lines?: string[] }
/** Rules 13: the book's dedication or epigraph, drawn between the book's title and its first chapter's heading. */
export interface ChapterFront { kind: 'dedication' | 'epigraph'; lines: string[] }

/** A chapter exactly as a built-in edition's chapter JSON has it: text, kinds, links, figures and its own writer. */
export type UserBookChapter = Pick<Chapter, 'number' | 'title' | 'paragraphs' | 'kinds' | 'links' | 'figures' | 'author'> & {
  /** Rules 13: the part or section title pages this chapter opens under, outermost first. */
  dividers?: ChapterDivider[]
  /** Rules 13, first chapter only: the dedication or epigraph before it. */
  front?: ChapterFront
  /** A PDF's Tinct text: the page (1-based) each paragraph starts on. */
  pages?: number[]
  /** A PDF's Tinct text: where a paragraph runs onto a later page, as [paragraph, word, page]. */
  pageBreaks?: Array<[number, number, number]>
  /** A PDF's Tinct text: the paragraph where the chapter's notes (collected from the pages' feet) begin. */
  notes?: number
}

export interface UserBookEdition {
  format: typeof USER_EDITION_FORMAT
  converter: number
  /** Where the text comes from (absent: an EPUB). */
  source?: UserEditionSource
  title: string
  /** The book's subtitle from its metadata, if it names one. */
  subtitle?: string
  author: string
  /** Writing by several authors (an essay collection, an anthology): see `EditionData.collection`. */
  collection?: true
  /**
   * Chapter bylines were read at conversion. An older conversion without it
   * is healed from its stored text (chapterAuthors.ts healChapterAuthors), never
   * converted again for them: converting again can change its chapters and so
   * move a reader's place.
   */
  bylines?: true
  /**
   * A play whose speeches open on their speaker ("NORA. Hide the Christmas
   * Tree…"): the reader sets each speaker as a label, as in Tinct's own plays.
   */
  speakers?: true
  /** The book's own language tag (`dc:language`), possibly empty. */
  language: string
  chapters: UserBookChapter[]
  /** Pictures left out of the text. */
  droppedImages: number
  /**
   * Recognised text only (`source: 'ocr'`): how many pages were recognised,
   * how many of them are set in two or more columns and how many carry
   * equations, which decide the edition it opens in (ocrEdition.ts ocrDefaultEdition).
   */
  ocrLayout?: { pages: number; columns: number; equations: number }
  /** Its scanning errors have been through the repair pass (ownTextRepair.ts OWN_TEXT_REPAIR_VERSION). */
  textRepair?: number
  /** A PDF's text made with layout labels (pdf-layout.js LAYOUT_VERSION; pdfLayoutLabels.ts): notes kept, furniture dropped, regions ordered. */
  layout?: number
}

/** The rule sets an edition from `source` may have been made with (absent: an EPUB). */
export function editionConverters(source: UserEditionSource | undefined): readonly number[] {
  return EDITION_CONVERTERS[source ?? 'epub']
}

/**
 * A stored edition this code reads as it is: of a known source and a rule set
 * that source knows. `source`, when given, is the source the book needs (an
 * EPUB's record never opens a PDF's text, nor the other way round; a PDF may
 * open its recognised text).
 */
export function usableUserEdition(value: unknown, source?: UserEditionSource): value is UserBookEdition {
  const edition = value as UserBookEdition | null
  if (!edition || edition.format !== USER_EDITION_FORMAT) return false
  if (edition.source !== undefined && edition.source !== 'epub' && edition.source !== 'pdf' && edition.source !== 'ocr') return false
  const from = editionSource(edition)
  if (source && from !== source && !(source === 'pdf' && from === 'ocr')) return false
  return editionConverters(from).includes(edition.converter) && Array.isArray(edition.chapters) && edition.chapters.length > 0
}
