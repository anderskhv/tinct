/**
 * Primer and summary as cards (DESIGN-RULES.md 6.6, 8.1, 8.3; INTERACTION.md R-103; NEW-BEHAVIOUR.md N-30): the
 * primer opens from "⁂ primer · summary" under a chapter head, the summary from "summary" at a chapter end (above
 * it on the spread), from the head's "summary" under the head. Production's chapter notes in a new card: the same
 * request, cache and store (labChapterNotes.ts `fetchChapterNotes`, `storedChapterNotes`, the reader's AI settings
 * through `aiPrefsFor`), what LabChapterNotesSheet does with them, drawn as the frames draw them:
 *
 * - Primer: each beat under its title, in teal small caps; a beat that is a list ("Words") on one line, each item's
 *   term in italic and its gloss after it, the items joined by " · " (F055–F057).
 * - Summary: the beats' texts as paragraphs, without their titles (the frames show none; QUESTIONS.md Q-S4-4).
 *
 * Failures and limits are part c's lines (`../settings`): this card hands them the state and the retry.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ChapterNotesBeat, ChapterNotesRequest } from '../../../../chapterNotes'
import { fetchChapterNotes, storedChapterNotes, type ChapterNotesResult } from '../../../labChapterNotes'
import { aiPrefsFor } from '../../../labAiPrefs'
import { isUserBookId } from '../../../userBook/userBookId'
import { fetchOwnChapterNotes, isOwnChapterNotesKind, type OwnChapterNotesSource } from '../../../userBook/ownChapterNotes'
import { keepChapterNotes } from '../../../labChapterNotes'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { NrCardPlacement } from '../seam'
import { NrAiCard, type NrAiCardProps, type NrCardAnchor } from './NrAiCard'
import { NrWait } from '../states/NrWait'
import { NrCardFailure } from './NrCardFailure'
import { NrCardStars } from './NrPassageCard'
import { nrAiNotice, nrReadOnline } from '../states/nrAiNotice'
import { LabChatError } from '../../../labCompanion'

/** One item of a list beat, "hypos: low spirits": the term in italic, then its gloss. */
function NrListItem({ item }: { item: string }) {
  const cut = item.indexOf(': ')
  if (cut <= 0) return <>{item}</>
  return <><i>{item.slice(0, cut)}</i> {item.slice(cut + 2)}</>
}

export function NrChapterNotesBody({ kind, beats }: { kind: 'primer' | 'summary'; beats: readonly ChapterNotesBeat[] }) {
  if (kind === 'summary') return <div className="nr-card-answer" data-testid="nr-card-answer">
    {beats.map((beat, i) => <p key={i}><NrEmphasis text={beat.text} /></p>)}
  </div>
  return <div className="nr-card-answer" data-testid="nr-card-answer">
    {beats.map((beat, i) => <BeatBlock key={i} beat={beat} />)}
  </div>
}

/** A beat's text with its *emphasis* in italic (a primer's terms: "*hypos* low spirits · *spleen* gloom"). */
export function NrEmphasis({ text }: { text: string }) {
  const parts = text.split(/\*([^*\n]+)\*/)
  return <>{parts.map((part, i) => i % 2 ? <i key={i}>{part}</i> : part)}</>
}

function BeatBlock({ beat }: { beat: ChapterNotesBeat }) {
  const items = beat.items?.length ? beat.items : null
  return <>
    {beat.title && <h4>{beat.title}</h4>}
    <p>{items ? items.map((item, i) => <span key={i}>{i > 0 && ' · '}<NrListItem item={item} /></span>) : <NrEmphasis text={beat.text} />}</p>
  </>
}

/** The pause before the one unseen second try of a chapter's notes. */
export const NR_NOTES_RETRY_MS = 1200

export type NrChapterNotesState =
  | { state: 'loading' }
  | { state: 'ok'; beats: ChapterNotesBeat[] }
  | { state: 'error'; allowanceUsed: boolean; resting: boolean; status: number }

