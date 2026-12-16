/**
 * A whole biblical book's Primer and Summary (`scope: "book:<name>"` on /api/lab-chapter-notes), pressed on that
 * book's title page (Anders, 16 Dec 2026: "1 yes"; before it, the title page's Primer opened chapter 1's).
 *
 * The Worker finds the book in the edition's own sections tree (never a chapter list from the client), reads its
 * chapters and asks the chapter Primer's model for the card, once: it is the same for every reader, so it is kept
 * in the edge cache and the shared store (sharedAiCards.ts) under the edition, the book and the language. A long
 * book (Psalms, Isaiah) is cut to the chapter scope's budget: every chapter's heading with its opening words, then
 * the book's opening and its close (`bookNotesPassage`).
 *
 * Concurrent first clicks make one card: in this isolate they wait on one promise (`joinBookNotes`); across
 * isolates and datacenters the first writes a short-lived pending marker in the shared store, and the others are
 * told to ask again shortly (202) instead of generating a second time.
 */
import type { BookNotesKind, ChapterNotesBeat } from '../../chapterNotes'
import { aiPrefsPromptLines, aiShorterLength, type AiRequestPrefs } from '../../aiSettings'
import { replyLanguageLine, type ReplyLanguage } from '../../companion/replyLanguage'
import type { ChapterEntry, ChapterText, SectionNode } from './bookRetrieval'

/** Collections whose innermost section is itself a book: the Bible's Colossians. */
export const COLLECTION_BOOK_IDS: ReadonlySet<string> = new Set(['bible'])

/** The text a book's card is made from, at most: the chapter Primer's own (12 000 + 14 000 characters). */
export const BOOK_NOTES_MAX_PASSAGE_CHARS = 26_000
/** Of a long book's budget, at most this share goes to its chapter headings; the rest to its opening and close. */
export const BOOK_NOTES_HEADINGS_SHARE = 0.4
/** Of what is left, the opening's share; the close has the rest. */
export const BOOK_NOTES_OPENING_SHARE = 0.75
/** The same model and bound as a chapter Primer's (a book's beats carry chapter ranges, a little longer). */
export const BOOK_NOTES_MAX_TOKENS: Readonly<Record<BookNotesKind, number>> = Object.freeze({ primer: 800, end: 700 })
/** A pending marker older than this is a generation that died: the next reader makes the card. */
export const BOOK_NOTES_PENDING_MS = 60_000
/** What a reader told "pending" waits before asking again. */
export const BOOK_NOTES_RETRY_AFTER_MS = 2_000

export interface CollectionBook {
  name: string
  /** Its chapters' sequential numbers, in reading order. */
  chapters: number[]
  /** The sections above it, outermost first ("New Testament", "Pauline Epistles"). */
  path: string[]
  /** 1-based place among the collection's books, and their count. */
  position: number
  total: number
  /** The books on either side, nearest last before and first after. */
  before: string[]
  after: string[]
}

/** The book of a collection named `name`, from the edition's sections tree; null when there is none. */
export function collectionBook(index: { chapters: ChapterEntry[]; sections?: SectionNode[] }, name: string): CollectionBook | null {
  const books: Array<{ name: string; chapters: number[]; path: string[] }> = []
  const walk = (sections: SectionNode[] | undefined, path: string[]) => {
    for (const section of sections ?? []) {
      if (Array.isArray(section.chapters) && section.chapters.length > 0 && section.title) books.push({ name: section.title, chapters: section.chapters, path })
      else walk(section.sections, section.title ? [...path, section.title] : path)
    }
  }
  walk(index.sections, [])
  const at = books.findIndex(book => book.name === name)
  if (at < 0) return null
  const order = new Map(index.chapters.map((chapter, i) => [chapter.number, i]))
  const chapters = [...new Set(books[at].chapters)].filter(n => order.has(n)).sort((a, b) => order.get(a)! - order.get(b)!)
  if (chapters.length === 0) return null
  return {
    name, chapters, path: books[at].path, position: at + 1, total: books.length,
    before: books.slice(Math.max(0, at - 2), at).map(book => book.name),
    after: books.slice(at + 1, at + 3).map(book => book.name),
  }
}

