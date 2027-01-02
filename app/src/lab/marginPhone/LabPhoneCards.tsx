import type { QuizTurn } from '../../companion/companionRequest'
import { NoteField } from '../notes/NoteField'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type MutableRefObject } from 'react'
import type { LabAskTurn } from '../labAsk'
import { aiRefusalOfError, LabChatError } from '../labCompanion'
import { LAB_COPY } from '../labCopy'
import { LabGuestAiUsedUpLine } from '../LabAiUsageBar'
import { useDraft, type DraftStore } from '../labDraftStore'
import { layoutTrace } from '../labLayoutTrace'
import { PHONE_CARD_BUSY_ATTR, PhoneAnswer, PhoneFollow, PhoneWait, type PhoneFollowProps } from './LabPhoneCard'
import type { PhoneCardRange } from './phoneCardPassage'
import type { CharacterSelection, NamesakeNotice, ReleasedCard } from '../../services/characters/characterCards'
import { subtitleRepeatsBody } from '../../services/characters/cardSubtitle'
import { HeadwordLabel } from '../../components/reader/DefinitionFallback'
import type { LanguageCode } from '../../i18n/languages'
import { readerText, type ReaderCopyKey } from '../../i18n/readerCopy'
import { useReaderText } from '../../i18n/useReaderCopy'

/** The streamed lead already displays this initial saved projection. Keep it
 * in storage/chat, but omit the duplicate below the live card's answer. */
export function liveCardFollowupTurns(turns: LabAskTurn[], openedAt: number): LabAskTurn[] {
  const id = `mc_react_${openedAt}`
  const initial = turns.find(turn => turn.id === `${id}:0`)
  const hidden = new Set([`${id}:0`])
  if (initial?.role === 'user') hidden.add(`${id}:1`)
  return turns.filter(turn => !hidden.has(turn.id))
}

/** The passage a card is about: the words, where they are, and the chapter around them. */
export interface PhonePassage {
  text: string
  paragraphIndex: number
  chapterNumber: number
  chapterLabel: string
  editionKey: string
  paragraphs: string[]
  /** Where the words are, underlined on the page while the card is open (phoneCardPassage.ts). */
  ranges?: PhoneCardRange[]
  /** Chosen in Compare's column. */
  compare?: boolean
}

export type PhoneAnswerKind = 'explain' | 'simplify' | 'factcheck' | 'counterpoint'

export type PhoneCard =
  | { kind: PhoneAnswerKind; passage: PhonePassage; openedAt: number }
  | { kind: 'define'; passage: PhonePassage; word: string; /** The pressed use of `word`, marked in its sentence (labDefineOccurrence.ts). */ inSentence?: string; namesakes?: NamesakeNotice; openedAt: number }
  | { kind: 'ask'; passage: PhonePassage; openedAt: number;
      /** The new reader's Ask field that had grown into a card when it was sent: the card stands where it stood. */
      from?: { left: number; top: number; bottom: number; below: boolean; word: { left: number; top: number } | null } }
  | { kind: 'quiz'; passage: PhonePassage | null; chapterNumber: number; chapterLabel: string; openedAt: number }
  | { kind: 'note'; passage: PhonePassage; highlightId: string; created: boolean }
  | { kind: 'chapter-note'; chapterNumber: number; chapterLabel: string }

/** The card's name in its label (the margin reader's KINDS). */
export const PHONE_CARD_NAMES: Record<PhoneCard['kind'], string> = {
  explain: 'Explain', simplify: 'Simplify', factcheck: 'Evaluate', counterpoint: 'Counterpoint',
  define: 'Define', ask: 'Ask', quiz: 'Quiz me', note: 'Note', 'chapter-note': 'Note',
}

