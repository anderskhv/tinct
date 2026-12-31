/**
 * The new reader's top bar (DESIGN-RULES.md 9.1, 7.1, 7.2, 5.4, 6.8; INTERACTION.md R-057 – R-066; MOTION.md M-09).
 *
 * Desktop: ← · "Moby-Dick · Chapter 1 — Loomings" centred · "Original · 1851 ∨" ▶ Aa t at the right. No notebook button.
 * The edition part stands beside the icons in sentence case, so the centred title never moves (owner ruling 9 Dec 2026,
 * owner round 1).
 * Phone: book title · the chapter pill "1 · Loomings ∨" · ▶ · t. No Aa, no ←.
 *
 * Every control calls the handler production's header calls (LabApp passes them down). The bar's quiet state is its
 * own (M-09): on the spread it goes quiet (fades) after a page turn and after the pointer has rested 3 s; in the margin
 * reader it hides (slides up and fades, band and hairline with it) on a downward scroll of 24 px. It returns when the
 * pointer comes to the top 56 px, on focus, on a press, on an upward scroll of 40 px (8 until 16 Dec 2026) and while a panel is open. On the
 * phone production decides (its controls state) and the bar mirrors production's phone bar (owner ruling 10 Dec 2026):
 * the page's own paper, and after a page turn the title and chapter greyed, the pill without its bubble, ▶ and t gone; a
 * press on the quiet bar brings it back and does nothing else.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { book3dOn, book3dUp } from '../../book3dSeam'
import type { NrLayout } from './seam'
import { phonePillLabel } from './text'

export interface NrHeaderProps {
  layout: NrLayout
  title: string
  /** Production's label for the unit: "Chapter 1 — Loomings". Empty while the place resolves. */
  chapter: string
  /** "Original · 1851", "Modern English"; null where the header has no edition part (free mode, a reader's own book). */
  edition: string | null
  /** Production's controls state (LabApp `readerControlsVisible`): a page turn on the spread sets it false
   * (quietDesktopAfterTurn), and the bar goes quiet then. */
  controlsLit: boolean
  /** A panel is open (the bar stays lit). */
  panelOpen: boolean
  /** Sideways, a card stands in the margin: the bar, which would lie over its heading, goes up. */
  cardOpen?: boolean
  /** Scroll mode (leather book step 5) draws the bar on scroll; each time it says whether the bar is quiet, LabApp passes
   * a new `{ quiet }` here (null: no Scroll mode). */
  scrollTold?: { quiet: boolean } | null
  /** Phone: production's controls state (a tap in the middle of the page toggles it). */
  phoneLit: boolean
  /** Phone: bring the quiet bar back (production's `setReaderControlsVisible(true)`). A press on the quiet bar does only
   * this, as production's does: the click of that press never reaches a control (owner ruling 10 Dec 2026). */
  onPhoneReveal?: () => void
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
  // measurements.md "Header: stop ■": 11/24 of the icon's box, centred, corner radius 1 px at 16 px (S5).
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" /></svg>
}

const QUIET_AFTER_IDLE_MS = 3000
const SCROLL_QUIET_PX = 24
/** An upward scroll brings the bar back only when it is clearly meant: 40 px in one direction (owner report, Anders,
 * 16 Dec 2026: the bar flickered in and out while he read; the 8 px of rule 6.8 was less than a trackpad's own jitter).
 * A reversal under JITTER_PX is the hand's noise and counts for nothing; a flip within FLIP_COOLDOWN_MS of the last one
 * is the momentum tail of the same gesture. The top of the book and the pointer at the top edge still bring it back at once. */
const SCROLL_LIT_PX = 40
const JITTER_PX = 4
const FLIP_COOLDOWN_MS = 500
/** A pointer move counts as a move only past this distance: a scroll under a resting pointer sends its own. */
const POINTER_MOVE_PX = 3
const TOP_ZONE_PX = 56
/** The margin reader's window top while the bar is hidden: 0px (top-to-bottom paper, owner ruling 14 Dec 2026). */
const THIN_TOP_PX = 0
/** A scroll this soon after the reader's own wheel, touch or key is the reader's (smooth scrolling runs on after it). */
const SCROLL_INPUT_MS = 900

