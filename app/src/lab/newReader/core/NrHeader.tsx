/**
 * The new reader's top bar (DESIGN-RULES.md 9.1, 7.1, 7.2, 5.4, 6.8; INTERACTION.md R-057 – R-066; MOTION.md M-09).
 *
 * Desktop: ← · "Moby-Dick · Chapter 1 — Loomings · original · 1851 ∨" · ▶ · Aa · t. No notebook button.
 * Phone: book title · the chapter pill "1 · Loomings ∨" · ▶ · t. No Aa, no ←.
 *
 * Every control calls the handler production's header calls (LabApp passes them down). The bar's quiet state is its
 * own (M-09): it goes quiet after a page turn on the spread, after the pointer has rested 3 s, and in the margin
 * reader on a downward scroll; it returns when the pointer comes to the top 56 px, on focus, on a press, on an upward
 * scroll and while a panel is open. On the phone production decides (its controls state), drawn at opacity .58.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { NrLayout } from './seam'
import { phonePillLabel } from './text'

export interface NrHeaderProps {
  layout: NrLayout
  title: string
  /** Production's label for the unit: "Chapter 1 — Loomings". Empty while the place resolves. */
  chapter: string
  /** "original · 1851"; null where the header has no edition part (free mode, a reader's own book). */
  edition: string | null
  /** Production's controls state (LabApp `readerControlsVisible`): a page turn on the spread sets it false
   * (quietDesktopAfterTurn), and the bar goes quiet then. */
  controlsLit: boolean
  /** A panel is open (the bar stays lit). */
  panelOpen: boolean
  /** Phone: production's controls state (a tap in the middle of the page toggles it). */
  phoneLit: boolean
  onBack?: () => void
  onTitle?: () => void
  titleExpanded?: boolean
  onChapter?: () => void
  onEdition?: () => void
  /** Which of the bar's panels is open, for `aria-expanded` (A2): contents, the edition panel, Aa. */
  open?: { chapter?: boolean; edition?: boolean; aa?: boolean }
  play?: { label: string; disabled?: boolean; busy?: boolean; icon: 'play' | 'pause' | 'stop' | 'wait'; onPress: () => void } | null
  onAa?: (() => void) | null
  t: { open: boolean; spin: boolean; onSpinEnd?: () => void; onToggle: () => void; dot?: boolean }
  /** S7b: the desktop chapter part carries no ∨ (free mode: the switch names the edition, F327). Default true. */
  chapterChevron?: boolean
  /** Anything a later slice lays into the bar (the free-mode switch, S7). */
  extra?: ReactNode
}

