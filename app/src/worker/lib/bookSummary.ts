/**
 * The whole-book Summary (Anders, 18 Dec 2026: "generate by book and store"; "Shouldn't summary be for total book
 * and not per chapter? And pre generated?"). One summary per book, edition and answer language: `end` on
 * /api/lab-chapter-notes with `scope: "whole"` (the whole edition, from the book's title page) or `book:<name>` (one
 * book of the Bible, from its own title page). Written by the model the first time any reader asks, kept in the edge
 * cache and the shared store, and served to every reader after; a hand-written one shipped as a file answers before
 * all of them (premadeSummaries.ts `bookSummary`).
 *
 * What the model reads is capped at BOOK_SUMMARY_MAX_INPUT_CHARS whatever the book's length, so a book costs a few
 * cents once (the worked figures are in src/worker.labBookSummary.test.ts and DECISIONS.md, 18 Dec 2026). In order:
 *   1. the book's hand-written introduction, where the library has one (`/lab/library_2/primer-data/<id>.en.json`):
 *      its opening, its parts and its people. Spoiler-free by design, so it orients but never supplies the ending;
 *   2. the table of contents, every chapter title in order;
 *   3. the Catch me up entries already written and stored for the book's parts (one read of the book's file in the
 *      shared store): short, text-grounded notes on stretches of the middle, free to reuse;
 *   4. the text: all of it when it fits, else passages spread evenly from the opening to the close, the opening and
 *      the close longer than the rest (a summary must reach the ending).
 *
 * Changing the prompt, the caps or the order above means bumping BOOK_SUMMARY_PROMPT_VERSION (chapterNotes.ts).
 */
import { clipBeatText, type ChapterNotesBeat } from '../../chapterNotes'
import { replyLanguageLine, type ReplyLanguage } from '../../companion/replyLanguage'
import type { ChapterEntry, ChapterText } from './bookRetrieval'
import type { CollectionBook } from './bookNotes'

/** Everything the model is given for one summary, at most (the user message; the system prompt is ~2 500 more). */
export const BOOK_SUMMARY_MAX_INPUT_CHARS = 48_000
/** Of that, at most: the hand-written introduction, the table of contents, the notes already written. */
export const BOOK_SUMMARY_INTRO_CHARS = 4_000
export const BOOK_SUMMARY_CONTENTS_CHARS = 4_000
export const BOOK_SUMMARY_NOTES_CHARS = 10_000
/** A cut text's passages: about this long each, between this few and this many. */
export const BOOK_SUMMARY_PASSAGE_CHARS = 2_400
export const BOOK_SUMMARY_MIN_PASSAGES = 4
export const BOOK_SUMMARY_MAX_PASSAGES = 20
/** The opening and the close are this many times a middle passage's length. */
export const BOOK_SUMMARY_OPENING_WEIGHT = 1.5
export const BOOK_SUMMARY_CLOSE_WEIGHT = 2
/** 220 words of JSON run to about 400 tokens; the rest is room for the model's own thinking at low effort. */
export const BOOK_SUMMARY_MAX_TOKENS = 1_200
/** Paragraphs kept (a card holds at most four beats), and the fewest words that count as a summary. */
export const BOOK_SUMMARY_MAX_PARAGRAPHS = 4
export const BOOK_SUMMARY_MIN_WORDS = 40

/**
 * The prompt. Anders's voice rules (CLAUDE.md, Book Onboarding v2): declarative, about the book, no aphorisms, no
 * first-person plural, no parallelism rhythms. It tells the whole plot, ending included: the spoiler-free
 * introduction is the Primer.
 */
