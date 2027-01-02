import { NR_ASK_WIDTH } from './placement'
/**
 * The cards on a passage (DESIGN-RULES.md 11.7–11.10; INTERACTION.md R-101, R-102, R-110, R-118–R-121; MOTION.md
 * M-28, M-29; NEW-BEHAVIOUR.md N-31): Explain, Simplify, Evaluate, Counterpoint, Define and Ask, drawn in the one card
 * shell (NrAiCard). Every answer is production's: the same request (LabApp's `phoneCompanion`, useLabAsk
 * `explainSelection`), the same save (`keep`), the same follow-up (the chat's own turns), only the look is new.
 *
 * - Explain: label "explain" with no ⁂ (rule 11.7); the answer as paragraphs.
 * - Evaluate: "⁂ evaluate"; the answer's Markdown with its verdict in bold, and its "Sources:" list as source lines,
 *   "source · {title}" (nr.ai.sourceLine, so Danish reads "kilde ·").
 * - Counterpoint, Simplify: "⁂ counterpoint", "⁂ simplify".
 * - Define: the Explain card's shell with the label "define" (owner, 16 Dec 2026, over rule 11.8's no-heading); the word, the sense that fits the passage first marked "here", the dictionary's
 *   other senses numbered, then "Ask about this word" (R-118). Never saved (R-120), but for one asked a question in Scroll (`pop`).
 * - Ask: "ask" with the quoted passage while the reader types; once asked "⁂ ask", the question in italic above the
 *   answer (F102–F110).
 *
 * While an answer is pending the card shows the wait dots (M-28); while it streams, a caret after its last word (M-29).
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../../i18n/readerCopy'
import { parseContextualLookup, splitDefinition } from '../../../../components/reader/contextualLookup'
import type { NrCardPlacement } from '../seam'
import { NrAiCard, type NrAiCardProps, type NrCardAnchor } from './NrAiCard'
import { NrStars, NrStreamCaret, NrWait } from '../states/NrWait'
import { NrCardFailure } from './NrCardFailure'
import { NrSearchingLine, NrWebSources, nrIsWebSearchStatus, nrWebSourcesOf } from '../states/NrWebSources'
import { nrAiNotice, nrReadOnline, type NrAiAction } from '../states/nrAiNotice'

export type NrPassageKind = 'explain' | 'simplify' | 'evaluate' | 'counterpoint' | 'define' | 'ask' | 'primer' | 'summary'

/** Inline Markdown of an answer: **bold** and *italic*. */
export function NrInline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|_[^_\n]+_)/)
  return <>{parts.map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <b key={i}>{part.slice(2, -2)}</b>
    if (/^\*[^*]+\*$/.test(part) || /^_[^_]+_$/.test(part)) return <i key={i}>{part.slice(1, -1)}</i>
    return part
  })}</>
}

