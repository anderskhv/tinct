/**
 * Catch me up as a timeline (NEW-BEHAVIOUR.md N-33; INTERACTION.md R-104; F181, F182, F186, F187, F191, F192): one
 * entry per finished chapter (grey dot on a hairline rail, "chapter 1 · loomings", one or two sentences), then an
 * open ring with "you are here" and the place ("Chapter 4 — The Counterpane, 34% in"; "…, at the start" at 0%).
 * Earlier chapters fold to one line on the spread and the phone; the latest finished chapter shows in full; a tap
 * opens a folded one. In the margin card every entry shows in full (F182).
 *
 * This is the card's body only: the AI card shell (label "⁂ catch me up", – and ×, the ask field "Ask a follow-up"
 * with microphone, talk and send) is the shared card of slice S4 part a, in its three placements (a header panel on
 * the spread, a notes-column card in the margin reader, a bottom card on the phone).
 *
 * The entries come exactly as production fetches them (LabCatchUpSheet.tsx): production's plan (catchUp.ts
 * catchUpPlan, never anything at or past the reader's chapter), production's requests (labCatchUp.ts
 * fetchCatchUpEntry: `/api/lab-catch-up` per earlier unit, `/api/lab-recap` for the current one), its concurrency,
 * cool-down and one retry of a 502. It reads the place once, at open, and never writes one.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Section } from '../../../../types'
import { catchUpBeforePlace, catchUpPlan, catchUpSeparateWorks, catchUpUnits, type CatchUpEntry } from '../../../../catchUp'
import { AI_ALLOWANCE_ENFORCED } from '../../../../aiAllowanceSwitch'
import type { LabChapter } from '../../../labSource'
import { buildOwnCatchUp, ownCatchUpPlan, type OwnCatchUpPlanStep } from '../../../userBook/ownCatchUp'
import type { UserBookChapter } from '../../../userBook/userEdition'
import {
  CATCH_UP_COOLDOWN_MS,
  CATCH_UP_INITIAL_WANTED,
  CATCH_UP_RETRY_MS,
  catchUpContextText,
  catchUpShouldCoolDown,
  fetchCatchUpEntry,
  nextCatchUpKeys,
  rememberedCatchUp,
  type CatchUpEntryResult,
  type CatchUpLoadState,
} from '../../../labCatchUp'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import { nrCatchUpEntryLabel, nrCatchUpPlace } from './catchUpModel'
import { NrAiFailureLine } from './NrQuietLine'
import { NrWait } from './NrWait'
import { nrAiNotice } from './nrAiNotice'
import { LabChatError } from '../../../labCompanion'

export type NrCatchUpPlacement = 'panel' | 'margin' | 'phone'

export interface NrCatchUpProps {
  bookId: string
  editionKey: string
  bookTitle?: string
  chapters: LabChapter[]
  sections?: Section[]
  chapterNumber: number
  /** The current chapter's title as production labels it ("Chapter 4 — The Counterpane"). */
  chapterTitle: string
  paragraphIndex: number
  completed: boolean
  paragraphs?: readonly string[]
  form?: string | null
  /** The foot line's percentage of the chapter (rule 5.8: one figure for one measure; ERRATA F186, F192). */
  chapterPercent: number
  readToken?: () => Promise<string | null>
  own?: { hex: string; chapters: readonly UserBookChapter[]; title: string }
  placement: NrCatchUpPlacement
  /** Hears what the timeline shows (`catchUpContextText`), for the follow-up field, as production's Chat button does. */
  onShown?: (text: string) => void
  /** Hears how many chapters come before the place (0: only "you are here"), once, when the card opens. */
  onEntries?: (count: number) => void
  /** What an earlier drawing of this timeline already held (the card held back while it filled, NrCatchUpCard). */
  seed?: Record<string, NrCatchUpEntryState>
  onStates?: (states: Record<string, NrCatchUpEntryState>) => void
  /** Hears whether an entry it asked for is still on its way. */
  onFilling?: (filling: boolean) => void
}

export interface NrCatchUpEntryState { state: CatchUpLoadState; summary?: string; allowanceUsed?: true; resting?: true; status?: number }
type EntryState = NrCatchUpEntryState
type Entry = CatchUpEntry | { kind: 'own'; key: string; title: string; bookHex: string; steps: OwnCatchUpPlanStep[] }