export const BOOK_SUMMARY_SYSTEM = [
  'You write the summary of one whole book, which a reader opens from the book\'s title page. It is the whole book in one piece: what the book is, and what it tells or argues, in order, from its start to its end.',
  'Write 150 to 220 words as two or three paragraphs of plain prose, each at most 80 words. The first paragraph opens by saying what kind of work this is and what it is about, and then begins. The last paragraph reaches the book\'s end.',
  'For a story (a novel, a play, a narrative poem, a narrative history) tell the whole plot in order, including how it ends. This is a summary, not an introduction: nothing is held back to protect a surprise.',
  'For an argument (philosophy, an essay, a treatise, a sermon, a letter) give its thesis and then the main steps by which it gets there, in the book\'s own order.',
  'For a collection (stories, essays, poems, sayings, psalms, laws) say what it gathers and how it is arranged, then name the few pieces or groups that carry most of it. Only for a collection may a paragraph run as a short series of items.',
  'No headings. No chapter or part ranges used as structure, such as "Chapters 1–16". No lists, except as allowed for a collection. No labels such as "Beginning" or "Ending". Name a chapter or part only where a sentence needs it.',
  'Write from the material you are given: the introduction, the table of contents, the notes already written on parts of the book, and the text. For a long book the text is a set of passages spread evenly from its opening to its close, not the whole.',
  'Where a stretch of a widely known work is not in the material, you may rely on what is generally known of its course. State nothing you are not certain of, and pass over a stretch rather than guess at it. Invent no event, name, number, motive or symbolism.',
  'The introduction was written to keep the book\'s surprises; the summary does not keep them. Do not copy the introduction\'s sentences.',
  'Write declaratively, in the present tense, about the book. No praise, no selling, no advice, no morals or aphorisms, no "we" or "us", no rhetorical questions, no balanced flourishes such as "not X but Y", no runs of three parallel phrases.',
  'Never use the verbs list, record, document, establish, detail, reveal, explore or examine to describe the text; say what happens or what is claimed.',
  'Answer with JSON only, no prose around it: {"paragraphs":["…","…"]}.',
].join('\n')

/** The prompt, then the reply-language line when the summary is not English on an English edition. */
export function bookSummarySystem(reply?: ReplyLanguage): string {
  const language = replyLanguageLine(reply)
  return language ? `${BOOK_SUMMARY_SYSTEM}\n${language}` : BOOK_SUMMARY_SYSTEM
}

/** The whole edition as one unit, in the shape a collection's book has (bookNotes.ts). */
export function wholeBookUnit(index: { chapters: ChapterEntry[] }, title: string): CollectionBook | null {
  const chapters = index.chapters.map(chapter => chapter.number)
  return chapters.length ? { name: title, chapters, path: [], position: 1, total: 1, before: [], after: [] } : null
}