/** Focus the reader sees (`:focus-visible`): the keyboard's, not a click's or a panel handing focus back. */
function keyboardFocus(target: EventTarget | null): boolean {
  try { return target instanceof HTMLElement && target.matches(':focus-visible') } catch { return true }
}

export function NrHeader(props: NrHeaderProps) {
  const t = useReaderText()
  const { layout } = props
  const phone = layout === 'phone'
  const ref = useRef<HTMLElement>(null)
  // A phone held sideways reads with no header; it comes back on an upward scroll or at the top edge (F026).
  // Every opening lands with the bar quiet (Anders, 16 Dec 2026, leather-book ruling 10: "start with the top menu faded
  // out as it is when you flip a page"): on the spread and Compare "← Title · Chapter" faint, the rest on hover or focus.
  const [quiet, setQuiet] = useState(layout === 'sideways' || layout === 'spread' || layout === 'compare')
  const focusInside = useRef(false)
  const pointerTop = useRef(false)
  // A press on the quiet bar brings it back when the press ends, not when it starts: the quiet line stands shifted
  // (--nr-quiet-shift), and moving it under a pressed pointer sent the release, and so the click, to the line instead
  // of the control that was pressed (a quiet header's chapter or title did nothing on the first click).
  const pressing = useRef(false)
  /** The last scroll position the bar's scroll tracking saw, per scroller (the thin line's own scroll is entered here). */
  const scrollSeen = useRef(new WeakMap<EventTarget, number>())
  const [thinTry, setThinTry] = useState(0)
  const thinRoot = useRef<HTMLElement | null>(null)
  // The phone: the press that brings the quiet bar back is swallowed, and so is the click that follows it.
  const revealOnly = useRef(false)
  const panelOpen = props.panelOpen || props.t.open
  const canQuiet = useCallback(() => !panelOpen && !focusInside.current && !pointerTop.current, [panelOpen])

  // A panel open, or focus in the bar: lit (R-061).
  useEffect(() => { if (panelOpen) setQuiet(false) }, [panelOpen])
  useEffect(() => { if (props.cardOpen) { pointerTop.current = false; setQuiet(true) } }, [props.cardOpen])
  // A new layout opens with its bar as it opens (lit; sideways reads without it): Compare's quiet state is not carried
  // into the margin reader or the spread.
  const layoutBefore = useRef(layout)
  useEffect(() => {
    if (layoutBefore.current === layout) return
    layoutBefore.current = layout
    setQuiet(layout === 'sideways')
  }, [layout])

  // The spread: a page turn quiets the bar (production's quietDesktopAfterTurn, M-09).

  const controlsLit = useRef(props.controlsLit)
  useEffect(() => {
    if (controlsLit.current === props.controlsLit) return
    controlsLit.current = props.controlsLit
    if (layout !== 'spread' && layout !== 'compare') return
    if (!props.controlsLit && canQuiet()) setQuiet(true)
    // Production lights its controls on any pointer move; the bar comes back only by M-09's own rules (below).
  }, [props.controlsLit, layout, canQuiet])

  // The pointer: resting 3 s quiets the spread's bar; coming to the top 56 px brings the bar back. Only once the pointer
  // has moved: a reader who has not touched the mouse sees the bar as it opened. The margin reader's bar hides on scroll
  // alone (rule 6.8; owner ruling 9 Dec 2026): a resting pointer never takes it away.
  useEffect(() => {
    if (phone) return
    let timer = 0
    const idleQuiets = layout !== 'margin' && layout !== 'sideways'
    const arm = () => {
      window.clearTimeout(timer)
      if (!idleQuiets) return
      timer = window.setTimeout(() => { if (canQuiet()) setQuiet(true) }, QUIET_AFTER_IDLE_MS)
    }
    const onTable = () => (layout === 'spread' || layout === 'compare') && book3dOn() // the 3D book: the bar is there only while the pointer is up at it
    let lastX = -1, lastY = -1
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      if (Math.abs(event.clientX - lastX) < POINTER_MOVE_PX && Math.abs(event.clientY - lastY) < POINTER_MOVE_PX) return
      lastX = event.clientX; lastY = event.clientY
      pointerTop.current = event.clientY <= TOP_ZONE_PX + (pointerTop.current && onTable() ? 20 : 0)
      if (pointerTop.current) setQuiet(false)
      else if (onTable() && canQuiet()) setQuiet(true)
      arm()
    }
    const leave = (event: PointerEvent) => { pointerTop.current = false; if (onTable() && event.pointerType !== 'touch' && canQuiet()) setQuiet(true) } // a finger leaves with every tap
    // A finger has no place to rest: over the 3D book a touch off the bar sends it away, and so do the same 3 s.
    const touched = (event: PointerEvent) => {
      if (!onTable() || event.pointerType !== 'touch') return
      if (!ref.current?.contains(event.target as Node | null) && canQuiet()) setQuiet(true)
      arm()
    }
    window.addEventListener('pointerdown', touched, { capture: true, passive: true })
    if (onTable() && navigator.maxTouchPoints > 0) arm() // also after a menu closed under a finger
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('pointerdown', touched, { capture: true })
    }
  }, [phone, layout, canQuiet])

  // The margin reader: a downward scroll of 24 px hides the bar, an upward one of 40 px brings it back (rule 6.8).
  // Only the reader's own scrolling counts: the reader opening at its place, a jump from contents or narration
  // following the voice scroll the page too, and must not take the bar away (the bar is lit when the reader opens).
  useEffect(() => {
    if (layout !== 'margin' && layout !== 'sideways') return
    const last = scrollSeen.current
    let travelled = 0
    let flippedAt = -Infinity
    const flip = (value: boolean) => {
      if (ref.current?.classList.contains('is-quiet') === value) return
      flippedAt = performance.now(); setQuiet(value)
    }
    const settled = () => performance.now() - flippedAt > FLIP_COOLDOWN_MS
    let inputAt = -Infinity
    let pressed = false
    const input = () => { inputAt = performance.now() }
    const press = (event: Event) => {
      pressed = event.type === 'pointerdown' || event.type === 'touchstart'
      input()
      // A sideways phone has no hover, and at the top of a new scroll it cannot scroll any farther up.
      if (layout === 'sideways' && event.type === 'pointerdown' && event instanceof PointerEvent &&
          event.pointerType === 'touch' && event.clientY <= TOP_ZONE_PX &&
          event.target instanceof Element && event.target.closest('.continuous-reader, .pdf-original__scroll') &&
          !event.target.closest('button, a, input, textarea, .lab-hearing-line, .nr-card')) {
        flip(false)
        // The bar comes in under the finger: this tap's own click must not press what is on it (it opened Contents).
        const swallow = (click: Event) => { click.preventDefault(); click.stopImmediatePropagation(); done() }
        const done = () => { window.removeEventListener('click', swallow, true); window.clearTimeout(timer) }
        const timer = window.setTimeout(done, 700)
        window.addEventListener('click', swallow, true)
      }
    }
    const SCROLL_INPUTS = ['wheel', 'touchmove', 'keydown'] as const
    const PRESSES = ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel'] as const
    for (const name of SCROLL_INPUTS) window.addEventListener(name, input, { capture: true, passive: true })
    for (const name of PRESSES) window.addEventListener(name, press, { capture: true, passive: true })
    const scroll = (event: Event) => {
      if (ref.current?.closest('[data-nr-scroll]')) return
      const target = event.target as HTMLElement | Document
      const element = target instanceof Document ? target.scrollingElement : target as HTMLElement
      if (!element || !(element instanceof HTMLElement) || !element.closest?.(layout === 'sideways' ? '.continuous-reader, .pdf-original__scroll, html' : '.continuous-reader, html')) return
      const top = element.scrollTop
      const before = last.get(element)
      last.set(element, top)
      if (before == null) return
      const delta = top - before
      if (delta === 0) return
      if (!pressed && performance.now() - inputAt > SCROLL_INPUT_MS) { travelled = 0; if (top <= 0) setQuiet(false); return }
      if (Math.sign(delta) !== Math.sign(travelled)) {
        if (Math.abs(delta) < JITTER_PX) return
        travelled = 0
      }
      travelled += delta
      if (travelled >= SCROLL_QUIET_PX && canQuiet() && settled()) flip(true)
      // Hidden near the top, the window waited under the bar's room until its scroll could take the thin line's move.
      if (delta > 0 && layout === 'margin' && top >= TOP_ZONE_PX && ref.current?.classList.contains('is-quiet')
        && ref.current.closest('.lab')?.getAttribute('data-nr-thin') !== '1') setThinTry(n => n + 1)
      if (top <= 0) setQuiet(false)
      else if (travelled <= -SCROLL_LIT_PX && settled()) flip(false)
    }
    document.addEventListener('scroll', scroll, { capture: true, passive: true })
    return () => {
      document.removeEventListener('scroll', scroll, { capture: true })
      for (const name of SCROLL_INPUTS) window.removeEventListener(name, input, { capture: true })
      for (const name of PRESSES) window.removeEventListener(name, press, { capture: true })
    }
  }, [layout, canQuiet])

  // Scroll mode draws its own bar on scroll (its scrolling is not tracked above) and tells the bar here, as it was.
  useEffect(() => { if (props.scrollTold) setQuiet(props.scrollTold.quiet) }, [props.scrollTold])
  const shownQuiet = phone ? !props.phoneLit : quiet && !panelOpen

  // The margin reader's thin line (the owner's ruling of 10 Dec 2026, item 6): while the bar is hidden the reading
  // window rises to 14 px under the top (`data-nr-thin` on the reader root; core/styles.css). The text must not move on
  // screen: in the same frame the window's scroll takes the window's move, so every line stays exactly where it was,
  // as the bar hides and as it returns. The window rises only when its scroll can take the whole move (at the very top
  // of the book it stays under the bar's room). That scroll is not the reader's: the bar's own scroll tracking is told
  // of it, so it neither hides nor brings back the bar.
  // Scroll mode's top roller stays where it is: its window never rises under the bar.
  const thin = layout === 'margin' && shownQuiet && !props.scrollTold
  useLayoutEffect(() => {
    const lab = ref.current?.closest<HTMLElement>('.lab')
    if (!lab) return
    thinRoot.current = lab
    const isThin = lab.getAttribute('data-nr-thin') === '1'
    if (thin === isThin) return
    const surface = lab.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface]')
    // A PDF's original pages scroll in their own window (27 Dec 2026: the bar went, but its strip stayed over the pages).
    const pages = lab.querySelector<HTMLElement>('.pdf-original__scroll')
    const scroller = pages ?? surface?.querySelector<HTMLElement>('[data-testid="continuous-reader"]') ?? null
    const moved = pages ?? surface
    if (!moved || !scroller || layout !== 'margin') { lab.removeAttribute('data-nr-thin'); return }
    const before = moved.getBoundingClientRect().top
    if (thin && scroller.scrollTop < (pages ? before : before - THIN_TOP_PX)) return
    if (thin) lab.setAttribute('data-nr-thin', '1')
    else lab.removeAttribute('data-nr-thin')
    const move = moved.getBoundingClientRect().top - before
    if (!move) return
    scroller.scrollTop += move
    scrollSeen.current.set(scroller, scroller.scrollTop)
  }, [thin, layout, thinTry])
  // The bar leaving the screen (full screen, a landing without a bar) leaves the window under the bar's room.
  useEffect(() => () => { thinRoot.current?.removeAttribute('data-nr-thin') }, [])
  const editionPart = props.edition && !phone ? props.edition : null
  // The centre holds only "Book · Chapter", centred lit and quiet alike, so it never moves (F022, F023). The edition
  // part stands beside the icons and fades with them.
  const pill = phone ? phonePillLabel(props.chapter) : null
  // A long name in the pill is cut at a word, with "…", in the text itself, never the number (rule 7.1; F341): the
  // name loses a word at a time until it fits the pill's room. A new name, a new window, a font arriving or the bar going
  // quiet or lit starts again from the whole: the quiet bar gives the hidden ▶, t and ∨ room back, so a name cut while
  // the bar was lit shows whole again where it fits (owner ruling, Anders, 11 Dec 2026: the chapter leads).
  const pillNameRef = useRef<HTMLSpanElement>(null)
  const [pillCut, setPillCut] = useState<{ name: string; words: number } | null>(null)
  const [pillRoom, setPillRoom] = useState(0)
  useEffect(() => {
    if (!phone) return
    const resize = () => setPillRoom(room => room + 1)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [phone])
  // A font arriving can widen the name without any render here: look again then (the measurement below runs only when
  // something that sets the pill's room or its text changes).
  const [pillFonts, setPillFonts] = useState(0)
  useEffect(() => {
    const fonts = phone && typeof document !== 'undefined' ? document.fonts : undefined
    if (!fonts?.addEventListener) return
    const loaded = () => setPillFonts(n => n + 1)
    fonts.addEventListener('loadingdone', loaded)
    return () => fonts.removeEventListener('loadingdone', loaded)
  }, [phone])
  // The title's least room on the phone (owner ruling, Anders, 11 Dec 2026): its first word with "…" ("Notes…") or 48 px,
  // whichever is smaller, before the chapter's name is cut (core/styles.css --nr-phone-title-least).
  useLayoutEffect(() => {
    const header = ref.current
    const title = header?.querySelector<HTMLElement>('.nr-header-title')
    if (!phone || !header || !title) return
    const [first, next] = (props.title || '').trim().split(/\s+/, 2)
    // cutTitleText skips an article. Measure the same word here, so “An” doesn't
    // reserve only 38px for “Enquiry…”. A numbered chapter can give up name
    // words. Keep structural labels such as “Book 1 · Chapter 1” intact.
    const meaningful = next && ARTICLE.test(first) && pill?.number ? next : null
    const context = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
    if (!first || !context) { header.style.removeProperty('--nr-phone-title-least'); return }
    context.font = getComputedStyle(title).font
    const word = Math.ceil(context.measureText(`${meaningful ?? first}…`).width)
    const least = meaningful ? `min(50%, ${word + 1}px)` : `${Math.min(48, word)}px`
    header.style.setProperty('--nr-phone-title-least', least)
  }, [phone, props.title, pillFonts, pill?.number])
  useLayoutEffect(() => { setPillCut(null) }, [pill?.name, pillRoom, pillFonts, shownQuiet, props.title])
  // Measured only when the name, its cut, the window or the bar's other contents change (speed pass, 10 Dec 2026): run
  // after every render, its read of the pill's widths forced a layout on each of the reader's renders (about 330 ms of a
  // throttled phone's open, and part of every page turn and panel).
  useLayoutEffect(() => {
    const element = pillNameRef.current
    if (!element || !pill?.name || element.scrollWidth <= element.clientWidth + .5) return
    const words = pill.name.split(/\s+/)
    const shown = pillCut && pillCut.name === pill.name ? pillCut.words : words.length
    if (shown <= 1) return
    setPillCut({ name: pill.name, words: shown - 1 })
  }, [pill?.name, pill?.number, pillCut, pillRoom, pillFonts, props.title, !!props.play, props.play?.icon, !!props.t.dot, !!props.extra, shownQuiet])
  // The bar never jumps between lit and quiet (owner ruling, Anders, 11 Dec 2026): lit, the title takes what the whole
  // pill leaves it; quiet, it is held at that width (`data-title-held`; core/styles.css), so the room ▶, t and ∨ give
  // back goes to the chapter's name and nothing before it moves. A new window drops the hold until the bar is lit again.
  const titleHeld = useRef<{ width: number; room: number } | null>(null)
  useLayoutEffect(() => {
    const header = ref.current
    const title = header?.querySelector<HTMLElement>('.nr-header-title')
    if (!header || !title) return
    if (!phone) { title.removeAttribute('data-shown'); return }
    const held = titleHeld.current
    if (!shownQuiet) {
      title.style.maxWidth = ''
      header.removeAttribute('data-title-held')
      titleHeld.current = { width: title.getBoundingClientRect().width, room: pillRoom }
    } else if (!held || held.room !== pillRoom) {
      title.style.maxWidth = ''
      header.removeAttribute('data-title-held')
    } else {
      title.style.maxWidth = `${held.width}px`
      header.setAttribute('data-title-held', '')
    }
    cutTitle(title, props.title)
  }, [phone, shownQuiet, pillCut, pill?.name, pill?.number, pillRoom, pillFonts, props.title, !!props.play, props.play?.icon, !!props.t.dot, !!props.extra])
  const pillName = pill && pillCut && pillCut.name === pill.name
    ? `${pill.name.split(/\s+/).slice(0, pillCut.words).join(' ').replace(/[\s,;:.—–-]+$/, '')}…`
    : pill?.name ?? ''
  const playIcon = props.play?.icon === 'pause' ? <PauseGlyph size={phone ? 15 : 16} /> : props.play?.icon === 'stop' ? <StopGlyph size={phone ? 15 : 16} /> : <PlayGlyph size={phone ? 15 : 16} />
  return <header
    ref={ref}
    className={`nr-header is-${phone ? 'phone' : 'desktop'}${shownQuiet ? ' is-quiet' : ''}`}
    data-testid="nr-header"
    data-quiet={shownQuiet ? 'true' : 'false'}
    // The margin reader's and the sideways phone's quiet bar slides up out of the window by design (rule 6.8, M-09;
    // ERRATA F018): its parts lie above the window then (COMPARE.md § 9, data-audit).
    data-audit={shownQuiet && (layout === 'margin' || layout === 'sideways') ? 'clip-ok' : undefined}
    onPointerDownCapture={event => {
      revealOnly.current = false
      if (!phone) {
        pressing.current = true
        // Over the 3D book the quiet bar is not seen at all: the touch that brings it does only that.
        revealOnly.current = shownQuiet && event.pointerType === 'touch' && book3dUp()
        return
      }
      if (!shownQuiet) return
      event.preventDefault()
      event.stopPropagation()
      revealOnly.current = true
      props.onPhoneReveal?.()
    }}
    onClickCapture={event => {
      if (!revealOnly.current) return
      revealOnly.current = false
      event.preventDefault()
      event.stopPropagation()
    }}
    onPointerUpCapture={() => { if (pressing.current) { pressing.current = false; setQuiet(false) } }}
    onPointerCancelCapture={() => { if (pressing.current) { pressing.current = false; setQuiet(false) } }}
    // Only keyboard focus keeps the bar lit. A panel hands focus back to its trigger when it closes (R-071); counted as
    // the reader's focus, that kept the margin reader's bar from ever hiding on scroll after the edition panel (or
    // Compare left through it) until the page was clicked (the owner's report of 10 Dec 2026, item 5).
    onFocusCapture={event => { focusInside.current = keyboardFocus(event.target); if (!pressing.current) setQuiet(false); if (phone && shownQuiet && !revealOnly.current) props.onPhoneReveal?.() }}
    onBlurCapture={event => { if (!ref.current?.contains(event.relatedTarget as Node | null)) focusInside.current = false }}
  >
    {!phone && props.onBack && <button type="button" className="nr-header-back" data-testid="nr-header-back"
      aria-label={t('top.backToLibrary')} onClick={props.onBack}>←</button>}
    <div className="nr-header-line">
      <button type="button" className="nr-header-title" data-testid="nr-header-title"
        aria-label={t('top.switchBooks', { title: props.title })} aria-haspopup="dialog" aria-expanded={props.titleExpanded ?? false}
        onClick={props.onTitle}><span className="nr-header-title-text">{props.title}</span></button>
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
          <span className="nr-header-chapter-text">{props.chapter}</span>{!editionPart && props.chapterChevron !== false && <span className="nr-header-chevron" aria-hidden="true"> ∨</span>}
        </button>
      )}
    </div>
    <div className="nr-header-icons">
      {props.extra}
      {editionPart && <button type="button" className="nr-header-edition" data-testid="nr-header-edition"
        aria-label={`${t('top.edition')}: ${editionPart}`} aria-haspopup="dialog" aria-expanded={props.open?.edition ?? false} onClick={props.onEdition}>
        {editionPart}<span className="nr-header-chevron" aria-hidden="true"> ∨</span>
      </button>}
      {props.play && <button type="button" className="nr-header-play" data-testid="nr-header-play"
        aria-label={props.play.label} disabled={props.play.disabled} aria-busy={props.play.busy || undefined}
        data-icon={props.play.icon} data-state={props.play.icon === 'stop' ? 'stop' : 'play'} onClick={props.play.onPress}>{playIcon}</button>}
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

