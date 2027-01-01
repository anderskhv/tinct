/**
 * The settings panels of the new reader (slice S2): Aa (Appearance, Advanced, Font), Book settings, Main version and
 * the other edition pickers, Audio settings' rows and Sprog (DESIGN-RULES.md 9.5–9.7, 15.6, 15.6a, 15.6b, 3.1a;
 * NEW-BEHAVIOUR.md N-07, N-21; INTERACTION.md R-074, R-076, R-194). Production's sheet (LabV2Sheet) keeps its layers,
 * its preferences and every handler: this takes the same props and draws them in the paper strip at the window's right
 * edge (desktop) or as a bottom card (phone). Every change applies at once and keeps the place (production's onPrefs).
 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { readEinkProfile, setEinkProfile } from '../../../../public/lab/display-profile.js'
import { editionDifficulty } from '../../editionDifficulty'
import { bibleEditionHasChapter, bibleVerseNumbersCorrespond } from '../../../data/bibleEditionChapters'
import { getBook } from '../../../data/bookRegistry'
import { editionLanguageLine, editionNameAboveLanguage } from '../../../data/originalLanguages'
import type { Edition } from '../../../types'
import {
  labLineHeight, labMarginScale, labParagraphGap, restoreLabAppearance, LAB_MAX_FONT_SIZE, LAB_MIN_FONT_SIZE,
  labFontFamilyCss, type LabFontFamily, type LabPrefs, type LabTextAlignment,
} from '../../labPrefs'
import { LAB_FONT_PICKER_GROUPS, labAlignmentValue, labFontValue, labPrefsForMainEdition, labV2SheetTitle, type LabV2SheetLayer } from '../../labV2Sheet'
import { NR_THEMES, nrThemeOf } from './themes'
import type { LabV2SheetProps } from '../../LabV2Sheet.tsx'
import {
  OFFLINE_BOOK_SAVED_EVENT, offlineBookSaved, offlineBookSupported, offlineEditionKeys, removeBookOffline, requestPersistentStorage, saveBookOffline,
} from '../../labOfflineBook'
import { isUserBookId } from '../../userBook/userBookId'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { nrEditionLabel } from '../core/text'
import { nrEditionPlainName } from '../audio/editionPlainName'
import { NrPanelFrame, NrPanelHead } from './NrPanelFrame'
import { nrDifficultyDots } from './model'
// S7: the Bible's translations (F293, F294).
// S7's Bible translations and Compare's picker load after the first page (editions/later.ts).
import { nrComparePartners, nrEditionTitle } from '../editions/comparePartners'
import { countHandledFailure, loadNewReaderLater, useNewReaderLater } from '../../newReaderSeam'
import { book3dOn } from '../../book3dSeam'

// Without them (offline, or a file a deploy has replaced) Aa has its own rows only.
const book3dRows = (name: 'NrBook3dLook' | 'NrBook3dAdvanced') => lazy<() => ReactNode>(() => import('../book3d/NrBook3dRows').then(rows => ({ default: rows[name] })).catch(() => { countHandledFailure(); return { default: () => null } }))
const Book3dLook = book3dRows('NrBook3dLook'), Book3dAdvanced = book3dRows('NrBook3dAdvanced')

export interface NrSettingsProps extends LabV2SheetProps {
  fullscreenControl?: ReactNode
  phone: boolean
  /** The panel was chosen in the t menu: ← goes back to it (R-076, R-084). */
  fromMenu: boolean
  onBackToMenu: () => void
  /** Main version opened from the header's edition control: its own top-level panel (rule 9.2). */
  fromHeader?: boolean
  /** S7 (F177): the book is a play; Advanced offers its layout, verse lines or flowing text. */
  plays?: boolean
  /** S7 (the owner's ruling of 9 Dec 2026, item 11): "Compare" in Compare's picker stores the pair and opens Compare. */
  onCompareOpen?: (editionKey: string) => void
}

/** The panel's name, as `data-panel` (STATE-PAGE.md § 6). */
const PANEL: Partial<Record<LabV2SheetLayer, string>> = {
  reading: 'aa', advanced: 'advanced', font: 'font', editions: 'book-settings', mainEdition: 'main-version',
  compareEdition: 'compare-version', audioEdition: 'audio-version', audio: 'audio-settings', language: 'language',
}
/** Desktop width of each panel (measurements.md § 2). */
// At the t menu's scale (owner ruling 10 Dec 2026): 320 and 336 px, 80% of the 400 and 420 drawn before.
const WIDTH: Partial<Record<LabV2SheetLayer, number>> = { reading: 320, advanced: 320, font: 320, audio: 320, editions: 336, mainEdition: 336, compareEdition: 336, audioEdition: 336, language: 336 }
/** The edition panel that hangs from the header's edition part (was 300). */
export const NR_EDITION_PANEL_WIDTH = 240

