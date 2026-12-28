import { readEinkProfile, setEinkProfile } from '../../public/lab/display-profile.js'
import { useEffect, useState, type ReactNode } from 'react'
import { editionDifficulty, readerEditionLabel } from './editionDifficulty'
import { bibleEditionHasChapter, bibleVerseNumbersCorrespond } from '../data/bibleEditionChapters'
import { useReaderWindow } from './useReaderWindow'
import { matchingAudioEditions } from '../utils/audioEditionSelection'
import type { Edition } from '../types'
import type { NarrationPilotInfo } from './labNarration'
import {
  labLineHeight, labMarginScale, labParagraphGap, restoreLabAppearance,
  LAB_MAX_FONT_SIZE,
  LAB_MIN_FONT_SIZE,
  labFontFamilyCss,
  labReadingFont,
  type LabFontFamily,
  type LabPrefs,
  type LabTextAlignment,
} from './labPrefs'
import {
  LAB_FONT_PICKER_GROUPS,
  labV2SheetTitle,
  LAB_V2_THEMES,
  labAlignmentValue,
  labFontValue,
  labPrefsForMainEdition,
  type LabV2SheetLayer,
} from './labV2Sheet'
import { getBook } from '../data/bookRegistry'
import { LabOfflineRow } from './LabOfflineRow'
import { offlineEditionKeys } from './labOfflineBook'
import { isUserBookId } from './userBook/userBookId'
import { useReaderLanguage, useReaderText } from '../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../i18n/readerCopy'

export interface LabV2SheetProps {
  bookId?: string
  phoneShakespeare?: boolean
  layer: LabV2SheetLayer | null
  onLayer: (layer: LabV2SheetLayer) => void
  onClose: () => void
  prefs: LabPrefs
  onPrefs: (prefs: LabPrefs) => void
  editions: Edition[]
  audioEditions?: Edition[]
  /** Present once a compare edition is chosen: the switch between the main and compare page. */
  compare?: { active: boolean; onToggle: () => void } | null
  /** A Compare pick opened from desktop Aa returns to its Layout choices. */
  compareFromLayout?: boolean
  /**
   * The margin preview's layout (Anders, 2026-10-20), on the desktop while this device has opted in: opens
   * the book in Margin at the same place.
   */
  margin?: { onOpen: () => void } | null
  pdfSource?: {onOriginalPages:()=>void}
  /** Desktop reading layouts. The caller keeps the same source-word anchor when switching. */
  readerLayout?: {
    active: 'margin' | 'two-page' | 'compare'
    /** Compare is offered only when a distinct, aligned version can be read. */
    compareAvailable?: boolean
    onChoose: (layout: 'margin' | 'two-page' | 'compare') => void
  } | null
  /** Whole-book scroll in the desktop Margin reader (on for every reader since 13 Nov 2026), switched off or on for this device. */
  bookScroll?: { on: boolean; onToggle: () => void } | null
  /**
   * Compare needs something to pair; say so instead of hiding the switch.
   * 'verses': a Bible pair with no shared verse numbers (desktop side by side).
   * 'paragraphs': an edition whose paragraphs do not match the other's.
   */
  compareUnavailable?: false | 'verses' | 'paragraphs' | 'chapter' | 'numbering'
  /** Compare is a desktop view (Anders, 10 Nov 2026): false on the phone hides its version row and switch. */
  compareChoice?: boolean
  /** The Bible chapter open in the reader: versions without it are shown but cannot be chosen as the main version. */
  chapterNumber?: number
  /**
   * Fish narration pilot row, present only for a reader who opted in with
   * `?narration=fish` (docs/fish-audio-pilot-2026-09-18.md).
   */
  narrationPilot?: { info: NarrationPilotInfo | null; voice: string | null } | null
  /**
   * Present for a signed-out reader: Orion and Eve need an account, so
   * choosing one asks for it (the listening account sheet) and leaves the
   * stored voice as it is. Guests narrate with Ara or Helios.
   */
  onAccountVoice?: () => void
  /**
   * An added public-domain book's Modern English edition, offered for purchase
   * under the main-version choices (labModernEdition.ts). Absent when not offered.
   */
  modernOffer?: { price: string; busy?: boolean; onBuy: () => void }
  /** A reader's own PDF: Book settings picks between its Tinct text and its Original pages only. */
  ownPdf?: boolean
  /** False for a reader's own book with one edition: no Book settings, and no Audiobook version in Audio settings. */
  editionRows?: boolean
  /**
   * The book's reading angle lives in AI settings' This book tab (Anders, 11 Nov 2026): Book settings keeps one
   * quiet row that opens it there.
   */
  readingAngle?: { onOpen: () => void } | null
  /**
   * Sprog (Danish step 1, Anders 1 Dec 2026): the language of Tinct's answers, one ✓ among Følg bogen, the reader's
   * languages and English. It sets only the AI's reply language (labAiPrefs.ts writeReplyLanguageChoice).
   */
  language?: {
    choice: string
    /** A short note under the title (i18n/readerCopy.ts language.note). */
    note: string
    choices: Array<{ value: string; label: string; detail?: string }>
    onChoose: (value: string) => void
  } | null
}