/** Production's drawn ▶ (LAB_V2_PLAY_PX): one triangle in the text colour. */
function PlayGlyph({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4.5v15l12-7.5z" /></svg>
}

function PauseGlyph({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" /></svg>
}

/** The header stop (rule 13.4): a filled square as wide as the ▶ glyph. Drawn by S5; here so the button has one face. */
function StopGlyph({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 5.5h12v12H7z" /></svg>
}

const QUIET_AFTER_IDLE_MS = 3000
const SCROLL_QUIET_PX = 24
const SCROLL_LIT_PX = 8
const TOP_ZONE_PX = 56

export function NrHeader(props: NrHeaderProps) {
  const t = useReaderText()
  const { layout } = props
  const phone = layout === 'phone'
  const ref = useRef<HTMLElement>(null)
  // A phone held sideways reads with no header; it comes back on an upward scroll or at the top edge (F026).
  const [quiet, setQuiet] = useState(layout === 'sideways')
  const focusInside = useRef(false)
  const pointerTop = useRef(false)
  // A press on the quiet bar brings it back when the press ends, not when it starts: the quiet line stands shifted
  // (--nr-quiet-shift), and moving it under a pressed pointer sent the release, and so the click, to the line instead
  // of the control that was pressed (a quiet header's chapter or title did nothing on the first click).
  const pressing = useRef(false)
  const panelOpen = props.panelOpen || props.t.open
  const canQuiet = useCallback(() => !panelOpen && !focusInside.current && !pointerTop.current, [panelOpen])

  // A panel open, or focus in the bar: lit (R-061).
  useEffect(() => { if (panelOpen) setQuiet(false) }, [panelOpen])

  // The spread: a page turn quiets the bar (production's quietDesktopAfterTurn, M-09).

  const controlsLit = useRef(props.controlsLit)
  useEffect(() => {
    if (controlsLit.current === props.controlsLit) return
    controlsLit.current = props.controlsLit
    if (layout !== 'spread' && layout !== 'compare') return
    if (!props.controlsLit && canQuiet()) setQuiet(true)
    // Production lights its controls on any pointer move; the bar comes back only by M-09's own rules (below).
  }, [props.controlsLit, layout, canQuiet])

  // The pointer: resting 3 s quiets the bar; coming to the top 56 px brings it back. Only once the pointer has moved:
  // a reader who has not touched the mouse sees the bar as it opened.
  useEffect(() => {
    if (phone) return
    let timer = 0
    const arm = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { if (canQuiet()) setQuiet(true) }, QUIET_AFTER_IDLE_MS)
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      pointerTop.current = event.clientY <= TOP_ZONE_PX
      if (pointerTop.current) setQuiet(false)
      arm()
    }
    const leave = () => { pointerTop.current = false }
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [phone, canQuiet])

  // The margin reader: a downward scroll of 24 px quiets the bar, an upward one of 8 px brings it back (rule 6.8).
  useEffect(() => {
    if (layout !== 'margin' && layout !== 'sideways') return
    const last = new WeakMap<EventTarget, number>()
    let travelled = 0
    const scroll = (event: Event) => {
      const target = event.target as HTMLElement | Document
      const element = target instanceof Document ? target.scrollingElement : target as HTMLElement
      if (!element || !(element instanceof HTMLElement) || !element.closest?.('.continuous-reader, html')) return
      const top = element.scrollTop
      const before = last.get(element)
      last.set(element, top)
      if (before == null) return
      const delta = top - before
      if (delta === 0) return
      if (Math.sign(delta) !== Math.sign(travelled)) travelled = 0
      travelled += delta
      if (travelled >= SCROLL_QUIET_PX && canQuiet()) setQuiet(true)
      if (travelled <= -SCROLL_LIT_PX || top <= 0) setQuiet(false)
    }
    document.addEventListener('scroll', scroll, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', scroll, { capture: true })
  }, [layout, canQuiet])

  const shownQuiet = phone ? !props.phoneLit : quiet && !panelOpen
  const editionPart = props.edition && !phone ? props.edition : null
  // Quiet, the line shows only "Book · Chapter", centred on the window as the dimmed frames draw it (F022, F023): the
  // line slides by half the edition part's width. The edition part slides with it and stays where a click finds it.
  const lineRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const line = lineRef.current
    if (!line || phone) return
    const edition = line.querySelector<HTMLElement>('.nr-header-edition')
    const chapter = line.querySelector<HTMLElement>('.nr-header-chapter')
    const shift = edition && chapter ? (line.getBoundingClientRect().right - chapter.getBoundingClientRect().right) / 2 : 0
    line.style.setProperty('--nr-quiet-shift', `${shift}px`)
  }, [phone, editionPart, props.chapter, props.title])
  const pill = phone ? phonePillLabel(props.chapter) : null
  // A long name in the pill is cut at a word, with "…", in the text itself, never the number (rule 7.1; F341): the
  // name loses a word at a time until it fits the pill's room. A new name or a new window starts again from the whole.
  const pillNameRef = useRef<HTMLSpanElement>(null)
  const [pillCut, setPillCut] = useState<{ name: string; words: number } | null>(null)
  const [pillRoom, setPillRoom] = useState(0)
  useEffect(() => {
    if (!phone) return
    const resize = () => setPillRoom(room => room + 1)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [phone])
  useLayoutEffect(() => { setPillCut(null) }, [pill?.name, pillRoom])
  useLayoutEffect(() => {
    const element = pillNameRef.current
    if (!element || !pill?.name || element.scrollWidth <= element.clientWidth + .5) return
    const words = pill.name.split(/\s+/)
    const shown = pillCut && pillCut.name === pill.name ? pillCut.words : words.length
    if (shown <= 1) return
    setPillCut({ name: pill.name, words: shown - 1 })
  })
  const pillName = pill && pillCut && pillCut.name === pill.name
    ? `${pill.name.split(/\s+/).slice(0, pillCut.words).join(' ').replace(/[\s,;:.—–-]+$/, '')}…`
    : pill?.name ?? ''
  const playIcon = props.play?.icon === 'pause' ? <PauseGlyph size={phone ? 15 : 16} /> : props.play?.icon === 'stop' ? <StopGlyph size={phone ? 15 : 16} /> : <PlayGlyph size={phone ? 15 : 16} />
  return <header
    ref={ref}
    className={`nr-header is-${phone ? 'phone' : 'desktop'}${shownQuiet ? ' is-quiet' : ''}`}
    data-testid="nr-header"
    data-quiet={shownQuiet ? 'true' : 'false'}
    onPointerDownCapture={() => { if (!phone) pressing.current = true }}
    onPointerUpCapture={() => { if (pressing.current) { pressing.current = false; setQuiet(false) } }}
    onPointerCancelCapture={() => { if (pressing.current) { pressing.current = false; setQuiet(false) } }}
    onFocusCapture={() => { focusInside.current = true; if (!pressing.current) setQuiet(false) }}
    onBlurCapture={event => { if (!ref.current?.contains(event.relatedTarget as Node | null)) focusInside.current = false }}
  >
    {!phone && props.onBack && <button type="button" className="nr-header-back" data-testid="nr-header-back"
      aria-label={t('top.backToLibrary')} onClick={props.onBack}>←</button>}
    <div className="nr-header-line" ref={lineRef}>
      <button type="button" className="nr-header-title" data-testid="nr-header-title"
        aria-label={t('top.switchBooks', { title: props.title })} aria-haspopup="dialog" aria-expanded={props.titleExpanded ?? false}
        onClick={props.onTitle}>{props.title}</button>
      <span className="nr-header-dot" data-testid="nr-header-sep" aria-hidden="true">·</span>
      {phone ? (
        <button type="button" className="nr-header-pill" data-testid="nr-header-chapter"
          aria-label={props.chapter ? t('top.contentsAt', { chapter: props.chapter }) : t('top.contents')} aria-haspopup="dialog" aria-expanded={props.open?.chapter ?? false} onClick={props.onChapter}>
          <span className="nr-pill-label">
            {pill?.number && <span className="nr-pill-number">{pill.number} · </span>}
            <span className="nr-pill-name" ref={pillNameRef}>{pillName}</span>
          </span>
          <span className="nr-pill-chevron" aria-hidden="true">{props.open?.chapter ? ' ∧' : ' ∨'}</span>
        </button>
      ) : (
        <button type="button" className="nr-header-chapter" data-testid="nr-header-chapter"
          aria-label={props.chapter ? t('top.contentsAt', { chapter: props.chapter }) : t('top.contents')} aria-haspopup="dialog" aria-expanded={props.open?.chapter ?? false} onClick={props.onChapter}>
          {props.chapter}{!editionPart && props.chapterChevron !== false && <span className="nr-header-chevron" aria-hidden="true"> ∨</span>}
        </button>
      )}
      {editionPart && <button type="button" className="nr-header-edition" data-testid="nr-header-edition"
        aria-label={`${t('top.edition')}: ${editionPart}`} aria-haspopup="dialog" aria-expanded={props.open?.edition ?? false} onClick={props.onEdition}>
        <span className="nr-header-edition-dot">· </span>{editionPart}<span className="nr-header-chevron">{props.open?.edition ? ' ∧' : ' ∨'}</span>
      </button>}
    </div>
    <div className="nr-header-icons">
      {props.extra}
      {props.play && <button type="button" className="nr-header-play" data-testid="nr-header-play"
        aria-label={props.play.label} disabled={props.play.disabled} aria-busy={props.play.busy || undefined}
        data-icon={props.play.icon} onClick={props.play.onPress}>{playIcon}</button>}
      {!phone && props.onAa && <button type="button" className="nr-header-aa" data-testid="nr-header-aa"
        aria-label={t('top.appearance')} aria-haspopup="dialog" aria-expanded={props.open?.aa ?? false} onClick={props.onAa}>Aa</button>}
      <button type="button" className={`nr-header-t${props.t.open ? ' is-open' : ''}${props.t.spin ? ' is-spinning' : ''}`} data-testid="nr-header-t"
        aria-label={t('nr.menuName')} aria-expanded={props.t.open} aria-haspopup="menu"
        onAnimationEnd={() => props.t.onSpinEnd?.()} onClick={props.t.onToggle}>
        <span className="nr-header-t-mark">t</span>
        {props.t.dot && <span className="nr-header-t-dot" data-testid="nr-header-t-dot" aria-hidden="true" />}
      </button>
    </div>
  </header>
}