/** The font sample beside every face (D-065): "Call me Ishmael." at the face's own size. */
const FONT_FACE_PX: Record<string, { name: number; sample: number }> = {
  // At the menu scale (owner ruling 10 Dec 2026): 80% of the sizes drawn before, each face kept in proportion.
  literata: { name: 14, sample: 11.5 }, garamond: { name: 15.5, sample: 13 }, baskerville: { name: 13, sample: 11 },
  sourceserif: { name: 14, sample: 11.5 }, atkinson: { name: 13, sample: 10.5 },
}

const ICON = (path: ReactNode) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{path}</svg>
const LINE_ICON = ICON(<path d="M9 6h11M9 12h11M9 18h11M4 4v16M2.5 6 4 4l1.5 2M2.5 18 4 20l1.5-2" />)
const PARAGRAPH_ICON = ICON(<path d="M4 5h16M4 9h16M4 15h16M4 19h11" />)
const MARGIN_ICON = ICON(<path d="M4 4v16M20 4v16M8 12h8M10.5 9.5 8 12l2.5 2.5M13.5 9.5 16 12l-2.5 2.5" />)

/** The system's colour scheme, for a stored Match system (the picker shows which of the three it is read as). */
const systemDark = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches

function buildVersion(): string {
  return typeof __BUILD_VERSION__ === 'string' ? __BUILD_VERSION__ : 'dev'
}

/** A setting's slider: production's native range, drawn as the design's track, fill and knob. */
function Slider({ setting, label, value, min, max, step, shown, onChange, start, end }: {
  setting: string; label: string; value: number; min: number; max: number; step: number
  shown?: string; onChange: (value: number) => void; start?: ReactNode; end?: ReactNode
}) {
  const fill = Math.max(0, Math.min(100, (value - min) / Math.max(1e-6, max - min) * 100))
  return <div className="nr-s-slider" data-testid="nr-slider" data-setting={setting}>
    {start}
    <input type="range" className="nr-s-range" aria-label={label} min={min} max={max} step={step} value={value}
      style={{ ['--nr-f' as string]: String(fill / 100) }} onChange={event => onChange(Number(event.target.value))} />
    {shown != null && <span className="nr-s-value"><span data-testid="nr-slider-value">{shown}</span></span>}
    {end}
  </div>
}

function Label({ id, children }: { id: string; children: string }) {
  return <p className="nr-s-label" data-testid="nr-settings-label" data-label={id}>{children}</p>
}

/** "1.48", "0.28", "1": the value beside an Advanced slider. */
function plain(value: number): string {
  return String(Number(value.toFixed(2)))
}

