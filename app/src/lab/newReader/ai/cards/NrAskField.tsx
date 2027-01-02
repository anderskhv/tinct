/**
 * The ask field at the foot of every AI card (DESIGN-RULES.md 11.10; measurements.md "Primer", "Card: ask"): one
 * bordered field with production's three buttons at its right end, microphone, Talk (three short bars) and send
 * (arrow up), always all three (production hides the first two once a question is typed; the design keeps them).
 *
 * The field is a textarea with the placeholder, as production's follow-up field (`PhoneFollow`,
 * marginPhone/LabPhoneCard.tsx): Enter sends, Shift+Enter breaks the line, it grows with the text. Free reading mode
 * offers no dictation or Talk, as production.
 *
 * Owner rulings 11 Dec 2026: what is typed stands upright (only the placeholder is italic); a field that opens to be
 * typed in (Ask) has the caret at once, at the end of anything already in it (type-to-ask's first letter); while the
 * microphone records, its three buttons become two, a clear stop and send: stop ends the dictation and leaves its
 * words in the field, send ends it and sends them as soon as they are in. The words show in the field as the dictation
 * gives them (the browser's own recognition gives them while the reader speaks).
 */
import { useContext, useEffect, useId, useLayoutEffect, useRef, useCallback } from 'react'
import { WritingLabel } from '../../../WritingLabel'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../../i18n/readerCopy'
import { FREE_MODE } from '../../../freeMode/freeModeContext'
import type { NrAskFieldProps } from '../seam'
import { NrCardQuiet } from './nrWaitMark'

export function NrMicIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></svg>
}
export function NrTalkIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M7 9v6M12 6v12M17 9v6" /></svg>
}
export function NrStopIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" /></svg>
}
/** Put the caret at the end of a field (focus alone leaves it where the browser last had it, often the start). */
export function nrCaretToEnd(el: HTMLTextAreaElement | HTMLInputElement) {
  el.focus({ preventScroll: true })
  const end = el.value.length
  try { el.setSelectionRange(end, end) } catch { /* not a text field */ }
}
export function NrSendIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" /></svg>
}