/** Production's chapter-notes request for this card, with the reader's AI settings (LabChapterNotesSheet). */
export function useNrChapterNotes(asked: ChapterNotesRequest, options: { readToken?: () => Promise<string | null>; own?: OwnChapterNotesSource; onReady?: (beats: ChapterNotesBeat[]) => void }) {
  const request = useMemo<ChapterNotesRequest>(() => {
    const ai = aiPrefsFor(asked.kind === 'primer' ? 'primer' : 'summary')
    return ai ? { ...asked, ai } : asked
  }, [asked])
  const [result, setResult] = useState<NrChapterNotesState>(() => {
    const beats = storedChapterNotes(request)
    return beats ? { state: 'ok', beats } : { state: 'loading' }
  })
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const ready = useRef(options.onReady)
  ready.current = options.onReady
  useEffect(() => { if (result.state === 'ok') ready.current?.(result.beats) }, [result])
  const { readToken, own } = options
  const load = useCallback(() => {
    setResult({ state: 'loading' })
    const notes: Promise<ChapterNotesResult> = own && isOwnChapterNotesKind(request.kind)
      ? fetchOwnChapterNotes(request.kind, own, { readToken }).then(answer => { if (answer.ok) keepChapterNotes(request, answer.beats); return answer })
      : isUserBookId(request.bookId) ? Promise.resolve<ChapterNotesResult>({ ok: false, status: 0 })
      : fetchChapterNotes(request, { readToken })
    // One more try, unseen, when the first one timed out or the server failed (owner, Anders, 18 Dec 2026: a Summary
    // said "could not be loaded" and Try again then worked): the card is not shown while it waits, so the second try
    // is part of the same wait. Never after a refusal, a limit or an allowance at zero.
    const again = (answer: ChapterNotesResult): Promise<ChapterNotesResult> => answer.ok || answer.allowanceUsed || answer.resting || answer.guest || !(answer.status === 0 || answer.status === 202 || answer.status >= 500) || isUserBookId(request.bookId) || !nrReadOnline()
      ? Promise.resolve(answer)
      : new Promise<void>(resolve => setTimeout(resolve, NR_NOTES_RETRY_MS)).then(() => live.current ? fetchChapterNotes(request, { readToken }) : answer)
    void notes.then(again).then(answer => {
      if (!live.current) return
      setResult(answer.ok ? { state: 'ok', beats: answer.beats }
        : { state: 'error', allowanceUsed: answer.allowanceUsed === true, resting: answer.resting === true, status: answer.status })
    })
  }, [request, readToken, own])
  useEffect(() => { if (result.state === 'loading') load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return { result, retry: load }
}

export interface NrChapterNotesCardProps {
  request: ChapterNotesRequest
  /** primer, or summary (the chapter end's and the head's summary alike). */
  kind: 'primer' | 'summary'
  placement: NrCardPlacement
  anchor?: NrCardAnchor
  onClose: () => void
  readToken?: () => Promise<string | null>
  own?: OwnChapterNotesSource
  onReady?: (beats: ChapterNotesBeat[]) => void
  /** The ask field, given the beats shown (LabApp's follow-up: the card is kept as an explanation, then asked). */
  field?: (beats: ChapterNotesBeat[] | null) => ReactNode
  /** The follow-ups asked from the card and their answers. */
  thread?: ReactNode
  /** Part c's line for a failure, a limit or an allowance at zero, with production's retry. */
  failure?: (state: Extract<NrChapterNotesState, { state: 'error' }>, retry: () => void) => ReactNode
  account?: NrAiCardProps['account']
  /** A whole book's card (scope `book:<name>`): the book's name before the label, "Colossians · Primer". */
  scopeLabel?: string
}

/** Widths on a page, from the frames (measurements.md § 2: primer F055 430, summary F059 440). */
const PAGE_WIDTH = { primer: 430, summary: 440 } as const

export function NrChapterNotesCard({ request, kind, placement, anchor, onClose, readToken, own, onReady, field, thread, failure, account, scopeLabel }: NrChapterNotesCardProps) {
  const t = useReaderText()
  const { result, retry } = useNrChapterNotes(request, { readToken, own, onReady })
  const beats = result.state === 'ok' ? result.beats : null
  // Try again in a card that stands on the phone or a page: its notice stays until the notes are whole (NrAiCard).
  const failed = useRef<Extract<NrChapterNotesState, { state: 'error' }> | null>(null)
  if (result.state === 'error') failed.current = result
  else if (result.state === 'ok') failed.current = null
  // The margin reader's card and the phone's sheet stand at once, their wait inside them as Ask's is (Anders, 24 and 25
  // Dec 2026); Try again waits there too. On a page the wait shows on what was pressed.
  const standing = placement === 'column' || placement === 'sheet' || placement === 'scroll-page'
  const shown: NrChapterNotesState = result.state === 'loading' && failed.current && !standing ? failed.current : result
  const noRetry = shown !== result
  return <NrAiCard answerSheet={placement === 'sheet' && shown.state !== 'error'} kind={kind} placement={placement} label={`${scopeLabel ? `${scopeLabel} · ` : ''}${t(kind === 'primer' ? 'card.primer' : 'card.summary')}`} mark
    anchor={anchor} width={PAGE_WIDTH[kind]} onClose={onClose} busy={result.state === 'loading'} waiting={result.state === 'loading' && !standing} loading={result.state === 'loading' && standing} account={account}
    // A card that failed has nothing to follow up on: its notice and Try again alone (owner, Anders, 18 Dec 2026).
    field={shown.state === 'error' ? null : field?.(beats)}>
    {shown.state === 'ok' ? <NrChapterNotesBody kind={kind} beats={shown.beats} />
      : shown.state === 'loading' ? standing ? <NrCardStars /> : <NrWait />
      : failure ? failure(shown, noRetry ? () => {} : retry)
      : <NrCardFailure onRetry={noRetry ? () => {} : retry} notice={nrAiNotice({
        error: shown.allowanceUsed ? new LabChatError('allowance_used') : shown.resting ? new LabChatError('ai_resting') : null,
        surface: 'card', action: kind, online: nrReadOnline() })} />}
    {/* Follow-ups above the field, so the field stands under the latest answer (owner ruling 11 Dec 2026). */}
    {thread}
  </NrAiCard>
}
