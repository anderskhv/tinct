import type { ChatConversation } from '../../../types'
import { notebookAiItem } from '../../labNotebookItem'
import { isCardTombstone } from '../../labChatHistory'
import { PRE_READER_CATALOGUE } from '../../../preReader/catalogue'
import type { ShelfChange } from '../../../libraryTwoSaved'
import { isBookTemporarilyHeld } from '../../../data/editionAvailability'
import pairings from '../../../worker/lifecycle/content/pairings.json'

/** Use the notebook's filter for app prompts. Only the boolean leaves this function. */
export function hasReaderQuestion(chats: readonly ChatConversation[], id: string): boolean {
  return chats.some(chat => chat.bookId === id && !isCardTombstone(chat) && !!notebookAiItem(chat).question)
}

export interface Recommendation { bookId: string; title: string; reason: string }
interface Candidate { book_id: string; reason: string; blocked_until?: string }
interface Preferences {
  shelf?: ReadonlyMap<string, Readonly<ShelfChange>>
  interactions?: ReadonlySet<string>
}

/** Only catalogue IDs influence ranking. Copy comes from the approved closing
 * study, editorial pairings or the catalogue, never the reader's own words. */
export function recommend(after: string, opened: ReadonlySet<string>, lang: string,
  { shelf, interactions }: Preferences = {}): Recommendation | null {
  const catalogue = PRE_READER_CATALOGUE.booksById
  const finished = catalogue.get(after)
  if (!finished || (lang !== 'en' && after !== 'frankenstein')) return null
  const links: Candidate[] = lang === 'en'
    ? pairings.pairings.find(group => group.after === after)?.next ?? [] : []
  const first: Candidate = { book_id: 'jekyll-and-hyde', reason: lang === 'da'
    ? 'Hvad nu, hvis det uhyre, Victor frygtede, levede i ham selv?'
    : 'What if the monster Victor feared lived inside him?' }
  const options = after === 'frankenstein' ? [first, ...links] : links
  const editorial = new Map(options.map(link => [link.book_id, link]))
  const interests = [...(interactions ?? [])].flatMap(id => {
    const entry = catalogue.get(id)
    return entry && id !== after ? [entry] : []
  })
  let best: Recommendation | null = null
  let bestScore = -1
  // Stable order breaks ties among editorial options. A saved choice outranks
  // a generic suggestion. Opened, removed and hidden books never compete.
  for (const id of new Set([...editorial.keys(), ...catalogue.keys()])) {
    const link = editorial.get(id)
    const choice = shelf?.get(id)
    if (link?.blocked_until || id === after || opened.has(id) || interactions?.has(id)
      || choice?.saved === false || choice?.tableHidden || isBookTemporarilyHeld(id)) continue
    const book = catalogue.get(id)
    if (!book?.defaultEditionKey || book.discoveryAvailable === false || !book.availability.chapterText) continue
    const edition = book.editions.find(item => item.key === book.defaultEditionKey)
    if (!edition?.availability.chapterText || edition.discoveryAvailable === false) continue
    const sameAuthor = !!book.author && book.author === finished.author && !/^(?:unknown|anonymous|various|traditional)$/i.test(book.author)
    const sameShelf = book.shelfIds.some(s => finished.shelfIds.includes(s))
    const affinity = interests.some(other => other.author === book.author && !!book.author) ? 2 :
      interests.some(other => other.shelfIds.some(s => book.shelfIds.includes(s))) ? 1 : 0
    // A work by the same named author qualifies on its own. A shared
    // shelf also needs a second signal from the reader.
    const related = sameAuthor || (affinity > 0 && sameShelf)
    if (!link && (lang !== 'en' || !book.blurb || (!choice?.saved && !related))) continue
    const score = (choice?.saved ? 32 : 0) + (link ? 16 : 0) + affinity * 4 + (link ? 0 : sameAuthor ? 2 : sameShelf ? 1 : 0)
    if (score <= bestScore) continue
    bestScore = score
    best = { bookId: id, title: book.title, reason: link?.reason ?? book.blurb }
  }
  return best
}