export function NrSettings(props: NrSettingsProps) {
  const later = useNewReaderLater()
  const { layer, onLayer, onClose, prefs, onPrefs, editions, phone, bookId = 'bible', chapterNumber, compareFromLayout = false } = props
  // The Bible's translations are asked for when their panel opens.
  useEffect(() => { if ((layer === 'mainEdition' && bookId === 'bible') || layer === 'compareEdition') void loadNewReaderLater() }, [layer, bookId])
  const t = useReaderText()
  const lang = useReaderLanguage()
  const [eink, setEink] = useState(readEinkProfile)
  const [einkOffered] = useState(readEinkProfile)
  useEffect(() => {
    const update = () => setEink(document.documentElement.dataset.eink === 'true')
    window.addEventListener('tinct:display-profile', update)
    return () => window.removeEventListener('tinct:display-profile', update)
  }, [])
  if (!layer || layer === 'catchup' || layer === 'account') return null

  const font = (prefs.fontFamily ?? 'garamond') as LabFontFamily
  const editionLabel = (edition: Edition | undefined, key: string) => edition ? nrEditionLabel(edition, t) : key
  const editionName = (key: string) => editionLabel(editions.find(edition => edition.key === key), key)
  const picker = layer === 'mainEdition' || layer === 'audioEdition' || layer === 'compareEdition'
  const parentOf = (current: LabV2SheetLayer): LabV2SheetLayer | 'menu' | null => {
    if (current === 'advanced') return 'reading'
    if (current === 'font') return 'advanced'
    if (current === 'mainEdition') return props.fromHeader ? null : 'editions'
    // Compare's chooser opened from the edition panel's "Read both side by side" is opened directly: × only (rule 9.5).
    if (current === 'compareEdition') return props.fromHeader ? null : compareFromLayout ? 'reading' : 'editions'
    if (current === 'audioEdition') return 'audio'
    return props.fromMenu ? 'menu' : null
  }
  const parent = parentOf(layer)
  const back = parent == null ? null : parent === 'menu' ? props.onBackToMenu : () => onLayer(parent)
  // S7: Compare's picker is called "Compare" (the owner's ruling of 9 Dec 2026, mock D2). Owner ruling 9 Dec 2026
  // (owner round 1): the audiobook's picker is "Audiobook", as its row in Audio settings.
  const title = layer === 'compareEdition' && props.onCompareOpen ? t('nr.compare.title')
    : layer === 'mainEdition' ? t('nr.edition.select')
    : layer === 'audioEdition' ? t('nr.audio.audiobook') : labV2SheetTitle(layer, lang)
  const plainName = (key: string) => nrEditionPlainName(editions.find(edition => edition.key === key), t) || key

  // Production's reasons Compare cannot be shown now (the Bible's chapters and verses). Since the owner's ruling of
  // 9 Dec 2026 (item 11; Q-S7-43) a pair whose paragraphs do not line up is never offered, and a stored one falls back
  // to None (LabApp), so there is no greyed row for it.
  const compareBlocked = props.compareUnavailable
  // A tablet upright offers no layouts, but its Scroll lies on the table too.
  const book3d = !phone && (props.readerLayout ? props.readerLayout.active === 'two-page' || props.readerLayout.active === 'margin' : typeof document !== 'undefined' && document.querySelector('.lab[data-nr-b3]') !== null) && book3dOn()
  const restore = () => { if (book3d) void import('../book3d/book3dSettings').then(own => own.setBook3d(own.BOOK3D_DEFAULTS)).catch(countHandledFailure); onPrefs(restoreLabAppearance(prefs)) }
  // ── Appearance ─────────────────────────────────────────────────────────────────────────────────────────────────
  const appearance = <>
    {props.readerLayout && !phone && <>
      <Label id="layout">{t('sheet.layout')}</Label>
      <div className="nr-s-group" role="radiogroup" aria-label={t('sheet.layout')}>
        {/* Book (two-page) first, the desktop's default (owner ruling, Anders, 10 Dec 2026), then Scroll, then Compare (16 Dec 2026). */}
        {(['two-page', 'margin', ...(props.readerLayout.compareAvailable || compareBlocked ? ['compare' as const] : [])] as const).map(layout => {
          const on = props.readerLayout!.active === layout
          // S7 (F326): Compare is greyed, not removed, when the two versions cannot be compared; the reason stands at the foot.
          const off = layout === 'compare' && !!compareBlocked
          const name = t(layout === 'two-page' ? 'sheet.layoutBook' : layout === 'compare' ? 'sheet.layoutCompare' : 'sheet.layoutScroll')
          const hint = t(layout === 'two-page' ? 'sheet.layoutBookHint' : layout === 'compare' ? 'sheet.layoutCompareHint' : 'sheet.layoutScrollHint')
          return <button type="button" key={layout} role="radio" className={`nr-s-row is-layout${off ? ' is-off' : ''}`} data-testid="nr-option" data-option={layout} aria-checked={on}
            aria-disabled={off || undefined} onClick={() => { if (!off) props.readerLayout!.onChoose(layout) }}>
            <i className={`nr-s-mini is-${layout}`} aria-hidden="true"><b /><b /><u /></i>
            <span className="nr-s-lab2"><span data-testid="nr-option-name">{name}</span><small data-testid="nr-option-hint">{hint}</small></span>
            {on && <span className="nr-s-tick" data-testid="nr-option-tick">✓</span>}
          </button>
        })}
      </div>
    </>}
    {props.fullscreenControl}
    <Label id="theme">{t('nr.sheet.theme')}</Label>
    <div className="nr-s-themes" role="radiogroup" aria-label={t('nr.sheet.theme')}>
      {NR_THEMES.map(({ theme, name }) => {
        const on = !eink && nrThemeOf(prefs.theme, systemDark()) === theme
        return <button type="button" key={theme} role="radio" className={`nr-s-theme is-${theme}${on ? ' is-on' : ''}`} data-testid="nr-option" data-option={theme} aria-checked={on}
          onClick={() => { setEinkProfile(false); window.dispatchEvent(new Event('tinct:appearance-reset')); onPrefs({ ...prefs, theme, darkMode: theme === 'dark' }) }}>
          <i><span data-testid="nr-option-face">Aa</span></i>
          <span data-testid="nr-option-name">{t(name)}</span>
        </button>
      })}
      {(eink || einkOffered) && <button type="button" role="radio" className={`nr-s-theme is-eink${eink ? ' is-on' : ''}`} data-testid="nr-option" data-option="eink" aria-checked={eink}
        onClick={() => { window.dispatchEvent(new Event('tinct:appearance-reset')); setEinkProfile(true); onPrefs({ ...prefs, theme: 'light', darkMode: false }) }}>
        <i><span data-testid="nr-option-face">Aa</span></i><span data-testid="nr-option-name">{t('sheet.themeEink')}</span>
      </button>}
    </div>
    {book3d && <Suspense fallback={null}><Book3dLook /></Suspense>}
    <Label id="text-size">{t('sheet.textSize')}</Label>
    <Slider setting="text-size" label={t('sheet.textSize')} value={prefs.fontSize} min={LAB_MIN_FONT_SIZE} max={LAB_MAX_FONT_SIZE} step={0.1}
      start={<span className="nr-s-aa" aria-hidden="true">A</span>} end={<span className="nr-s-aa is-big" aria-hidden="true">A</span>}
      onChange={value => onPrefs({ ...prefs, fontSize: value, fontSizeExplicit: true })} />
    {props.pdfSource && <>
      <Label id="book-format">{t('sheet.bookFormat')}</Label>
      <div className="nr-s-group">
        <div className="nr-s-row" aria-current="true"><span data-testid="nr-row-label">{t('sheet.tinctBook')}</span><span className="nr-s-tick">✓</span></div>
        <button type="button" className="nr-s-row" data-testid="nr-aa-row" data-row="original-pages" onClick={props.pdfSource.onOriginalPages}>
          <span className="nr-s-lab2"><span data-testid="nr-row-label">{t('sheet.originalPages')}</span><small>{t('sheet.originalPagesHint')}</small></span><span className="nr-s-chev" aria-hidden="true">›</span>
        </button>
      </div>
    </>}
    <button type="button" className="nr-s-row is-link" data-testid="nr-aa-row" data-row="advanced" onClick={() => onLayer('advanced')}>
      <span data-testid="nr-row-label">{t('sheet.advanced')}</span><span className="nr-s-chev" aria-hidden="true">›</span>
    </button>
    <button type="button" className="nr-s-restore" data-testid="nr-restore-defaults" onClick={restore}>{t('sheet.restore')}</button>
    {props.readerLayout && !phone && compareBlocked && <p className="nr-s-note" data-testid="nr-setting-note">
      {compareBlocked === 'verses' ? t('sheet.compareNoVerses') : compareBlocked === 'chapter' ? t('sheet.compareNoChapter', { edition: editionName(prefs.compareEdition) })
        : compareBlocked === 'numbering' ? t('sheet.compareNumbering') : t('sheet.compareNoParagraphs')}</p>}
  </>

  // ── Advanced ───────────────────────────────────────────────────────────────────────────────────────────────────
  const advanced = <>
    {book3d && props.readerLayout?.active === 'two-page' && <Suspense fallback={null}><Book3dAdvanced /></Suspense>}
    <Label id="text">{t('sheet.text')}</Label>
    <button type="button" className="nr-s-row" data-testid="nr-aa-row" data-row="font" onClick={() => onLayer('font')}>
      <span data-testid="nr-row-label">{t('sheet.font')}</span>
      <span className="nr-s-val is-face" data-testid="nr-row-value">{labFontValue(font)}</span><span className="nr-s-chev" aria-hidden="true">›</span>
    </button>
    <label className="nr-s-row is-select" data-testid="nr-aa-row" data-row="alignment">
      <span data-testid="nr-row-label">{t('sheet.alignment')}</span>
      <span className="nr-s-val" data-testid="nr-row-value">{labAlignmentValue(prefs.alignment, lang)}</span><span className="nr-s-chev" aria-hidden="true">›</span>
      <select className="nr-s-select" aria-label={t('sheet.alignment')} value={prefs.alignment}
        onChange={event => onPrefs({ ...prefs, alignment: event.target.value as LabTextAlignment, alignmentExplicit: true })}>
        <option value="justify">{t('sheet.justified')}</option>
        <option value="left">{t('sheet.left')}</option>
      </select>
    </label>
    {props.plays && <>
      <Label id="plays">{t('nr.sheet.plays')}</Label>
      <div className="nr-s-group nr-s-plays" role="radiogroup" aria-label={t('nr.sheet.plays')}>
        {(['verse', 'flowing'] as const).map(layout => {
          const on = (prefs.shakespeareLayout ?? 'verse') === layout
          return <button type="button" key={layout} className="nr-s-row is-option" data-testid="nr-setting-option" data-option={layout} aria-pressed={on}
            onClick={() => onPrefs({ ...prefs, shakespeareLayout: layout })}>
            <span data-testid="nr-row-label">{t(layout === 'verse' ? 'sheet.verseLines' : 'sheet.flowingText')}</span>
          </button>
        })}
      </div>
    </>}
    <Label id="line-spacing">{t('sheet.lineSpacing')}</Label>
    <Slider setting="line-spacing" label={t('sheet.lineSpacing')} value={labLineHeight(prefs.lineSpacing)} min={1.25} max={1.9} step={.01}
      shown={plain(labLineHeight(prefs.lineSpacing))} start={<span className="nr-s-icon">{LINE_ICON}</span>} onChange={value => onPrefs({ ...prefs, lineSpacing: value })} />
    <Label id="paragraph-spacing">{t('sheet.paragraphSpacing')}</Label>
    <Slider setting="paragraph-spacing" label={t('sheet.paragraphSpacing')} value={labParagraphGap(prefs.paragraphSpacing)} min={.08} max={.8} step={.01}
      shown={plain(labParagraphGap(prefs.paragraphSpacing))} start={<span className="nr-s-icon">{PARAGRAPH_ICON}</span>} onChange={value => onPrefs({ ...prefs, paragraphSpacing: value })} />
    <Label id="margins">{t('sheet.margins')}</Label>
    <Slider setting="margins" label={t('sheet.margins')} value={labMarginScale(prefs.margins)} min={.7} max={1.45} step={.01}
      shown={plain(labMarginScale(prefs.margins))} start={<span className="nr-s-icon">{MARGIN_ICON}</span>} onChange={value => onPrefs({ ...prefs, margins: value })} />
    <button type="button" className="nr-s-restore" data-testid="nr-restore-defaults" onClick={restore}>{t('sheet.restore')}</button>
  </>

  // ── Font ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const fonts = <>{LAB_FONT_PICKER_GROUPS.map(group => <div key={group.label ?? 'fonts'}>
    <Label id={group.label === 'Accessibility' ? 'accessibility' : 'reading-font'}>{group.label === 'Accessibility' ? t('sheet.accessibility') : t('sheet.readingFont')}</Label>
    <div className="nr-s-group" role="radiogroup">
      {group.fonts.map(family => {
        const on = family === font
        const size = FONT_FACE_PX[family] ?? { name: 17.5, sample: 14.5 }
        return <button type="button" key={family} role="radio" className="nr-s-row is-font" data-testid="nr-option" data-option={family} aria-checked={on}
          onClick={() => onPrefs({ ...prefs, fontFamily: family as LabFontFamily })}>
          <span className="nr-s-face" data-testid="nr-option-name" style={{ fontFamily: labFontFamilyCss(family), fontSize: size.name }}>{labFontValue(family)}</span>
          <span className="nr-s-val" data-testid="nr-option-hint" style={{ fontFamily: labFontFamilyCss(family), fontSize: size.sample }}>Call me Ishmael.</span>
          <span className="nr-s-tick" {...(on ? { 'data-testid': 'nr-option-tick' } : {})}>{on ? '✓' : ''}</span>
        </button>
      })}
    </div>
  </div>)}</>

  // ── Book settings ──────────────────────────────────────────────────────────────────────────────────────────────
  const bookRows = <>
    {props.editionRows !== false && <>
      <button type="button" className="nr-s-row" data-testid="nr-settings-row" data-row="main-version" onClick={() => onLayer('mainEdition')}>
        <span data-testid="nr-row-label">{t('top.edition')}</span>
        <span className="nr-s-val"><span className="nr-s-edn" data-testid="nr-row-value">{editionName(prefs.primaryEdition)}</span></span><span className="nr-s-chev" aria-hidden="true">›</span>
      </button>
      {!props.ownPdf && props.compareChoice !== false && !phone && <button type="button" className="nr-s-row" data-testid="nr-settings-row" data-row="compare-version" onClick={() => onLayer('compareEdition')}>
        <span data-testid="nr-row-label">{t('sheet.compareVersion')}</span>
        <span className="nr-s-val"><span className="nr-s-edn" data-testid="nr-row-value">{prefs.compareEdition && prefs.compareEdition !== prefs.primaryEdition ? editionName(prefs.compareEdition) : t('sheet.none')}</span></span>
        <span className="nr-s-chev" aria-hidden="true">›</span>
      </button>}
      {bookId && !props.ownPdf && !isUserBookId(bookId) && <NrOfflineRow bookId={bookId}
        editionKeys={offlineEditionKeys(prefs.primaryEdition, prefs.compareOpen ? prefs.compareEdition : null)}
        hasVerseLines={editions.some(edition => edition.hasVerseLines)} />}
    </>}
    {props.readingAngle && <>
      <div className="nr-s-gap" />
      <button type="button" className="nr-s-row" data-testid="nr-settings-row" data-row="reading-angle" onClick={props.readingAngle.onOpen}>
        <span className="nr-s-lab2"><span data-testid="nr-row-label">{t('menu.readingAngle')}</span><small data-testid="nr-row-value">{t('sheet.inAiSettings')}</small></span>
        <span className="nr-s-chev" aria-hidden="true">›</span>
      </button>
    </>}
  </>

  // ── An edition picker (Main version, Compare version, Audiobook version) ──────────────────────────────────────
  const choices = (layer === 'audioEdition' ? (props.audioEditions ?? editions)
    : layer === 'compareEdition' ? editions.filter(edition => edition.key !== prefs.primaryEdition) : editions)
  const selected = layer === 'mainEdition' ? prefs.primaryEdition
    : layer === 'audioEdition' ? (prefs.audioFollowsPrimary === false ? prefs.audioEdition : '')
    : prefs.compareOpen ? prefs.compareEdition : ''
  const choose = (key: string) => {
    if (layer === 'mainEdition') onPrefs(labPrefsForMainEdition(prefs, key, bookId, editions, getBook(bookId)?.year))
    else if (layer === 'audioEdition') onPrefs({ ...prefs, audioEdition: key || prefs.primaryEdition, audioFollowsPrimary: key === '' })
    else onPrefs({ ...prefs, compareEdition: key || prefs.compareEdition, compareOpen: key !== '', compareChosen: true })
    // R-069: choosing an edition goes somewhere; the panel closes.
    onClose()
  }
  // ── Compare (S7; the owner's ruling of 9 Dec 2026, item 11, mock D2) ───────────────────────────────────────────
  // The same partners as the Aa › Layout offer (editions/comparePartners.ts): an original in another language is one
  // too, the owner's exception to rule 1.3 for Compare.
  const bibleCheck = bookId === 'bible' && chapterNumber != null
    ? { has: (key: string) => bibleEditionHasChapter(key, chapterNumber), corresponds: (key: string) => bibleVerseNumbersCorrespond(prefs.primaryEdition, key, chapterNumber) }
    : null
  const comparing = layer === 'compareEdition' && props.onCompareOpen ? nrComparePartners(editions, prefs.primaryEdition, bibleCheck) : null
  const compareBody = comparing && later ? <later.NrComparePicker
    left={nrEditionTitle(editions.find(edition => edition.key === prefs.primaryEdition), t, bookId === 'bible')}
    partners={comparing.partners.map(edition => ({ key: edition.key, name: nrEditionTitle(edition, t, bookId === 'bible') }))}
    initial={prefs.compareEdition} someLeftOut={comparing.unaligned.length > 0}
    onCancel={onClose} onCompare={key => { props.onCompareOpen?.(key); onClose() }} /> : null
  const pickerRows = <div className="nr-s-group is-editions" role="radiogroup" aria-label={title}>
    {layer !== 'mainEdition' && <button type="button" role="radio" className="nr-s-row is-edition" data-testid="nr-option" data-option="" aria-checked={selected === ''} onClick={() => choose('')}>
      <span className="nr-s-lab2"><span data-testid="nr-option-name">{t(layer === 'audioEdition' ? 'nr.audio.sameAsText' : 'sheet.none')}</span></span>
      {selected === '' && <span className="nr-s-tick" data-testid="nr-option-tick">✓</span>}
    </button>}
    {choices.map(edition => {
      const dots = nrDifficultyDots(editionDifficulty(bookId, edition))
      const missing = layer === 'mainEdition' && bookId === 'bible' && chapterNumber != null && !bibleEditionHasChapter(edition.key, chapterNumber)
      const reason = layer === 'compareEdition'
        ? bookId === 'bible' && chapterNumber != null && !bibleEditionHasChapter(edition.key, chapterNumber) ? t('sheet.missingBook')
          : bookId === 'bible' && chapterNumber != null && !bibleVerseNumbersCorrespond(prefs.primaryEdition, edition.key, chapterNumber) ? t('sheet.versesDiffer')
          : bookId !== 'bible' && (edition.aligned === false || editions.find(item => item.key === prefs.primaryEdition)?.aligned === false) ? t('sheet.paragraphsDiffer') : null
        : null
      const on = selected === edition.key
      const language = bookId === 'bible' ? null : editionLanguageLine(bookId, edition, lang)
      return <button type="button" key={edition.key} role="radio" className="nr-s-row is-edition" data-testid="nr-option" data-option={edition.key} aria-checked={on}
        disabled={missing || !!reason} onClick={() => choose(edition.key)}>
        <span className="nr-s-lab2">
          <span className="nr-s-edn" data-testid="nr-option-name">{language ? editionNameAboveLanguage(editionLabel(edition, edition.key), lang) : editionLabel(edition, edition.key)}</span>
          {(language || dots) && <span className="nr-s-dots">
            {language && <span data-testid="nr-option-language">{language}</span>}{language && dots && ' · '}
            {dots && <span data-testid="nr-option-difficulty">{t('nr.edition.difficulty')} {dots}</span>}
          </span>}
          {(missing || reason) && <span className="nr-s-dots">{missing ? t('sheet.missingBook') : reason}</span>}
        </span>
        <span className="nr-s-tick" {...(on ? { 'data-testid': 'nr-option-tick' } : {})}>{on ? '✓' : ''}</span>
      </button>
    })}
    {layer === 'mainEdition' && props.modernOffer && <button type="button" role="radio" className="nr-s-row is-edition" data-testid="nr-option" data-option="modern-en" aria-checked={false}
      disabled={props.modernOffer.busy} onClick={props.modernOffer.onBuy}>
      <span className="nr-s-lab2">
        <span className="nr-s-edn" data-testid="nr-option-name">{t('nr.editionModern')}</span>
        {nrDifficultyDots('Easy') && <span className="nr-s-dots" data-testid="nr-option-difficulty">{t('nr.edition.difficulty')} {nrDifficultyDots('Easy')}</span>}
      </span>
      <span className="nr-s-price" data-testid="nr-option-price">{props.modernOffer.price}</span>
      <span className="nr-s-tick" aria-hidden="true" />
    </button>}
  </div>

  // ── Audio settings (S5 draws them in full; until then production's rows in this shell) and Sprog ─────────────
  const audioRows = <div className="nr-s-group">
    {props.editionRows !== false && !props.ownPdf && <button type="button" className="nr-s-row" data-testid="nr-settings-row" data-row="audio-version" onClick={() => onLayer('audioEdition')}>
      <span data-testid="nr-row-label">{t('nr.audio.audiobook')}</span>
      <span className="nr-s-val" data-testid="nr-row-value">{plainName(prefs.audioFollowsPrimary === false ? prefs.audioEdition : prefs.primaryEdition)}</span>
      <span className="nr-s-chev" aria-hidden="true">›</span>
    </button>}
    <label className="nr-s-row is-select" data-testid="nr-settings-row" data-row="voice">
      <span data-testid="nr-row-label">{t('sheet.voice')}</span>
      <span className="nr-s-val" data-testid="nr-row-value">{prefs.voicePersona === 'male' ? t('sheet.male') : t('sheet.female')}</span>
      <span className="nr-s-chev" aria-hidden="true">›</span>
      <select className="nr-s-select" aria-label={t('sheet.voice')} value={prefs.voicePersona === 'male' ? 'male' : 'female'}
        onChange={event => onPrefs({ ...prefs, audiobookVoice: null, voicePersona: event.target.value === 'male' ? 'male' : 'female', voicePersonaChosen: true })}>
        <option value="female">{t('sheet.female')}</option><option value="male">{t('sheet.male')}</option>
      </select>
    </label>
    <label className="nr-s-row is-select" data-testid="nr-settings-row" data-row="speed">
      <span data-testid="nr-row-label">{t('sheet.speed')}</span>
      <span className="nr-s-val" data-testid="nr-row-value">{prefs.audioSpeed}×</span>
      <span className="nr-s-chev" aria-hidden="true">›</span>
      <select className="nr-s-select" aria-label={t('sheet.speed')} value={String(prefs.audioSpeed)} onChange={event => onPrefs({ ...prefs, audioSpeed: Number(event.target.value) })}>
        {[...new Set([3, 2.75, 2.5, 2.25, 2, 1.75, 1.5, 1.25, 1, .75, .5, prefs.audioSpeed])].sort((a, b) => b - a).map(value => <option key={value} value={String(value)}>{value}×</option>)}
      </select>
    </label>
  </div>
  const languageRows = props.language && <div className="nr-s-group" role="radiogroup" aria-label={title}>
    <p className="nr-s-note">{props.language.note}</p>
    {props.language.choices.map(option => <button type="button" key={option.value} role="radio" className="nr-s-row" data-testid="nr-option" data-option={option.value}
      aria-checked={props.language!.choice === option.value} onClick={() => props.language!.onChoose(option.value)}>
      <span className="nr-s-lab2"><span data-testid="nr-option-name">{option.label}</span>{option.detail && <small>{option.detail}</small>}</span>
      {props.language!.choice === option.value && <span className="nr-s-tick" data-testid="nr-option-tick">✓</span>}
    </button>)}
  </div>

  const body = layer === 'reading' ? appearance : layer === 'advanced' ? advanced : layer === 'font' ? fonts
    : layer === 'editions' ? bookRows
    : layer === 'mainEdition' && bookId === 'bible' ? !later ? null : <later.NrBibleVersions editions={editions} selected={prefs.primaryEdition} chapterNumber={chapterNumber} label={title}
      onChoose={key => { onPrefs(labPrefsForMainEdition(prefs, key, bookId, editions, getBook(bookId)?.year)); onClose() }} />
    : layer === 'compareEdition' && props.onCompareOpen ? compareBody
    : picker ? pickerRows : layer === 'audio' ? audioRows : layer === 'language' ? languageRows : null
  // Rule 9.3: Appearance, Advanced and Font leave the page live, at true colour; every other settings panel dims it.
  const live = layer === 'reading' || layer === 'advanced' || layer === 'font'
  const width = layer === 'mainEdition' && bookId === 'bible' ? 352 : WIDTH[layer] ?? 336
  // Main version, and Compare's chooser, opened from the bar's edition part hang centred under it (F295; the owner's
  // ruling of 10 Dec 2026, item 2), inside the window; the edition panel at the menu scale (owner ruling 10 Dec 2026).
  const editionPanel = (layer === 'mainEdition' || layer === 'compareEdition') && props.fromHeader && !phone
  const hangWidth = layer === 'compareEdition' ? width : NR_EDITION_PANEL_WIDTH
  const anchor = editionPanel ? document.querySelector<HTMLElement>('[data-testid="nr-header-edition"]') : null
  const x = editionPanel && anchor
    ? Math.max(0, Math.min(window.innerWidth - hangWidth, Math.round((anchor.getBoundingClientRect().left + anchor.getBoundingClientRect().width / 2 - hangWidth / 2) * 8) / 8))
    : window.innerWidth - width
  const place = phone ? { kind: 'sheet' as const } : { kind: 'desktop' as const, x, width: editionPanel ? hangWidth : width }
  return <NrPanelFrame key={layer} panel={PANEL[layer] ?? layer} place={place} scrim={live ? null : phone ? 'sheet' : props.fromMenu ? 'menu' : 'panel'}
    from={editionPanel ? 'line' : 'icons'} label={title} onClose={onClose} className={`nr-s is-${PANEL[layer] ?? layer}${phone ? ' is-phone' : ''}`}>
    <NrPanelHead title={title} onBack={back} backLabel={t('nr.panel.back')} onClose={onClose} closeLabel={t('sheet.close')} />
    <div className="nr-s-body">{body}</div>
  </NrPanelFrame>
}

