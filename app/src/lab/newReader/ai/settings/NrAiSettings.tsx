import './settings.css'
/**
 * AI settings in the new reader (slice S4, part c; F171–F176; DESIGN-RULES.md 8.5; prep-s4.md § 3 `AiSettingsPanel`):
 * the panel's body under its head row ("← AI settings ×", the one head every panel shares: panels/NrPanelHead, S2).
 * On the desktop it hangs from the t at the window's right edge in the one desktop panel shell (540 px wide, the
 * curved join on its left: rules 9.2b, 9.2c); on the phone it is a bottom card with the grab handle (S2's frame).
 *
 * Tabs "General" and "This book". General: the Length grid (Explain, Ask, Primer, Summary by Brief / Standard /
 * Detailed), "Reset to defaults", "Your instructions" with "Upload .md", the hint, the text area, and the folded
 * per-action line. This book: "{title}. Anything set here applies to this book only.", "Reading angle", its hint and
 * the field with a microphone.
 *
 * Every value is production's and is kept as production keeps it, at once, on this device and with the account
 * (labAiPrefs.ts useAiSettings, labReadingAngle.ts useReadingAngle, useLabDictation for the microphone). The design
 * leaves out "quizzes" in the hint and "Recap, Quiz me" in the per-action list (quiz exists only for uploaded PDFs,
 * rule 8.5); what a reader stored for them stays stored and is still sent.
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  AI_INSTRUCTIONS_MAX_CHARS,
  AI_LENGTHS,
  AI_LENGTH_ACTIONS,
  AI_LENGTH_DEFAULTS,
  cleanInstruction,
  type AiInstructionAction,
  type AiLength,
  type AiLengthAction,
  type AiSettings,
} from '../../../../aiSettings'
import { useAiSettings } from '../../../labAiPrefs'
import { READING_ANGLE_MAX_CHARS, useReadingAngle } from '../../../labReadingAngle'
import { useLabDictation, type LabDictationOptions } from '../../../useLabDictation'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../../i18n/readerCopy'
import { NR_SETTINGS_ACTIONS, nrPerActionParts, nrSettingsTabs, type NrAiSettingsTab } from './settingsModel'

export interface NrAiSettingsProps {
  /** The open book (its reading angle) and its display title ("Moby-Dick"). Without one there is General only. */
  book?: { id: string; title: string } | null
  /** The tab it opens on (a "Reading angle" entry opens on This book with the caret in the field). */
  tab?: NrAiSettingsTab
  focusAngle?: boolean
  /** Dictation into the reading angle, where the page has it (production's useLabDictation options). */
  dictation?: Pick<LabDictationOptions, 'signedIn' | 'getAuthToken'> | null
  phone?: boolean
}

const LENGTH_KEYS: Record<AiLength, ReaderCopyKey> = { brief: 'ai.lengthBrief', standard: 'ai.lengthStandard', detailed: 'ai.lengthDetailed' }
/** Row labels: the phone's everywhere ("Summary", not production's desktop "Summary and Recap"; F173 changes). */
const ROW_KEYS: Record<AiLengthAction, ReaderCopyKey> = { explain: 'bar.explain', ask: 'bar.ask', primer: 'card.primer', summary: 'card.summary' }
const ACTION_KEYS: Record<(typeof NR_SETTINGS_ACTIONS)[number], ReaderCopyKey> = {
  explain: 'bar.explain', ask: 'bar.ask', primer: 'card.primer', summary: 'card.summary', counterpoint: 'more.counterpoint',
}