/** An answer's paragraphs, and the sources an Evaluate answer lists under "Sources:". */
export function nrAnswerParts(text: string): { paragraphs: string[]; sources: string[] } {
  const lines = text.replace(/\r/g, '').split('\n')
  const at = lines.findIndex(line => /^\s*(\*\*)?sources?:?(\*\*)?\s*$/i.test(line))
  const body = at >= 0 ? lines.slice(0, at) : lines
  const sources = at >= 0
    ? lines.slice(at + 1).map(line => line.replace(/^\s*[-*•]\s+/, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim()).filter(Boolean)
    : []
  const paragraphs = body.join('\n').split(/\n\s*\n/).map(part => part.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean)
  return { paragraphs, sources }
}

export function NrAnswer({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const t = useReaderText()
  // Chat's web search line at the answer's foot (webSources.ts), drawn apart; a card's retry is its own field.
  const web = nrWebSourcesOf(text)
  const searched = web.sources.length > 0 || web.searchFailure !== null
  const { paragraphs, sources } = nrAnswerParts(searched ? web.body : text)
  return <>
    <div className="nr-card-answer" data-testid="nr-card-answer">
      {paragraphs.map((paragraph, i) => <p key={i}><NrInline text={paragraph} />{streaming && i === paragraphs.length - 1 && !sources.length && !searched && <NrStreamCaret />}</p>)}
    </div>
    {sources.length > 0 && <div className="nr-card-sources">
      {sources.map((source, i) => <div key={i} className="nr-card-source" data-testid="nr-card-source"><span className="nr-card-source-word">{t('nr.ai.source')} · </span><NrInline text={source} /></div>)}
    </div>}
    {searched && <NrWebSources part={web} place="card" />}
  </>
}

// Measure the real typeset reply in its own column. Keep partial lines out of sight and
// out of the accessibility tree until the first screen is full. Once revealed, never hide it again.
function FirstReply({ text, pending, waitLine = null }: { text: string; pending: boolean; waitLine?: string | null }) {
  const t = useReaderText()
  const probe = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)
  const waiting = pending && !full
  useLayoutEffect(() => {
    const holder = probe.current
    const body = holder?.closest<HTMLElement>('.nr-card-body')
    const answer = holder?.querySelector<HTMLElement>('.nr-card-answer')
    if (!waiting || !holder || !body || !answer) return
    const check = () => {
      const room = body.getBoundingClientRect().bottom - holder.getBoundingClientRect().top
      // Require a following line so the last visible line isn't still being written.
      if (body.clientHeight && answer.offsetHeight > Math.max(room, 0) + parseFloat(getComputedStyle(answer).lineHeight)) setFull(true)
    }
    const observer = new ResizeObserver(check)
    observer.observe(answer)
    observer.observe(body)
    check()
    return () => observer.disconnect()
  }, [waiting])
  if (!waiting) return <NrAnswer text={text} />
  return <>
    <div className="nr-ask-probe" aria-hidden="true" ref={probe}><NrAnswer text={text} /></div>
    {nrIsWebSearchStatus(waitLine) && !text.trim()
      ? <div className="nr-ask-stars is-searching" role="status" aria-label={t('nr.ai.preparing')}><NrSearchingLine place="card" /></div>
      : <div className="nr-ask-stars" role="status" aria-label={t('nr.ai.preparing')}><NrStars /></div>}
  </>
}

/** The wait inside a card that stands: the moving stars where the answer will be. */
export function NrCardStars({ line = null }: { line?: string | null } = {}) {
  const t = useReaderText()
  // A web search's wait is its one quiet line in place of the stars, as in the chat (the approved search-state mockup).
  if (nrIsWebSearchStatus(line)) return <div className="nr-wait nr-ask-stars is-searching" role="status" aria-label={t('nr.ai.preparing')}><NrSearchingLine place="card" /></div>
  return <div className="nr-wait nr-ask-stars" role="status" aria-label={t('nr.ai.preparing')}><NrStars /></div>
}

export type NrStreamState = 'loading' | 'streaming' | 'ready' | 'error'

/** Production's answer stream for a card (marginPhone PhoneStreamAnswer): loading, streaming, ready, failed. */
export function useNrStream(request: ((onDelta: (text: string) => void) => Promise<string>) | null, onReady?: (answer: string) => void) {
  const [answer, setAnswer] = useState('')
  const [state, setState] = useState<NrStreamState>('loading')
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)
  const requestRef = useRef(request)
  requestRef.current = request
  const readyRef = useRef(onReady)
  readyRef.current = onReady
  const asked = !!request
  useEffect(() => {
    if (!requestRef.current) return
    let live = true
    setState('loading'); setAnswer(''); setError(null)
    void requestRef.current(text => { if (live && text) { setAnswer(text); setState('streaming') } }).then(text => {
      if (!live) return
      setAnswer(text); setState('ready'); readyRef.current?.(text)
    }).catch(failure => { if (live) { setError(failure); setState('error') } })
    return () => { live = false }
  }, [attempt, asked])
  return { answer, state, error, retry: () => setAttempt(n => n + 1) }
}

/** The define card's senses: the one that fits the passage first (from the contextual lookup's "Here, …"), then the
 *  dictionary's others, numbered (R-118). */
export function nrDefineSenses(lookup: string, dictionary: readonly string[] | undefined): { here: string | null; others: string[] } {
  const parsed = lookup ? parseContextualLookup(lookup) : null
  const definition = parsed && parsed.kind === 'definition' ? parsed.definition : ''
  const hereMatch = /(?:^|[.;]\s+)Here,\s*([^]*?)$/i.exec(definition)
  const here = hereMatch ? hereMatch[1].trim() : (definition || null)
  const same = (a: string, b: string) => a.replace(/[.\s]+$/, '').toLowerCase() === b.replace(/[.\s]+$/, '').toLowerCase()
  const others = (dictionary ?? []).filter(sense => !(here && same(sense, here)))
  return { here, others }
}

