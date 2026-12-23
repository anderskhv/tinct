import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useReaderWindow } from './useReaderWindow'
import { LabPhoneCard } from './marginPhone/LabPhoneCard'
import './labCatchUp.css'
import type { LanguageCode } from '../i18n/languages'
import { useReaderText } from '../i18n/useReaderCopy'

/** The whole book's Primer, from the book's start actions (Anders, 9 Nov 2026). */
export const BOOK_PRIMER_TITLE = 'Primer'
/** The book's people, from the title page's whole-book line (Anders, 16 Dec 2026): the front matter's People page. */
export const BOOK_CHARACTERS_TITLE = 'Character gallery'

/**
 * A Tinct book's introduction as the library shows it (`/lab/library_2/primer-data/<id>.en.json`, authored and
 * reviewed per book, no AI): its opening, how the book unfolds, and its people. Static: costs nothing to open.
 * A reader whose answers are in Danish (Danish step 1) gets the book's `<id>.da.json` instead, the English one
 * where a book has none.
 */
export interface BookPrimerData {
  opening: string
  structure: Array<{ title: string; text: string }>
  people: Array<{ name: string; role?: string; text?: string }>
}

export function bookPrimerUrl(bookId: string, language: LanguageCode = 'en'): string {
  return `/lab/library_2/primer-data/${encodeURIComponent(bookId)}.${language}.json`
}

const memory = new Map<string, BookPrimerData | null>()

/** Only the fields the card draws, each checked; anything malformed is no primer. */
export function parseBookPrimer(raw: unknown): BookPrimerData | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  if (typeof value.opening !== 'string' || !value.opening.trim()) return null
  const rows = (list: unknown) => Array.isArray(list) ? list.filter((row): row is Record<string, unknown> => !!row && typeof row === 'object') : []
  return {
    opening: value.opening.trim(),
    structure: rows(value.structure).filter(row => typeof row.title === 'string' && typeof row.text === 'string').map(row => ({ title: String(row.title), text: String(row.text) })),
    people: rows(value.people).filter(row => typeof row.name === 'string').map(row => ({ name: String(row.name), ...(typeof row.role === 'string' ? { role: row.role } : {}), ...(typeof row.text === 'string' ? { text: row.text } : {}) })),
  }
}

const memoryKey = (bookId: string, language: LanguageCode) => language === 'en' ? bookId : `${language}:${bookId}`

/** The book's primer in `language`; in English where the book has none in it. */
export async function loadBookPrimer(bookId: string, fetchImpl: typeof fetch = fetch, language: LanguageCode = 'en'): Promise<BookPrimerData | null> {
  const key = memoryKey(bookId, language)
  if (memory.has(key)) return memory.get(key) ?? null
  try {
    const response = await fetchImpl(bookPrimerUrl(bookId, language))
    const data = response.ok ? parseBookPrimer(await response.json()) : null
    if (!data && language !== 'en') return loadBookPrimer(bookId, fetchImpl)
    memory.set(key, data)
    return data
  } catch {
    return language !== 'en' ? loadBookPrimer(bookId, fetchImpl) : null
  }
}

/** Whether the book has an introduction to show (read once per page; the pill offers Primer only then). */
export function useBookPrimerAvailable(bookId: string | null): boolean {
  const [available, setAvailable] = useState(() => !!bookId && !!memory.get(bookId))
  useEffect(() => {
    if (!bookId) { setAvailable(false); return }
    let live = true
    void loadBookPrimer(bookId).then(data => { if (live) setAvailable(!!data) })
    return () => { live = false }
  }, [bookId])
  return available
}

export function bookPrimerText(title: string, data: BookPrimerData): string {
  return [`${title}`, data.opening, ...data.structure.map(row => `${row.title}: ${row.text}`)].join('\n\n')
}

export function bookCharactersText(title: string, data: BookPrimerData): string {
  return [`${title}`, ...data.people.map(person => `${person.name}${person.role ? ` (${person.role})` : ''}${person.text ? `: ${person.text}` : ''}`)].join('\n\n')
}