/** A row's value and chevron, right-aligned in the mono the canvas uses. */
function Value({ children }: { children: ReactNode }) {
  return (
    <span className="lab-v2-value">
      {children}
      <span className="lab-v2-value-chevron" aria-hidden="true">›</span>
    </span>
  )
}

/**
 * A row whose value is a choice. The value and its chevron are what the eye
 * reads; the control over them is a real select, so the keyboard, the screen
 * reader and the platform picker all work without a fifth layer being
 * invented to hold a list of two.
 */
function SelectRow({
  label, value, options, onChange, testId,
}: {
  label: string
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
  testId?: string
}) {
  const selected = options.find(option => option.value === value)
  return (
    <div className="lab-v2-row is-select">
      <span className="lab-v2-row-label">{label}</span>
      <Value>{selected?.label ?? value}</Value>
      <select
        className="lab-v2-row-select"
        aria-label={label}
        data-testid={testId}
        value={value}
        onChange={event => onChange(event.target.value)}
      >
        {options.map(option => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </div>
  )
}

/** The editable value and slider share the same bounded numeric preference. */
function LayoutSlider({ label, icon, value, min, max, step, onChange, testId }: {
  label: string; icon: ReactNode; value: number; min: number; max: number; step: number;
  onChange: (value: number) => void; testId: string
}) {
  const t = useReaderText()
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  const commit = () => {
    const parsed = Number(draft.trim().replace(',', '.'))
    if (!draft.trim() || !Number.isFinite(parsed)) { setDraft(String(value)); return }
    const next = Math.round(Math.max(min, Math.min(max, parsed)) / step) * step
    const rounded = Number(next.toFixed(2))
    setDraft(String(rounded)); onChange(rounded)
  }
  return <div className="lab-v2-layout-slider">
    <span aria-hidden="true">{icon}</span>
    <input type="range" className="lab-v2-slider" aria-label={label} data-testid={testId}
      min={min} max={max} step={step} value={value} onChange={event => onChange(Number(event.target.value))} />
    <input className="lab-v2-layout-value" inputMode="decimal" aria-label={t('sheet.value', { label })}
      value={draft} onChange={event => setDraft(event.target.value)} onBlur={commit}
      onKeyDown={event => { if (event.key === 'Enter') { commit(); event.currentTarget.blur() } }} />
  </div>
}

function Group({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <>
      {label && <p className="lab-v2-group-label">{label}</p>}
      <div className="lab-v2-group">{children}</div>
    </>
  )
}

const FontIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 19 9.5 5l5.5 14M6 14.5h7M17 19V9M17 9c2 0 3 .9 3 2.4V19" />
  </svg>
)
const AlignIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M4 6h16M4 10h16M4 14h16M4 18h16" />
  </svg>
)
const LineIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M4 12h16M4 17h16M20 4.5 22 7l-2 2.5M20 14.5 22 17l-2 2.5" />
  </svg>
)
const ParagraphIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 6h16M4 10h16M4 16h16M4 20h10" />
  </svg>
)
const MarginIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 4v16M17 4v16M10 9h4M10 15h4" />
  </svg>
)
const TuneIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <path d="M4 7h7M15 7h5M4 17h5M13 17h7" />
    <circle cx="13" cy="7" r="2" />
    <circle cx="11" cy="17" r="2" />
  </svg>
)

