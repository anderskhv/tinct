/**
 * Search in the Bible's contents for a reference (DESIGN-RULES.md 10.3; STATES.md F132, F133): "Prov 28" goes to
 * Proverbs 28. "Go to" lists the chapter (first, chosen, ↵) and its neighbours, each titled by its first line; "Verses
 * in Proverbs 28" shows the chapter's first verses with their count; a quiet line names where the book sits. Any other
 * query is S2's search, untouched.
 */
import { useEffect, useLayoutEffect, useMemo, useState, type MutableRefObject } from 'react'
import { loadEditionWindow } from '../../../data/editionLoader'
import type { EditionKey } from '../../../types'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { bibleChapterLabel, bibleTitleParts } from './bible'
import { bibleTree, useBibleFirstLines } from './NrBibleContents'
import type { Section } from '../../../types'
import type { ContentsPlace } from '../../labContents'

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

export interface BibleVerse { text: string; paragraphIndex: number; wordIndex: number }

/** A chapter's verses and where each starts: a verse number starts a verse; the lines of a verse join with spaces. */
export function bibleVerses(paragraphs: readonly string[]): BibleVerse[] {
  const verses: BibleVerse[] = []
  paragraphs.forEach((paragraph, paragraphIndex) => {
    const parts = paragraph.split(/(?<![⁰¹²³⁴⁵⁶⁷⁸⁹])(?=[⁰¹²³⁴⁵⁶⁷⁸⁹]+\s)/)
    let before = ''
    for (const part of parts) {
      const text = part.trim()
      if (text) {
        if (/^[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(text) || !verses.length) verses.push({ text, paragraphIndex, wordIndex: before.split(/\s+/).length - 1 })
        else verses[verses.length - 1].text += ' ' + text
      }
      before += part
    }
  })
  return verses
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'
/** The verse's index by its printed number: an edition may leave a verse out, and a psalm's heading has none. */
const verseIndex = (verses: readonly BibleVerse[], verse: number) => verses.findIndex(entry =>
  Number([.../^[⁰¹²³⁴⁵⁶⁷⁸⁹]*/.exec(entry.text)![0]].map(digit => SUPERSCRIPT.indexOf(digit)).join('')) === verse)

/** Where a reference with a verse opens ("John 3:16"); null without one, or when the chapter has no such verse. */
export function bibleReferencePlace(reference: BibleReference, paragraphs: readonly string[] | null | undefined): ContentsPlace | null {
  const verses = reference.verse && paragraphs?.length ? bibleVerses(paragraphs) : []
  const verse = reference.verse ? verses[verseIndex(verses, reference.verse)] : undefined
  return verse ? { chapterNumber: reference.chapters[reference.at], paragraphIndex: verse.paragraphIndex, wordIndex: verse.wordIndex } : null
}

const SHOWN_VERSES = 3

export function NrBibleSearch({ reference, editionKey, titles, finished, loaded, onSelectChapter, onOpenPassage, openChosen }: {
  reference: BibleReference
  /** The chapter's paragraphs when the panel already holds the whole text (S2's search loads it); else loaded here. */
  loaded?: readonly string[] | null
  editionKey: string
  titles: ReadonlyMap<number, string>
  finished: ReadonlySet<number>
  onSelectChapter: (chapter: number) => void
  onOpenPassage: (place: ContentsPlace) => void
  /** Opens the chosen row, as pressing it does: Enter in the search field. */
  openChosen: MutableRefObject<(() => void) | null>
}) {
  const t = useReaderText()
  const lines = useBibleFirstLines(editionKey)
  const target = reference.chapters[reference.at]
  const rows = useMemo(() => [reference.at, reference.at - 1, reference.at + 1]
    .filter(index => index >= 0 && index < reference.chapters.length).map(index => reference.chapters[index]), [reference])
  const [text, setText] = useState<{ chapter: number; paragraphs: string[] } | null>(null)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let live = true
    setFailed(false)
    void loadEditionWindow('bible', editionKey as EditionKey, target).then(data => {
      const chapter = data.chapters.find(entry => entry.number === target)
      if (live) setText({ chapter: target, paragraphs: chapter?.paragraphs ?? [] })
    }).catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [editionKey, target, retry])
  const paragraphs = loaded?.length ? loaded : text?.chapter === target ? text.paragraphs : null
  const verses = useMemo(() => paragraphs && bibleVerses(paragraphs), [paragraphs])
  const place = useMemo(() => bibleReferencePlace(reference, paragraphs), [reference, paragraphs])
  // A verse chosen before its chapter's text is here opens when the text comes; another reference, or closing, drops the choice.
  const pending = !!reference.verse && !paragraphs
  const wanted = target + ':' + reference.verse
  const [chosenFor, setChosenFor] = useState<string | null>(null)
  const waiting = pending && !failed && chosenFor === wanted
  const open = () => {
    if (pending) {
      setChosenFor(wanted)
      if (failed) setRetry(n => n + 1)
    } else if (place) onOpenPassage(place)
    else onSelectChapter(target)
  }
  useLayoutEffect(() => {
    openChosen.current = open
    return () => { openChosen.current = null }
  })
  useEffect(() => {
    if (chosenFor === null || (chosenFor === wanted && pending)) return
    setChosenFor(null)
    if (chosenFor === wanted) open()
  })
  const name = (chapter: number) => bibleChapterLabel(titles.get(chapter) ?? '')
  const from = verses && reference.verse ? Math.max(0, verseIndex(verses, reference.verse)) : 0
  const shown = verses ? verses.slice(from, from + SHOWN_VERSES) : []
  return <>
    <div className="nr-search-group nr-bs-group" data-testid="nr-search-group" data-group="go-to">
      <div className="nr-c-shd"><span data-testid="nr-search-group-title">{t('nr.bible.goTo')}</span></div>
      {rows.map(chapter => {
        const chosen = chapter === target
        const first = lines?.[String(chapter)]
        return <button type="button" key={chapter} className={`nr-bs-row${chosen ? ' is-chosen' : ''}${finished.has(chapter) ? ' is-read' : ''}`}
          data-testid="nr-search-result" aria-selected={chosen ? 'true' : 'false'} aria-busy={chosen && waiting || undefined} onClick={() => chosen ? open() : onSelectChapter(chapter)}>
          <span className="nr-bc-no">{bibleTitleParts(titles.get(chapter) ?? '')?.number ?? ''}</span>
          <span className="nr-bc-tt" data-testid="nr-search-result-label" data-audit="clip-ok">{chosen ? <b>{name(chapter)}</b> : name(chapter)}{first ? ` — ${first}` : ''}</span>
          {!chosen && finished.has(chapter) && <span className="nr-bc-tick">✓</span>}
          <span className="nr-bc-fo">{chosen && (waiting ? <span className="nr-bs-wait" aria-hidden="true" /> : <span data-testid="nr-search-enter" aria-hidden="true">↵</span>)}</span>
        </button>
      })}
    </div>
    <div className="nr-search-group nr-bs-group" data-testid="nr-search-group" data-group="verses">
      <div className="nr-c-shd"><span data-testid="nr-search-group-title">{t('nr.bible.versesIn', { title: name(target) })}</span>
        {verses && <span className="nr-c-shd-count" data-testid="nr-search-group-count">{t('nr.bible.verses', { n: verses.length })}</span>}</div>
      {!paragraphs && failed && <p className="nr-c-quiet" data-testid="nr-search-status" role="status"><i>{t('contents.textFailed')}</i> <button type="button" className="nr-c-link" onClick={() => setRetry(n => n + 1)}>{t('nr.search.retry')}</button></p>}
      {shown.map((verse, index) => <button type="button" key={index} className="nr-bs-verse" data-testid="nr-search-verse" onClick={() => onOpenPassage({ chapterNumber: target, paragraphIndex: verse.paragraphIndex, wordIndex: verse.wordIndex })}>{verse.text}</button>)}
    </div>
    <p className="nr-bs-foot" data-testid="nr-search-foot">{reference.book} · {reference.group} · {reference.testament}</p>
  </>
}