/**
 * The phone's title, cut in the text itself where its box is too narrow (owner ruling, Anders, 11 Dec 2026: never
 * "Notes …"): the longest start of the title that fits with "…", with no space or stop left before the "…", measured
 * in the title's own font. The full title stays the button's text (its name and what it reads); the cut is drawn over
 * it from `data-shown` (core/styles.css), so the box keeps the width the full title gave it and nothing moves.
 */
function cutTitle(title: HTMLElement, full: string) {
  const room = title.clientWidth
  // Both are whole pixels, rounded apart where the bar is zoomed (a tablet upright): one pixel over is a title that fits.
  if (title.scrollWidth <= room + 1) { title.removeAttribute('data-shown'); return }
  const context = document.createElement('canvas').getContext('2d')
  if (!context) { title.removeAttribute('data-shown'); return }
  context.font = getComputedStyle(title).font
  const fits = (candidate: string) => context.measureText(candidate).width <= room - 1
  const cut = cutTitleText(full, fits)
  // Even the first meaningful word may exceed the available line. Keep the
  // ellipsis on screen instead of clipping the last letter against the dot.
  const shown = fits(cut) ? cut : cutTitleText(full.trim().replace(/^(?:the|a|an)\s+/i, ''), fits)
  if (title.getAttribute('data-shown') !== shown) title.setAttribute('data-shown', shown)
}