/** The card's name in the copy table (i18n/readerCopy.ts): PHONE_CARD_NAMES is its English column. */
const PHONE_CARD_COPY: Record<PhoneCard['kind'], ReaderCopyKey> = {
  explain: 'card.explain', simplify: 'card.simplify', factcheck: 'card.factcheck', counterpoint: 'card.counterpoint',
  define: 'card.define', ask: 'card.ask', quiz: 'card.quiz', note: 'card.note', 'chapter-note': 'card.note',
}
/** The card's name in the reader's interface language. Saved cards keep the English name (PHONE_CARD_NAMES). */
export function phoneCardName(kind: PhoneCard['kind'], lang: LanguageCode = 'en'): string {
  return readerText(lang, PHONE_CARD_COPY[kind])
}

/**
 * The same released snapshot and cutoff-limited gallery as the desktop character popup.
 *
 * Its links (design B, Anders, 27 Nov 2026): "← Ananias", the person the reader tapped, above the name once the
 * reader has moved to someone else from the gallery, and above the gallery's own heading; and one link under the
 * card's text, "People so far →", which opens the gallery (it lists only people met up to this passage).
 */
export function PhoneCharacterBody({ character, renderFollow, single = false }: { character: CharacterSelection; single?: boolean; renderFollow: (card: ReleasedCard) => ReactNode }) {
  const [gallery, setGallery] = useState(false)
  const [galleryId, setGalleryId] = useState<string | null>(null)
  const card = galleryId ? character.gallery.find(entry => entry.card.id === galleryId)?.card : character.card
  const t = useReaderText()
  const roles: Record<string, string> = { central: t('card.roleCentralFigure'), major: t('card.roleMajorFigure'), supporting: t('card.roleSupportingFigure'), reference: t('card.roleMinorFigure') }
  const nonFigureRoles: Record<string, string> = { central: t('card.roleCentral'), major: t('card.roleMajor'), supporting: t('card.roleSupporting'), reference: t('card.roleMinor') }
  const roleLabel = card?.role ? (['person', 'spirit', 'deity'].includes(card.kind) ? roles : nonFigureRoles)[card.role] : null
  if (single && card) return <div className="nr-card-answer" data-testid="nr-person">
    <div className="nr-define-word">{card.name}{roleLabel && <span className="nr-card-made-in"> · {roleLabel}</span>}</div>
    {card.subtitle && !subtitleRepeatsBody(card.subtitle, card.body) && <p><i>{card.subtitle}</i></p>}
    <p>{card.body}</p>
  </div>
  const backToTapped = (from: 'gallery' | 'person') => (
    <button type="button" className="lab-pcard-link lab-pcard-character-back" aria-label={t('card.backTo', { name: character.card.name })}
      onClick={() => { layoutTrace('char-nav', { to: 'back', from }); setGalleryId(null); setGallery(false) }}>
      <span aria-hidden="true">← </span>{character.card.name}
    </button>
  )
  return <div className="popup-character lab-pcard-character" data-testid="lab-phone-character-body">
    {gallery ? <>
      {backToTapped('gallery')}
      <h2>{t('card.peopleSoFar')}</h2>
      <div className="popup-character-gallery">
        {[true, false].map(inPassage => {
          const entries = character.gallery.filter(entry => entry.inPassage === inPassage)
          return entries.length ? <section key={String(inPassage)}><h3>{inPassage ? t('card.inPassage') : t('card.introducedBy')}</h3>{entries.map(({ card: entry }, index) =>
            // The tapped person chosen again in the gallery is the card the reader started from: no way back to show.
            <button type="button" key={entry.id} onClick={() => { layoutTrace('char-nav', { to: 'person', inPassage, i: index }); setGalleryId(entry.id === character.card.id ? null : entry.id); setGallery(false) }}><strong>{entry.name}</strong><span>{entry.subtitle}</span></button>,
          )}</section> : null
        })}
      </div>
    </> : card && <>
      {galleryId && backToTapped('person')}
      {/* "Mary Magdalene · Major figure", as the desktop popup (Anders, 18 Nov 2026). */}
      <h2 className="popup-character-name">{card.name}<HeadwordLabel label={roleLabel ?? ''} /></h2>
      {card.subtitle && !subtitleRepeatsBody(card.subtitle, card.body) && <p className="popup-character-subtitle">{card.subtitle}</p>}
      <p>{card.body}</p>
      <div className="lab-pcard-character-links">
        <button type="button" className="lab-pcard-link" onClick={() => { layoutTrace('char-nav', { to: 'gallery' }); setGallery(true) }}>{t('card.peopleSoFar')}<span aria-hidden="true"> →</span></button>
      </div>
      {renderFollow(card)}
    </>}
  </div>
}

