import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Section } from '../types'
import { catchUpBeforePlace, catchUpPlan, catchUpSeparateWorks, catchUpUnits, type CatchUpEntry } from '../catchUp'
import type { LabChapter } from './labSource'
import { useReaderWindow } from './useReaderWindow'
import { LabBalanceEmptyLine, LabGuestAiUsedUpLine } from './LabAiUsageBar'
import { LAB_COPY } from './labCopy'
import { RowIcon } from './LabSuperMenu.tsx'
import {
  CATCH_UP_COOLDOWN_MS,
  CATCH_UP_RETRY_MS,
  catchUpContextText,
  catchUpEntryWords,
  catchUpReserveText,
  CATCH_UP_INITIAL_WANTED,
  CATCH_UP_STORED_WAIT_MS,
  catchUpShouldCoolDown,
  fetchCatchUpEntry,
  fetchStoredCatchUpEntries,
  nextCatchUpKeys,
  rememberedCatchUp,
  type CatchUpLoadState,
} from './labCatchUp'
import './labCatchUp.css'
import { LabPhoneCard } from './marginPhone/LabPhoneCard'
import { FREE_MODE } from './freeMode/freeModeContext'
import { useReaderText } from '../i18n/useReaderCopy'

export const CATCH_UP_TITLE = 'Catch me up'
/** The whole book's Summary, from the book's start actions. */
export const BOOK_SUMMARY_TITLE = 'Summary'

export interface LabCatchUpSheetProps {
  bookId: string
  editionKey: string
  bookTitle?: string
  chapters: LabChapter[]
  sections?: Section[]
  chapterNumber: number
  paragraphIndex: number
  /** The reader finished the current chapter. The current chapter is never recapped either way (`catchUpPlan`). */
  completed: boolean
  /** The current chapter's paragraphs in `editionKey` (unused by the plan: the current chapter is never recapped). */
  paragraphs?: readonly string[]
  /** The book's library form (`libraryTaxonomy.ts`); a collection of separate works is recapped one work at a time. */
  form?: string | null
  readToken?: () => Promise<string | null>
  onClose: () => void
  /** Chat and Talk carry what the sheet has shown (`catchUpContextText`), as Explain does. */
  onChat: (text: string) => void
  onTalk: (text: string) => void
  /** Opens where the reader can top up (the account sheet); links the balance line shown at zero. */
  onTopUp?: () => void
  /** The phone's margin mode: shown as the bottom card (marginPhone/LabPhoneCard), with this label. */
  card?: { label: string }
  embedded?: boolean
  onReady?: (text: string) => void
  /**
   * The last row: the follow-up field with mic, Talk and send, given what the card shows; in
   * place of the sheet's Chat and Talk buttons (iPhone feedback, 21 Oct 2026).
   */
  follow?: (shown: () => string) => ReactNode
  /** The follow-ups asked from the card and their answers, under the timeline (margin card or phone sheet). */
  thread?: ReactNode
  /**
   * The whole book's Summary (start actions, Anders 9 Nov 2026): the same timeline over every chapter, the last ones
   * included, ending at the book's end instead of "You are here". The reader chose it, so it is not held to their place.
   */
  wholeBook?: boolean
}

/**
 * `allowanceUsed`: refused at zero (402 allowance_used, only while the AI allowance is on).
 * `resting`: a provider limit, or a ceiling that could not be checked (503 ai_resting).
 * `guest`: a guest's free AI is spent for today (503 ai_resting, cause guest_ceiling): the sign-in line.
 */
interface EntryState { state: CatchUpLoadState; summary?: string; allowanceUsed?: true; resting?: true; guest?: true }

/**
 * "Catch me up": a timeline of what has been read, oldest at the top, ending
 * at "You are here" (scope: `catchUp.ts`). It is an overlay only — it reads the place
 * it was opened at and never writes one, so opening and closing it cannot
 * move the reader.
 */