const ARTICLE = /^(?:the|a|an)$/i

/**
 * The cut title for a box: the longest start of `full` that `fits` with "…" and no space or stop left before it. A start
 * that is only a leading article ("The…", "A…") says nothing, so the title is cut again without its article
 * ("Brothers Karamazov…", else "Brothers…"; owner ruling, Anders, 16 Dec 2026). Where not even the first meaningful word
 * fits, it is still the word that is shown, never a lone article. Pure: the caller measures.
 */
export function cutTitleText(full: string, fits: (candidate: string) => boolean): string {
  const text = full.trim()
  const longest = (from: string): string | null => {
    for (let end = from.length - 1; end > 1; end--) {
      const start = from.slice(0, end).replace(/[\s,;:.·—–-]+$/u, '')
      if (!start) continue
      if (fits(`${start}…`)) return `${start}…`
    }
    return null
  }
  const cut = longest(text)
  const article = /^(?:the|a|an)\s+(?=\S)/i.exec(text)
  // No leading article: the longest start that fits, as before.
  if (!article) return cut ?? `${text.slice(0, 1)}…`
  const rest = text.slice(article[0].length)
  const firstWord = rest.split(/\s+/)[0].replace(/[\s,;:.·—–-]+$/u, '')
  // The article and the first meaningful word are both whole in the cut: it says something.
  if (cut && cut.length - 1 >= article[0].length + firstWord.length) return cut
  // Else the title again without its article; if even its first word does not fit, the word is shown whole.
  const restCut = longest(rest)
  return restCut && restCut.length - 1 >= firstWord.length ? restCut : `${firstWord}…`
}
