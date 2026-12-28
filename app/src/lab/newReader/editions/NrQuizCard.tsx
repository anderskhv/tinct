/**
 * Quiz me on a selected passage in the new reader (Anders, 28 Dec 2026; DESIGN-RULES.md 8.5; NEW-BEHAVIOUR.md N-63; STATES.md F335–F337):
 * "⁂ quiz me ×" in the one AI card (slice S4's shell, handed in as `Shell`, so this file never loads the AI chunk), its
 * body three open questions one at a time, never multiple choice. "Writing questions…" with the waiting dots; then
 * "2 of 3", the question in bold, the reader's answer in italic beside a grey rule, "Nearly." and the reply, "show
 * answer · next question →", and the field "Your answer" with microphone and send. At the end "3 of 3 · 2 of 3 right",
 * the last reply and "try another quiz"; no field.
 *
 * The requests are production's (LabApp `phoneCompanion`: intent `quiz`, then `quiz_check` for each answer), parsed
 * as production parses them (marginPhone/LabPhoneCards.tsx). Only the face is new; the switch off never draws it.
 */
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { parsePhoneQuiz, parsePhoneQuizMark, parsePhoneQuizPartial, PHONE_QUIZ_LENGTH } from '../../marginPhone/LabPhoneCards'
import { QUIZ_ASKED_MAX, type QuizTurn } from '../../../companion/companionRequest'
import type { QuizAsked } from '../../../companion/marginPrompts'

type Question = NonNullable<ReturnType<typeof parsePhoneQuiz>>[number]
type Verdict = 'right' | 'nearly' | 'not_yet' | 'shown'
interface Result { verdict: Verdict; feedback: string; answer?: string; turns?: QuizTurn[] }

/** The parts of S4's card the quiz uses (ai/cards/NrAiCard.tsx, NrAskField.tsx; ai/states/NrWait.tsx). */
export interface NrQuizCardParts {
  Shell: ComponentType<{ kind: 'quiz'; hold?: boolean; placement: never; label: string; mark?: boolean; anchor?: never; width?: number; onClose: () => void; onShown?: () => void;
    children?: ReactNode; field?: ReactNode; busy?: boolean; account?: never }>
  Field: ComponentType<{ value: string; onChange: (value: string) => void; onSend: (value: string) => void; onMic?: () => void; micOn?: boolean; noTalk?: boolean;
    placeholder?: string; label?: string; disabled?: boolean }>
  Wait: ComponentType<{ line?: string | null }>
}

export interface NrQuizCardProps {
  parts: NrQuizCardParts
  /** S4's placement, anchor and account, passed through to the shell as they are. */
  placement: unknown
  anchor?: unknown
  account?: unknown
  width?: number
  onClose: () => void
  /** The card is shown, its wait over (NrAiCard). */
  onShown?: () => void
  /** `asked`: the questions of the quizzes before this one on the same card, for new ones. */
  request: (onDelta: (text: string) => void, asked?: QuizAsked[]) => Promise<string>
  mark: (question: Question, answer: string, turns?: QuizTurn[]) => Promise<string>
  draft: string
  setDraft: (text: string) => void
  onMic?: () => void
  micOn?: boolean
}