/** A book's title as the model may be shown it: plain words only (it comes from the client where the registry has none). */
export function plainBookTitle(title: string | null | undefined): string | null {
  const plain = (title ?? '').replace(/[^\p{L}\p{N} .,;:'’!?&()\-–—]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
  return plain || null
}

function clean(text: string): string {
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

/** At most `max` characters, ending at a word, never splitting a character in two. */
function clipAtWord(text: string, max: number): string {
  if (text.length <= max) return text
  if (max <= 1) return ''
  let head = text.slice(0, max - 1)
  if (/[\ud800-\udbff]$/.test(head)) head = head.slice(0, -1)
  const word = head.search(/\s\S*$/)
  return `${(word > max / 2 ? head.slice(0, word) : head).trimEnd()}…`
}

/**
 * The library's hand-written introduction as plain text: its opening, its parts ("structure") and its people by
 * name and role. Null for anything that is not one.
 */
export function bookSummaryIntro(raw: unknown, max = BOOK_SUMMARY_INTRO_CHARS): string | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as { opening?: unknown; structure?: unknown; people?: unknown }
  const rows = (value: unknown) => Array.isArray(value) ? value.filter((row): row is Record<string, unknown> => !!row && typeof row === 'object') : []
  const text = (value: unknown) => typeof value === 'string' ? clean(value) : ''
  const lines: string[] = []
  if (text(data.opening)) lines.push(text(data.opening))
  for (const row of rows(data.structure)) {
    const line = [text(row.title), text(row.text)].filter(Boolean).join(': ')
    if (line) lines.push(line)
  }
  const people = rows(data.people).map(row => [text(row.name), text(row.role)].filter(Boolean).join(', ')).filter(Boolean)
  if (people.length) lines.push(`People: ${people.join('; ')}.`)
  return lines.length ? clipAtWord(lines.join('\n'), max) : null
}

/** Every chapter title in order; past `max` characters the titles are shortened, then thinned evenly. */
export function bookSummaryContents(titles: string[], max = BOOK_SUMMARY_CONTENTS_CHARS): string {
  const all = titles.map(clean).filter(Boolean)
  const joined = (list: string[]) => list.join('\n')
  if (joined(all).length <= max) return joined(all)
  const short = all.map(title => clipAtWord(title, 48))
  if (joined(short).length <= max) return joined(short)
  // Evenly spread, the first and the last always among them.
  const keep = Math.max(2, Math.floor(max / 50))
  const picked = Array.from({ length: keep }, (_, i) => short[Math.round(i * (short.length - 1) / (keep - 1))])
  return clipAtWord(joined(picked), max)
}

export interface BookSummaryNote { title: string; text: string }

/** The notes already written on parts of the book, in order; past `max` each is shortened, then they are thinned evenly. */
export function bookSummaryNotes(notes: BookSummaryNote[], max = BOOK_SUMMARY_NOTES_CHARS): string {
  const all = notes.map(note => ({ title: clean(note.title), text: clean(note.text) })).filter(note => note.text)
  if (all.length === 0) return ''
  const line = (note: BookSummaryNote, room: number) => clipAtWord(note.title ? `${note.title}: ${note.text}` : note.text, room)
  const whole = all.map(note => line(note, Infinity)).join('\n')
  if (whole.length <= max) return whole
  const MIN_NOTE = 160
  const keep = Math.max(1, Math.min(all.length, Math.floor(max / MIN_NOTE)))
  const picked = keep >= all.length ? all : Array.from({ length: keep }, (_, i) => all[keep === 1 ? 0 : Math.round(i * (all.length - 1) / (keep - 1))])
  const room = Math.floor(max / picked.length) - 1
  return picked.map(note => line(note, room)).join('\n')
}

/**
 * The text a summary is made from, within `max` characters. A book that fits is given whole. A longer one is given as
 * passages spread evenly through it: its opening, its close (the longest: a summary must reach the ending) and middle
 * passages centred at even steps between them, each headed by how far in it stands and the chapter it starts in.
 */
export function bookSummarySample(chapters: ChapterText[], max: number): { text: string; whole: boolean; passages: number } {
  const bodies = chapters.map(chapter => ({ title: clean(chapter.title), body: chapter.paragraphs.map(clean).filter(Boolean).join('\n') })).filter(chapter => chapter.body)
  const starts: number[] = []
  let full = ''
  for (const chapter of bodies) {
    if (full) full += '\n\n'
    starts.push(full.length)
    full += `${chapter.title}\n${chapter.body}`
  }
  const wholeHeader = 'THE WHOLE TEXT:\n\n'
  if (wholeHeader.length + full.length <= max) return { text: `${wholeHeader}${full}`, whole: true, passages: 1 }

  const header = 'PASSAGES FROM THE TEXT, spread evenly from its opening to its close (what lies between them is not given):'
  const count = Math.max(BOOK_SUMMARY_MIN_PASSAGES, Math.min(BOOK_SUMMARY_MAX_PASSAGES, Math.floor(max / BOOK_SUMMARY_PASSAGE_CHARS)))
  // A passage's heading and its cut marks, at most.
  const HEAD = 96
  const unit = Math.floor((max - header.length - count * HEAD) / (count - 2 + BOOK_SUMMARY_OPENING_WEIGHT + BOOK_SUMMARY_CLOSE_WEIGHT))
  if (unit < 80) return { text: clipAtWord(`${wholeHeader}${full}`, max), whole: false, passages: 1 }
  const chapterAt = (offset: number) => { let at = 0; for (let i = 0; i < starts.length; i++) if (starts[i] <= offset) at = i; return bodies[at]?.title ?? '' }
  // A cut never splits a word or a character: a start moves on to the next word, an end back to the last one.
  const wordStart = (offset: number) => {
    if (offset <= 0) return 0
    const next = full.slice(offset, offset + 80).search(/\s\S/)
    return next < 0 ? offset : offset + next + 1
  }
  const wordEnd = (offset: number) => {
    if (offset >= full.length) return full.length
    const back = full.slice(Math.max(0, offset - 80), offset).search(/\s\S*$/)
    return back < 0 ? offset : Math.max(0, offset - 80) + back
  }
  const closeStart = wordStart(full.length - Math.floor(unit * BOOK_SUMMARY_CLOSE_WEIGHT))
  const parts: string[] = [header]
  let passages = 0
  let previousEnd = 0
  for (let i = 0; i < count; i++) {
    const first = i === 0, last = i === count - 1
    const size = first ? Math.floor(unit * BOOK_SUMMARY_OPENING_WEIGHT) : unit
    const centre = Math.round(full.length * i / (count - 1))
    const start = last ? Math.max(previousEnd, closeStart) : Math.max(previousEnd, first ? 0 : wordStart(centre - Math.floor(size / 2)))
    const end = last ? full.length : Math.min(wordEnd(start + size), closeStart)
    if (end - start < 60) continue
    const where = first ? 'The opening' : last ? 'The close' : `About ${Math.round(100 * start / full.length)}% in`
    const chapter = clipAtWord(chapterAt(start), 48)
    parts.push(`[${where}${chapter ? `, ${chapter}` : ''}]\n${start > 0 ? '…' : ''}${full.slice(start, end).trim()}${end < full.length ? '…' : ''}`)
    previousEnd = end
    passages++
  }
  return { text: clipAtWord(parts.join('\n\n'), max), whole: false, passages }
}

export interface BookSummaryInput {
  /** The unit summed up: the whole edition (its title) or one book of a collection. */
  book: CollectionBook
  /** The collection a book belongs to ("The Bible"); null for a whole edition. */
  collectionTitle: string | null
  /** The hand-written introduction's text (bookSummaryIntro), or null. */
  intro: string | null
  notes: BookSummaryNote[]
  chapters: ChapterText[]
}

/**
 * The user message: the book, its introduction, its contents, the notes already written, then the text, whole or as
 * passages in whatever of BOOK_SUMMARY_MAX_INPUT_CHARS the rest left. Never longer than that.
 */
export function bookSummaryContent(input: BookSummaryInput, max = BOOK_SUMMARY_MAX_INPUT_CHARS): { content: string; whole: boolean; passages: number } {
  const { book } = input
  const collection = book.total > 1 ? input.collectionTitle ?? 'the collection' : null
  const titles = input.chapters.map(chapter => clean(chapter.title))
  const head = [
    collection
      ? `The book: ${book.name}, book ${book.position} of ${book.total} in ${collection}${book.path.length ? ` ("${book.path.join(' › ')}")` : ''}.`
      : `The book: ${book.name}.`,
    ...(input.intro ? [`AN INTRODUCTION TO THE BOOK (written by hand to keep the book's surprises; the summary does not keep them):\n${input.intro}`] : []),
    // A book of one chapter has no contents worth the room.
    ...(titles.length > 1 ? [`ITS CONTENTS, IN ORDER (${titles.length} chapters):\n${bookSummaryContents(titles)}`] : []),
    ...(input.notes.length ? [`NOTES ALREADY WRITTEN ON PARTS OF THE BOOK, in order:\n${bookSummaryNotes(input.notes)}`] : []),
  ].join('\n\n')
  const foot = 'Write the summary as JSON.'
  const sample = bookSummarySample(input.chapters, Math.max(0, max - head.length - foot.length - 4))
  return { content: `${head}\n\n${sample.text}\n\n${foot}`, whole: sample.whole, passages: sample.passages }
}

function plainParagraph(text: string): string {
  return clipBeatText(text.replace(/\s+/g, ' ').replace(/^(?:#+|[-*•]|\d+[.)])\s+/, '').trim())
}

/**
 * The model's answer as the card's beats: `{"paragraphs":["…"]}`, or plain paragraphs when it wrote no JSON. Each
 * paragraph is one beat under the book's name (a summary card shows the texts as paragraphs, no titles). Null for
 * anything that is not a summary: nothing, a heading alone, a few words.
 */
export function parseBookSummary(text: string, title: string): ChapterNotesBeat[] | null {
  let paragraphs: string[] | null = null
  const from = text.indexOf('{'), to = text.lastIndexOf('}')
  if (from >= 0 && to > from) {
    try {
      const value = (JSON.parse(text.slice(from, to + 1)) as { paragraphs?: unknown }).paragraphs
      if (Array.isArray(value)) paragraphs = value.filter((item): item is string => typeof item === 'string')
      else if (typeof value === 'string') paragraphs = value.split(/\n\s*\n/)
    } catch { paragraphs = null }
  }
  if (!paragraphs && from < 0) paragraphs = text.split(/\n\s*\n/)
  if (!paragraphs) return null
  const kept = paragraphs.map(plainParagraph).filter(paragraph => paragraph.split(' ').length >= 6).slice(0, BOOK_SUMMARY_MAX_PARAGRAPHS)
  if (kept.join(' ').split(' ').length < BOOK_SUMMARY_MIN_WORDS) return null
  const name = title.replace(/\s+/g, ' ').trim().slice(0, 60) || 'Summary'
  return kept.map(paragraph => ({ title: name, text: paragraph }))
}