/** Available offline (production's LabOfflineRow, restyled): ✓ Remove when saved, Save otherwise. */
function NrOfflineRow({ bookId, editionKeys, hasVerseLines }: { bookId: string; editionKeys: string[]; hasVerseLines: boolean }) {
  const t = useReaderText()
  const key = editionKeys.join(',')
  const [state, setState] = useState<{ kind: 'idle' } | { kind: 'saving'; done: number; total: number } | { kind: 'saved' }>(() =>
    offlineBookSaved(bookId, editionKeys, buildVersion()) ? { kind: 'saved' } : { kind: 'idle' })
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])
  useEffect(() => {
    setState(current => current.kind === 'saving' ? current : offlineBookSaved(bookId, key.split(','), buildVersion()) ? { kind: 'saved' } : { kind: 'idle' })
    const saved = (event: Event) => {
      if ((event as CustomEvent<{ bookId?: string }>).detail?.bookId !== bookId) return
      setState(current => current.kind === 'idle' && offlineBookSaved(bookId, key.split(','), buildVersion()) ? { kind: 'saved' } : current)
    }
    window.addEventListener(OFFLINE_BOOK_SAVED_EVENT, saved)
    return () => window.removeEventListener(OFFLINE_BOOK_SAVED_EVENT, saved)
  }, [bookId, key])
  if (!offlineBookSupported()) return null
  const save = () => {
    if (state.kind !== 'idle') return
    requestPersistentStorage()
    setState({ kind: 'saving', done: 0, total: 0 })
    saveBookOffline({ bookId, editionKeys, hasVerseLines, onProgress: (done, total) => { if (alive.current) setState({ kind: 'saving', done, total }) } })
      .then(() => { if (alive.current) setState({ kind: 'saved' }) }, () => { if (alive.current) setState({ kind: 'idle' }) })
  }
  const remove = () => { void removeBookOffline(bookId).finally(() => { if (alive.current) setState({ kind: 'idle' }) }) }
  return <div className="nr-s-row is-offline" data-testid="nr-settings-row" data-row="offline" data-offline-state={state.kind}>
    <span data-testid="nr-row-label">{t('nr.sheet.offline')}</span>
    {state.kind === 'saved' && <><span className="nr-s-tick is-inline" data-testid="nr-option-tick">✓</span>
      <button type="button" className="nr-s-remove" data-testid="nr-offline-remove" onClick={remove}>{t('nr.sheet.remove')}</button></>}
    {state.kind === 'idle' && <button type="button" className="nr-s-remove" onClick={save}>{t('sheet.makeOffline')}</button>}
    {state.kind === 'saving' && <span className="nr-s-val" aria-live="polite">{state.total ? t('sheet.offlineSavingCount', { done: state.done, total: state.total }) : t('sheet.offlineSaving')}</span>}
  </div>
}