function chooseByKey(event: React.KeyboardEvent<HTMLDivElement>) {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[role=tab],button[role=radio]')
  if (!button || event.altKey || event.ctrlKey || event.metaKey) return
  const group = button.closest('[role=tablist],[role=radiogroup]')
  if (!group) return
  const choices = [...group.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
  const i = choices.indexOf(button)
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (!step && event.key !== 'Home' && event.key !== 'End') return
  event.preventDefault()
  const next = choices[event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1 : (i + step + choices.length) % choices.length]
  next.focus()
  next.click()
}

export function NrAiSettings({ book = null, tab: firstTab = 'general', focusAngle = false, dictation = null, phone = false }: NrAiSettingsProps) {
  const t = useReaderText()
  const tabs = nrSettingsTabs(!!book)
  const [tab, setTab] = useState<NrAiSettingsTab>(tabs.includes(firstTab) ? firstTab : 'general')
  const [settings, setSettings] = useAiSettings()
  const [angle, setAngle] = useReadingAngle(book?.id ?? null)
  return <div className={`nr-settings${phone ? ' is-phone' : ''}`} data-testid="nr-ai-settings" onKeyDown={chooseByKey} data-tab={tab}>
    <div className="nr-settings-tabs" role="tablist" aria-label={t('menu.aiSettings')}>
      {tabs.map(id => <button key={id} type="button" role="tab" className="nr-settings-tab" data-testid="nr-settings-tab" data-tab={id}
        tabIndex={tab === id ? 0 : -1} aria-selected={tab === id} onClick={() => setTab(id)}>{t(id === 'general' ? 'ai.settingsGeneral' : 'ai.settingsThisBook')}</button>)}
    </div>
    {/* On the phone the body is the Appearance card's (nr-s-body; owner, 19 Dec 2026: AI settings "doesn't look like other
        settings"): its labels, its rows with hairlines, its segmented choices and its "Restore defaults" line. */}
    <div className={`nr-settings-body${phone ? ' nr-s-body' : ''}`} role="tabpanel" aria-label={t(tab === 'general' ? 'ai.settingsGeneral' : 'ai.settingsThisBook')}>
      {tab === 'this-book' && book
        ? <ThisBook book={book} angle={angle} setAngle={setAngle} focus={focusAngle && firstTab === 'this-book'} dictation={dictation} phone={phone} />
        : <General settings={settings} setSettings={setSettings} phone={phone} />}
    </div>
  </div>
}

function General({ settings, setSettings, phone }: { settings: AiSettings; setSettings: (next: AiSettings) => void; phone: boolean }) {
  const t = useReaderText()
  const [notice, setNotice] = useState('')
  const [perActionOpen, setPerActionOpen] = useState(() => NR_SETTINGS_ACTIONS.some(action => settings.perAction[action]?.trim()))
  const fileRef = useRef<HTMLInputElement | null>(null)
  const change = (patch: Partial<AiSettings>) => setSettings({ ...settings, ...patch })
  const setLength = (action: AiLengthAction, length: AiLength) => change({ length: { ...settings.length, [action]: length } })
  const setPerAction = (action: AiInstructionAction, text: string) => change({ perAction: { ...settings.perAction, [action]: cleanInstruction(text) } })
  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    void file.text().then(text => {
      change({ instructions: cleanInstruction(text.trim()) })
      setNotice(text.trim().length > AI_INSTRUCTIONS_MAX_CHARS ? t('ai.settingsUploadCut', { max: AI_INSTRUCTIONS_MAX_CHARS }) : '')
    }, () => setNotice(t('ai.settingsUploadFailed')))
  }
  const per = nrPerActionParts(t('nr.ai.perAction'))
  // The phone draws Appearance's own parts (panels/NrSettings.tsx): a label in nr-s-label, a row per action in nr-s-row
  // with its three lengths as one segmented choice in words (no column heads, no dot boxes), "Restore defaults" centred.
  const label = `nr-settings-label${phone ? ' nr-s-label' : ''}`
  const reset = <button type="button" className={`nr-settings-reset${phone ? ' nr-s-restore' : ''}`} data-testid="nr-settings-reset" onClick={() => change({ length: { ...AI_LENGTH_DEFAULTS } })}>{t('ai.settingsReset')}</button>
  return <>
    <div className={label} data-testid="nr-settings-label" id="nr-settings-length">{t('ai.length')}</div>
    <div className={`nr-length${phone ? ' is-phone' : ''}`} role="group" aria-labelledby="nr-settings-length">
      {!phone && <div className="nr-length-heads" aria-hidden="true">
        <span />
        {AI_LENGTHS.map(length => <span key={length} className="nr-length-head" data-testid="nr-length-head">{t(LENGTH_KEYS[length])}</span>)}
      </div>}
      {AI_LENGTH_ACTIONS.map(action => {
        const choices = AI_LENGTHS.map(length => {
          const on = settings.length[action] === length
          return <button key={length} type="button" role="radio" className={`nr-length-choice${phone && on ? ' is-on' : ''}`} data-testid="nr-length-choice" data-length={length}
            tabIndex={on ? 0 : -1} aria-checked={on} aria-label={`${t(ROW_KEYS[action])}: ${t(LENGTH_KEYS[length])}`} onClick={() => setLength(action, length)}>
            {phone ? <span aria-hidden="true">{t(LENGTH_KEYS[length])}</span> : null}
          </button>
        })
        return <div key={action} className={`nr-length-row${phone ? ' nr-s-row' : ''}`} data-testid="nr-length-row" data-row={action} role="radiogroup" aria-label={t(ROW_KEYS[action])}>
          <span className="nr-length-name" data-testid="nr-length-name">{t(ROW_KEYS[action])}</span>
          {phone ? <span className="nr-length-seg" data-testid="nr-length-seg">{choices}</span> : choices}
        </div>
      })}
    </div>
    {phone ? reset : <div className="nr-settings-reset-row">{reset}</div>}
    <div className="nr-settings-upload-row">
      <label className={label} data-testid="nr-settings-label" htmlFor="nr-settings-instructions">{t('ai.settingsInstructions')}</label>
      <button type="button" className="nr-settings-upload" data-testid="nr-settings-upload" onClick={() => fileRef.current?.click()}>{t('ai.settingsUpload')}</button>
      <input ref={fileRef} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={upload} data-testid="nr-settings-file" />
    </div>
    <p className="nr-settings-hint" data-testid="nr-settings-hint">{t('nr.ai.settingsHint')}</p>
    <textarea className="nr-settings-input is-instructions" data-testid="nr-settings-input" id="nr-settings-instructions" autoComplete="off"
      maxLength={AI_INSTRUCTIONS_MAX_CHARS} value={settings.instructions}
      onChange={event => { setNotice(''); change({ instructions: cleanInstruction(event.target.value) }) }} />
    {notice && <p className="nr-settings-hint is-notice" role="status" data-testid="nr-settings-notice">{notice}</p>}
    <button type="button" className="nr-settings-per-action" data-testid="nr-settings-per-action" aria-expanded={perActionOpen}
      onClick={() => setPerActionOpen(value => !value)}>
      <span className="nr-settings-per-action-mark" aria-hidden="true">{perActionOpen ? '▾' : '▸'} </span><b>{per.head}</b>{per.rest}
    </button>
    {perActionOpen && <div className="nr-settings-actions">
      {NR_SETTINGS_ACTIONS.map(action => <label key={action} className="nr-settings-action">
        <span className="nr-settings-action-name">{t(ACTION_KEYS[action])}</span>
        <textarea className="nr-settings-input is-action" autoComplete="off" rows={2} maxLength={AI_INSTRUCTIONS_MAX_CHARS}
          value={settings.perAction[action] ?? ''} onChange={event => setPerAction(action, event.target.value)} data-testid={`nr-settings-action-${action}`} />
      </label>)}
    </div>}
  </>
}

