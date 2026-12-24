import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BOOKS } from '../data/bookRegistry'
import manifest from '../data/chapterPages.generated.json'
import { MAX_TITLE_CHARS } from './bookStructure'
import { chapterLabels, renderChapterPage } from './chapterPages'
import { FAMOUS_PASSAGES, famousPassage, foldPassageText, pagePassage, passageTitleNames } from './famousPassages'
import { MAX_DESCRIPTION_CHARS, SCENE_PAGE_BOOKS, renderScenePage, withPassageSentence } from './scenePages'

const edition = (id: string, key: string) => JSON.parse(readFileSync(`public/data/editions/${id}-${key}.json`, 'utf8')) as { chapters: Array<{ number: number; title: string; paragraphs: string[] }> }
const chapterBooks = (manifest as { books: Record<string, { original: string | null }> }).books
const isScene = (bookId: string) => (SCENE_PAGE_BOOKS as readonly string[]).includes(bookId)
const decode = (html: string) => html.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')

/** The page a passage's chapter is on, rendered as the build renders it (the book page for a first chapter). */
function pageOf(bookId: string, chapter: number): string {
  const book = BOOKS.find(entry => entry.id === bookId)!
  const modern = edition(bookId, 'modern-en')
  const head = { id: book.id, title: book.title, author: book.author }
  const first = modern.chapters[0].number === chapter
  if (isScene(bookId)) return renderScenePage({ book: head, chapters: modern.chapters, chapterNumber: chapter, original: null, bookPage: first ? { source: null } : null }).html
  return renderChapterPage({
    book: head, chapters: modern.chapters, labels: chapterLabels(modern.chapters), chapterNumber: chapter, original: null, originalLabel: null,
    originalLang: 'en', modernLabel: 'Modern English', note: null, indexable: true,
    bookPage: first ? { structure: { pill: '', units: `${modern.chapters.length} chapters` } as never, source: null } : null,
  }).html
}

describe('famous passages', () => {
  it('each name a chapter with a public page: a scene page of the five plays, or a chapter page', () => {
    expect(FAMOUS_PASSAGES.length).toBeGreaterThanOrEqual(30)
    for (const passage of FAMOUS_PASSAGES) {
      expect(isScene(passage.bookId) || passage.bookId in chapterBooks, passage.bookId).toBe(true)
      const modern = edition(passage.bookId, 'modern-en')
      expect(modern.chapters.some(chapter => chapter.number === passage.chapter), `${passage.bookId} ${passage.chapter}`).toBe(true)
    }
    // One passage per page.
    expect(new Set(FAMOUS_PASSAGES.map(passage => `${passage.bookId}/${passage.chapter}`)).size).toBe(FAMOUS_PASSAGES.length)
  })

  it('are in that chapter of the original edition, in its words; a quoted name is the edition\'s own words', () => {
    for (const passage of FAMOUS_PASSAGES) {
      const original = existsSync(`public/data/editions/${passage.bookId}-original-en.json`) ? edition(passage.bookId, 'original-en') : null
      expect(original, passage.bookId).not.toBeNull()
      const text = foldPassageText(original!.chapters.find(chapter => chapter.number === passage.chapter)!.paragraphs.join(' '))
      expect(text, `${passage.bookId} ${passage.chapter}: ${passage.quote}`).toContain(foldPassageText(passage.quote))
      if (passage.name.startsWith('“')) expect(text, passage.name).toContain(foldPassageText(passage.name.slice(1, -1)))
    }
  })

  // Since 10 Dec 2026 (Anders): the title names the passage after the unit where it fits whole, and the description
  // is the chapter's own text; the line under the author names the passage on every such page.
  it('name the passage in one line under the author and in the title where it fits, within the limits, with one h1', () => {
    let named = 0
    for (const passage of FAMOUS_PASSAGES) {
      const html = pageOf(passage.bookId, passage.chapter)
      const at = `${passage.bookId} ${passage.chapter}`
      const title = decode(html.match(/<title>([^<]*)<\/title>/)![1])
      const description = decode(html.match(/<meta name="description" content="([^"]*)">/)![1])
      expect(title.length, at).toBeLessThanOrEqual(MAX_TITLE_CHARS)
      expect(description.length, at).toBeLessThanOrEqual(MAX_DESCRIPTION_CHARS)
      expect(html.match(/<h1\b/g), at).toHaveLength(1)
      expect(decode(html), at).toContain(`<p class="book-head-includes">Includes: ${passage.name}</p>`)
      const bookPage = html.includes('data-book-page="true"')
      // A book page keeps its own title; a chapter or scene page names the passage after its unit, or not at all.
      if (!bookPage && title.includes('“')) expect(passageTitleNames(passage).some(name => title.endsWith(`: ${name} | Tinct`)), `${at}: ${title}`).toBe(true)
      if (!bookPage) named += passageTitleNames(passage).some(name => title.includes(name)) ? 1 : 0
    }
    expect(named).toBeGreaterThanOrEqual(15)
  })

  it('read as intended on the brief\'s examples', () => {
    expect(decode(pageOf('hamlet', 8))).toContain('<title>Hamlet Act 3, Scene 1: “To be, or not to be” | Tinct</title>')
    expect(decode(pageOf('hamlet', 8))).toContain('<meta name="description" content="KING. Can you not find out, through any kind of indirect questioning, why he’s')
    // A passage that does not fit after the scene leaves the title to the scene (the line under the author names it).
    expect(decode(pageOf('macbeth', 25))).toContain('<title>Macbeth Act 5, Scene 5 in modern English | Tinct</title>')
    expect(decode(pageOf('macbeth', 25))).toContain('<p class="book-head-includes">Includes: “Tomorrow, and tomorrow, and tomorrow”</p>')
    expect(decode(pageOf('the-republic', 7))).toContain('<title>The Republic Book 7: The Allegory of the Cave | Tinct</title>')
    // The book page adds a sentence to its description only where it fits.
    expect(withPassageSentence('Moby Dick has 135 chapters.', famousPassage('moby-dick', 1))).toBe('Moby Dick has 135 chapters. Includes “Call me Ishmael”.')
    expect(withPassageSentence('x'.repeat(140), famousPassage('moby-dick', 1))).toBe('x'.repeat(140))
    expect(decode(pageOf('moby-dick', 1))).toContain('<p class="book-head-includes">Includes: “Call me Ishmael”</p>')
    // The first chapter's own page points at the book page and names nothing.
    expect(pagePassage('moby-dick', 1, 1, false)).toBeNull()
    // A page with no passage is unchanged.
    expect(famousPassage('hamlet', 9)).toBeNull()
    expect(pageOf('hamlet', 9)).not.toContain('<p class="book-head-includes"')
  })
})