/** Where the book sits in its collection, and its chapters. Titles only. */
export function bookPlace(book: CollectionBook, collectionTitle: string | null, chapterTitles: string[]): string {
  const collection = collectionTitle ?? 'the collection'
  const around = [...book.before, `[${book.name}]`, ...book.after].join(', ')
  const span = chapterTitles.length > 1 ? ` (${chapterTitles[0]} to ${chapterTitles[chapterTitles.length - 1]})` : ''
  return [
    `WHERE THIS BOOK SITS: ${book.name} is book ${book.position} of ${book.total} in ${collection}${book.path.length ? `, in "${book.path.join(' › ')}"` : ''}.`,
    `The books around it, in order: ${around}.`,
    `It has ${book.chapters.length} chapter${book.chapters.length === 1 ? '' : 's'}${span}.`,
  ].join('\n')
}

function clean(text: string): string {
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

/** At most `max` characters, at a word, never splitting a character in two. */
function clipAtWord(text: string, max: number): string {
  if (text.length <= max) return text
  if (max <= 1) return ''
  let head = text.slice(0, max - 1)
  if (/[\ud800-\udbff]$/.test(head)) head = head.slice(0, -1)
  const word = head.lastIndexOf(' ')
  return `${(word > max / 2 ? head.slice(0, word) : head).trimEnd()}…`
}

/** The last `max` characters, from a word. */
function tailAtWord(text: string, max: number): string {
  if (text.length <= max) return text
  let tail = text.slice(text.length - max + 1)
  if (/^[\udc00-\udfff]/.test(tail)) tail = tail.slice(1)
  const word = tail.indexOf(' ')
  return `…${(word >= 0 && word < max / 2 ? tail.slice(word + 1) : tail).trimStart()}`
}

/**
 * The text a book's card is made from, within `max` characters. A book that fits is given whole. A longer one is
 * given as its structure and its ends: every chapter's heading with as many of its opening words as the headings'
 * share allows (Psalms: 150 lines), then the book's opening and the close of its last chapter.
 */
export function bookNotesPassage(chapters: ChapterText[], max = BOOK_NOTES_MAX_PASSAGE_CHARS): { text: string; whole: boolean } {
  const bodies = chapters.map(chapter => ({ title: clean(chapter.title), body: chapter.paragraphs.map(clean).filter(Boolean).join('\n') }))
  const full = bodies.map(chapter => `${chapter.title}\n${chapter.body}`).join('\n\n')
  const wholeHeader = 'THE WHOLE BOOK:\n\n'
  if (wholeHeader.length + full.length <= max) return { text: `${wholeHeader}${full}`, whole: true }

  const headingsHeader = 'ITS CHAPTERS IN ORDER, EACH WITH ITS OPENING WORDS:'
  const perLine = Math.floor((max * BOOK_NOTES_HEADINGS_SHARE - headingsHeader.length) / Math.max(1, bodies.length)) - 1
  const lines = bodies.map(chapter => {
    const room = perLine - chapter.title.length - 2
    return room >= 24 ? `${chapter.title}: ${clipAtWord(chapter.body.replace(/\n/g, ' '), room)}` : clipAtWord(chapter.title, Math.max(8, perLine))
  })
  const headings = [headingsHeader, ...lines].join('\n')
  const openingHeader = '\n\nTHE OPENING (the book from its start; the middle is not given):\n\n'
  const closingHeader = '\n\nTHE CLOSE (the end of its last chapter):\n\n'
  const rest = Math.max(0, max - headings.length - openingHeader.length - closingHeader.length)
  const openingRoom = Math.floor(rest * BOOK_NOTES_OPENING_SHARE)
  const opening = clipAtWord(full, openingRoom)
  const last = bodies[bodies.length - 1]
  const closing = tailAtWord(`${last.title}\n${last.body}`, rest - opening.length)
  return { text: `${headings}${openingHeader}${opening}${closingHeader}${closing}`, whole: false }
}

const NOT_GIVEN_RULE = 'For a long book you are given every chapter\'s heading with its opening words, the book\'s opening and its close, not the whole text: say nothing about a passage you have not been given beyond what is generally known of the work\'s shape, and never guess at it.'
const PLAIN_RULES = [
  'Do not invent meaning, motives or symbolism. State only facts the text gives or that are generally known of the work; when unsure of a name or number, leave it out.',
  'Never use the verbs list, record, document, establish, detail, reveal or examine to describe the text; say what the text actually shows.',
  'Write declaratively. No praise, no selling, no advice, no morals or aphorisms, no "we" or "us" in the text, no rhetorical questions, no balanced flourishes such as "not X but Y".',
]

/**
 * A whole book's prompts. The Primer has the chapter Primer's three parts at the book's scale: its place in the
 * collection, how the whole book is built (parts with chapter ranges), and what to watch for across it. The Summary
 * is three or four beats covering the book from its first chapter to its last. Changing either means bumping
 * BOOK_NOTES_PROMPT_VERSIONS (chapterNotes.ts).
 */
export const BOOK_NOTES_SYSTEM: Readonly<Record<BookNotesKind, string>> = Object.freeze({
  primer: [
    'You write a primer a reader sees on the title page of one book of a collection (a book of the Bible such as Colossians), before starting it. Its job is to orient them: what kind of book this is and where it stands in the collection, how the whole book is built, and what to watch for across it. It is not a recap.',
    'Give exactly three beats, in this order. Never more than three beats.',
    'The first beat\'s title is "In" followed by the collection\'s short name, for example "In the Bible". Its text says what kind of book this is (a letter, a gospel, a history, laws, poems, prophecy, wisdom sayings), who it is from and to whom when the text or what is generally known of the work says so, and where it stands among the books named under WHERE THIS BOOK SITS.',
    'The second beat is titled "How it\'s built" and lays the whole book out as two to five parts, in order, each with its chapter range, for example "Chapters 1–2", "Chapters 3–4" (a book of one chapter: its verse ranges). Name each part by its kind and subject. Write it as running sentences, one part after another.',
    'The third beat is titled "Watch for" and gives one or two concrete things to notice across the book: a person, phrase, image, contrast or question, named specifically.',
    'Ground every beat in what you are given: the place under WHERE THIS BOOK SITS, the chapters and the text.',
    NOT_GIVEN_RULE,
    'Scripture, history, laws, letters, proverbs, poems and other non-fiction have no surprise to protect: name the book\'s actual content, its claims, episodes and parts, plainly. For a story (a novel, a play, a narrative poem) stay spoiler-free: say what kind of parts it has, never what happens in them.',
    'Answer with JSON only, no prose around it: {"beats":[{"title":"In …","text":"…"},{"title":"How it\'s built","text":"…"},{"title":"Watch for","text":"…"}]}.',
    'The first text is two or three plain sentences in the present tense, at most 50 words. The second is two to four plain sentences, at most 70 words. The third is one or two plain sentences, at most 35 words.',
    ...PLAIN_RULES,
  ].join('\n'),
  end: [
    'You write a short card summing up one whole book of a collection (a book of the Bible such as Colossians) for a reader on its title page.',
    'Give three or four beats, in order, covering the whole book from its first chapter to its last. Never more than four beats.',
    'Answer with JSON only, no prose around it: {"beats":[{"title":"…","text":"…"}]}.',
    'Each title is two to five words naming what is particular to that stretch of the book: a person, place, act, claim or image from the text. Never a generic label such as "Opening Greeting" or "Final Words". No quotation marks inside titles.',
    'Each text is two plain sentences in the present tense, at most 45 words together. The first says what that stretch of the book does and names its chapters, for example "In chapters 1–2". The second points out one specific thing in it a reader would not get from a table of contents: a telling detail, a surprising name or number, a tension, an echo of something earlier.',
    'Ground every observation in the book\'s own words, names, numbers or order.',
    NOT_GIVEN_RULE,
    ...PLAIN_RULES,
  ].join('\n'),
})

const CARD_LENGTH_TAIL = 'This replaces any other beat count or length above; keep the JSON shape.'
export const BOOK_NOTES_LENGTH_LINES: Readonly<Record<BookNotesKind, Readonly<Record<'brief' | 'standard', string>>>> = Object.freeze({
  primer: Object.freeze({
    brief: `Length, as the reader set it: brief. Three beats, each text one sentence of at most 22 words; "How it's built" names two or three parts. ${CARD_LENGTH_TAIL}`,
    standard: `Length, as the reader set it: standard. Three beats: the first text at most 35 words, the second at most 50 words with two to four parts, the third one sentence of at most 25 words. ${CARD_LENGTH_TAIL}`,
  }),
  end: Object.freeze({
    brief: `Length, as the reader set it: brief. Two or three beats, each text one sentence of at most 22 words. ${CARD_LENGTH_TAIL}`,
    standard: `Length, as the reader set it: standard. Three beats, never more; each text one or two sentences, at most 32 words together. ${CARD_LENGTH_TAIL}`,
  }),
})
const BOOK_PRIMER_LAST_BEAT = 'The card keeps the primer\'s order: the first beat is still the book\'s place in its collection, the second is still titled "How it\'s built" with chapter ranges, and the last is still titled "Watch for".'

/** As chapterNotesSystem: the kind's prompt, the reader's settings, then the reply-language line. */
export function bookNotesSystem(kind: BookNotesKind, ai: AiRequestPrefs | undefined, reply?: ReplyLanguage): string {
  const length = aiShorterLength(ai)
  const language = replyLanguageLine(reply)
  const lines = [
    ...(length ? [BOOK_NOTES_LENGTH_LINES[kind][length], ...(kind === 'primer' ? [BOOK_PRIMER_LAST_BEAT] : [])] : []),
    ...aiPrefsPromptLines(ai, { length: false }),
    ...(language ? [language] : []),
  ]
  return lines.length ? `${BOOK_NOTES_SYSTEM[kind]}\n${lines.join('\n')}` : BOOK_NOTES_SYSTEM[kind]
}

/** The user message: where the book sits, then its text (whole or cut). */
export function bookNotesContent(input: { book: CollectionBook; collectionTitle: string | null; chapters: ChapterText[] }): string {
  const passage = bookNotesPassage(input.chapters)
  const where = input.collectionTitle ? `${input.collectionTitle}, the book of ${input.book.name}` : `the book of ${input.book.name}`
  return `Location: ${where}.\n\n${bookPlace(input.book, input.collectionTitle, input.chapters.map(chapter => clean(chapter.title)))}\n\n${passage.text}\n\nWrite the card as JSON.`
}

// Single flight in this isolate: concurrent requests for one card wait on the first one's generation.
const inflight = new Map<string, Promise<ChapterNotesBeat[] | null>>()

/** The generation already running here for this card, if any. */
export function joinBookNotes(key: string): Promise<ChapterNotesBeat[] | null> | null {
  return inflight.get(key) ?? null
}

/** Runs `make` as this card's one generation here; it is forgotten when it settles. */
export function leadBookNotes(key: string, make: () => Promise<{ beats: ChapterNotesBeat[] | null; result: Response }>): Promise<Response> {
  const run = make()
  const beats = run.then(outcome => outcome.beats, () => null)
  inflight.set(key, beats)
  void beats.finally(() => { if (inflight.get(key) === beats) inflight.delete(key) })
  return run.then(outcome => outcome.result)
}

/** Test seam: forget every generation in flight. */
export function resetBookNotesInflight(): void {
  inflight.clear()
}

/** A pending marker's body, and whether one read back is still live. */
export function pendingMarker(now = Date.now()): { pendingSince: number } {
  return { pendingSince: now }
}
export function pendingLive(value: unknown, now = Date.now()): boolean {
  const since = value && typeof value === 'object' ? (value as { pendingSince?: unknown }).pendingSince : null
  return typeof since === 'number' && Number.isFinite(since) && now - since >= -5_000 && now - since < BOOK_NOTES_PENDING_MS
}
