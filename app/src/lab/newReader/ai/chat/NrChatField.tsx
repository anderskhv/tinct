/**
 * The ask field of chat (DESIGN-RULES.md 11.10; NEW-BEHAVIOUR.md N-40): one rounded field, its placeholder in italic
 * serif, and at its right exactly three controls, microphone, talk and send. Dictation speaks inside the field in
 * place of the placeholder: while recording, "Listening — tap stop to finish" in ink and the microphone becomes a red
 * rounded square (stop); while the words are written down the field is read-only, the line takes the placeholder's
 * place and the controls stand at 40% ink. Every control calls the handler production's composer calls.
 *
 * The field itself is the `textarea` (the box the reader sees: its line, fill and radius), so its placeholder is the
 * production attribute; the controls lie over its right end.
 */
import { useId, useLayoutEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { WritingLabel } from '../../../WritingLabel'
import type { LabConversationState } from '../../../labAsk'
import { useReaderText } from '../../../../i18n/useReaderCopy'

type DictationState = 'idle' | 'starting' | 'listening' | 'transcribing'

const svgProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, 'aria-hidden': true, focusable: false }
export const NrMicIcon = () => <svg {...svgProps} strokeWidth={1.6}><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></svg>
export const NrTalkIcon = () => <svg {...svgProps} strokeWidth={1.8}><path d="M7 9v6M12 6v12M17 9v6" /></svg>
export const NrSendIcon = () => <svg {...svgProps} strokeWidth={1.7} strokeLinejoin="round"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" /></svg>

/** Five lines at most, then the field scrolls (production's COMPOSER_LINES). */
const MAX_LINES = 5
const LINE_PX = 22

export interface NrChatFieldProps {
  testId: string
  micTestId?: string
  big?: boolean
  value: string
  placeholder: string
  fieldRef?: (node: HTMLTextAreaElement | null) => void
  dictation: DictationState
  voice?: LabConversationState
  disabled?: boolean
  onChange: (value: string) => void
  onSend: () => void
  onRecall?: () => void
  /** Absent: no dictation here (free reading mode). */
  onMic?: () => void
  /** Absent: no Talk here (a reader's own book). */
  onTalk?: () => void
  onStopVoice?: () => void
  composerKey: (event: { key: string; shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean; isComposing?: boolean }, empty: boolean) => 'send' | 'recall' | 'close' | null
  onFocusChange?: (focused: boolean) => void
  attachment?: { text: string; onRemove?: () => void } | null
  /** Offline: the field and its controls at 50% and disabled (N-37; F269). */
  offline?: boolean
  /** A guest's question held back at the limit: it stays, in meta grey (N-34; F278). */
  kept?: boolean
}

export function NrChatField(props: NrChatFieldProps) {
  const { testId, micTestId, big, value, placeholder, dictation, disabled, onChange, onSend, onMic, onTalk, attachment } = props
  const t = useReaderText()
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const recording = dictation === 'listening' || dictation === 'starting'
  const writing = dictation === 'transcribing'
  // The words dictated so far stand in the field as they come (owner ruling 11 Dec 2026): the status line only while
  // the field is empty.
  const status = value.trim() && dictation !== 'transcribing' ? null : dictation === 'listening' ? t('nr.dict.listening')
    : dictation === 'transcribing' ? t('nr.dict.writing')
      : dictation === 'starting' ? t('ai.dictStarting') : null

  // Grow with the text to five lines (production's fitComposer), then scroll.
  useLayoutEffect(() => {
    const field = ref.current
    if (!field) return
    field.style.height = ''
    const base = field.offsetHeight
    const extra = field.scrollHeight - field.clientHeight
    if (extra > 0) field.style.height = `${Math.min(base + extra, base + LINE_PX * (MAX_LINES - 1))}px`
  }, [value])

  const key = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    const action = props.composerKey({
      key: event.key, shiftKey: event.shiftKey, metaKey: event.metaKey, ctrlKey: event.ctrlKey, altKey: event.altKey,
      isComposing: event.nativeEvent.isComposing,
    }, value.length === 0)
    if (action === 'send') { event.preventDefault(); onSend() }
    else if (action === 'recall' && props.onRecall) { event.preventDefault(); props.onRecall() }
  }

  const writingId = useId()
  return <div className={`nr-chat-field${big ? ' is-big' : ''}${status ? ' has-status' : ''}${recording ? ' is-recording' : ''}${writing ? ' is-writing' : ''}${props.offline ? ' is-offline' : ''}${props.kept ? ' is-kept' : ''}`}>
    {attachment && <p className="nr-chat-attachment" data-compare="flow">{attachment.text}
      {attachment.onRemove && <button type="button" className="nr-chat-attachment-remove" aria-label="Remove" onClick={attachment.onRemove}>×</button>}</p>}
    <WritingLabel htmlFor={writingId} />
    <textarea
      id={writingId} name="tc-reader-search"
      ref={node => { ref.current = node; props.fieldRef?.(node) }}
      className="nr-chat-field-input"
      data-testid={testId}
      rows={1}
      value={value}
      placeholder={status ? '' : placeholder}
      aria-label={placeholder}
      readOnly={writing || recording}
      disabled={props.offline}
      autoComplete="off"
      enterKeyHint="send"
      onChange={event => onChange(event.target.value)}
      onKeyDown={key}
      onFocus={() => props.onFocusChange?.(true)}
      onBlur={() => props.onFocusChange?.(false)}
    />
    {status && <span className="nr-dictation-status" data-testid="nr-dictation-status" role="status">{status}</span>}
    <span className="nr-chat-field-buttons">
      {recording
        ? <button type="button" className="nr-chat-field-button is-stop" data-testid={micTestId} aria-label="Stop dictation" aria-pressed="true" onClick={onMic}><i /></button>
        : <>
          {onMic && <button type="button" className="nr-chat-field-button" data-testid={micTestId} aria-label={t('ai.chatDictate')} aria-pressed="false"
            disabled={writing || props.offline || (props.voice !== undefined && props.voice !== 'idle')} onClick={onMic}><NrMicIcon /></button>}
          {onTalk && <button type="button" className="nr-chat-field-button" data-testid="nr-chat-talk" aria-label={t('ai.chatTalkAbout')} disabled={writing || props.offline} onClick={onTalk}><NrTalkIcon /></button>}
        </>}
      {/* A WebKit compatibility mousedown can blur the field and move Send before click. */}
      <button type="button" className="nr-chat-field-button" data-testid="nr-chat-send" aria-label={t('nr.chat.send')}
        disabled={disabled || writing || !value.trim()} onPointerDown={event => event.preventDefault()} onMouseDown={event => event.preventDefault()} onClick={onSend}><NrSendIcon /></button>
    </span>
  </div>
}
