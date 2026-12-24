/**
 * Search in the Bible's contents for a reference (DESIGN-RULES.md 10.3; STATES.md F132, F133): "Prov 28" goes to
 * Proverbs 28. "Go to" lists the chapter (first, chosen, ↵) and its neighbours, each titled by its first line; "Verses
 * in Proverbs 28" shows the chapter's first verses with their count; a quiet line names where the book sits. Any other
 * query is S2's search, untouched.
 */
import { useEffect, useMemo, useState } from 'react'
import { loadEditionWindow } from '../../../data/editionLoader'
import type { EditionKey } from '../../../types'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { bibleChapterLabel, bibleTitleParts } from './bible'
import { bibleTree, useBibleFirstLines } from './NrBibleContents'
import type { Section } from '../../../types'

export interface BibleReference { book: string; group: string; testament: string; chapters: number[]; at: number; verse: number | null }

const squash = (text: string) => text.toLocaleLowerCase('en-US').replace(/[^a-z0-9]/g, '')

/** "Prov 28", "ps 23", "1 Cor 13:4", "John 3:16" → the book and its chapter; null when the query is no reference. */
export function parseBibleReference(query: string, sections: readonly Section[] | undefined): BibleReference | null {
  const match = /^\s*((?:[1-3]\s*)?[A-Za-z][A-Za-z .]*?)\.?\s+(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?\s*$/.exec(query)
  if (!match) return null
  const wanted = squash(match[1])
  if (wanted.length < 2) return null
  for (const testament of bibleTree(sections)) for (const group of testament.groups) for (const book of group.books) {
    if (!squash(book.name).startsWith(wanted)) continue
    const n = Number(match[2])
    if (n < 1 || n > book.chapters.length) return null
    return { book: book.name, group: group.name, testament: testament.name, chapters: book.chapters, at: n - 1, verse: match[3] ? Number(match[3]) : null }
  }
  return null
}

/** A chapter's verses, from its paragraphs: each verse number starts a verse; the lines of a verse join with spaces. */
export function bibleVerses(paragraphs: readonly string[]): string[] {
  const verses: string[] = []
  for (const paragraph of paragraphs) {
    const parts = paragraph.split(/(?<![⁰¹²³⁴⁵⁶⁷⁸⁹])(?=[⁰¹²³⁴⁵⁶⁷⁸⁹]+\s)/)
    for (const part of parts) {
      const text = part.trim()
      if (!text) continue
      if (/^[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(text) || !verses.length) verses.push(text)
      else verses[verses.length - 1] += ' ' + text
    }
  }
  return verses
}

const SHOWN_VERSES = 3

export function NrBibleSearch({ reference, editionKey, titles, finished, loaded, onSelectChapter }: {
  reference: BibleReference
  /** The chapter's paragraphs when the panel already holds the whole text (S2's search loads it); else loaded here. */
  loaded?: readonly string[] | null
  editionKey: string
  titles: ReadonlyMap<number, string>
  finished: ReadonlySet<number>
  onSelectChapter: (chapter: number) => void
}) {
  const t = useReaderText()
  const lines = useBibleFirstLines(editionKey)
  const target = reference.chapters[reference.at]
  const rows = useMemo(() => [reference.at, reference.at - 1, reference.at + 1]
    .filter(index => index >= 0 && index < reference.chapters.length).map(index => reference.chapters[index]), [reference])
  const [text, setText] = useState<{ chapter: number; paragraphs: string[] } | null>(null)
  useEffect(() => {
    let live = true
    void loadEditionWindow('bible', editionKey as EditionKey, target).then(data => {
      const chapter = data.chapters.find(entry => entry.number === target)
      if (live && chapter?.paragraphs) setText({ chapter: target, paragraphs: chapter.paragraphs })
    }).catch(() => {})
    return () => { live = false }
  }, [editionKey, target])
  const verses = loaded?.length ? bibleVerses(loaded) : text?.chapter === target ? bibleVerses(text.paragraphs) : null
  const name = (chapter: number) => bibleChapterLabel(titles.get(chapter) ?? '')
  const shown = verses ? (reference.verse ? verses.slice(reference.verse - 1, reference.verse - 1 + SHOWN_VERSES) : verses.slice(0, SHOWN_VERSES)) : []
  return <>
    <div className="nr-search-group nr-bs-group" data-testid="nr-search-group" data-group="go-to">
      <div className="nr-c-shd"><span data-testid="nr-search-group-title">{t('nr.bible.goTo')}</span></div>
      {rows.map(chapter => {
        const chosen = chapter === target
        const first = lines?.[String(chapter)]
        return <button type="button" key={chapter} className={`nr-bs-row${chosen ? ' is-chosen' : ''}${finished.has(chapter) ? ' is-read' : ''}`}
          data-testid="nr-search-result" aria-selected={chosen ? 'true' : 'false'} onClick={() => onSelectChapter(chapter)}>
          <span className="nr-bc-no">{bibleTitleParts(titles.get(chapter) ?? '')?.number ?? ''}</span>
          <span className="nr-bc-tt" data-testid="nr-search-result-label" data-audit="clip-ok">{chosen ? <b>{name(chapter)}</b> : name(chapter)}{first ? ` — ${first}` : ''}</span>
          {!chosen && finished.has(chapter) && <span className="nr-bc-tick">✓</span>}
          <span className="nr-bc-fo">{chosen && <span data-testid="nr-search-enter" aria-hidden="true">↵</span>}</span>
        </button>
      })}
    </div>
    <div className="nr-search-group nr-bs-group" data-testid="nr-search-group" data-group="verses">
      <div className="nr-c-shd"><span data-testid="nr-search-group-title">{t('nr.bible.versesIn', { title: name(target) })}</span>
        {verses && <span className="nr-c-shd-count" data-testid="nr-search-group-count">{t('nr.bible.verses', { n: verses.length })}</span>}</div>
      {shown.map((verse, index) => <button type="button" key={index} className="nr-bs-verse" data-testid="nr-search-verse" onClick={() => onSelectChapter(target)}>{verse}</button>)}
    </div>
    <p className="nr-bs-foot" data-testid="nr-search-foot">{reference.book} · {reference.group} · {reference.testament}</p>
  </>
}
