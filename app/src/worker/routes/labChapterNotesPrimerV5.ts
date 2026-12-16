/**
 * Chapter primer prompt v5 (draft, docs/primers-v5-proposal-2026-12-16.md): NOT LIVE. The route
 * (labChapterNotes.ts) still serves prompt v4; nothing in production imports this file. The primer eval
 * (scripts/primer-eval.mjs) runs v4 and v5 side by side through the production model, so Anders can read
 * both before v5 is wired in.
 *
 * What v5 changes against v4:
 *  - five beats: "Why it's here" ("Why it opens this way" for a book's first chapter), "In <book>",
 *    "How it's built", "Watch for", "Words"; Brief keeps three;
 *  - purpose is allowed when the text or the established account supports it; invention is still banned;
 *  - every beat stands alone: people and places introduced on first mention, one name per person;
 *  - consecutive primers do not repeat: POSITION facts say when restating the book is right, and the
 *    previous chapter's primer, when one is stored, is sent as PREVIOUS PRIMER.
 *
 * The request is v4's in every other way: the same model, output bound and effort (chapterNotesPayload),
 * the same WHERE THIS CHAPTER SITS, previous chapter and coming chapter.
 */
import type { ChapterNotesBeat } from '../../chapterNotes'
import type { ChapterEntry, ChapterText, SectionNode } from '../lib/bookRetrieval'
import { chapterBody, chapterNotesPayload, chapterNotesUserTurn, chapterPlace, COLLECTION_BOOK_IDS, sectionPath, type PrimerSources } from './labChapterNotes'

/** The version a v5 card would be cached under when it goes live (production's is notes-v5 for prompt v4). */
export const PRIMER_V5_DRAFT_VERSION = 'notes-v6-draft'

export type PrimerLength = 'brief' | 'standard' | 'detailed'

