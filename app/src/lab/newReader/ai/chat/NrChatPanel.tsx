/**
 * Chat in the new reader (slice S4 part b; NEW-BEHAVIOUR.md N-32, N-40; DESIGN-RULES.md 9.2–9.2c, 10.4, 10.4a, 11.10,
 * 12.1; frames F178, F179, F183, F184, F188, F189, F193–F197, F209–F212, F256, F257, F315).
 *
 * Where it stands on the desktop (owner, 11 Dec 2026, rule 10.4a): on the two-page spread a 280 px column docked at the
 * window's right under the top bar, the book shrinking and sliding left beside it (core/nrBookDock.ts); in the margin
 * reader in the notes column itself, under a "Margin | Chat" toggle that gives the column back to the notes; in
 * Compare and the other desktop layouts the 440 px panel hanging from the t, as before.
 *
 * LabApp draws this in place of production's `LabAskPane` with exactly the same props (FLAG.md § 5: the engines stay in
 * LabApp; this is a new face on `useLabAsk`, `useLabDictation` and the book's chat history). Desktop and the margin
 * reader: a paper panel hanging from the t in the one desktop panel shell (curved join on its left, flush with the
 * window on its right, one colour with the bar), 440 px wide, as short as its content and at most down to the line
 * under the book; no scrim, and a press on the page closes it (production's companion does the same). Phone: a bottom
 * card over a sheet scrim.
 *
 * One thread per book with a chapter divider wherever the chapter changes (also above the first question); answers
 * print production's Markdown, a "> " block as the quoted passage; the newest line stays in view. The field always
 * carries microphone, talk and send (rule 11.10); dictation speaks inside the field (N-40); a failed answer is one
 * quiet line with "try again" where the answer would be (rule 12.1).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type MutableRefObject, type ReactNode } from 'react'
import type { LabAskPane } from '../../../LabAskPane'
import type { LabAskTurn } from '../../../labAsk'
import { LabMarkdown } from '../../../LabMarkdown'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import { useNewReaderSeam } from '../../../newReaderSeam'
import { NrPanelShell } from '../../core/NrPanelShell'
import { useNrPanelOpen } from '../../panels/NrPanelFrame'
import { useSheetSwipe } from '../../panels/useSheetSwipe'
import { consumeDismissGesture } from '../../../../utils/consumeDismissGesture'
import { NrStars } from '../states/NrWait'
import { NrSearchingLine, NrWebSources, nrIsWebSearchStatus, nrWebSourcesOf } from '../states/NrWebSources'
import { composerKey, cutQuote, lastQuestion } from '../../../../../public/lab/chat-thread.js'
import { NrChatField } from './NrChatField'
import { nrChatFailureLine, nrChatNoticeKind, nrDictationNotice } from './notices'
import { readerCopyAiKeyFor } from '../../../../i18n/readerCopyAi'
import { NrAiFailureLine, NrGuestLimitLine } from '../states/NrQuietLine'
import { nrOfflineNotice, nrReadOnline } from '../states/nrAiNotice'
import { nrGuestLimited, nrGuestLimitHrefs, nrKeepQuestion, nrTakeKeptQuestion } from '../states/nrGuestLimit'
import { NrAllowanceBlock, useNrAllowance } from '../states/NrAllowance'
import { nrAllowanceUsedUp } from '../states/allowanceModel'
import { NR_DOCK_WIDTH, nrBookDockClose, nrBookDockOpen } from '../../core/nrBookDock'
import { useSheetFocus } from '../../core/useSheetFocus'
import { useNrKeyboardSheet } from '../../core/nrKeyboardSheet'

export type NrChatPanelProps = ComponentProps<typeof LabAskPane> & {
  /** The reader's account as the new chat needs it (LabApp): the allowance row (N-35) and a guest's limit (N-34). */
  nrAccount?: { signedIn: boolean; bookId: string; getToken: () => Promise<string | null | undefined> }
  /** Counts the reader's openings of chat (LabApp): each one shows Chat again in the margin reader's toggle. */
  nrChatShow?: number
}