/**
 * An answer that streams in from the companion, shown as it arrives. `onReady`
 * hears the whole answer once (it is then carried into a follow-up).
 */
export function PhoneStreamAnswer({ request, onReady, plain = false }: { request: (onDelta: (text: string) => void) => Promise<string>; onReady?: (answer: string) => void; /** No bold first sentence (Simplify). */ plain?: boolean }) {
  const t = useReaderText()
  const failedText = t('card.loadFailed')
  const failedRef = useRef(failedText)
  failedRef.current = failedText
  const [answer, setAnswer] = useState('')
  const [status, setStatus] = useState<'loading' | 'streaming' | 'ready' | 'error' | 'resting' | 'guest'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState('')
  const requestRef = useRef(request)
  requestRef.current = request
  const readyRef = useRef(onReady)
  readyRef.current = onReady
  useEffect(() => {
    let active = true
    setStatus('loading'); setAnswer(''); setFailure('')
    void requestRef.current(text => { if (active && text) { setAnswer(text); setStatus('streaming') } }).then(text => {
      if (!active) return
      setAnswer(text); setStatus('ready'); readyRef.current?.(text)
    }).catch(error => { if (active) { setFailure(error instanceof LabChatError ? error.message : failedRef.current); const refusal = aiRefusalOfError(error); setStatus(refusal === 'resting' || refusal === 'guest' ? refusal : 'error') } })
    return () => { active = false }
  }, [attempt])
  return (
    <div className="lab-pcard-stream" data-state={status} data-testid="lab-phone-card-stream" aria-live="polite" aria-busy={status === 'loading' || status === 'streaming'}>
      {answer ? <PhoneAnswer text={answer} plain={plain} /> : status === 'loading' ? <PhoneWait /> : null}
      {status === 'resting' && <p className="lab-pcard-status">{LAB_COPY.aiResting}</p>}
      {status === 'guest' && <LabGuestAiUsedUpLine className="lab-pcard-status" testId="lab-phone-card-guest" />}
      {status === 'error' && <p className="lab-pcard-status">{failure} <button type="button" className="lab-pcard-link" data-testid="lab-phone-card-retry" onClick={() => setAttempt(value => value + 1)}>{t('card.retry')}</button></p>}
    </div>
  )
}

/** The follow-up questions asked from this card and their answers (the chat's own turns). */
export function PhoneThread({ turns, pending }: { turns: LabAskTurn[]; pending: boolean }) {
  const shown = turns.filter(turn => !turn.shownExplanation && !turn.cancelled)
  const waiting = pending && shown[shown.length - 1]?.role !== 'assistant'
  return (
    <>
      {shown.map(turn => turn.role === 'user'
        ? <p key={turn.id} className="lab-pcard-you" data-testid="lab-phone-card-question">{turn.content}</p>
        : <PhoneAnswer key={turn.id} text={turn.content} />)}
      {waiting && <PhoneWait />}
    </>
  )
}

/**
 * The body every passage card shares: what the card shows, then the follow-ups. The passage is not quoted: it
 * stays underlined on the page (LabApp, phoneCardPassage) and the card starts with its title row.
 */