/** The draft's text as written in the proposal, plus its rule for consecutive primers ("Keeping consecutive primers from repeating", rule 1). */
export const PRIMER_V5_SYSTEM = [
  'You write the primer a reader sees just before starting a chapter. It answers, in order: why is this chapter here, where does it sit, how is it built, what should I watch for, and which words will I need. It is not a recap.',
  '',
  'THE READER. Assume the reader knows nothing about this book: not its people, its places or its plot. Every beat must make sense read on its own, in any order.',
  '- Introduce every person, group or place on first mention with a short identifying phrase: "Prince Andrei, a young officer", "teachers who came to Galatia after Paul". Never "the rivals", "his friend", "she" without a name already given in that beat or an earlier one.',
  '- One name per person. If the chapter uses two (a first name and a title), use the one the chapter uses most, and give the other once in brackets.',
  '- Never open a beat with "Now", "Here", "Next", "After this" or "Still", as if the reader had just read something else.',
  '',
  'CONSECUTIVE PRIMERS. The reader has very likely read the previous chapter\'s primer. Restate what the book is only in its first chapter, or in the first chapter of a new book or part; POSITION says which this is. Otherwise open "Why it\'s here" with what is specific to this chapter: who is new, what changes, what this chapter does that the last one did not. Never begin with the book\'s title or the words "This chapter". When a PREVIOUS PRIMER is given, do not repeat its points or its wording. Still introduce each person in a few words on first mention: a reader may start anywhere.',
  '',
  'BEAT 1, "Why it\'s here" ("Why it opens this way" for a book\'s first chapter). Why the author put this chapter at this point, in this shape: what it does that the chapters before it did not. For a first chapter, why the book begins this way, which is largely why the book was written.',
  '- Allowed grounds: what the text itself says, including a narrator\'s comments; the well-known overall design of the work; for scripture, history and philosophy, the established scholarly account of who wrote it, for whom and why.',
  '- Mark anything debated with "probably", "likely" or "is debated". Never invent a motive, a symbol or a fact.',
  '- For a story, the reason is about the author\'s design (who is brought in, what kind of scene, what the book needs at this point), never about what happens in this chapter or later.',
  '',
  'BEAT 2, "In <book>". Where the chapter sits: "The fourth chapter of…", "The turn from story to argument…". At most one sentence on where things stand at the end of the previous chapter. "<book>" is the single work under WHERE THIS CHAPTER SITS (for the Bible, the biblical book: "In Galatians", never "In The Bible").',
  '',
  'BEAT 3, "How it\'s built". Two to four parts, in order.',
  '- Scripture, philosophy, history, essays, letters, laws: name each part\'s content and give its range when the text is numbered ("Verses 6–14: …").',
  '- Stories (novels, plays, narrative poems): name each part only by its kind of scene and place: "an arrival in the drawing room", "a departure", "a long private conversation in the entrance hall", "a letter", "a night journey". Never say who leaves, what anyone asks for, decides, gets or learns, or how a scene ends.',
  '',
  'BEAT 4, "Watch for". One or two concrete things to notice: a phrase (quoted exactly), an object, a contrast, a habit of speech. For a story, point at something to look at, never at what will happen to it. Good: "How Prince Andrei looks at his wife, and how he looks at Pierre." Bad: "What Anna Mikhaylovna gets from Prince Vasili."',
  '',
  'BEAT 5, "Words". Terms in this chapter a modern reader may not know (ranks, institutions, foreign or old words, technical terms), each glossed in at most eight words, as *term* gloss, separated by " · ". Leave the beat out if there are none.',
  '',
  'SPOILERS. For a story: nothing that happens in this chapter or later, beyond what its first paragraph sets up (who is present at the start, where and when). Scripture, history, philosophy, essays, letters, laws and poems have no surprise to protect: name their content plainly.',
  '',
  'STYLE. Plain, declarative English in the present tense. No praise, no selling, no advice, no morals, no rhetorical questions, no "we" or "us", no balanced flourishes such as "not X but Y". Never use the verbs list, record, document, establish, detail, reveal, examine, explore or delve. English only: no word from any other language unless it is the term being glossed.',
  '',
  'BEFORE YOU ANSWER, check every beat: Does it stand alone for someone who has never opened the book? Is every name introduced, and each person called by one name? For a story, does any beat say what happens? Is anything stated that the text and the well-known facts do not support? Any banned verb, any non-English word? Fix what fails, then answer.',
  '',
  'Answer with JSON only, nothing around it:',
  '{"beats":[{"title":"Why it\'s here","text":"…"},{"title":"In …","text":"…"},{"title":"How it\'s built","text":"…"},{"title":"Watch for","text":"…"},{"title":"Words","text":"…"}]}',
].join('\n')

const LENGTH_TAIL = 'This replaces any other beat count or length above; keep the JSON shape.'

/**
 * The proposal's length lines. Unlike v4, Detailed sends its line too: the v5 prompt itself carries no word
 * limits, so without it Detailed would have none (DECISIONS.md, 16 Dec 2026).
 */
export const PRIMER_V5_LENGTH_LINES: Readonly<Record<PrimerLength, string>> = Object.freeze({
  brief: `Length, as the reader set it: brief. Three beats only: "Why it's here", "How it's built", "Watch for". Each one sentence; at most 25, 20 and 15 words. ${LENGTH_TAIL}`,
  standard: `Length, as the reader set it: standard. All five beats. Why at most 45 words; In at most 25; How it's built at most 30; Watch for at most 25; Words two or three terms. ${LENGTH_TAIL}`,
  detailed: `Length, as the reader set it: detailed. All five beats. Why at most 65 words; In at most 40; How it's built at most 50; Watch for at most 40; Words up to five terms. ${LENGTH_TAIL}`,
})

export function primerV5System(length: PrimerLength): string {
  return `${PRIMER_V5_SYSTEM}\n${PRIMER_V5_LENGTH_LINES[length]}`
}

type EditionIndexLike = { chapters: ChapterEntry[]; sections?: SectionNode[] }

/**
 * A chapter's part when the edition has no sections but its titles carry one ("Book One (1805) — Chapter 4"):
 * the text before " — ", when other chapters share it. Null otherwise.
 */