/** Where the desktop chat stands (rule 10.4a): docked beside the spread, in the margin reader's notes column, or the
 *  panel hanging from the t (Compare and the other layouts). */
export type NrChatPlace = 'phone' | 'dock' | 'margin' | 'panel'
export function nrChatPlace(layout: string | undefined, phone: boolean): NrChatPlace {
  if (phone) return 'phone'
  return layout === 'spread' ? 'dock' : layout === 'margin' ? 'margin' : 'panel'
}

/** Normally keep the question 24px from the top. On a short screen a long question can fill the entire
 *  thread. Keep its tail and the start of the reply together (8px gap, two 24px lines and 8px below). */
export function nrChatQuestionTop(question: Pick<HTMLElement, 'offsetTop' | 'offsetHeight'>, threadHeight: number): number {
  const replyRoom = Math.min(64, threadHeight)
  return Math.max(0, question.offsetTop - 24, question.offsetTop + question.offsetHeight + replyRoom - threadHeight)
}

/** The margin reader's notes column (owner ruling, Anders, 14 Dec 2026: full width to 24 px from the window's right edge). */
function marginColumn(windowWidth: number): { left: number; width: number } {
  const sheet = document.querySelector<HTMLElement>('.lab[data-new-reader="1"] [data-testid="nr-sheet"]')?.getBoundingClientRect()
  const left = sheet && sheet.width > 0 ? sheet.right + 30 : Math.max(0, windowWidth - 24 - 300)
  return { left, width: Math.max(220, windowWidth - 24 - left) }
}

/** The desktop panel's width when it opens (N-32). */
export const NR_CHAT_WIDTH = 440
/** Room kept under the panel for the line under the book (rule 5.8): the panel ends 44 px above the window's foot. */
export const NR_CHAT_FOOT = 44
/** Turns drawn when the thread opens; older ones come in windows of this size (production's LAB_ASK_WINDOW). */
export const NR_CHAT_WINDOW = 40

export type NrChatRow =
  | { type: 'divider'; key: string; chapter: number }
  | { type: 'turn'; key: string; index: number }

/**
 * The thread's rows: a divider above the first turn and wherever the chapter changes (one thread per book, N-32).
 * A turn without a chapter keeps the chapter before it.
 */
export function nrChatRows(turns: ReadonlyArray<Pick<LabAskTurn, 'chapterNumber'>>, from = 0): NrChatRow[] {
  const rows: NrChatRow[] = []
  let carried: number | null = null
  let shown: number | null = null
  turns.forEach((turn, index) => {
    const chapter = turn.chapterNumber ?? carried
    carried = chapter
    if (index < from) return
    if (chapter != null && chapter !== shown) {
      rows.push({ type: 'divider', key: `divider-${index}`, chapter })
      shown = chapter
    }
    rows.push({ type: 'turn', key: `turn-${index}`, index })
  })
  return rows
}

/**
 * A divider's chapter name. The Bible's chapters are numbered through the whole book (Colossians 3 is its 1110th):
 * there the name alone is the label, as the page's head has it (Anders, 18 Dec 2026, "Chapter 1110 — Colossians 3").
 */
export function nrChatChapterTitle(number: number, title: string, bookId?: string): string {
  if (!title) return `Chapter ${number}`
  // A title that carries its own number ("1 Peter 2") is the chapter's whole name: it read "Chapter 1153 — 1 Peter 2".
  return bookId === 'bible' || /^\s*(chapter|kapitel)\s+\d+/i.test(title) || /\s\d+$/.test(title.trim()) ? title : `Chapter ${number} — ${title}`
}