export function LabCatchUpSheet(props: LabCatchUpSheetProps) {
  const { bookId, editionKey, bookTitle, chapters, sections, chapterNumber, paragraphIndex, completed, paragraphs, form, readToken, onClose, onChat, onTalk, onTopUp, card, follow, thread, embedded = false, onReady, wholeBook = false } = props
  const t = useReaderText()
  const sheetTitle = t(wholeBook ? 'card.summary' : 'card.catchUp')
  // The place is captured once, when the sheet opens.
  const [entries] = useState<CatchUpEntry[]>(() => {
    const units = catchUpUnits({ title: bookTitle || bookId, chapters, sections, bible: bookId === 'bible' })
    if (wholeBook) {
      const last = chapters[chapters.length - 1]
      return last ? catchUpPlan({ bookId, editionKey, bookTitle, units, chapters, chapterNumber: last.number, wholeBook: true }) : []
    }
    return catchUpPlan({
      bookId, editionKey, bookTitle, units,
      chapters, chapterNumber, paragraphIndex, completed,
      currentParagraphs: paragraphs ?? null,
      separateWorks: catchUpSeparateWorks({ bookId, form }),
    // Never anything at or past the reader's chapter, whatever the plan says.
    }).filter(entry => catchUpBeforePlace(entry, chapterNumber))
  })
  const keys = useMemo(() => entries.map(entry => entry.key), [entries])
  const [states, setStates] = useState<Record<string, EntryState>>(() => {
    const initial: Record<string, EntryState> = {}
    for (const entry of entries) {
      const summary = rememberedCatchUp(entry)
      if (summary) initial[entry.key] = { state: 'ok', summary }
    }
    return initial
  })
  const [wanted, setWanted] = useState<Set<string>>(() => new Set(keys.slice(0, CATCH_UP_INITIAL_WANTED)))
  // The whole book's Summary first takes every entry already written (one stored lookup, never the model), so only
  // the missing entries the reader can see are generated, a few at a time (Anders, 9 Dec 2026: one Summary must not
  // write, or pay for, the whole Bible). The catch-up timeline is a few entries and asks for them directly.
  const [storedChecked, setStoredChecked] = useState(() => !wholeBook || entries.every(entry => !!states[entry.key]))
  useEffect(() => {
    if (storedChecked) return
    let live = true
    const done = () => { if (live) setStoredChecked(true) }
    const timer = window.setTimeout(done, CATCH_UP_STORED_WAIT_MS)
    void fetchStoredCatchUpEntries(entries.filter(entry => !states[entry.key])).then(found => {
      if (!live) return
      if (Object.keys(found).length) setStates(prev => {
        const next = { ...prev }
        for (const [key, summary] of Object.entries(found)) if (next[key]?.state !== 'ok') next[key] = { state: 'ok', summary }
        return next
      })
      done()
    })
    return () => { live = false; window.clearTimeout(timer) }
    // Once, when the sheet opens: the entries and the states it started with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [coolUntil, setCoolUntil] = useState(0)
  // Earlier parts start folded to one line; a tap opens one.
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set())
  const toggle = useCallback((key: string) => setOpen(prev => {
    const next = new Set(prev)
    if (!next.delete(key)) next.add(key)
    return next
  }), [])
  const bodyRef = useRef<HTMLDivElement>(null)
  const windowRef = useReaderWindow<HTMLElement>('catchup', true)
  const tokenRef = useRef<Promise<string | null> | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (embedded) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, embedded])

  // Entries near the visible part of the timeline are the ones worth asking for. Measured against the viewport, so
  // whichever box scrolls (the sheet's body, a phone card, the margin) clips them: with the body as root, a body that
  // does not scroll itself (the phone card, the margin) held every entry "visible", and the whole book was asked for.
  useEffect(() => {
    const body = bodyRef.current
    if (!body || typeof IntersectionObserver !== 'function') return
    const observer = new IntersectionObserver(items => {
      const seen = items.filter(item => item.isIntersecting).map(item => (item.target as HTMLElement).dataset.key).filter((key): key is string => !!key)
      if (seen.length) setWanted(prev => seen.every(key => prev.has(key)) ? prev : new Set([...prev, ...seen]))
    }, { root: null, rootMargin: '320px 0px' })
    body.querySelectorAll<HTMLElement>('[data-key]').forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [keys])

  // Requests in flight, by entry key. The ref, not rendered state, is what
  // stops an entry being asked for twice between two renders.
  const inflight = useRef(new Set<string>())
  const load = useCallback((entry: CatchUpEntry) => {
    if (inflight.current.has(entry.key)) return
    inflight.current.add(entry.key)
    setStates(prev => ({ ...prev, [entry.key]: { state: 'loading' } }))
    void (async () => {
      let token: string | null = null
      // Every entry carries the session: a signed-in reader's entries draw on their own allowance, never the guest ceiling.
      if (readToken) {
        tokenRef.current ??= readToken().catch(() => null)
        token = await tokenRef.current
      }
      let result = await fetchCatchUpEntry(entry, { token })
      // A summary that failed for no reason the reader can act on (a 502) is asked for once more before Retry shows.
      if (!result.ok && result.status === 502 && mounted.current) {
        await new Promise(resolve => setTimeout(resolve, CATCH_UP_RETRY_MS))
        if (mounted.current) result = await fetchCatchUpEntry(entry, { token })
      }
      inflight.current.delete(entry.key)
      if (!mounted.current) return
      if (!result.ok && catchUpShouldCoolDown(result.status)) setCoolUntil(Date.now() + CATCH_UP_COOLDOWN_MS)
      setStates(prev => ({
        ...prev,
        [entry.key]: result.ok ? { state: 'ok', summary: result.summary } : result.empty || result.beyond ? { state: 'empty' }
          : result.allowanceUsed ? { state: 'error', allowanceUsed: true } : result.resting ? { state: 'error', resting: true } : result.guest ? { state: 'error', guest: true } : { state: 'error' },
      }))
    })()
  }, [readToken])

  // Start what is wanted, in reading order, a few at a time.
  useEffect(() => {
    if (!storedChecked) return
    const wait = coolUntil - Date.now()
    if (wait > 0) {
      const timer = window.setTimeout(() => setCoolUntil(0), wait)
      return () => window.clearTimeout(timer)
    }
    const plain: Record<string, CatchUpLoadState> = {}
    for (const key of keys) plain[key] = inflight.current.has(key) ? 'loading' : states[key]?.state ?? 'idle'
    for (const key of nextCatchUpKeys({ keys, states: plain, wanted })) {
      const entry = entries.find(item => item.key === key)
      if (entry) load(entry)
    }
  }, [coolUntil, entries, keys, load, states, wanted, storedChecked])
  // A resting AI (a provider limit, or a ceiling that could not be checked) is said once, under the first entry it held back, as the quiet
  // line the phone cards use (LabPhoneCards PhoneStreamAnswer): no Retry, and nothing under the other entries it held.
  const firstResting = entries.find(entry => states[entry.key]?.state === 'error' && states[entry.key]?.resting)?.key ?? null

  const shownText = () => catchUpContextText(entries.map(entry => ({
    title: entry.title,
    summary: states[entry.key]?.state === 'ok' ? states[entry.key]?.summary : undefined,
  })))

  const timeline = (
        <div ref={bodyRef} className="lab-v2-sheet-body lab-catch-up-body" data-testid="lab-catch-up-body">
          <ol className="lab-catch-up-timeline">
            {entries.map(entry => {
              const status = states[entry.key]
              // Nothing to summarise there: no entry, never the model's words about it.
              if (status?.state === 'empty') return null
              const folded = entry.kind === 'unit' && entry.folded === true
              const expanded = folded && open.has(entry.key)
              return (
                <li key={entry.key} className={`lab-catch-up-entry is-${entry.kind}${folded ? ' is-folded' : ''}`} data-key={entry.key}
                  data-state={status?.state ?? 'idle'} data-testid="lab-catch-up-entry"
                  {...(folded ? { 'data-expanded': expanded ? 'true' : 'false' } : {})}>
                  <span className="lab-catch-up-dot" aria-hidden="true" />
                  <h3 className="lab-catch-up-title">{folded ? (
                    <button type="button" className="lab-catch-up-fold" data-testid="lab-catch-up-fold" aria-expanded={expanded}
                      onClick={() => toggle(entry.key)}>{entry.title}</button>
                  ) : entry.title}</h3>
                  {status?.state === 'ok' ? (
                    folded && !expanded
                      // One line: the part's recap, cut to fit; the tap opens it.
                      ? <p className="lab-catch-up-text is-line" onClick={() => toggle(entry.key)}>{status.summary}</p>
                      : <p className="lab-catch-up-text">{status.summary}</p>
                  ) : status?.state === 'error' && status.resting ? (
                    entry.key === firstResting ? <p className="lab-catch-up-balance is-quiet" data-testid="lab-catch-up-resting">{LAB_COPY.aiResting}</p> : null
                  ) : status?.state === 'error' ? (<>
                    {status.allowanceUsed && <LabBalanceEmptyLine onTopUp={onTopUp} testId="lab-catch-up-balance" />}
                    {status.guest && <LabGuestAiUsedUpLine testId="lab-catch-up-guest" />}
                    <button type="button" className="lab-catch-up-retry" data-testid="lab-catch-up-retry" onClick={() => { setCoolUntil(0); load(entry) }}>{t('card.retry')}</button>
                  </>) : (
                    // Every entry's slot, in reading order, from the start: a quiet placeholder the size of the
                    // longest entry it can hold, so nothing below moves when the text arrives (Anders, 4 Nov 2026).
                    <span className="lab-catch-up-placeholder is-reserved" aria-hidden="true" data-testid="lab-catch-up-placeholder" data-words={catchUpEntryWords(entry)}>
                      <span className="lab-catch-up-reserve">{catchUpReserveText(catchUpEntryWords(entry))}</span>
                    </span>
                  )}
                </li>
              )
            })}
            {!wholeBook && <li className="lab-catch-up-here" data-testid="lab-catch-up-here">
              <span className="lab-catch-up-dot" aria-hidden="true" />
              {t('card.youAreHere')}
            </li>}
          </ol>
          {thread}
        </div>
  )
  const foot = follow ? <div className="lab-catch-up-foot is-follow">{follow(shownText)}</div> : (
        <div className="lab-catch-up-foot lab-chapter-notes-foot">
          <button type="button" className="lab-chapter-notes-tool" data-testid="lab-catch-up-chat" aria-label={t('menu.chat')} onClick={() => onChat(shownText())}><RowIcon id="chat" /></button>
          {/* Free reading mode offers no Talk (freeMode.ts). */}
          {!FREE_MODE && <button type="button" className="lab-chapter-notes-tool" data-testid="lab-catch-up-talk" aria-label={t('menu.talk')} onClick={() => onTalk(shownText())}><RowIcon id="talk" /></button>}
        </div>
  )
  const readyText = shownText()
  const readyRef = useRef(onReady); readyRef.current = onReady
  useEffect(() => { if (readyText) readyRef.current?.(readyText) }, [readyText])
  if (embedded) return <>{timeline}{follow?.(shownText)}</>
  if (card) return <LabPhoneCard label={card.label} kind={wholeBook ? 'book-summary' : 'catchup'} onClose={onClose} foot={follow?.(shownText)} testId="lab-phone-card">{timeline}</LabPhoneCard>
  return (
    <div className="lab-v2-sheet-layer lab-catch-up-layer" data-testid="lab-catch-up-layer">
      <button type="button" className="lab-super-scrim" data-testid="lab-catch-up-scrim" aria-label={t('sheet.close')} onClick={onClose} />
      <section ref={windowRef} className="lab-v2-sheet lab-catch-up" data-testid="lab-catch-up" data-layer="catchup" aria-label={sheetTitle}>
        <div className="lab-v2-head is-titled" data-reader-window-handle>
          <h2 className="lab-v2-title">{sheetTitle}</h2>
          <button type="button" className="lab-v2-dismiss" data-testid="lab-catch-up-close" aria-label={t('sheet.close')} onClick={onClose}>×</button>
        </div>
        {timeline}
        {foot}
      </section>
    </div>
  )
}