function titledPart(index: EditionIndexLike, chapterNumber: number): { title: string; chapters: number[] } | null {
  const prefixOf = (title: string) => {
    const at = title.indexOf(' — ')
    return at > 0 ? title.slice(0, at).trim() : null
  }
  const own = index.chapters.find(chapter => chapter.number === chapterNumber)
  const prefix = own ? prefixOf(own.title) : null
  if (!prefix) return null
  const chapters = index.chapters.filter(chapter => prefixOf(chapter.title) === prefix).map(chapter => chapter.number)
  return chapters.length > 1 ? { title: prefix, chapters } : null
}

/**
 * POSITION: facts the Worker already has, so the model knows when restating the book is right. "Chapter 4 of 365
 * in War and Peace", "chapter 4 of 28 in Book One (1805)", and whether it opens the book or a part.
 */
export function primerPositionFacts(index: EditionIndexLike, chapterNumber: number, bookTitle: string | null, bookId = ''): string {
  const path = sectionPath(index.sections, chapterNumber)
  const collection = path && path.titles.length > 0 && COLLECTION_BOOK_IDS.has(bookId)
  const bookNumbers = collection && path ? path.chapters : index.chapters.map(chapter => chapter.number)
  const book = collection && path ? path.titles[path.titles.length - 1] : bookTitle ?? 'this book'
  const at = Math.max(0, bookNumbers.indexOf(chapterNumber))
  const part = collection ? null
    : path && path.titles.length > 0 ? { title: path.titles.join(' › '), chapters: path.chapters }
    : titledPart(index, chapterNumber)
  const partAt = part ? part.chapters.indexOf(chapterNumber) : -1
  const facts = [`Chapter ${at + 1} of ${bookNumbers.length} in ${book}.`]
  if (part && partAt >= 0) facts.push(`Chapter ${partAt + 1} of ${part.chapters.length} in its part, "${part.title}".`)
  if (at === 0) facts.push(`It is the first chapter of ${book}: say what the book is and why it begins this way. Title the first beat "Why it opens this way".`)
  else if (part && partAt === 0) facts.push(`It is the first chapter of a new part, "${part.title}": say briefly what the new part takes up. Do not restate what the whole book is.`)
  else facts.push('It is not the first chapter of the book or of its part: do not restate what the book is. Open with what is specific to this chapter.')
  return `POSITION:\n${facts.map(fact => `- ${fact}`).join('\n')}`
}

/** The previous chapter's primer as the model sees it: each beat as "Title: text". */
export function previousPrimerBlock(beats: readonly ChapterNotesBeat[]): string {
  return [
    'PREVIOUS PRIMER (the card the reader very likely saw before the previous chapter; do not repeat its points or wording):',
    ...beats.map(beat => `${beat.title}: ${beat.text}`),
  ].join('\n')
}

/** v5's passage: v4's, with POSITION after WHERE THIS CHAPTER SITS and the previous primer when one is given. */
export function primerV5Passage(
  sources: PrimerSources,
  chapter: ChapterText,
  book: { chapterNumber: number; bookTitle: string | null; bookId: string },
  previousPrimer?: readonly ChapterNotesBeat[] | null,
): string {
  const { previous, index } = sources
  return [
    ...(index ? [chapterPlace(index, book.chapterNumber, book.bookTitle, book.bookId), primerPositionFacts(index, book.chapterNumber, book.bookTitle, book.bookId)] : []),
    ...(previousPrimer?.length ? [previousPrimerBlock(previousPrimer)] : []),
    previous ? `PREVIOUS CHAPTER (what the reader has read):\n\n${chapterBody(previous, undefined, 12_000)}` : 'PREVIOUS CHAPTER: none — this is the opening.',
    `COMING CHAPTER (not yet read — never reveal its events):\n\n${chapterBody(chapter, undefined, 14_000)}`,
  ].join('\n\n')
}

/** The whole v5 request, as the route would send it: production's model, output bound and effort. */
export function primerV5Payload(input: {
  sources: PrimerSources
  chapter: ChapterText
  book: { chapterNumber: number; bookTitle: string | null; bookId: string }
  length: PrimerLength
  previousPrimer?: readonly ChapterNotesBeat[] | null
}): Record<string, unknown> {
  const passage = primerV5Passage(input.sources, input.chapter, input.book, input.previousPrimer)
  return chapterNotesPayload('primer', primerV5System(input.length), chapterNotesUserTurn(input.book.bookTitle, input.chapter, passage))
}