export function NrAskField({ value, onChange, onSend, onMic, micOn = false, onTalk, placeholder, label, disabled = false, autoFocus = false, big = false, noTalk = false, textOnly = false, noSpellcheck = false, maxLines }: NrAskFieldProps & {
  /** How many lines the field grows to before it scrolls inside (the selection bar's Ask: eight, Anders, 1 Jan 2027). */
  maxLines?: number
  /** No red spell-check underline: the selection bar's slim Ask line (Anders, 1 Jan 2027, S8). */
  noSpellcheck?: boolean
  /** The phone sheet's taller field (measurements.md "Ask field (big)"). */
  big?: boolean
  /** A field with microphone and send only: the quiz's answer field (rule 11.10; F336). */
  noTalk?: boolean
  /** Notebook follow-ups keep the existing typed-only conversation entry. */
  textOnly?: boolean
}) {
  const t = useReaderText()
  const field = useRef<HTMLTextAreaElement>(null)
  const recordingNow = !FREE_MODE && !!onMic && micOn
  // The pending question owns the visible wait. Keep Send locked against duplicate taps.
  const card = useContext(NrCardQuiet)
  const onWay = !!card && disabled
  useLayoutEffect(() => { if (onWay) card?.hold() }, [onWay, card])
  const shownPlaceholder = recordingNow ? t('nr.dict.listening') : placeholder ?? t('card.followPlaceholder')
  // The field grows with what is typed, from one line; the frame's single line is its resting height (CSS min-height).
  const fit = useCallback(() => {
    const el = field.current
    if (!el) return
    el.style.height = 'auto'
    // border-box: the content's height plus the two 1px borders; CSS min-height keeps one line's height.
    const style = maxLines ? getComputedStyle(el) : null
    const most = style ? maxLines! * parseFloat(style.lineHeight) + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + 2 : 120
    const need = el.scrollHeight + 2
    el.style.height = `${Math.min(most, need)}px`
    // Past its most lines it scrolls inside, the caret kept in view by the browser.
    if (maxLines) el.style.overflowY = need > most + 1 ? 'auto' : ''
  }, [maxLines])
  useLayoutEffect(fit, [fit, value, big]) // a field that stops being big (a guest's kept question, F277) is measured again
  // Its width can change under the same words (the slim field becoming the card): the lines wrap anew, so it is
  // measured again; otherwise it kept the height of the narrower field, a line too many or too few.
  useLayoutEffect(() => {
    const el = field.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let width = el.clientWidth
    let frame = 0
    // The new height is set in the next frame, not inside the observer's own delivery: changing the observed box
    // there is what WebKit reports as "ResizeObserver loop completed with undelivered notifications".
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => { frame = 0; fit() })
    })
    observer.observe(el)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [fit])
  // The card it stands in may still be hidden while it finds its place: NrAiCard puts the caret here once it is shown
  // (data-nr-autofocus). Here for a field that is already visible.
  useLayoutEffect(() => {
    if (autoFocus && field.current) nrCaretToEnd(field.current)
  }, [autoFocus])
  const send = () => {
    const text = value.trim()
    if (!text || disabled) return
    // Keep focus through WebKit’s synthetic click, then dismiss only a submitted sheet keyboard.
    const input = field.current
    onSend(text)
    if (input?.closest('.nr-card.is-sheet')) input.blur()
  }
  const mic = FREE_MODE ? undefined : onMic
  const talk = FREE_MODE ? undefined : onTalk
  // Send pressed while dictating: the dictation ends, and its words are sent once they are in the field.
  const sendAfterMic = useRef(false)
  const latest = useRef({ value, disabled, onSend })
  latest.current = { value, disabled, onSend }
  useEffect(() => {
    if (micOn || !sendAfterMic.current) return
    sendAfterMic.current = false
    const { value: text, disabled: off, onSend: sendNow } = latest.current
    if (text.trim() && !off) {
      sendNow(text.trim())
      if (field.current?.closest('.nr-card.is-sheet')) field.current.blur()
    }
  }, [micOn, value])
  const recording = recordingNow
  const writingId = useId()
  return <div className={`nr-ask${big ? ' is-big' : ''}${recording ? ' is-recording' : ''}`} onClick={event => { if (!(event.target as Element).closest?.('button')) field.current?.focus({ preventScroll: true }) }}>
    <WritingLabel htmlFor={writingId} />
    <textarea
      id={writingId} name="tc-reader-search"
      ref={field}
      data-nr-autofocus={autoFocus ? '' : undefined}
      className="nr-ask-input"
      data-testid="nr-card-input"
      rows={1}
      autoComplete="off"
      spellCheck={noSpellcheck ? false : undefined}
      enterKeyHint="send"
      placeholder={shownPlaceholder}
      aria-label={label ?? placeholder ?? t('card.followPlaceholder')}
      value={value}
      onChange={event => onChange(event.target.value)}
      onKeyDown={event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send() }
      }}
    />
    {/* WebKit synthesizes mousedown after touchend. Keep focus until Send receives its click. */}
    {recording ? <span className="nr-ask-buttons">
      <button type="button" className="nr-ask-button is-stop" data-testid="nr-card-input-button" data-button="stop"
        aria-label={t('nr.ai.stopDictation' as ReaderCopyKey)} aria-pressed="true"
        onPointerDown={event => event.preventDefault()} onClick={mic}><NrStopIcon /></button>
      <button type="button" className="nr-ask-button" data-testid="nr-card-input-button" data-button="send"
        aria-label={t('card.send')}
        onPointerDown={event => event.preventDefault()} onMouseDown={event => event.preventDefault()} onClick={() => { sendAfterMic.current = true; mic?.() }}><NrSendIcon /></button>
    </span> : <span className="nr-ask-buttons">
      {!textOnly && (mic || !FREE_MODE) && <button type="button" className="nr-ask-button" data-testid="nr-card-input-button" data-button="mic"
        aria-label={t('bar.dictate')} aria-pressed={micOn} disabled={!mic}
        onPointerDown={event => event.preventDefault()} onClick={mic}><NrMicIcon /></button>}
      {!textOnly && !noTalk && (talk || !FREE_MODE) && <button type="button" className="nr-ask-button" data-testid="nr-card-input-button" data-button="talk"
        aria-label={t('card.talkAbout')} disabled={!talk}
        onPointerDown={event => event.preventDefault()} onClick={talk}><NrTalkIcon /></button>}
      <button type="button" className="nr-ask-button" data-testid="nr-card-input-button" data-button="send"
        aria-label={t('card.send')} aria-disabled={!value.trim() || disabled} aria-busy={onWay || undefined}
        onPointerDown={event => event.preventDefault()} onMouseDown={event => event.preventDefault()} onClick={send}><NrSendIcon /></button>
    </span>}
  </div>
}
