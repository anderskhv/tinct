/** From an open book to the paper: which chapters, their words, and the marks and answers on them. */
import { loadChapterText } from '../../readingMemory/chapterText'
import type { ChatConversation, Edition } from '../../types'
import { contextualLookupPreview } from '../../components/reader/contextualLookup'
import type { LabHighlight } from '../labHighlights'
import { cardShownMessages } from '../marginPreview/marginPreviewCards'
import { createCrossEditionProjector, crossEditionMarks, foreignSourceKeys, type CrossEditionRefine } from '../sharedReader/crossEditionMarks'
import { loadInitials } from '../newReader/core/initials'
import { chapterParts } from '../newReader/core/text'
import { chapterMarked, chapterPaper, type PrintAnswer, type PrintChapter } from './printBook'
import { element, layPaper, paperLaid, paperReady, type PreparedPrint, type PrintChoices } from './printPaper'
import type { PrintScope } from './PrintPanel'

export interface BookPrintInput {
  bookId: string; title: string; editionKey: string; language: string; plain: boolean
  editions?: readonly Pick<Edition, 'key' | 'aligned'>[]
  /** The book's chapters in reading order; in the Bible, those of the book that is open. */
  chapters: ReadonlyArray<{ number: number; title: string }>
  open: { number: number; title: string; paragraphs: string[] }
  highlights: readonly LabHighlight[]; conversations: readonly ChatConversation[]
  refine?: CrossEditionRefine
  answerName: (kind: string) => string
  load: (chapterNumber: number) => Promise<{ title?: string; paragraphs: string[] } | null>
}
export interface BookPrintSource extends BookPrintInput { markedChapters: (choices: PrintChoices) => number[] }

/** The cards that answer a passage. A chapter's own (Primer, Recap, a quiz) belong to no words on the page. */
const BESIDE = new Set(['explain', 'simplify', 'define', 'factcheck', 'counterpoint', 'ask', 'evaluate'])
const answered = (item: ChatConversation) => !!item.card?.anchor && !item.card.gone && BESIDE.has(item.card.kind) && item.messages.some(message => message.role === 'assistant')

export function bookPrintSource(input: BookPrintInput): BookPrintSource {
  const own = new Set(input.chapters.map(chapter => chapter.number))
  const highlights = input.highlights.filter(mark => mark.bookId === input.bookId && own.has(mark.chapterNumber))
  const conversations = input.conversations.filter(item => item.bookId === input.bookId && own.has(item.chapterNumber) && answered(item))
  return { ...input, highlights, conversations, markedChapters: choices => input.chapters.map(chapter => chapter.number)
    .filter(number => chapterMarked(highlights.filter(mark => mark.chapterNumber === number), [], choices) || choices.answers && conversations.some(item => item.chapterNumber === number)) }
}