/**
 * The V2 bottom sheet.
 *
 * One box, four layers, one height. Every layer draws on the same surface as
 * the menu — a fill of the paper colour over a blur the sheet carries itself,
 * over a page that is dimmed and never blurred, so the words of the page read
 * through it while a setting is being changed.
 */
export function LabV2Sheet({ narrationPilot, onAccountVoice, bookId = 'bible', phoneShakespeare = false, layer, onLayer, onClose, prefs, onPrefs, editions, audioEditions = matchingAudioEditions(prefs.primaryEdition, editions), compare = null, compareFromLayout = false, margin = null, readerLayout = null, bookScroll = null, pdfSource, compareUnavailable = false, compareChoice = true, chapterNumber, modernOffer, ownPdf = false, editionRows = true, readingAngle = null, language = null }: LabV2SheetProps) {
  const [eink, updateEink] = useState(readEinkProfile)
  const [einkOffered] = useState(readEinkProfile)
  useEffect(() => {
    const update = () => updateEink(document.documentElement.dataset.eink === 'true')
    window.addEventListener('tinct:display-profile', update)
    return () => window.removeEventListener('tinct:display-profile', update)
  }, [])
  const windowRef = useReaderWindow<HTMLElement>('settings', !!layer)
  // The sheets' words in the reader's interface language (i18n/readerCopy.ts).
  const t = useReaderText()
  const lang = useReaderLanguage()
  useEffect(() => {
    if (!layer) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [layer, onClose])

  // Catch me up is its own sheet (LabCatchUpSheet) and the account is the account cards
  // (src/cards, opened by LabApp); both share the layer so every overlay guard applies.
  if (!layer || layer === 'catchup' || layer === 'account') return null

  const font = labReadingFont(prefs.fontFamily)
  const title = labV2SheetTitle(layer, lang)
  const editionName = (key: string) => {
    const edition = editions.find(item => item.key === key)
    return edition ? readerEditionLabel(edition) : key
  }
  const picker = layer === 'mainEdition' || layer === 'audioEdition' || layer === 'compareEdition'
  const choices = layer === 'audioEdition' ? audioEditions
    : layer === 'compareEdition' ? editions.filter(edition => edition.key !== prefs.primaryEdition) : editions
  const selected = layer === 'mainEdition' ? prefs.primaryEdition
    : layer === 'audioEdition' ? prefs.audioFollowsPrimary === false ? prefs.audioEdition : ''
    : prefs.compareOpen ? prefs.compareEdition : ''
  const choose = (key: string) => {
    if (layer === 'mainEdition') onPrefs(labPrefsForMainEdition(prefs, key, bookId, editions, getBook(bookId)?.year))
    else if (layer === 'audioEdition') onPrefs({ ...prefs, audioEdition: key || prefs.primaryEdition, audioFollowsPrimary: key === '' })
    else onPrefs({ ...prefs, compareEdition: key || prefs.compareEdition, compareOpen: key !== '', compareChosen: true })
    onLayer(layer === 'audioEdition' ? 'audio' : layer === 'compareEdition' && compareFromLayout ? 'reading' : 'editions')
  }
  const editionRow = (label: string, target: LabV2SheetLayer, value: string, testId: string) => (
    <button type="button" className="lab-v2-row lab-v2-edition-link" data-testid={testId} onClick={() => onLayer(target)}>
      <span className="lab-v2-edition-text"><span className="lab-v2-row-label">{label}</span><span className="lab-v2-edition-current">{value}</span></span>
      <span aria-hidden="true">›</span>
    </button>
  )

  // Voice and speed: Audio settings, on the phone and the desktop.
  const voiceRows = (
    <div className="lab-v2-rows">
      <SelectRow
        label={t('sheet.voice')}
        testId="lab-v2-narration-voice"
        value={narrationPilot?.info?.provider !== 'grok' ? prefs.voicePersona
          : onAccountVoice ? (narrationPilot?.voice === 'm' ? 'male' : narrationPilot?.voice === 'f' ? 'female' : prefs.voicePersona)
          : prefs.audiobookVoice || prefs.voicePersona}
        options={narrationPilot?.info?.provider === 'grok' ? [
          { value: 'female', label: `Ara · ${t('sheet.female')}` },
          { value: 'male', label: `Helios · ${t('sheet.male')}` },
          { value: 'orion', label: `Orion · ${t('sheet.male')}` },
          { value: 'eve', label: `Eve · ${t('sheet.female')}` },
        ] : [{ value: 'female', label: t('sheet.female') }, { value: 'male', label: t('sheet.male') }]}
        onChange={value => {
          if (value !== 'orion' && value !== 'eve') onPrefs({ ...prefs, audiobookVoice: null, voicePersona: value === 'male' ? 'male' : 'female', voicePersonaChosen: true })
          else if (onAccountVoice) onAccountVoice()
          else onPrefs({ ...prefs, audiobookVoice: value, voicePersonaChosen: true })
        }}
      />
      <SelectRow label={t('sheet.speed')} testId="lab-v2-audio-speed" value={String(prefs.audioSpeed)}
        options={[...new Set([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, prefs.audioSpeed])].sort((a, b) => a - b).map(value => ({ value: String(value), label: value + '×' }))}
        onChange={value => onPrefs({ ...prefs, audioSpeed: Number(value) })} />
    </div>
  )


  // A play's layout (the phone): Book settings, the book's own layout.
  const shakespeareRow = (
    <div className="lab-v2-row is-select">
      <span className="lab-v2-row-label">{t('sheet.shakespeareLayout')}</span>
      <Value>{t(prefs.shakespeareLayout === 'flowing' ? 'sheet.flowingText' : 'sheet.verseLines')}</Value>
      <select className="lab-v2-row-select" aria-label={t('sheet.shakespeareLayout')} value={prefs.shakespeareLayout || 'verse'} onChange={event => onPrefs({ ...prefs, shakespeareLayout: event.target.value as 'verse' | 'flowing' })}>
        <option value="verse">{t('sheet.verseLines')}</option><option value="flowing">{t('sheet.flowingText')}</option>
      </select>
    </div>
  )

  const head = layer === 'reading' || layer === 'editions' || layer === 'audio' || layer === 'language'
    ? (
      <div className="lab-v2-head is-titled" data-reader-window-handle>
        <h2 className="lab-v2-title">{title}</h2>
        <button type="button" className="lab-v2-dismiss" data-testid="lab-v2-sheet-close" aria-label={t('sheet.close')} onClick={onClose}>×</button>
      </div>
    )
    : (
      <div className="lab-v2-head is-centred" data-reader-window-handle>
        {picker ? (
          <button type="button" className="lab-v2-back" data-testid="lab-v2-sheet-back" onClick={() => onLayer(layer === 'audioEdition' ? 'audio' : layer === 'compareEdition' && compareFromLayout ? 'reading' : 'editions')}>‹ {t(layer === 'audioEdition' ? 'menu.audioSettings' : layer === 'compareEdition' && compareFromLayout ? 'menu.appearance' : 'menu.bookSettings')}</button>
        ) : layer === 'font' ? (
          <button type="button" className="lab-v2-back" data-testid="lab-v2-sheet-back" onClick={() => onLayer('advanced')}>‹ {t('sheet.advancedBack')}</button>
        ) : layer === 'advanced' ? (
          <button type="button" className="lab-v2-back" data-testid="lab-v2-sheet-back" onClick={() => onLayer('reading')}>‹ {t('menu.appearance')}</button>
        ) : (
          <button type="button" className="lab-v2-dismiss" data-testid="lab-v2-sheet-close" aria-label={t('sheet.close')} onClick={onClose}>×</button>
        )}
        <h2 className="lab-v2-title">{title}</h2>
        <button type="button" className="lab-v2-confirm" data-testid="lab-v2-sheet-confirm" aria-label={t('sheet.done')} onClick={onClose}>✓</button>
      </div>
    )

  return (
    <div className="lab-v2-sheet-layer" data-testid="lab-v2-sheet-layer">
      <button
        type="button"
        className="lab-super-scrim"
        data-testid="lab-v2-sheet-scrim"
        aria-label={t('sheet.close')}
        onClick={onClose}
      />
      <section
        ref={windowRef}
        className="lab-v2-sheet"
        data-testid="lab-v2-sheet"
        data-layer={layer}
        aria-label={title}
      >
        {head}
        <div className="lab-v2-sheet-body">
          {layer === 'reading' && (
            <>
              {(readerLayout || margin) && (
                <div className="lab-v2-layout-choices" role="group" aria-label={t('sheet.layout')}>
                  <p className="lab-v2-group-label">{t('sheet.layout')}</p>
                  <div className="lab-v2-group">
                    {readerLayout
                      ? (['margin', 'two-page', ...(readerLayout.compareAvailable ? ['compare' as const] : [])] as const).map(layout => (
                        <button type="button" key={layout} className="lab-v2-edition-option"
                          data-testid={`lab-v2-layout-${layout}`} aria-pressed={readerLayout.active === layout}
                          onClick={() => readerLayout.onChoose(layout)}>
                          <span className={`lab-v2-layout-miniature is-${layout}`} aria-hidden="true"><i /><i /><i /></span>
                          <span className="lab-v2-edition-name"><span>{t(layout === 'two-page' ? 'sheet.layoutTwoPage' : layout === 'compare' ? 'sheet.layoutCompare' : 'sheet.layoutMargin')}</span>
                            <small className="lab-v2-layout-description">{t(layout === 'two-page' ? 'sheet.layoutTwoPageHint' : layout === 'compare' ? 'sheet.layoutCompareHint' : 'sheet.layoutMarginHint')}</small>
                          </span>
                          <span className="lab-v2-edition-check" aria-hidden="true">{readerLayout.active === layout ? '✓' : ''}</span>
                        </button>
                      ))
                      : <button type="button" className="lab-v2-edition-option" data-testid="lab-v2-layout-margin" onClick={margin!.onOpen}>
                          <span className="lab-v2-edition-name">{t('sheet.layoutMargin')}</span><span aria-hidden="true">›</span>
                        </button>}
                  </div>
                </div>
              )}
              {bookScroll && (
                <button type="button" className="lab-v2-row is-toggle" role="switch" aria-checked={bookScroll.on}
                  data-testid="lab-v2-book-scroll" onClick={bookScroll.onToggle}>
                  <span className="lab-v2-row-label">{t('sheet.bookScroll')}</span>
                  <span className="lab-v2-switch" aria-hidden="true"><span className="lab-v2-switch-knob" /></span>
                </button>
              )}
              <div className="lab-v2-themes" data-testid="lab-v2-themes">
                {LAB_V2_THEMES.map(({ theme, label }) => (
                  <button
                    key={theme}
                    type="button"
                    className={`lab-v2-theme is-${theme}${!eink && prefs.theme === theme ? ' is-active' : ''}`}
                    data-testid={`lab-v2-theme-${theme}`}
                    aria-pressed={!eink && prefs.theme === theme}
                    onClick={() => { setEinkProfile(false); window.dispatchEvent(new Event('tinct:appearance-reset')); onPrefs({ ...prefs, theme, darkMode: theme === 'dark' }) }}
                  >
                    <span className="lab-v2-theme-face">Aa</span>
                    <span className="lab-v2-theme-label">{t(`sheet.theme${theme.charAt(0).toUpperCase()}${theme.slice(1)}` as ReaderCopyKey) || label}</span>
                  </button>
                ))}
                {/* E-ink is the display profile of e-readers (set by the device or ?eink=1), not a theme to pick on phones or desktops. */}
                {(eink || einkOffered) && <button type="button" className={`lab-v2-theme is-eink${eink ? ' is-active' : ''}`} data-testid="lab-v2-theme-eink" aria-pressed={eink}
                  onClick={() => { window.dispatchEvent(new Event('tinct:appearance-reset')); setEinkProfile(true); onPrefs({ ...prefs, theme:'light', darkMode:false }) }}>
                  <span className="lab-v2-theme-face">Aa</span><span className="lab-v2-theme-label">{t('sheet.themeEink')}</span>
                </button>}
              </div>
              <div className="lab-v2-size">
                <span className="lab-v2-size-small" aria-hidden="true">A</span>
                <input
                  className="lab-v2-slider"
                  type="range"
                  aria-label={t('sheet.textSize')}
                  data-testid="lab-v2-size"
                  min={LAB_MIN_FONT_SIZE}
                  max={LAB_MAX_FONT_SIZE}
                  step={0.1}
                  value={prefs.fontSize}
                  onChange={event => onPrefs({ ...prefs, fontSize: Number(event.target.value), fontSizeExplicit: true })}
                />
                <span className="lab-v2-size-large" aria-hidden="true">A</span>
              </div>
              {pdfSource && <div className="lab-v2-layout-choices" role="group" aria-label={t('sheet.bookFormat')}>
                <p className="lab-v2-group-label">{t('sheet.bookFormat')}</p>
                <div className="lab-v2-group">
                  <div className="lab-v2-edition-option" aria-current="true"><span className="lab-v2-edition-name">{t('sheet.tinctBook')}</span><span aria-hidden="true">✓</span></div>
                  <button type="button" className="lab-v2-edition-option" data-testid="lab-v2-original-pages" onClick={pdfSource.onOriginalPages}><span className="lab-v2-edition-name">{t('sheet.originalPages')}<small className="lab-v2-layout-description">{t('sheet.originalPagesHint')}</small></span><span aria-hidden="true">›</span></button>
                </div>
              </div>}
              <div className="lab-v2-foot">
                <button
                  type="button"
                  className="lab-v2-pill"
                  data-testid="lab-v2-advanced"
                  onClick={() => onLayer('advanced')}
                >
                  <TuneIcon />
                  {t('sheet.advanced')}
                </button>
              </div>
            </>
          )}

          {layer === 'editions' && (
            <div className="lab-v2-editions">
              {readingAngle && <>
                <button type="button" className="lab-v2-row lab-v2-edition-link" data-testid="lab-reading-angle-link" onClick={readingAngle.onOpen}>
                  <span className="lab-v2-edition-text"><span className="lab-v2-row-label">{t('menu.readingAngle')}</span><span className="lab-v2-edition-current">{t('sheet.inAiSettings')}</span></span>
                  <span aria-hidden="true">›</span>
                </button>
                {editionRows && <div className="lab-v2-edition-divider" />}
              </>}
              {editionRows && <>
              {editionRow(t('sheet.mainVersion'), 'mainEdition', editionName(prefs.primaryEdition), 'lab-v2-main-edition')}
              {!ownPdf && compareChoice && <>
              <div className="lab-v2-edition-divider" />
              {editionRow(t('sheet.compareVersion'), 'compareEdition', prefs.compareOpen ? editionName(prefs.compareEdition) : t('sheet.none'), 'lab-v2-compare-edition')}
              {compare && prefs.compareOpen && (
                <button type="button" className="lab-v2-row is-toggle" role="switch" aria-checked={compare.active}
                  data-testid="lab-v2-show-compare" onClick={compare.onToggle}>
                  <span className="lab-v2-row-label">{t('sheet.showCompare')}</span>
                  <span className="lab-v2-switch" aria-hidden="true"><span className="lab-v2-switch-knob" /></span>
                </button>
              )}
              {compareUnavailable && (
                <p className="lab-v2-row-note" data-testid="lab-v2-compare-unavailable">
                  {compareUnavailable === 'verses'
                    ? t('sheet.compareNoVerses')
                    : compareUnavailable === 'chapter'
                      ? t('sheet.compareNoChapter', { edition: editionName(prefs.compareEdition) })
                      : compareUnavailable === 'numbering'
                        ? t('sheet.compareNumbering')
                        : t('sheet.compareNoParagraphs')}
                </p>
              )}
              </>}
              {phoneShakespeare && <>
                <div className="lab-v2-edition-divider" />
                <div className="lab-v2-rows">{shakespeareRow}</div>
              </>}
              {bookId && !ownPdf && !isUserBookId(bookId) && <>
                <div className="lab-v2-edition-divider" />
                <LabOfflineRow bookId={bookId}
                  editionKeys={offlineEditionKeys(prefs.primaryEdition, prefs.compareOpen ? prefs.compareEdition : null)}
                  hasVerseLines={editions.some(edition => edition.hasVerseLines)} />
              </>}
              </>}
            </div>
          )}

          {layer === 'language' && language && (
            <div className="lab-v2-edition-choices" role="group" aria-label={title} data-testid="lab-v2-language">
              <p className="lab-v2-row-note">{language.note}</p>
              {language.choices.map(option => (
                <button key={option.value} type="button" className="lab-v2-edition-option" aria-pressed={language.choice === option.value}
                  data-language={option.value} data-testid={`lab-v2-language-${option.value}`} onClick={() => language.onChoose(option.value)}>
                  <span className="lab-v2-edition-name">{option.label}
                    {option.detail && <span className="lab-v2-difficulty">{option.detail}</span>}
                  </span>
                  <span className="lab-v2-edition-check" aria-hidden="true">{language.choice === option.value ? '✓' : ''}</span>
                </button>
              ))}
            </div>
          )}

          {layer === 'audio' && (
            <div className="lab-v2-editions">
              {editionRows && !ownPdf && <>
                {editionRow(t('sheet.audiobookVersion'), 'audioEdition', prefs.audioFollowsPrimary === false ? editionName(prefs.audioEdition) : t('sheet.followMain'), 'lab-v2-audio-edition')}
                <div className="lab-v2-edition-divider" />
              </>}
              {voiceRows}
            </div>
          )}
          {picker && (
            <div className="lab-v2-edition-choices" role="group" aria-label={title}>
              {layer !== 'mainEdition' && (
                <button type="button" className="lab-v2-edition-option" aria-pressed={selected === ''} onClick={() => choose('')}>
                  <span>{t(layer === 'audioEdition' ? 'sheet.followMain' : 'sheet.none')}</span>
                  <span className="lab-v2-edition-check" aria-hidden="true">{selected === '' ? '✓' : ''}</span>
                </button>
              )}
              {choices.map(edition => {
                const difficulty = editionDifficulty(bookId, edition)
                // A Bible version without this chapter (Tobit outside the Catholic edition) cannot be the main version here.
                const missing = layer === 'mainEdition' && bookId === 'bible' && chapterNumber != null && !bibleEditionHasChapter(edition.key, chapterNumber)
                const compareReason = layer === 'compareEdition'
                  ? bookId === 'bible' && chapterNumber != null && !bibleEditionHasChapter(edition.key, chapterNumber)
                    ? t('sheet.missingBook')
                    : bookId === 'bible' && chapterNumber != null && !bibleVerseNumbersCorrespond(prefs.primaryEdition, edition.key, chapterNumber)
                      ? t('sheet.versesDiffer')
                      : bookId !== 'bible' && (edition.aligned === false || editions.find(item => item.key === prefs.primaryEdition)?.aligned === false)
                        ? t('sheet.paragraphsDiffer')
                        : null
                  : null
                return <button key={edition.key} type="button" className="lab-v2-edition-option" aria-pressed={selected === edition.key}
                  data-edition={edition.key} disabled={missing || !!compareReason} onClick={() => choose(edition.key)}>
                  <span className="lab-v2-edition-name">{readerEditionLabel(edition)}
                    {difficulty && <span className="lab-v2-difficulty" title={t('sheet.difficulty')}>{difficulty}</span>}
                    {edition.style === 'modern' && <span className="lab-v2-difficulty">{t('sheet.aiGenerated')}</span>}
                    {missing && <span className="lab-v2-difficulty" data-testid="lab-v2-edition-missing-chapter">{t('sheet.missingBook')}</span>}
                    {compareReason && <span className="lab-v2-difficulty">{compareReason}</span>}
                  </span>
                  <span className="lab-v2-edition-check" aria-hidden="true">{selected === edition.key ? '✓' : ''}</span>
                </button>
              })}
              {layer === 'mainEdition' && modernOffer && (
                <button type="button" className="lab-v2-edition-option" data-testid="lab-v2-modern-offer"
                  disabled={modernOffer.busy} onClick={modernOffer.onBuy}>
                  <span className="lab-v2-edition-name">Tinct Modern English
                    <span className="lab-v2-difficulty">{modernOffer.price}</span>
                  </span>
                  <span className="lab-v2-edition-check" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {layer === 'advanced' && (
            <>
              <Group label={t('sheet.text')}>
                <button
                  type="button"
                  className="lab-v2-row is-link"
                  data-testid="lab-v2-font-row"
                  onClick={() => onLayer('font')}
                >
                  <span className="lab-v2-row-icon" aria-hidden="true"><FontIcon /></span>
                  <span className="lab-v2-row-label">{t('sheet.font')}</span>
                  <Value>{labFontValue(font)}</Value>
                </button>
                <div className="lab-v2-row is-select">
                  <span className="lab-v2-row-icon" aria-hidden="true"><AlignIcon /></span>
                  <span className="lab-v2-row-label">{t('sheet.alignment')}</span>
                  <Value>{labAlignmentValue(prefs.alignment, lang)}</Value>
                  <select
                    className="lab-v2-row-select"
                    aria-label={t('sheet.alignment')}
                    data-testid="lab-v2-alignment"
                    value={prefs.alignment}
                    onChange={event => onPrefs({ ...prefs, alignment: event.target.value as LabTextAlignment, alignmentExplicit: true })}
                  >
                    <option value="justify">{t('sheet.justified')}</option>
                    <option value="left">{t('sheet.left')}</option>
                  </select>
                </div>
              </Group>
              <Group label={t('sheet.lineSpacing')}>
                <LayoutSlider label={t('sheet.lineSpacing')} testId="lab-v2-line-spacing" icon={<LineIcon />}
                  value={labLineHeight(prefs.lineSpacing)} min={1.25} max={1.9} step={.01}
                  onChange={value => onPrefs({ ...prefs, lineSpacing: value })} />
              </Group>
              <Group label={t('sheet.paragraphSpacing')}>
                <LayoutSlider label={t('sheet.paragraphSpacing')} testId="lab-v2-paragraph-spacing" icon={<ParagraphIcon />}
                  value={labParagraphGap(prefs.paragraphSpacing)} min={.08} max={.8} step={.01}
                  onChange={value => onPrefs({ ...prefs, paragraphSpacing: value })} />
              </Group>
              <Group label={t('sheet.margins')}>
                <LayoutSlider label={t('sheet.margins')} testId="lab-v2-margins" icon={<MarginIcon />}
                  value={labMarginScale(prefs.margins)} min={.7} max={1.45} step={.01}
                  onChange={value => onPrefs({ ...prefs, margins: value })} />
              </Group>
            </>
          )}

          {layer === 'font' && (
            <>
              {LAB_FONT_PICKER_GROUPS.map(group => (
                <Group key={group.label ?? 'fonts'} label={group.label === 'Reading font' ? t('sheet.readingFont') : group.label === 'Accessibility' ? t('sheet.accessibility') : group.label}>
                  {group.fonts.map(family => (
                    <button
                      key={family}
                      type="button"
                      className="lab-v2-row is-font"
                      data-testid={`lab-v2-font-${family}`}
                      aria-pressed={family === font}
                      onClick={() => onPrefs({ ...prefs, fontFamily: family as LabFontFamily })}
                    >
                      <span className="lab-v2-font-name" style={{ fontFamily: labFontFamilyCss(family) }}>
                        {labFontValue(family)}
                      </span>
                      <span className={`lab-v2-check${family === font ? ' is-on' : ''}`} aria-hidden="true">✓</span>
                    </button>
                  ))}
                </Group>
              ))}

            </>
          )}

          {(layer === 'reading' || layer === 'advanced') && <button type="button" className="lab-v2-restore" onClick={() => onPrefs(restoreLabAppearance(prefs))}>{t('sheet.restore')}</button>}
        </div>
      </section>
    </div>
  )
}