/** The one sense the Define card shows (D15, Anders, 17 Dec 2026: "only show the definition that's relevant"): the
 *  contextual one, "Here, …"; the dictionary's first sense only when the lookup gave none. */
export function nrDefineShown(lookup: string, dictionary: readonly string[] | undefined): { here: boolean; sense: string | null } {
  const { here, others } = nrDefineSenses(lookup, dictionary)
  return here ? { here: true, sense: here } : { here: false, sense: others[0] ?? null }
}

/** A person or a place answers in its own form (contextualLookup.ts), not as a word's definition: a name, who or what it is
 *  here, and why. The card showed the word alone for these (Anders, 25 Dec 2026: "Nicolaitans", "Pergamum"). */
export function nrDefineNamed(lookup: string): { name: string; role: string; text: string } | null {
  const parsed = lookup ? parseContextualLookup(lookup) : null
  if (parsed?.kind === 'person') return { name: parsed.name, role: parsed.subtitle, text: parsed.body }
  if (parsed?.kind === 'place') return { name: parsed.name, role: '', text: parsed.description }
  return null
}

/** The lookup says nothing the card can show by itself: it waits for the dictionary's sense. */
const needsDictionary = (lookup: string) => !nrDefineNamed(lookup) && !nrDefineSenses(lookup, undefined).here

export function NrDefineBody({ word, lookup, dictionary }: { word: string; lookup: string; dictionary?: readonly string[] }) {
  const named = nrDefineNamed(lookup)
  if (named) return <div className="nr-card-answer is-define" data-testid="nr-card-answer">
    <div className="nr-define-word">{named.name}</div>
    {named.role && <div className="nr-define-role">{named.role}</div>}
    <div className="nr-define-sense is-here">{named.text}</div>
  </div>
  const { here, sense } = nrDefineShown(lookup, dictionary)
  const { pos, sense: shown } = nrDefinePos(lookup, here ? sense : null)
  return <div className="nr-card-answer is-define" data-testid="nr-card-answer">
    <div className="nr-define-word">{word}{pos && <> <span className="nr-define-pos" data-testid="nr-define-pos"><span aria-hidden="true">·</span> {pos}</span></>}</div>
    {/* The sense starts its line: no "here" before it (owner, Anders, 18 Dec 2026: "we should drop the colored 'here'"). */}
    {sense && <div className={`nr-define-sense${here ? ' is-here' : ''}`}>{here ? shown : sense}</div>}
  </div>
}

/** The part of speech the lookup's definition opens with ("Noun. A resin …"), for beside the headword, and the card's
 *  sense without it (Anders, 1 Jan 2027: "put noun up next to the word itself in a smaller font and grey"). Only a
 *  label the prompt's own form gives is taken (splitDefinition: capitalised, then a stop); anything else stays text. */
export function nrDefinePos(lookup: string, sense: string | null): { pos: string; sense: string | null } {
  const parsed = lookup ? parseContextualLookup(lookup) : null
  if (parsed?.kind !== 'definition') return { pos: '', sense }
  const { pos, label } = splitDefinition(parsed.definition)
  if (!pos) return { pos: '', sense }
  const rest = sense && sense.startsWith(label) ? sense.slice(label.length).trim() : sense
  return { pos: pos.charAt(0).toUpperCase() + pos.slice(1), sense: rest || sense }
}

export interface NrPassageCardProps {
  /** Open the phone sheet immediately, keeping all partial answers off screen. */
  immediate?: boolean
  kind: NrPassageKind
  placement: NrCardPlacement
  anchor?: NrCardAnchor
  /** The passage's words, quoted on an Ask card before it is asked. */
  passage: string
  /** Production's answer request (`phoneCompanion`); absent for Ask, whose answers are the chat's turns. */
  request?: (onDelta: (text: string) => void) => Promise<string>
  onReady?: (answer: string) => void
  /** Define: the word and the dictionary's senses (useDefine). */
  word?: string
  /** Define: the dictionary's senses; null while they are still being fetched (it matters only when the contextual lookup gave no sense). */
  dictionary?: readonly string[] | null
  /** Ask, and every follow-up: the conversation's turns from this card. */
  turns?: readonly { id: string; role: 'user' | 'assistant'; content: string }[]
  pending?: boolean
  /** The status line while an answer is pending (M-28: "I’ll look that up."). */
  waitLine?: string | null
  field?: ReactNode
  /** Part c's line for a failed answer, with production's retry; a plain line without it. */
  failure?: (error: unknown, retry: () => void) => ReactNode
  /** Anything under the field (a quiet line from part c). */
  after?: ReactNode
  /** Under the answer, above the field: part c's "Kept on this device only" line (N-36, F255: the board's .cb .ql8). */
  under?: ReactNode
  onClose: () => void
  account?: NrAiCardProps['account']
  /** A follow-up or an Ask that failed: the quiet line under its question (R-182). */
  turnFailure?: ReactNode
  /** A guest's question kept at the limit (the field still holds it): the card is as wide as an asked one (F275). */
  kept?: boolean
  /** S7b's page layout (`one` | `tall` | `flat`), when not the spread: the tablet held upright measures its own widths. */
  pane?: string | null
  /** The card is shown, its wait over (NrAiCard). */
  onShown?: () => void
  /** The notes column's bin (NrAiCard). */
  onRemove?: () => void
  /** Define as a small pop-up under its word (Scroll on a desktop, before it is asked anything): 380 wide. */
  pop?: boolean
}