export function PhonePassageBody({ lead, turns, pending }: { lead?: ReactNode; turns: LabAskTurn[]; pending: boolean }) {
  const end = useRef<HTMLDivElement | null>(null)
  const count = turns.length
  useEffect(() => {
    // Margin bodies share the source scroller: revealing their tail would move the book.
    // Phone and paged companion cards retain their own existing tail-follow behavior.
    if (count && !end.current?.closest('.source-margin-rail')) end.current?.scrollIntoView?.({ block: 'end' })
  }, [count])
  return (
    <>
      {lead}
      <PhoneThread turns={turns} pending={pending} />
      {/* While a follow-up is answered, the card holds its height (LabPhoneCard, phoneCardHeight.ts). */}
      <div ref={end} {...(pending ? { [PHONE_CARD_BUSY_ATTR]: '' } : {})} />
    </>
  )
}

/**
 * The follow-up field with its draft: given as `value`, or read from the reader's draft store (`draft`), so a
 * keystroke renders this field and not the reader around it (labDraftStore). `active` false: another card's
 * field, shown empty.
 */
export function PhoneFollowField(props: PhoneFollowProps | (Omit<PhoneFollowProps, 'value'> & { draft: DraftStore; active?: boolean })) {
  if (!('draft' in props)) return <PhoneFollow {...props} />
  const { draft, active, ...rest } = props
  return <StoreFollow store={draft} active={active !== false} {...rest} />
}

function StoreFollow({ store, active, ...rest }: Omit<PhoneFollowProps, 'value'> & { store: DraftStore; active: boolean }) {
  const value = useDraft(store)
  return <PhoneFollow {...rest} value={active ? value : ''} />
}

interface QuizQuestion { q: string; answer: string; why?: string }
const quizQuestionsOf = (list: unknown[]): QuizQuestion[] => list.flatMap(item => {
  const q = item as Record<string, unknown>
  return typeof q?.q === 'string' && typeof q.answer === 'string' ? [{ q: q.q, answer: q.answer, why: typeof q.why === 'string' ? q.why : undefined }] : []
})
/** Quiz me's JSON (companion `quiz`): its questions, or null while it is not whole. */
export function parsePhoneQuiz(text: string): QuizQuestion[] | null {
  const start = text.indexOf('{'), end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as { questions?: unknown }
    const questions = quizQuestionsOf(Array.isArray(parsed.questions) ? parsed.questions : [])
    return questions.length ? questions : null
  } catch { return null }
}
/**
 * The questions whole so far in a quiz that is still being written (the stream): each `{…}` in the "questions" array
 * that has closed. The first question shows as soon as it is whole, not when the last one is (iPhone feedback,
 * 21 Oct 2026: Quiz me took long to arrive).
 */
export function parsePhoneQuizPartial(text: string): QuizQuestion[] {
  const key = /"questions"\s*:\s*\[/.exec(text)
  if (!key) return []
  const found: unknown[] = []
  let depth = 0, from = -1, inString = false, escaped = false
  for (let i = key.index + key[0].length; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') inString = true
    else if (c === '{') { if (depth++ === 0) from = i }
    else if (c === '}') {
      if (--depth === 0 && from >= 0) { try { found.push(JSON.parse(text.slice(from, i + 1))) } catch { /* not whole yet */ } from = -1 }
      if (depth < 0) break
    } else if (c === ']' && depth === 0) break
  }
  return quizQuestionsOf(found)
}
/** A marked answer (companion `quiz_check`). */
export function parsePhoneQuizMark(text: string): { verdict: 'right' | 'nearly' | 'not_yet'; feedback: string } | null {
  const start = text.indexOf('{'), end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as { verdict?: unknown; feedback?: unknown }
    const verdict = parsed.verdict === 'right' || parsed.verdict === 'nearly' || parsed.verdict === 'not_yet' ? parsed.verdict : null
    return verdict ? { verdict, feedback: typeof parsed.feedback === 'string' ? parsed.feedback : '' } : null
  } catch { return null }
}

type QuizResult = { verdict: 'right' | 'nearly' | 'not_yet' | 'shown'; feedback: string; turns?: QuizTurn[]; replies?: number }
const VERDICT_WORD: Record<QuizResult['verdict'], string> = { right: 'Right.', nearly: 'Nearly.', not_yet: 'Not yet.', shown: '' }

/** The questions a phone quiz asks (the companion may write more; the rest are not waited for). */
export const PHONE_QUIZ_LENGTH = 3