export function LabBookPrimerSheet({ bookId, bookTitle, language = 'en', card, renderCard, embedded = !!renderCard, view = 'primer', peopleInPrimer = false, onClose, follow, thread, onReady }: {
  bookId: string
  /**
   * The old reader (frozen in this release) keeps the people at the foot of the Primer, as before 16 Dec 2026: it has no
   * Character gallery to open them from. The new reader leaves them to the gallery.
   */
  peopleInPrimer?: boolean
  /**
   * 'primer': the introduction and how the book unfolds (the whole-book Primer); 'characters': the book's people, the
   * Character gallery. Since 16 Dec 2026 the people are the gallery's, not the Primer's (Anders, leather book).
   */
  view?: 'primer' | 'characters'
  bookTitle: string
  /** The reader's answer language (the Sprog resolved against the edition): which primer file is read. */
  language?: LanguageCode
  /** The phone: shown as the bottom card with this label. */
  card?: { label: string }
  renderCard?: (body: ReactNode, field?: ReactNode) => ReactNode
  embedded?: boolean
  onClose: () => void
  follow?: (shown: () => string) => ReactNode
  thread?: ReactNode
  onReady?: (text: string) => void
}) {
  const t = useReaderText()
  const [data, setData] = useState<BookPrimerData | null | undefined>(() => memory.get(memoryKey(bookId, language)))
  const windowRef = useReaderWindow<HTMLElement>('catchup', !card && !embedded)
  useEffect(() => {
    let live = true
    void loadBookPrimer(bookId, fetch, language).then(result => { if (live) setData(result) })
    return () => { live = false }
  }, [bookId, language])
  useEffect(() => {
    if (embedded || card) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, embedded, onClose])
  const characters = view === 'characters'
  const asText = (loaded: BookPrimerData) => characters ? bookCharactersText(`${BOOK_CHARACTERS_TITLE} · ${bookTitle}`, loaded) : bookPrimerText(`${BOOK_PRIMER_TITLE} · ${bookTitle}`, loaded)
  const shown = () => data ? asText(data) : ''
  const readyRef = useRef(onReady); readyRef.current = onReady
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (data) readyRef.current?.(asText(data)) }, [data, bookTitle, characters])
  const body = (
    <div className={renderCard ? "nr-card-answer lab-book-primer" : "lab-v2-sheet-body lab-book-primer"} data-testid="lab-book-primer-body">
      {data === undefined ? <span className="lab-catch-up-placeholder" aria-hidden="true"><i /><i /><i /></span>
        : data === null ? <p className="lab-book-primer-none">{t('card.noPrimer')}</p>
          : characters
            ? <ul className="lab-book-primer-people is-gallery" data-testid="lab-book-characters">
                {data.people.map(person => <li key={person.name}><strong>{person.name}</strong>{person.role ? <> · <i>{person.role}</i></> : ''}{person.text && <p>{person.text}</p>}</li>)}
              </ul>
            : <>
            <p className="lab-book-primer-opening">{data.opening}</p>
            {data.structure.length > 0 && <ol className="lab-book-primer-parts">
              {data.structure.map(row => <li key={row.title}><h3>{row.title}</h3><p>{row.text}</p></li>)}
            </ol>}
            {peopleInPrimer && data.people.length > 0 && <>
              <h3 className="lab-book-primer-head">{t('card.people')}</h3>
              <ul className="lab-book-primer-people">
                {data.people.map(person => <li key={person.name}><strong>{person.name}</strong>{person.role ? ` · ${person.role}` : ''}</li>)}
              </ul>
            </>}
          </>}
      {thread}
    </div>
  )
  if (renderCard) return renderCard(body, follow?.(shown))
  if (embedded) return <>{body}{follow?.(shown)}</>
  if (card) return <LabPhoneCard label={card.label} kind="book-primer" onClose={onClose} foot={follow?.(shown)} testId="lab-phone-card">{body}</LabPhoneCard>
  return (
    <div className="lab-v2-sheet-layer lab-catch-up-layer" data-testid="lab-book-primer-layer">
      <button type="button" className="lab-super-scrim" aria-label={t('sheet.close')} onClick={onClose} />
      <section ref={windowRef} className="lab-v2-sheet lab-catch-up" data-testid="lab-book-primer" aria-label={`${t(characters ? 'card.characters' : 'card.primer')} · ${bookTitle}`}>
        <div className="lab-v2-head is-titled" data-reader-window-handle>
          <h2 className="lab-v2-title">{t(characters ? 'card.characters' : 'card.primer')}</h2>
          <button type="button" className="lab-v2-dismiss" aria-label={t('sheet.close')} onClick={onClose}>×</button>
        </div>
        {body}
        {follow && <div className="lab-catch-up-foot is-follow">{follow(shown)}</div>}
      </section>
    </div>
  )
}