/** Widths on a page, from the frames (measurements.md § 2; F088 400, F091 420, F094 440, F095 460, F102 420, F103 440).
 * The tablet held upright (S7b's one tall page, F033) draws Explain 430 wide; the spread's widths are unchanged. */
export function nrPassageCardWidth(kind: NrPassageKind, answered: boolean, pane?: string | null): number {
  // The phone held sideways: every card 300 wide (measurements.md "Card, phone sideways"; F027).
  if (pane === 'sideways') return 300
  if (kind === 'explain' || kind === 'simplify') return pane === 'tall' ? 430 : 400
  if (kind === 'define') return 420
  // Ask widens once its question is asked (F103 answered, F275 refused at the guest limit: both 440).
  if (kind === 'ask') return answered ? NR_ASK_WIDTH : 420
  if (kind === 'primer') return 430
  if (kind === 'summary') return 440
  return answered ? 460 : 440
}

/** The Define pop-up's width in Scroll (the approved mockup). */
export const NR_DEFINE_POP_WIDTH = 380

const LABEL = { explain: 'bar.explain', simplify: 'bar.simplify', evaluate: 'nr.more.factcheck' as ReaderCopyKey, counterpoint: 'more.counterpoint', define: 'more.define', ask: 'bar.ask', primer: 'card.primer', summary: 'card.summary' } as const