/**
 * Quiz me (the margin reader's quiz card): three questions, one at a time.
 * The reader answers in the field (marked by the companion) or shows the
 * answer, then goes on. Once the last question has its result, the score and
 * "Try another quiz" show under it at once (no "See your score" step: Anders,
 * 13 Nov 2026). The card opens at once ("Writing questions…") and the first
 * question shows as soon as it is whole in the stream. The end ends with the
 * follow-up field, as every card; while the last answer can still be discussed,
 * that question's own field stands in for it, above the score.
 */
export function PhoneQuizBody({ request, mark, draft, setDraft, onMic, micOn, inputRef, follow, thread, onComplete }: {
  request: (onDelta: (text: string) => void) => Promise<string>
  mark: (question: QuizQuestion, answer: string, turns?: QuizTurn[]) => Promise<string>
  draft: string
  setDraft: (text: string) => void
  onMic?: () => void
  micOn?: boolean
  inputRef?: MutableRefObject<HTMLTextAreaElement | null>
  /** The end's follow-up field, given the quiz as text (its questions, answers and marks). */
  follow?: (summary: string) => ReactNode
  /** The follow-ups asked from the end and their answers. */
  thread?: ReactNode
  /** One completed result, as soon as the last question is marked or revealed (once per quiz). */
  onComplete?: (summary: string) => void
}) {
  // The card's words in the reader's interface language; the summary handed to the AI stays English (VERDICT_WORD).
  const t = useReaderText()
  const verdictWord = (verdict: QuizResult['verdict']) => verdict === 'shown' ? '' : t(verdict === 'right' ? 'quiz.right' : verdict === 'nearly' ? 'quiz.nearly' : 'quiz.notYet')
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null)
  const [status, setStatus] = useState<'loading' | 'streaming' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<(QuizResult | null)[]>([])
  const [marking, setMarking] = useState(false)
  const [markError, setMarkError] = useState(false)
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null)
  const markingRef = useRef(false)
  const draftRef = useRef(draft)
  draftRef.current = draft
  const requestRef = useRef(request)
  requestRef.current = request
  useEffect(() => {
    let active = true
    let shown = 0
    setStatus('loading'); setQuestions(null); setIndex(0); setResults([]); setMarkError(false)
    void requestRef.current(text => {
      if (!active) return
      const partial = parsePhoneQuizPartial(text).slice(0, PHONE_QUIZ_LENGTH)
      if (partial.length > shown) { shown = partial.length; setQuestions(partial); setStatus(partial.length >= PHONE_QUIZ_LENGTH ? 'ready' : 'streaming') }
    }).then(text => {
      if (!active) return
      const parsed = (parsePhoneQuiz(text) ?? parsePhoneQuizPartial(text)).slice(0, PHONE_QUIZ_LENGTH)
      if (parsed.length) { setQuestions(parsed); setStatus('ready') } else setStatus('error')
    }).catch(() => { if (active) setStatus(current => (current === 'streaming' || current === 'ready') && shown ? 'ready' : 'error') })
    return () => { active = false }
  }, [attempt])
  const writing = status === 'streaming'
  // While the quiz is still being written its length is the one it will have.
  const total = writing ? PHONE_QUIZ_LENGTH : questions?.length ?? 0
  const waitingNext = !!questions && writing && index >= questions.length
  // The question on show. Writing that stopped early, after the reader went on, ends with the last that arrived.
  const at = questions && !writing && index >= questions.length ? questions.length - 1 : index
  const result = results[at] ?? null
  const last = !!questions && !writing && at === questions.length - 1
  // The quiz is done as soon as its last question has a result: the score shows under it at once.
  const done = last && !!result
  const canReply = !!result && result.verdict !== 'right' && result.verdict !== 'shown' && (result.replies ?? 0) < 3
  const right = results.filter(item => item?.verdict === 'right').length
  const answered = results.filter(item => item && item.verdict !== 'shown').length
  const submit = (answer: string) => {
    const question = questions?.[at]
    if (!question || markingRef.current || !answer.trim()) return
    const previous = results[at]
    if (previous && (previous.verdict === 'right' || previous.verdict === 'shown' || (previous.replies ?? 0) >= 3)) return
    markingRef.current = true
    setMarking(true)
    setMarkError(false)
    setPendingAnswer(answer)
    draftRef.current = ''
    setDraft('')
    const failed = () => { setMarkError(true); if (!draftRef.current.trim()) setDraft(answer) }
    const checked = (() => { try { return mark(question, answer.slice(0, previous ? 600 : 2000), previous?.turns) } catch (error) { return Promise.reject(error) } })()
    void checked.then(text => {
      const parsed = parsePhoneQuizMark(text)
      if (!parsed) { failed(); return }
      setResults(current => { const next = [...current]; next[at] = { ...parsed,
        replies: previous ? (previous.replies ?? 0) + 1 : 0,
        turns: [...(previous?.turns ?? []), { role: 'reader', text: answer.slice(0, 600) }, { role: 'grader', text: parsed.feedback.slice(0, 600), verdict: parsed.verdict }],
      }; return next })
    }).catch(failed).finally(() => { markingRef.current = false; setMarking(false); setPendingAnswer(null) })
  }
  const summary = () => (questions ?? []).map((question, i) => {
    const item = results[i]
    const mark = !item ? 'not answered' : item.verdict === 'shown' ? 'answer shown' : VERDICT_WORD[item.verdict].replace('.', '')
    return `${i + 1}. ${question.q}\nExpected: ${question.answer}${question.why ? ` ${question.why}` : ''}\nReader: ${mark}${item?.feedback ? `. ${item.feedback}` : ''}${item?.turns?.length ? '\n' + item.turns.map(turn => `${turn.role}: ${turn.text}`).join('\n') : ''}`
  }).join('\n\n')
  const completedAttempt = useRef(-1)
  useEffect(() => {
    if (!done || completedAttempt.current === attempt) return
    completedAttempt.current = attempt
    onComplete?.(summary())
  // Completion has one summary per attempt. A new callback does not resave it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, attempt])
  const body = status === 'loading' || waitingNext
    ? <div className="lab-pcard-quiz-writing" data-testid="lab-phone-quiz-writing" {...{ [PHONE_CARD_BUSY_ATTR]: '' }}><p className="lab-pcard-status">{t('quiz.writing')}</p><PhoneWait /></div>
    : status === 'error' || !questions ? <p className="lab-pcard-status"><button type="button" className="lab-pcard-link" data-testid="lab-phone-card-retry" onClick={() => setAttempt(value => value + 1)}>{t('card.retry')}</button></p>
    : (
      <div className="lab-pcard-quiz" data-testid="lab-phone-quiz">
        <p className="lab-pcard-count">{t('quiz.count', { n: at + 1, total })}</p>
        <p className="lab-pcard-question" data-testid="lab-phone-quiz-question">{questions[at].q}</p>
        {result && (result.turns?.length ?? 0) > 0 && <div className="lab-pcard-quiz-history" data-testid="lab-phone-quiz-history">
          {result.turns!.slice(0, -1).map((turn, turnIndex) => <p key={turnIndex} className={turn.role === 'reader' ? 'lab-pcard-question' : undefined}>{turn.text}</p>)}
        </div>}
        {result && <div className="lab-pcard-answer">
          {result.verdict === 'shown'
            ? <p><strong className="lab-pcard-lead">{questions[at].answer}</strong>{questions[at].why ? ` ${questions[at].why}` : ''}</p>
            : <p><strong className="lab-pcard-lead">{verdictWord(result.verdict)}</strong>{result.feedback ? ` ${result.feedback}` : ''}</p>}
        </div>}
        {pendingAnswer && <p className="lab-pcard-question" data-testid="lab-phone-quiz-pending-answer">{pendingAnswer}</p>}
        {marking && <PhoneWait />}
        {markError && <p role="status">{t('quiz.checkFailed')}</p>}
      </div>
    )
  const asking = (status === 'ready' || writing) && !!questions && at < questions.length
  return (
    <>
      <div className="lab-pcard-body-inner">
        {body}
      </div>
      {asking && (!done || canReply) && (
        <div className="lab-pcard-quiz-foot">
          {!result
            ? <>
                <PhoneFollow value={draft} onChange={setDraft} onSend={submit} onMic={onMic} micOn={micOn} placeholder={t('quiz.yourAnswer')} label={t('quiz.yourAnswer')} inputRef={inputRef} disabled={marking} />
                <button type="button" className="lab-pcard-link" data-testid="lab-phone-quiz-show" disabled={marking} onClick={() => setResults(current => { const next = [...current]; next[at] = { verdict: 'shown', feedback: '' }; return next })}>{t('quiz.showAnswer')}</button>
              </>
            : <>{canReply && <PhoneFollow value={draft} onChange={setDraft} onSend={submit} onMic={onMic} micOn={micOn} placeholder={t('quiz.askAboutAnswer')} label={t('quiz.askAboutAnswer')} inputRef={inputRef} disabled={marking} />}
              {!last && <button type="button" disabled={marking} className="lab-pcard-link" data-testid="lab-phone-quiz-next" onClick={() => { setIndex(value => value + 1); setDraft(''); setMarkError(false) }}>{t('quiz.next')}</button>}</>}
        </div>
      )}
      {done && questions && <div className="lab-pcard-body-inner">
        <div className="lab-pcard-answer" data-testid="lab-phone-quiz-score"><p><strong className="lab-pcard-lead">{answered ? t('quiz.score', { right, answered }) : t('quiz.allShown', { n: questions.length })}</strong></p></div>
        {thread}
      </div>}
      {done && <div className="lab-pcard-quiz-foot">
        {!canReply && follow?.(summary())}
        <button type="button" className="lab-pcard-link" data-testid="lab-phone-quiz-again" onClick={() => {
          // Cleared in the same render as the new attempt, so the finished one is not completed again under its number.
          setStatus('loading'); setQuestions(null); setIndex(0); setResults([]); setMarkError(false); setDraft(''); setAttempt(value => value + 1)
        }}>{t('quiz.another')}</button>
      </div>}
    </>
  )
}

/**
 * A note: the reader's words in an always editable field (the passage stays underlined on the page), with bullets,
 * bold and italic (notes/NoteField.tsx, Anders 13 Nov 2026). On the phone its B / I / • row sits above the keyboard.
 */
export function PhoneNoteBody({ value, onChange, inputRef, chapter = false, phone = false }: { value: string; onChange: (text: string) => void; inputRef?: MutableRefObject<HTMLElement | null>; chapter?: boolean; phone?: boolean }) {
  const t = useReaderText()
  return (
    <NoteField value={value} onChange={onChange} inputRef={inputRef} keyboardBar={phone}
      placeholder={t(chapter ? 'note.chapterPlaceholder' : 'note.placeholder')} ariaLabel={t(chapter ? 'note.chapterLabel' : 'note.highlightLabel')} />
  )
}

/** The room the call's status line, its controls and their gaps take under the orb in the Talk card. */
const TALK_BELOW_ORB_PX = 190
/**
 * Talk in the card: the call's own view, its orb sized from the card's box (not the window), so the orb, the
 * status line and the controls all show whole, the orb centred.
 */
export function PhoneTalkFrame({ children }: { children: (orbSize: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [orb, setOrb] = useState(120)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      const { width, height } = el.getBoundingClientRect()
      if (!width || !height) return
      setOrb(Math.round(Math.max(64, Math.min(176, width * 0.6, height - TALK_BELOW_ORB_PX))))
    }
    fit()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    observer?.observe(el)
    return () => observer?.disconnect()
  }, [])
  return <div ref={ref} className="lab-pcard-talk" data-testid="lab-phone-talk" data-orb={orb}>{children(orb)}</div>
}