export function NrQuizCard({ parts, placement, anchor, account, width, onClose, onShown, request, mark, draft, setDraft, onMic, micOn }: NrQuizCardProps) {
  const t = useReaderText()
  const { Shell, Field, Wait } = parts
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [status, setStatus] = useState<'loading' | 'streaming' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<(Result | null)[]>([])
  const [marking, setMarking] = useState(false)
  const [markError, setMarkError] = useState(false)
  const requestRef = useRef(request)
  requestRef.current = request
  const markingRef = useRef(false)
  const askedRef = useRef<QuizAsked[]>([])
  useEffect(() => {
    let active = true
    let shown = 0
    setStatus('loading'); setQuestions(null); setIndex(0); setResults([]); setMarkError(false)
    void requestRef.current(text => {
      if (!active) return
      const partial = parsePhoneQuizPartial(text).slice(0, PHONE_QUIZ_LENGTH)
      if (partial.length > shown) { shown = partial.length; setQuestions(partial); setStatus(partial.length >= PHONE_QUIZ_LENGTH ? 'ready' : 'streaming') }
    }, askedRef.current.length ? askedRef.current : undefined).then(text => {
      if (!active) return
      const parsed = (parsePhoneQuiz(text) ?? parsePhoneQuizPartial(text)).slice(0, PHONE_QUIZ_LENGTH)
      if (parsed.length) { setQuestions(parsed); setStatus('ready') } else setStatus('error')
    }).catch(() => { if (active) setStatus(current => (current === 'streaming' || current === 'ready') && shown ? 'ready' : 'error') })
    return () => { active = false }
  }, [attempt])

  const writing = status === 'streaming'
  const total = writing ? PHONE_QUIZ_LENGTH : questions?.length ?? 0
  const waitingNext = !!questions && writing && index >= questions.length
  const at = questions && !writing && index >= questions.length ? questions.length - 1 : index
  const result = results[at] ?? null
  const last = !!questions && !writing && at === questions.length - 1
  const done = last && !!result
  const right = results.filter(item => item?.verdict === 'right').length
  const answered = results.filter(item => item && item.verdict !== 'shown').length
  const settled = !!result && (result.verdict === 'right' || result.verdict === 'shown')

  const submit = (answer: string) => {
    const question = questions?.[at]
    if (!question || markingRef.current || !answer.trim() || settled) return
    markingRef.current = true
    setMarking(true); setMarkError(false); setDraft('')
    const previous = results[at]
    void mark(question, answer.slice(0, 2000), previous?.turns).then(text => {
      const parsed = parsePhoneQuizMark(text)
      if (!parsed) { setMarkError(true); setDraft(answer); return }
      setResults(current => { const next = [...current]; next[at] = { ...parsed, answer,
        turns: [...(previous?.turns ?? []), { role: 'reader', text: answer.slice(0, 600) }, { role: 'grader', text: parsed.feedback.slice(0, 600), verdict: parsed.verdict }] }; return next })
    }).catch(() => { setMarkError(true); setDraft(answer) }).finally(() => { markingRef.current = false; setMarking(false) })
  }
  const show = () => setResults(current => { const next = [...current]; next[at] = { verdict: 'shown', feedback: '', answer: current[at]?.answer }; return next })
  const another = () => {
    askedRef.current = [...askedRef.current, ...(questions ?? []).map((question, i) => ({ q: question.q, ...(results[i]?.verdict === 'right' ? {} : { missed: true }) }))].slice(-QUIZ_ASKED_MAX)
    setAttempt(value => value + 1)
  }
  const nextQuestion = () => { setIndex(value => value + 1); setDraft(''); setMarkError(false) }

  const verdictWord = (verdict: Verdict) => verdict === 'right' ? t('quiz.right') : verdict === 'nearly' ? t('quiz.nearly') : verdict === 'not_yet' ? t('quiz.notYet') : ''
  let body: ReactNode
  if (status === 'loading' || waitingNext) body = <Wait line={t('quiz.writing')} />
  else if (status === 'error' || !questions) body = <p className="nr-quiz-quiet"><button type="button" className="nr-quiz-link" data-testid="nr-quiz-action" data-action="retry" onClick={() => setAttempt(value => value + 1)}>{t('card.tryAgain')}</button></p>
  else body = <div className="nr-quiz" data-testid="nr-quiz">
    <p className="nr-quiz-count" data-testid="nr-quiz-count">{done && answered
      ? t('nr.quiz.score', { n: at + 1, total, right, answered })
      : t('quiz.count', { n: at + 1, total })}</p>
    {!done && <p className="nr-quiz-question" data-testid="nr-quiz-question">{questions[at].q}</p>}
    {result?.answer && !done && <p className="nr-quiz-answer" data-testid="nr-quiz-answer">{result.answer}</p>}
    {result && (result.verdict === 'shown'
      // The verdict runs in at the head of the feedback's first line, so the feedback's wrapped box lies around it by
      // design (COMPARE.md § 9, data-audit="over-ok").
      ? <p className="nr-quiz-reply"><strong className="nr-quiz-verdict" data-testid="nr-quiz-verdict" data-number={at + 1} data-audit="over-ok">{questions[at].answer}</strong>{questions[at].why ? <span className="nr-quiz-feedback" data-testid="nr-quiz-feedback"> {questions[at].why}</span> : null}</p>
      : <p className="nr-quiz-reply"><strong className="nr-quiz-verdict" data-testid="nr-quiz-verdict" data-number={at + 1} data-audit="over-ok">{verdictWord(result.verdict)}</strong>{result.feedback ? <> <span className="nr-quiz-feedback" data-testid="nr-quiz-feedback">{result.feedback}</span></> : null}</p>)}
    {marking && <Wait />}
    {markError && <p className="nr-quiz-quiet" role="status">{t('quiz.checkFailed')}</p>}
    {!marking && <p className="nr-quiz-actions">
      {!done && !settled && result && <button type="button" className="nr-quiz-link" data-testid="nr-quiz-action" data-action="show" onClick={show}>{t('quiz.showAnswer')}</button>}
      {!done && !settled && result && !last && <span className="nr-sep" aria-hidden="true"> · </span>}
      {!done && result && !last && <button type="button" className="nr-quiz-link" data-testid="nr-quiz-action" data-action="next" onClick={nextQuestion}>{t('quiz.next')}</button>}
      {!done && !result && <button type="button" className="nr-quiz-link" data-testid="nr-quiz-action" data-action="show" onClick={show}>{t('quiz.showAnswer')}</button>}
      {done && <button type="button" className="nr-quiz-link" data-testid="nr-quiz-action" data-action="again" onClick={another}>{t('quiz.another')}</button>}
    </p>}
  </div>
  const asking = !!questions && (status === 'ready' || writing) && at < questions.length && !done && !settled
  const field = asking ? <Field value={draft} onChange={setDraft} onSend={submit} onMic={onMic} micOn={micOn} noTalk
    placeholder={t('quiz.yourAnswer')} label={t('quiz.yourAnswer')} disabled={marking} /> : undefined
  return <Shell kind="quiz" placement={placement as never} anchor={anchor as never} account={account as never} label={t('nr.end.quiz')} mark width={width}
    onClose={onClose} onShown={onShown} field={field} busy={status === 'loading' || marking}
    // On a page the card stands once its questions are all written; elsewhere it stands at once, its wait inside it
    // (NrAiCard `hold`).
    hold={status === 'loading' || status === 'streaming'}>{body}</Shell>
}