/** An answer: production's Markdown, with a "> " block drawn as the quoted passage (italic, its own paragraph). */
export function NrChatAnswerBody({ content, onSearchAgain }: { content: string; onSearchAgain?: () => void }) {
  // Chat's web search line at the answer's foot (webSources.ts): drawn apart, in the interface font.
  const web = nrWebSourcesOf(content)
  const blocks = (web.sources.length || web.searchFailure ? web.body : content).trim().split(/\n{2,}/).filter(Boolean)
  const parts: ReactNode[] = []
  let prose: string[] = []
  const flush = () => {
    if (!prose.length) return
    parts.push(<LabMarkdown key={`md-${parts.length}`}>{prose.join('\n\n')}</LabMarkdown>)
    prose = []
  }
  for (const block of blocks) {
    if (/^>\s?/.test(block)) {
      flush()
      parts.push(<p key={`q-${parts.length}`} className="nr-chat-quote">{block.split('\n').map(line => line.replace(/^>\s?/, '')).join(' ')}</p>)
    } else prose.push(block)
  }
  flush()
  return <>{parts}<NrWebSources part={web} place="chat" onRetry={onSearchAgain} /></>
}

/** The ⁂ and its label, as one string for the DOM ("⁂ Chat") and two for the eye. */
export function NrAiLabel({ testId, children }: { testId: string; children: ReactNode }) {
  return <span className="nr-chat-label-text" data-testid={testId}><span className="nr-chat-label-mark" aria-hidden="true">⁂</span><span className="nr-chat-label-gap"> </span>{children}</span>
}

