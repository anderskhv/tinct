import type { ChatConversation, EditionData, Section } from '../types'
import type { LabChapter } from './labSource'
import type { LabHighlight } from './labHighlights'
import { buildLabBibleTree, type LabTreeNode } from './labBibleTree'
import { tokenizeHearingWords } from './labHearing'
import { isAppWrittenTurn, notebookAiLine, notebookAnswerText } from './labNotebookItem'

export interface ContentsBook { key: string; title: string; group: string; chapters: LabChapter[] }
export interface ContentsPlace { chapterNumber: number; paragraphIndex: number; wordIndex: number }

export function contentsBooks(title: string, chapters: LabChapter[], sections?: Section[], bible = false): ContentsBook[] {
  if (!bible) return [{ key: 'book', title, group: '', chapters }]
  const result: ContentsBook[] = []
  const visit = (nodes: LabTreeNode[], group: string) => {
    for (const node of nodes) {
      if (node.kind === 'book') result.push({ key: node.key, title: node.title, group, chapters: chapters.filter(ch => node.chapterNumbers.includes(ch.number)) })
      if (node.children) visit(node.children, node.kind === 'testament' ? node.title : group)
    }
  }
  visit(buildLabBibleTree(sections, chapters), '')
  if (result.length) return result
  // Manifest loading and test fixtures can supply chapter titles before sections.
  for (const chapter of chapters) {
    const name = chapter.title.replace(/\s+\d+$/, '')
    let book = result.find(item => item.title === name)
    if (!book) { book = { key: name, title: name, group: '', chapters: [] }; result.push(book) }
    book.chapters.push(chapter)
  }
  return result
}

export function contentsChapterNumber(book: ContentsBook, localNumber: number): number | null {
  if (!Number.isInteger(localNumber) || localNumber < 1) return null
  return book.chapters[localNumber - 1]?.number ?? null
}

export function contentsQuote(highlight: LabHighlight, data: EditionData | null): string | null {
  const paragraphs = data?.chapters.find(ch => ch.number === highlight.chapterNumber)?.paragraphs
  if (!paragraphs || !paragraphs[highlight.paragraphIndex]) return null
  const parts: string[] = []
  for (let i = highlight.paragraphIndex; i <= highlight.endParagraphIndex; i++) {
    if (!paragraphs[i]) return null
    const words = tokenizeHearingWords(paragraphs[i])
    parts.push(words.slice(i === highlight.paragraphIndex ? highlight.fromWord : 0, i === highlight.endParagraphIndex ? highlight.toWord : undefined).map(word => word.text).join(' '))
  }
  return parts.join(' ')
}

/**
 * The one line a contents list shows for a saved conversation: the reader's own question, else the answer's opening.
 * Never the first user turn as such: for a card, a chapter action or an older recap that turn is the app's own prompt
 * (owner ruling 10 Dec 2026; labNotebookItem).
 */
export function contentsQuestion(chat: ChatConversation): string {
  return notebookAiLine(chat) || 'Conversation'
}
export function contentsExcerpt(text: string, query = '', max = 180): string {
  const at = query ? text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase()) : 0
  const start = Math.max(0, at - 45)
  return `${start > 0 ? '…' : ''}${text.slice(start, start + max)}${text.length > start + max ? '…' : ''}`
}

export interface ContentsSearch {
  chapters: LabChapter[]
  passages: Array<ContentsPlace & { text: string; title: string }>
  chats: ChatConversation[]
  highlights: Array<{ highlight: LabHighlight; text: string }>
  /** Where the query matches in a text, by the rule the search used (-1: no match). */
  at?: (text: string) => number
}

const escapeForPattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Word matching for the new reader's search (owner ruling 11 Dec 2026: "match whole words / word starts, not inside
 * words": "hell" found "C·hell·uh" and "Hell·enists"). Whole words first, with their English endings
 * ("whale", "whales", "whale's"); only when the query is no such word anywhere (a word still being typed, "Ishm") do
 * word starts count. Never inside a word.
 */
export function contentsWordMatcher(query: string, texts: () => Iterable<string>): (text: string) => number {
  const q = query.trim()
  if (!q) return () => -1
  const pattern = escapeForPattern(q)
  // A whole word, or the word with an English ending ("whale" finds "whales", "whale's"; "hell" not "Hellenists").
  const whole = new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?:s|es|['’]s|ed|ing)?(?![\\p{L}\\p{N}])`, 'iu')
  const start = new RegExp(`(?<![\\p{L}\\p{N}])${pattern}`, 'iu')
  let anyWhole = false
  for (const text of texts()) if (whole.test(text)) { anyWhole = true; break }
  const rule = anyWhole ? whole : start
  return (text: string) => { const match = rule.exec(text); return match ? match.index : -1 }
}

export function searchContents(query: string, chapters: LabChapter[], data: EditionData | null, chats: ChatConversation[], highlights: LabHighlight[], options: { words?: boolean } = {}): ContentsSearch {
  const q = query.trim().toLocaleLowerCase()
  const found: ContentsSearch = { chapters: [], passages: [], chats: [], highlights: [] }
  if (!q) return found
  const chatTexts = (chat: ChatConversation) => chat.messages
    .filter(message => message.role !== 'user' || !isAppWrittenTurn(message.content))
    .map(message => message.role === 'assistant' ? notebookAnswerText(message.content) : message.content)
    .filter(Boolean)
  const at = options.words
    ? contentsWordMatcher(query, function* () {
        for (const ch of chapters) yield ch.title
        for (const ch of data?.chapters || []) yield* ch.paragraphs
        for (const chat of chats) yield* chatTexts(chat)
      })
    : (text: string) => text.toLocaleLowerCase().indexOf(q)
  if (options.words) found.at = at
  const matches = (text: string) => at(text) >= 0
  const reference = q.replace(/\s+/g, '')
  found.chapters = chapters.filter(ch => matches(ch.title) || ch.title.toLocaleLowerCase().replace(/\s+/g, '') === reference)
  for (const ch of data?.chapters || []) {
    ch.paragraphs.forEach((text, paragraphIndex) => {
      const index = at(text)
      if (index < 0) return
      const wordIndex = Math.max(0, text.slice(0, index).trim().split(/\s+/).filter(Boolean).length - (/\s$/.test(text.slice(0, index)) ? 0 : 1))
      found.passages.push({ chapterNumber: ch.number, paragraphIndex, wordIndex, title: ch.title, text: contentsExcerpt(text, query) })
    })
  }
  // Only what the list may show is searched: the answers and the reader's own words, never the app's prompts.
  found.chats = chats.filter(chat => chatTexts(chat).some(matches))
  found.highlights = highlights.flatMap(highlight => {
    const text = contentsQuote(highlight, data)
    return (text && matches(text)) || matches(highlight.note || '') ? [{ highlight, text: text || '' }] : []
  })
  return found
}