export function NrPassageCard({ kind, immediate = false, placement, anchor, passage, request, onReady, word, dictionary, turns = [], pending = false, waitLine, field, failure, after, under, onClose, account, turnFailure, kept = false, pane = null, onShown, onRemove, pop = false }: NrPassageCardProps) {
  const t = useReaderText()
  const stream = useNrStream(kind === 'ask' ? null : request ?? null, onReady)
  // An answer is added whole (owner ruling, Anders, 18 Dec 2026): no dots, no words arriving in the card. In the
  // margin reader too (owner feedback 18 Dec 2026, over that ruling's exception for it).
  const allTurns = turns.filter(turn => turn.content.trim())
  const arriving = pending && allTurns[allTurns.length - 1]?.role === 'assistant'
  const direct = kind === 'ask' && (placement === 'page' || placement === 'scroll-page' || placement === 'column') && allTurns.filter(turn => turn.role === 'user').length === 1
  const shownTurns = arriving ? allTurns.slice(0, -1) : allTurns
  const lastIsQuestion = shownTurns[shownTurns.length - 1]?.role === 'user'
  const asked = kind === 'ask' && shownTurns.length > 0
  // A submitted desktop question owns its final card immediately. Keep phone sheet behaviour separate.
  const firstOnWay = !immediate && !direct && kind === 'ask' && pending && !shownTurns.some(turn => turn.role === 'assistant')
  const stars = <NrCardStars />
  // A question's wait: a web search shows its line ("⁂ Searching the web…") in place of the stars.
  const askStars = <NrCardStars line={waitLine} />
  const waitingForReply = pending && lastIsQuestion && (!direct || immediate)
  const answered = asked && !firstOnWay
  // Explain has no ⁂ (rule 11.7); Ask gains it with its question (F102 against F103); define, like Explain, has none (owner, 16 Dec 2026).
  const mark = kind !== 'explain' && kind !== 'define' && (kind !== 'ask' || answered)
  // Try again in a card that stands: its notice stays, the wait shows on "Try again", until the answer is whole.
  const failed = useRef<unknown>(null)
  if (stream.state === 'error') failed.current = stream.error
  else if (stream.state === 'ready') failed.current = null
  const failureOf = (error: unknown, retry: () => void) => failure ? failure(error, retry)
    : <NrCardFailure notice={nrAiNotice({ error, surface: 'card', action: (kind === 'simplify' ? 'explain' : kind) as NrAiAction, online: nrReadOnline() })} onRetry={retry} />
  const body = (() => {
    if (kind === 'ask') {
      if (!answered) return null
      return <>
        {shownTurns.map((turn, i) => turn.role === 'user'
          ? <p key={turn.id} className="nr-card-question" data-testid="nr-card-question">{turn.content}</p>
          : <NrAnswer key={turn.id} text={turn.content} streaming={pending && i === shownTurns.length - 1} />)}
        {waitingForReply ? askStars : direct && pending && lastIsQuestion && <FirstReply text={arriving ? allTurns[allTurns.length - 1].content : ''} pending={pending} waitLine={waitLine} />}
        {!pending && lastIsQuestion && turnFailure}
      </>
    }
    if (stream.state === 'loading' || stream.state === 'streaming') return immediate ? stars : failed.current != null ? failureOf(failed.current, () => {}) : <NrWait line={waitLine} />
    // Part c's quiet line where the answer would be (R-182–R-184, N-36, N-37); offline it offers no retry.
    if (stream.state === 'error') return failureOf(stream.error, stream.retry)
    // A definition with no sense of its own waits for the dictionary's.
    if (immediate && kind === 'define' && dictionary === null && needsDictionary(stream.answer)) return stars
    if (kind === 'define') return <NrDefineBody word={word ?? passage} lookup={stream.answer} dictionary={dictionary ?? undefined} />
    return <NrAnswer text={stream.answer} />
  })()
  // Follow-ups asked from an answered card: the chat's turns under the answer.
  const thread = kind !== 'ask' && shownTurns.length > 0 ? <div className="nr-card-thread">
    {shownTurns.map((turn, i) => turn.role === 'user'
      ? <p key={turn.id} className="nr-card-question" data-testid="nr-card-question">{turn.content}</p>
      : <NrAnswer key={turn.id} text={turn.content} streaming={pending && i === shownTurns.length - 1} />)}
    {waitingForReply && askStars}
    {!pending && lastIsQuestion && turnFailure}
  </div> : null
  // A card that failed is its notice and Try again alone: there is nothing to follow up on (owner, Anders, 18 Dec
  // 2026; it was so only offline, F268 against F252). While Try again is on its way the card stays as it stood.
  const offlineFailed = kind !== 'ask' && (stream.state === 'error' || (failed.current != null && stream.state !== 'ready'))
  // Its own answer is on its way into a card that already stands.
  const loading = kind === 'ask' ? pending && !shownTurns.some(turn => turn.role === 'assistant')
    : stream.state === 'loading' || stream.state === 'streaming' || (kind === 'define' && dictionary === null && stream.state === 'ready' && needsDictionary(stream.answer))
  // On the phone and in the notes column a question on its way is the card alone, no field, until the answer comes
  // (F110, F109 against F108 on the spread).
  return <NrAiCard answerSheet={immediate && placement === 'sheet' && !offlineFailed} kind={kind} placement={placement} label={t(LABEL[kind])} mark={mark} pop={pop && kind === 'define'}
    anchor={anchor} asked={firstOnWay ? 0 : shownTurns.filter(turn => turn.role === 'user').length} askFirst={kind === 'ask' && !answered} width={pop && kind === 'define' ? NR_DEFINE_POP_WIDTH : nrPassageCardWidth(kind, kind === 'ask' ? answered || kept : true, pane)} onClose={onClose} busy={stream.state === 'loading' && kind !== 'ask'} waiting={firstOnWay || (!immediate && kind !== 'ask' && loading)} loading={immediate && loading} account={account} onShown={onShown} onRemove={onRemove}
    lead={kind === 'ask' && !answered && passage ? <p className="nr-card-quote" data-testid="nr-card-quote" data-compare="flow">“{passage}”</p> : null}
    field={offlineFailed ? null : field} after={after}>
    {body}
    {under}
    {/* Follow-ups above the field, so the field stands under the latest answer (owner ruling 11 Dec 2026). */}
    {thread}
  </NrAiCard>
}