function answersOf(source: BookPrintInput, items: readonly ChatConversation[]): PrintAnswer[] {
  return items.map(item => {
    const { kind, anchor } = item.card!
    const body = cardShownMessages(kind, item.messages).flatMap(message => {
      const text = message.content.trim()
      if (message.role === 'user') return text ? [`*${text.replace(/\s*\n\s*/g, ' ').replace(/\*/g, '')}*`] : []
      if (kind === 'define') return [contextualLookupPreview(text)]
      return /^[{[]/.test(text) ? [] : [text]
    }).join('\n')
    return { label: source.answerName(kind), paragraphIndex: anchor!.paragraphIndex, fromWord: anchor!.fromWord, body }
  }).filter(answer => answer.body)
}

/** What is marked in one chapter of the edition on the page, with what was marked in another edition at its passage here. */
async function onChapter(source: BookPrintInput, number: number, paragraphs: string[]): Promise<Pick<PrintChapter, 'marks' | 'answers'>> {
  const { bookId, editionKey, editions } = source
  const highlights = source.highlights.filter(mark => mark.chapterNumber === number), conversations = source.conversations.filter(item => item.chapterNumber === number)
  const scope = { bookId, editionKey, editions, chapters: new Set([number]), highlights, conversations }
  const sources = new Map<string, string[]>()
  await Promise.all(foreignSourceKeys(scope).map(async key => {
    const text = await loadChapterText({ bookId, editionKey: key.slice(0, key.lastIndexOf(':')), chapterNumber: number }).catch(() => null)
    if (text) sources.set(key, text.paragraphs)
  }))
  const moved = crossEditionMarks({ ...scope, sources, target: () => paragraphs, projector: createCrossEditionProjector(bookId, editions, source.refine) })
  return { ...here(source, number), marks: [...here(source, number).marks, ...moved.highlights], answers: [...here(source, number).answers, ...answersOf(source, moved.cards)] }
}
function here(source: BookPrintInput, number: number): Pick<PrintChapter, 'marks' | 'answers'> {
  const own = (key?: string) => !key || key === source.editionKey
  return { marks: source.highlights.filter(mark => mark.chapterNumber === number && (own(mark.editionKey) || mark.kind === 'chapter')),
    answers: answersOf(source, source.conversations.filter(item => item.chapterNumber === number && own(item.card!.anchor!.editionKey))) }
}

const fileTitle = (source: BookPrintInput, scope: PrintScope) => scope === 'chapter' && source.chapters.length > 1 ? `${source.title}, ${chapterParts(source.open.title).unit}` : source.title
const paper = (chapters: HTMLElement[]) => {
  const root = element('div')
  root.append(...chapters)
  root.classList.toggle('is-bare', !root.querySelector('.pr-note'))
  return root
}
const breath = () => new Promise<void>(resolve => { window.setTimeout(resolve, 0) })

export async function prepareBookPrint(source: BookPrintSource, scope: PrintScope, choices: PrintChoices, progress: (done: number, total: number) => void, signal: AbortSignal): Promise<PreparedPrint | null> {
  const wanted = scope === 'chapter' ? [source.open.number] : scope === 'marked' ? source.markedChapters(choices) : source.chapters.map(chapter => chapter.number)
  const sections: HTMLElement[] = [], held: Array<() => void> = [], release = () => held.splice(0).forEach(done => done())
  const texts = new Map<number, ReturnType<BookPrintInput['load']>>()
  const text = (number: number) => {
    let found = texts.get(number)
    if (!found) { found = number === source.open.number ? Promise.resolve(source.open) : source.load(number); found.catch(() => {}); texts.set(number, found) }
    return found
  }
  try {
    await loadInitials()
    for (const [index, number] of wanted.entries()) {
      if (signal.aborted) { release(); return null }
      progress(index, wanted.length)
      // The next few are on their way while this one is set.
      for (const ahead of wanted.slice(index + 1, index + 5)) void text(ahead)
      const loaded = await text(number)
      texts.delete(number)
      if (!loaded?.paragraphs.length) throw new Error(`No text for chapter ${number}`)
      const title = source.chapters.find(chapter => chapter.number === number)?.title || loaded.title || source.open.title
      const chapter: PrintChapter = { bookId: source.bookId, number, title, paragraphs: loaded.paragraphs, language: source.language, plain: source.plain, ...await onChapter(source, number, loaded.paragraphs) }
      // A mark whose words are not in this edition stands on nothing here.
      if (scope === 'marked' && !chapterMarked(chapter.marks, chapter.answers, choices)) continue
      const section = chapterPaper(chapter, choices, { only: scope === 'marked', release: held })
      if (section.querySelector('.pr-p')) sections.push(section)
      await breath()
    }
    if (signal.aborted) { release(); return null }
    if (!sections.length) throw new Error('Nothing to print')
    const root = paper(sections), ready = layPaper(root, fileTitle(source, scope), release)
    await paperReady(root)
    if (signal.aborted) { ready.dispose(); return null }
    return ready
  } catch (error) { release(); throw error }
}

/** The browser's own print command: the open chapter with its notes, from what is already here (it cannot wait). */
export function layOpenChapter(source: BookPrintSource): void {
  if (paperLaid() || !source.open.paragraphs.length) return
  const { number, title, paragraphs } = source.open, held: Array<() => void> = []
  const chapter: PrintChapter = { bookId: source.bookId, number, title: source.chapters.find(item => item.number === number)?.title || title, paragraphs, language: source.language, plain: source.plain, ...here(source, number) }
  const ready = layPaper(paper([chapterPaper(chapter, { notes: true, answers: false }, { release: held })]), fileTitle(source, 'chapter'), () => held.forEach(done => done()))
  window.addEventListener('afterprint', () => { window.setTimeout(ready.dispose, 1000) }, { once: true })
}