function useWindowSize() {
  const read = () => ({ width: typeof window === 'undefined' ? 1440 : window.innerWidth, height: typeof window === 'undefined' ? 900 : window.innerHeight })
  const [size, setSize] = useState(read)
  useEffect(() => {
    const resize = () => setSize(read())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return size
}

export function NrChatPanel(props: NrChatPanelProps) {
  const {
    turns, typedLoading, typedStatus = null, draft, onDraftChange, onSubmit, onMic, onVoiceMode, onRetry, notice: noticeProp, onDone,
    dictationState = 'idle', conversationState, onStopVoice, composerPlaceholder, inputRef, historyStatus = 'ready',
    focusTurnId, minimized: minimizedProp, onMinimizedChange, desktopCompanion, phoneSheet = false, embeddedPhoneCard = false,
    onKeyboardOpenChange, attachment, onRemoveAttachment, nrAccount, nrChatShow,
  } = props
  const t = useReaderText()
  // Production's lines (dictation, an answer's failure) in the reader's language (readerCopyAi.ts).
  const say = (text: string) => { const key = readerCopyAiKeyFor(text); return key ? t(key) : text }
  const seam = useNewReaderSeam()
  const phone = !desktopCompanion && (phoneSheet || embeddedPhoneCard || seam?.layout === 'phone')
  const size = useWindowSize()
  const place = nrChatPlace(seam?.layout, phone)
  const [minimizedOwn, setMinimizedOwn] = useState(false)
  const minimized = minimizedProp ?? minimizedOwn
  const setMinimized = (value: boolean) => { if (minimizedProp === undefined) setMinimizedOwn(value); onMinimizedChange?.(value) }

  // ── Which turns are drawn: the newest window, older ones on request ("{n} earlier messages", N-32) ──
  const [hiddenCount, setHiddenCount] = useState(() => Math.max(0, turns.length - NR_CHAT_WINDOW))
  const oldestRef = useRef(turns[0]?.id)
  if (oldestRef.current !== turns[0]?.id) {
    oldestRef.current = turns[0]?.id
    setHiddenCount(Math.max(0, turns.length - NR_CHAT_WINDOW))
  }
  const hidden = Math.min(hiddenCount, Math.max(0, turns.length - 1))
  const streaming = typedLoading && turns[turns.length - 1]?.role === 'assistant'
  const waiting = typedLoading && !streaming
  const empty = turns.length === 0 && !typedLoading
  const rows = useMemo(() => nrChatRows(turns, hidden), [turns, hidden])

  // ── The chapter names of the dividers: "chapter 1 — loomings" is "Chapter 1 — Loomings" in small caps ──
  const chapterTitle = useCallback((number: number) => {
    const found = seam?.chapters.find(chapter => chapter.number === number)
    return nrChatChapterTitle(number, found?.title ?? '', seam?.bookId)
  }, [seam])

  // ── Notices: dictation's under the field, the answer's where the answer would be ──
  // Production's notice is a line of text; LabApp gives the new chat the text, never production's linked guest line.
  const notice = typeof noticeProp === 'string' ? noticeProp : null
  const dictationNotice = nrDictationNotice(notice)
  const answerNotice = !dictationNotice && notice ? nrChatFailureLine(notice) : null
  const lastTurn = turns[turns.length - 1]
  const failedHere = !!answerNotice && !typedLoading && lastTurn?.role === 'user'
  const [localError, setLocalError] = useState<string | null>(null)
  useEffect(() => { if (draft.trim()) setLocalError(null) }, [draft])

  // ── Offline (N-37): the thread stays readable, the field is disabled, one line says why (F269) ──
  const [online, setOnline] = useState(nrReadOnline)
  useEffect(() => {
    const update = () => setOnline(nrReadOnline())
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])

  // ── The allowance where the reader asks (N-35; F284–F286): the row when low; used up, the paused line and top-ups
  //    in place of the field ──
  const allowance = useNrAllowance({ signedIn: !!nrAccount?.signedIn, getToken: nrAccount?.getToken })
  const usedUp = nrAllowanceUsedUp(allowance)

  // ── A guest's eleventh action (N-34; F278): the question stays in the field, unsent, and the line offers an account;
  //    after sign-in the kept question is sent once ──
  const keptKey = `chat:${nrAccount?.bookId ?? seam?.bookId ?? ''}`
  const [guestLimited, setGuestLimited] = useState(false)
  const sentKept = useRef(false)
  useEffect(() => {
    if (!nrAccount?.signedIn || sentKept.current) return
    sentKept.current = true
    const kept = nrTakeKeptQuestion(keptKey)
    if (kept) onSubmit(kept)
    // Once, when chat opens signed in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nrAccount?.signedIn])

  // ── Keep the newest line in view: open at the end; a sent question is brought into view if it would fall below ──
  const threadRef = useRef<HTMLDivElement | null>(null)
  const lastIdRef = useRef<string | null>(null)
  const openedRef = useRef(false)
  // Chat opens clean on the desktop (owner feedback 18 Dec 2026: "chat should look clean because it's scrolled up, but
  // you can scroll up to see history"): the turns of earlier visits stand above the panel's window, and under them an
  // empty stretch as tall as the window, so the panel shows only its field until the reader asks or scrolls up. The
  // first question asked takes the window's top; the stretch gives way to it and its answer, line for line.
  const cleanRef = useRef(!phone && !focusTurnId && !typedLoading)
  const freshFromRef = useRef<number | null>(null)
  const movedRef = useRef(false)
  const freshRef = useRef<HTMLDivElement | null>(null)
  // A question asked goes to the thread's top at once, with room kept under it, so its answer comes in under it and
  // nothing moves (Anders, 25 Dec 2026: "the text of the answer moved a bit upwards": the thread used to follow the
  // answer line by line until the question reached the top). The reader's own scroll lets it go.
  const pinnedRef = useRef<string | null>(null)
  const pinRef = useRef(() => {})
  pinRef.current = () => {
    const node = threadRef.current, fresh = freshRef.current
    if (!node || !fresh) return
    const from = freshFromRef.current
    const asked = from === null ? undefined : turns.slice(from).filter(turn => turn.role === 'user').pop()
    if (!asked) {
      // Desktop opens clean: an empty stretch as tall as the window. The phone opens on the end of the thread.
      fresh.style.height = cleanRef.current ? `${node.clientHeight}px` : '0px'
      return
    }
    const row = node.querySelector<HTMLElement>(`[data-turn-id="${CSS.escape(asked.id)}"]`)
    const question = row?.querySelector<HTMLElement>('[data-testid="nr-chat-question"]')
    if (!row || !question) return
    // With its quoted passage when there is room for both and the answer.
    const top = nrChatQuestionTop(row.offsetHeight <= node.clientHeight / 3 ? row : question, node.clientHeight)
    fresh.style.height = `${Math.max(0, node.clientHeight - (fresh.offsetTop - top))}px`
    if (pinnedRef.current !== asked.id) { pinnedRef.current = asked.id; movedRef.current = false }
    if (!movedRef.current) node.scrollTop = top
  }
  const hasThread = !empty
  useEffect(() => {
    const node = threadRef.current
    if (!node || typeof ResizeObserver === 'undefined') return
    // The keyboard going makes the thread taller: the question stays where it is.
    const observer = new ResizeObserver(() => pinRef.current())
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasThread])
  useLayoutEffect(() => {
    const node = threadRef.current
    if (!node) return
    const last = turns[turns.length - 1]
    const isNew = !!last && last.id !== lastIdRef.current
    pinRef.current()
    const pinned = !!pinnedRef.current && pinnedRef.current === [...turns].reverse().find(turn => turn.role === 'user')?.id
    if (!openedRef.current || (cleanRef.current && freshFromRef.current === null && !movedRef.current)) {
      node.scrollTop = node.scrollHeight
      openedRef.current = true
    } else if (!pinned && (isNew || waiting)) {
      // Production pins a sent question near the top while its answer grows under it; here the question only moves
      // when it would otherwise stand below the thread's window, so a short thread never jumps.
      const question = [...node.querySelectorAll<HTMLElement>('[data-testid="nr-chat-question"]')].pop()
      if (question) {
        const bottom = question.offsetTop + question.offsetHeight
        if (bottom > node.scrollTop + node.clientHeight) node.scrollTop = nrChatQuestionTop(question, node.clientHeight)
      }
    }
    // The answer to the newest question comes into view as it arrives, as far as it can with its question still at
    // the top (read-through 10 Dec 2026, bug 13: on the phone the new answer stood cut off at the thread's foot).
    const question = [...node.querySelectorAll<HTMLElement>('[data-testid="nr-chat-question"]')].pop()
    const answer = !pinned && last?.role === 'assistant' ? [...node.querySelectorAll<HTMLElement>('[data-testid="nr-chat-answer"]')].pop() : undefined
    if (question && answer && answer.offsetTop > question.offsetTop) {
      const showAnswer = answer.offsetTop + answer.offsetHeight + 16 - node.clientHeight
      const want = Math.min(showAnswer, nrChatQuestionTop(question, node.clientHeight))
      if (want > node.scrollTop) node.scrollTop = want
    }
    lastIdRef.current = last?.id ?? null
  }, [turns, waiting, size.height])

  // A turn opened from contents (production's focusTurnId): bring it into view.
  useLayoutEffect(() => {
    if (!focusTurnId) return
    const node = threadRef.current
    const row = node?.querySelector<HTMLElement>(`[data-turn-id="${CSS.escape(focusTurnId)}"]`)
    if (node && row) node.scrollTop = Math.max(0, row.offsetTop - 24)
  }, [focusTurnId])

  // ── A press outside the desktop panel closes it, and does nothing else (N-32; LabAskPane.tsx:152-161) ──
  const panelRef = useRef<HTMLElement | null>(null)
  // The phone's Chat rides on the keyboard while its field has the focus (rule 17.5; core/nrKeyboardSheet.ts): the field
  // stays in view, the card keeps its own height for when the keyboard goes (PR #971), the page behind is not laid out again.
  useNrKeyboardSheet(panelRef, phone)
  useSheetFocus(panelRef, phone)
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  useEffect(() => {
    // The docked column and the margin column read alongside the book: a press on the page turns or selects as always.
    if (phone || minimized || place === 'dock' || place === 'margin') return
    const outside = (event: PointerEvent) => {
      const target = event.target
      if (!doneRef.current || !(target instanceof Node) || panelRef.current?.contains(target)) return
      // The bar's own controls (the t that opened it, Aa, ▶) keep working.
      if (target instanceof Element && target.closest('[data-testid="nr-header"]')) return
      consumeDismissGesture(event)
      doneRef.current?.()
    }
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    return () => window.removeEventListener('pointerdown', outside, true)
  }, [phone, minimized, place])

  const submit = (asked?: string) => {
    if (typedLoading) return
    const value = (asked ?? draft).trim()
    if (!value) { setLocalError(t('card.followPlaceholder')); return }
    setLocalError(null)
    if (freshFromRef.current === null) freshFromRef.current = turns.length
    if (nrAccount && !nrAccount.signedIn && nrGuestLimited(false)) {
      nrKeepQuestion(keptKey, value)
      setGuestLimited(true)
      return
    }
    onSubmit(value)
  }

  const fieldRef = useRef<HTMLTextAreaElement | null>(null)
  const setField = useCallback((node: HTMLTextAreaElement | null) => {
    fieldRef.current = node
    if (typeof inputRef === 'function') inputRef(node)
    else if (inputRef) (inputRef as MutableRefObject<HTMLInputElement | HTMLTextAreaElement | null>).current = node
  }, [inputRef])

  const chapterForEmpty = seam ? chapterTitle(seam.liveChapter) : ''
  const placeholder = empty
    ? (composerPlaceholder || (chapterForEmpty ? t('ai.chatAskAbout', { chapter: chapterForEmpty }) : t('card.followPlaceholder')))
    : t('card.followPlaceholder')

  // The phone's card has no ×: it is dismissed by a swipe down from its grab or head, by its scrim and by Escape
  // (rule 7.5a; owner ruling 11 Dec 2026). The desktop's panel keeps its ×.
  const swipe = useSheetSwipe(() => { fieldRef.current?.blur(); onKeyboardOpenChange?.(false); onDone?.() })
  const head = <div className="nr-chat-head">
    <NrAiLabel testId="nr-chat-label">{t('menu.chat')}</NrAiLabel>
    {!phone && <span className="nr-chat-tools">
      <button type="button" className="nr-chat-tool" data-testid="nr-chat-close" aria-label={t('sheet.close')}
        onPointerDown={event => event.preventDefault()} onClick={() => { fieldRef.current?.blur(); onKeyboardOpenChange?.(false); onDone?.() }}>×</button>
    </span>}
  </div>

  const thread = !empty && <div className="nr-chat-thread" ref={threadRef} data-testid="nr-chat-thread" aria-busy={typedLoading || undefined}
    data-history={historyStatus} onWheel={() => { movedRef.current = true }} onTouchMove={() => { movedRef.current = true }}>
    {hidden > 0 && <button type="button" className="nr-chat-older" data-testid="nr-chat-older" onClick={() => setHiddenCount(Math.max(0, hidden - NR_CHAT_WINDOW))}>
      {hidden === 1 ? '1 earlier message' : `${hidden} earlier messages`}
    </button>}
    {rows.map(row => {
      if (row.type === 'divider') return <p key={row.key} className="nr-chat-divider" data-testid="nr-chat-divider">{chapterTitle(row.chapter)}</p>
      const turn = turns[row.index]
      const live = streaming && row.index === turns.length - 1
      if (turn.role === 'user') return <div key={turn.id} className="nr-chat-turn is-question" data-turn-id={turn.id}>
        {turn.highlightedText && <p className="nr-chat-passage" data-compare="flow">{cutQuote(turn.highlightedText)}</p>}
        <p className="nr-chat-question" data-testid="nr-chat-question">{turn.content}</p>
      </div>
      return <div key={turn.id} className={`nr-chat-answer${live ? ' is-live' : ''}`} data-testid="nr-chat-answer" data-turn-id={turn.id}>
        <NrChatAnswerBody content={turn.content} onSearchAgain={!live && turns[row.index - 1]?.role === 'user' ? () => submit(turns[row.index - 1].content) : undefined} />
      </div>
    })}
    {waiting && <div className="nr-chat-answer is-waiting">
      {nrIsWebSearchStatus(typedStatus)
        // A web search: its one quiet line in place of the stars (the approved search-state mockup).
        ? <NrSearchingLine place="chat" />
        : <>
          <span className="nr-chat-wait-dots" data-testid="nr-wait-dots" role="status" aria-label="Answer on the way"><NrStars /></span>
          {typedStatus && <p className="nr-chat-wait-line" data-testid="nr-wait-line" aria-live="polite">{typedStatus}</p>}
        </>}
    </div>}
    {failedHere && <div className="nr-chat-answer is-failed">
      <p className="nr-chat-quiet" data-testid="nr-notice" data-notice={nrChatNoticeKind(answerNotice)}>
        <i>{say(answerNotice)}</i>{onRetry && <> · <button type="button" className="nr-chat-quiet-link" onClick={onRetry}>{t('card.tryAgain')}</button></>}
      </p>
    </div>}
    <div ref={freshRef} className="nr-chat-fresh" data-testid="nr-chat-fresh" aria-hidden="true" />
  </div>

  const footNotice = dictationNotice
    ? <p className="nr-chat-quiet is-under-field" data-testid="nr-notice" data-notice={dictationNotice.kind}><i>{say(notice!)}</i></p>
    : answerNotice && !failedHere
      ? <p className="nr-chat-quiet is-under-field" data-testid="nr-notice" data-notice={nrChatNoticeKind(answerNotice)}><i>{say(answerNotice)}</i></p>
      : localError ? <p className="nr-chat-quiet is-under-field"><i>{localError}</i></p> : null
  const hrefs = guestLimited ? nrGuestLimitHrefs() : null
  const stateLine = !online
    ? <NrAiFailureLine notice={nrOfflineNotice('chat')} place="chat" />
    : hrefs ? <NrGuestLimitLine createHref={hrefs.create} signInHref={hrefs.signIn} place="chat" /> : null

  const field = <NrChatField
    testId="nr-chat-input" micTestId="nr-chat-mic" big
    value={draft} placeholder={placeholder} fieldRef={setField}
    dictation={dictationState} voice={conversationState}
    onChange={value => onDraftChange(value)}
    onSend={() => submit()}
    onRecall={() => { const last = lastQuestion(turns); if (last) onDraftChange(last) }}
    onMic={onMic} onTalk={onVoiceMode} onStopVoice={onStopVoice}
    // Return sends in every layout, as in the cards' fields (shift-Return breaks the line).
    composerKey={(event, emptyField) => composerKey(event, { phone: false, empty: emptyField })}
    onFocusChange={open => onKeyboardOpenChange?.(open)}
    disabled={typedLoading || !online}
    offline={!online}
    kept={guestLimited}
    attachment={attachment ? { text: cutQuote(attachment.text), onRemove: onRemoveAttachment } : null}
  />

  const body = <section ref={panelRef} className={`nr-chat${phone ? ' is-phone' : ' is-desktop'}${place === 'margin' ? ' is-margin' : place === 'dock' ? ' is-docked' : ''}${empty ? ' is-empty' : ' has-thread'}`}
    data-testid="nr-chat" role={phone ? 'dialog' : undefined} aria-modal={phone || undefined} data-allowance={allowance?.state} aria-label={t('menu.chat')}>
    {phone ? <div className="nr-chat-swipe" data-testid="nr-chat-swipe" {...swipe}><div className="nr-chat-grab" aria-hidden="true"><span /></div>{head}</div> : head}
    {thread}
    <div className="nr-chat-foot">
      <NrAllowanceBlock allowance={allowance} getToken={nrAccount?.getToken} place="chat" />
      {!usedUp && field}
      {stateLine ?? footNotice}
    </div>
  </section>

  // Open as the panel from the t, the bar takes its open look as for any panel (the shadow, the line at .55).
  // The docked column and the margin column are not panels from the t: the bar keeps its own look and the page its arrows.
  useNrPanelOpen(!phone && !minimized && place === 'panel' ? 'desktop icons' : null)

  // ── Docked beside the spread: the book slides left as the column slides in, and back as it leaves ──
  const dockRef = useRef<HTMLDivElement | null>(null)
  const docked = place === 'dock' && !minimized
  useLayoutEffect(() => {
    if (!docked) return
    nrBookDockOpen()
    // The 3D book: the pill the column hangs from is as wide as the column, and the column as the pill (book3d.css
    // --nr-b3-chat). The pill's own width is told once, as it stands before it opens out (attach.ts tells it at a press on
    // the bar; chat opened from the keyboard has had none).
    const root = document.querySelector<HTMLElement>('.lab[data-nr-b3]')
    const icons = root?.querySelector<HTMLElement>('.nr-header-icons')
    if (root && icons && !root.style.getPropertyValue('--nr-b3-icons') && !root.querySelector('.nr-panel.is-desktop:not([data-panel="chat"])')) root.style.setProperty('--nr-b3-icons', `${icons.offsetWidth}px`)
    const layer = dockRef.current
    const parent = layer?.parentElement ?? null
    return () => {
      nrBookDockClose()
      // The column leaves the way it came: a quiet copy slides out while the book runs back.
      if (!layer || !parent || !parent.isConnected) return
      const copy = layer.cloneNode(true) as HTMLElement
      for (const element of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) { element.removeAttribute('id'); element.removeAttribute('data-testid') }
      copy.setAttribute('aria-hidden', 'true')
      copy.setAttribute('inert', '')
      copy.setAttribute('data-leaving', '')
      parent.append(copy)
      const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.setTimeout(() => copy.remove(), reduced ? 0 : 560)
    }
  }, [docked])

  // ── In the margin reader's column: Chat takes the right column cleanly and disappears on close (owner, 14 Dec 2026) ──
  const inMargin = place === 'margin' && !minimized
  useLayoutEffect(() => {
    if (!inMargin) return
    const root = document.querySelector<HTMLElement>('.lab[data-new-reader="1"]')
    if (!root) return
    root.setAttribute('data-nr-margin-tab', 'chat')
    return () => root.removeAttribute('data-nr-margin-tab')
  }, [inMargin])
  const [column, setColumn] = useState(() => (typeof document === 'undefined' ? { left: 1070, width: 346 } : marginColumn(size.width)))
  useLayoutEffect(() => {
    if (!inMargin) return
    const next = marginColumn(size.width)
    setColumn(current => current.left === next.left && current.width === next.width ? current : next)
  }, [inMargin, size.width, size.height])

  if (phone) {
    return <div className="nr-chat-layer is-phone">
      <div className="nr-chat-scrim" aria-hidden="true" onClick={() => onDone?.()} />
      {body}
    </div>
  }
  if (minimized) return null
  if (place === 'margin') {
    return <div className="nr-chat-margin" data-testid="nr-chat-margin" data-tab="chat"
      style={{ left: column.left, width: column.width }}>
      <div className="nr-chat-margin-body">{body}</div>
    </div>
  }
  if (place === 'dock') {
    const x = Math.max(0, size.width - NR_DOCK_WIDTH)
    // The docked chat column, full height to the window's foot and flush right, hangs from the bar as the bar's menus do
    // (Anders, 2 Jan 2027, superseding the square column of 14 Dec 2026): one surface with the bar, joined to it by the
    // menus' 16px curve on its open side (core/NrPanelShell.tsx), with their shadow. The column stands under the menus
    // and the bar (ai/chat/styles.css), so its joint is drawn over the bar's hairline by a strip of its own, which moves
    // with it. In the 3D book it is the pill's own glass, come down from the pill's foot (book3d/book3d.css).
    return <div className="nr-panel-layer" data-nr-from="line" data-nr-chat-place="dock" ref={dockRef}>
      <div className="nr-panel is-desktop is-flush-right is-docked" data-testid="nr-panel" data-panel="chat" role="dialog" aria-label={t('menu.chat')}
        style={{ left: x, width: size.width - x }}>
        <div className="nr-panel-body">{body}</div>
      </div>
      {x > 0.5 && <div className="nr-chat-dock-joint" data-testid="nr-chat-dock-joint" aria-hidden="true" style={{ left: x, width: size.width - x }}>
        <span className="nr-panel-join is-left" data-testid="nr-panel-join" />
      </div>}
    </div>
  }
  const height = empty ? undefined : Math.max(240, size.height - 56 - NR_CHAT_FOOT)
  const x = Math.max(0, size.width - NR_CHAT_WIDTH)
  return <div className="nr-panel-layer" data-nr-from="line"><NrPanelShell panel="chat" x={x} width={size.width - x} windowWidth={size.width} height={height} label={t('menu.chat')}>
    {body}
  </NrPanelShell></div>
}