function ThisBook({ book, angle, setAngle, focus, dictation, phone = false }: { book: { id: string; title: string }; angle: string; setAngle: (value: string) => void; focus: boolean; dictation: NrAiSettingsProps['dictation']; phone?: boolean }) {
  const t = useReaderText()
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!focus) return
    const field = ref.current
    if (!field) return
    field.focus({ preventScroll: true })
    field.setSelectionRange(field.value.length, field.value.length)
  }, [focus])
  return <>
    <p className="nr-settings-hint is-scope" data-testid="nr-settings-hint">{book.title ? `${book.title}. ` : ''}{t('ai.settingsBookScope')}</p>
    <label className={`nr-settings-label${phone ? ' nr-s-label' : ''}`} data-testid="nr-settings-label" htmlFor="nr-settings-angle">{t('menu.readingAngle')}</label>
    <p className="nr-settings-hint" data-testid="nr-settings-hint">{t('ai.readingAngleHint')}</p>
    <span className="nr-settings-field">
      <textarea ref={ref} className="nr-settings-input is-angle" data-testid="nr-settings-input" id="nr-settings-angle" autoComplete="off" rows={2}
        maxLength={READING_ANGLE_MAX_CHARS} value={angle} placeholder={t('ai.readingAnglePlaceholder')} onChange={event => setAngle(event.target.value)} />
      {dictation
        ? <AngleMic bookId={book.id} value={angle} onChange={setAngle} dictation={dictation} />
        : <span className="nr-settings-mic is-idle" aria-hidden="true"><MicGlyph /></span>}
    </span>
  </>
}

function AngleMic({ bookId, value, onChange, dictation }: { bookId: string; value: string; onChange: (value: string) => void; dictation: NonNullable<NrAiSettingsProps['dictation']> }) {
  const t = useReaderText()
  const mic = useLabDictation(bookId, text => onChange(text.slice(0, READING_ANGLE_MAX_CHARS)), { signedIn: dictation.signedIn, getAuthToken: dictation.getAuthToken })
  const on = mic.state !== 'idle'
  return <button type="button" className="nr-settings-mic" data-testid="nr-settings-mic" aria-pressed={on}
    aria-label={t(on ? 'ai.stopDictation' : 'ai.dictateAngle')} onClick={() => mic.toggle(value)}><MicGlyph /></button>
}

/** The microphone of the frames (the same drawing as the ask field's). */
function MicGlyph() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
    <rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" />
  </svg>
}