export function NrCatchUp(props: NrCatchUpProps) {
  const { bookId, editionKey, bookTitle, chapters, sections, chapterNumber, paragraphIndex, completed, paragraphs, form, readToken, placement } = props
  const t = useReaderText()
  // The place is read once, when the card opens (production's sheet does the same).
  const [entries] = useState<Entry[]>(() => {
    if (props.own) {
      const { hex, chapters, title } = props.own
      const steps = ownCatchUpPlan({ chapters, chapterNumber, paragraphIndex, completed })
      return steps.length ? [{ kind: 'own', key: hex, bookHex: hex, title, steps }] : []
    }
    const units = catchUpUnits({ title: bookTitle || bookId, chapters, sections, bible: bookId === 'bible' })
    return catchUpPlan({
      bookId, editionKey, bookTitle, units, chapters, chapterNumber, paragraphIndex, completed,
      currentParagraphs: paragraphs ?? null,
      separateWorks: catchUpSeparateWorks({ bookId, form }),
    }).filter(entry => catchUpBeforePlace(entry, chapterNumber))
  })
  const [place] = useState(() => nrCatchUpPlace(t, props.chapterTitle, props.chapterPercent))
  const onEntries = useRef(props.onEntries)
  useLayoutEffect(() => { onEntries.current?.(entries.length) }, [entries])
  const keys = useMemo(() => entries.map(entry => entry.key), [entries])
  const [states, setStates] = useState<Record<string, EntryState>>(() => {
    const initial: Record<string, EntryState> = {}
    for (const entry of entries) {
      const summary = entry.kind === 'own' ? null : rememberedCatchUp(entry)
      const held = props.seed?.[entry.key]
      if (summary) initial[entry.key] = { state: 'ok', summary }
      else if (held && (held.state === 'ok' || held.state === 'error' || held.state === 'empty')) initial[entry.key] = held
    }
    return initial
  })
  const [wanted, setWanted] = useState<Set<string>>(() => new Set(keys.slice(-CATCH_UP_INITIAL_WANTED).concat(keys.slice(0, CATCH_UP_INITIAL_WANTED))))
  const [coolUntil, setCoolUntil] = useState(0)
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set())
  const toggle = useCallback((key: string) => setOpen(prev => {
    const next = new Set(prev)
    if (!next.delete(key)) next.add(key)
    return next
  }), [])
  const bodyRef = useRef<HTMLDivElement>(null)
  const tokenRef = useRef<Promise<string | null> | null>(null)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  // Entries near the visible part of the timeline are the ones worth asking for (production's observer).
  useEffect(() => {
    const body = bodyRef.current
    if (!body || typeof IntersectionObserver !== 'function') return
    const observer = new IntersectionObserver(items => {
      const seen = items.filter(item => item.isIntersecting).map(item => (item.target as HTMLElement).dataset.key).filter((key): key is string => !!key)
      if (seen.length) setWanted(prev => seen.every(key => prev.has(key)) ? prev : new Set([...prev, ...seen]))
    }, { rootMargin: '320px 0px' })
    body.querySelectorAll<HTMLElement>('[data-key]').forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [keys])

  const inflight = useRef(new Set<string>())
  const load = useCallback((entry: Entry) => {
    if (inflight.current.has(entry.key)) return
    inflight.current.add(entry.key)
    setStates(prev => ({ ...prev, [entry.key]: { state: 'loading' } }))
    void (async () => {
      let token: string | null = null
      if ((entry.kind === 'own' || entry.kind === 'current' || AI_ALLOWANCE_ENFORCED) && readToken) {
        tokenRef.current ??= readToken().catch(() => null)
        token = await tokenRef.current
      }
      let result: CatchUpEntryResult
      if (entry.kind === 'own') {
        const own = await buildOwnCatchUp({ bookHex: entry.bookHex, bookTitle, steps: entry.steps, token, cancelled: () => !mounted.current })
        result = own.ok ? { ok: true, summary: own.recap } : own
      } else {
        result = await fetchCatchUpEntry(entry, { token })
        // One more try, unseen, after a timeout or a server failure (it was after a 502 only; owner, 18 Dec 2026): never
        // after a refusal, a limit, an allowance at zero or an entry with nothing to say.
        if (!result.ok && !result.empty && !result.beyond && !result.allowanceUsed && !result.resting && (result.status === 0 || result.status >= 500) && mounted.current) {
          await new Promise(resolve => setTimeout(resolve, CATCH_UP_RETRY_MS))
          if (mounted.current) result = await fetchCatchUpEntry(entry, { token })
        }
      }
      inflight.current.delete(entry.key)
      if (!mounted.current) return
      if (!result.ok && catchUpShouldCoolDown(result.status)) setCoolUntil(Date.now() + CATCH_UP_COOLDOWN_MS)
      setStates(prev => ({
        ...prev,
        [entry.key]: result.ok ? { state: 'ok', summary: result.summary } : result.empty || result.beyond ? { state: 'empty' }
          : result.allowanceUsed ? { state: 'error', allowanceUsed: true } : result.resting ? { state: 'error', resting: true } : { state: 'error', status: result.status },
      }))
    })()
  }, [bookTitle, readToken])

  useEffect(() => {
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
  }, [coolUntil, entries, keys, load, states, wanted])

  const shown = catchUpContextText(entries.map(entry => ({
    title: entry.title,
    summary: states[entry.key]?.state === 'ok' ? states[entry.key]?.summary : undefined,
  })))
  const shownRef = useRef(props.onShown)
  shownRef.current = props.onShown
  useEffect(() => { shownRef.current?.(shown) }, [shown])

  const visible = entries.filter(entry => states[entry.key]?.state !== 'empty')
  const latest = visible[visible.length - 1]?.key
  // The entries fill in reading order, each seen as it fills (owner ruling 11 Dec 2026: they came in "random order",
  // and filled out of sight). An answer that came early waits for the entries before it; the first one still on its
  // way shows the wait. An entry that is not asked for yet (far from view in a long book) holds nothing up.
  let waiting: string | null = null
  const shownInOrder = new Set<string>()
  for (const entry of visible) {
    const state = states[entry.key]?.state ?? 'idle'
    if (waiting) break
    if (state === 'ok' || state === 'error') { shownInOrder.add(entry.key); continue }
    if (state === 'loading' || wanted.has(entry.key)) waiting = entry.key
  }
  const fillingRef = useRef({ onFilling: props.onFilling, onStates: props.onStates })
  fillingRef.current = { onFilling: props.onFilling, onStates: props.onStates }
  const filling = waiting !== null
  useLayoutEffect(() => { fillingRef.current.onFilling?.(filling) }, [filling])
  useEffect(() => { fillingRef.current.onStates?.(states) }, [states])
  const folds = placement !== 'margin'
  return <div ref={bodyRef} className={`nr-catch-up is-${placement}`} data-testid="nr-catch-up">
    <ol className="nr-catch-up-line">
      {visible.map(entry => {
        const arrived = states[entry.key]
        const status = shownInOrder.has(entry.key) ? arrived : undefined
        const folded = folds && entry.key !== latest && !open.has(entry.key)
        return <li key={entry.key} className="nr-catch-up-entry" data-testid="nr-catch-up-entry" data-key={entry.key} data-state={status?.state ?? 'idle'}
          {...(folds && entry.key !== latest ? { 'data-folded': folded ? 'true' : 'false' } : {})}>
          {folds && entry.key !== latest
            ? <button type="button" className="nr-catch-up-label is-fold" aria-expanded={!folded} onClick={() => toggle(entry.key)}>{nrCatchUpEntryLabel(entry.title)}</button>
            : <span className="nr-catch-up-label">{nrCatchUpEntryLabel(entry.title)}</span>}
          {status?.state === 'ok'
            ? <p className={`nr-catch-up-text${folded ? ' is-line' : ''}`} onClick={folded ? () => toggle(entry.key) : undefined}>{status.summary}</p>
            : status?.state === 'error'
              ? <NrAiFailureLine notice={nrAiNotice({
                error: status.allowanceUsed ? new LabChatError('allowance_used') : status.resting ? new LabChatError('ai_resting') : null,
                surface: 'card', action: 'catch-up', online: typeof navigator === 'undefined' || navigator.onLine !== false,
              })} onRetry={() => { setCoolUntil(0); load(entry) }} />
              // Every entry's slot from the start, so nothing below moves when the text arrives (production); the one
              // filling now shows the wait.
              : entry.key === waiting ? <div className="nr-catch-up-text is-filling" data-testid="nr-catch-up-filling"><NrWait /></div>
              : <p className="nr-catch-up-text is-reserved" aria-hidden="true" />}
        </li>
      })}
      <li className="nr-catch-up-entry is-here" data-testid="nr-catch-up-entry" data-here="true">
        <span className="nr-catch-up-label">{t('card.youAreHere')}</span>
        <p className="nr-catch-up-text">{place}</p>
      </li>
    </ol>
  </div>
}
