import { quietPageCopy as quiet } from '../core/quietPageCopy'
import { Component, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { handSpeed, LAB_PAGE_LONG_PRESS_MS, labSwipePageDirection, labTapPageDirection, type TrailPoint } from '../../labChrome'
import { buildFold, drawFold, foldTurns, foldUnder, FOLD_START, settleFold, type FoldAt, type FoldParts } from './pageFold'
import type { NrPaperPress } from '../marking/NrPaperNotes'
import { paperStock, warmPaper } from './slidePaper'

/**
 * The page change on the phone and the one-pane layouts (spec/MOTION.md M-07). One slide for every source: key, tap,
 * swipe and narration all call production's goToPage, which sets the reader's page and `pageTurn` in one commit.
 *
 * The new page is put in place underneath at once (production's own render). This layer, the last child of the page
 * wrap, lays two copies over the page, a sheet of paper the size of the window: the old
 * page, copied before React changes it (getSnapshotBeforeUpdate), and the new one, copied after (componentDidUpdate).
 * Next: the old page goes from translateX(0) to translateX(-100%) while the new one comes from translateX(100%) to 0;
 * previous is the mirror image. 320 ms, easing `turn`. The words of the top bar and the foot stay still, over the
 * moving sheets: the bar gives up its own paper while they move (`data-nr-sliding`). Reduced motion: the old
 * page fades out over the new one, 200 ms linear. E-ink: no motion. Copies are inert and carry no test ids.
 * Every part is a Web Animation of the same length, so a still can be taken at any share of it (STATE-PAGE.md § 3).
 *
 * The copies' paper is drawn pixels (slidePaper.ts), never a CSS image: Safari decodes a large background image after
 * the first paint of a new layer, so for two frames of every turn the copies were a flat, brighter colour (Anders,
 * 24 Dec 2026, recorded on his iPhone: "page turns are not looking great on mobile, its blinking").
 *
 * The sheets once ended at the bar and the foot. The shade of the fold (left on one page, right on the next) then
 * jumped across the bar and the strip under the page in a single frame while the page slid (Anders, 24 Dec 2026: "blink
 * happens in chromium too in paper mode - its the top bar"). One sheet moves as one.
 *
 * A turn into the next chapter, or back into the one before, is the same slide: the old page is held (`holdChapter`)
 * until the chapter is laid out, then slides away as it does within a chapter (`chapterTurn`). It used to vanish in
 * one frame. A jump (contents, search, a link) has no `chapterTurn` and still simply shows its page.
 *
 * Tap to slide, swipe to fold (Anders, 24 Dec 2026). A tap, a key and narration slide as above. A finger drawn sideways
 * folds the page over from where it took it (pageFold.ts), uncovering the page beside it, which `neighbour` renders for
 * the picture only: nothing of the reader moves until the finger lets go past the turn, and only then is `turn` called,
 * so a page taken and put back leaves the reading place alone. Without a neighbour in hand (its layout is not in yet,
 * a title page between two chapters, reduced motion, e-ink) the swipe turns when it ends, as before.
 *
 * The shade at the spine lies left on one page and right on the next, so two sliding pages met in a dark line, worst
 * when paging fast. It goes as a page starts to move and comes back a quarter of a second after the last (`calm`).
 */
export interface NrSlideTurn { direction: 'next' | 'previous'; nonce: number }

const SLIDE_MS = 320
const FADE_MS = 200
const TURN_EASE = 'cubic-bezier(.36,.02,.2,1)'
const SHADE_OUT_MS = 60
/** How long the pages stand still before the spine's shade returns, and its return (audio/styles.css). */
const CALM_MS = 250, SHADE_IN_MS = 240
/** How far in from the screen's edges a touch may be Safari's, px. */
const SAFARI_EDGE = 40
/** A chapter that never arrives gives the page back. */
const LANDING_MS = 4000

/** A sliding copy's paper: its stock, drawn or as a background, and the shade at its spine. */
interface Paper { background: string; blend?: string; stock?: HTMLCanvasElement | null; shade: string }

/** The page beside this one, for a picture of it under a fold; `turn` goes there. */
export interface NrNeighbour { page?: ReactNode;
  /** The book's title pages lie over the reader, outside its page: pictures of the page folded (`here`) and of the one beside it, ready made. */
  here?: HTMLElement; picture?: HTMLElement;
  /** The chapter it is in. */ chapter: number; /** Its numeral at the foot. */ foot: string | null; turn: () => void }

interface SlideProps { chapter?: number; /** What else is printed on a page (its notes' marks), for its picture. */ print?: (wrap: HTMLElement, chapter: number | undefined, top: number) => HTMLElement[]; neighbour?: (direction: 1 | -1) => NrNeighbour | null; /** Turn from the page's outer margin; false: the page takes no turns now. */ onEdge?: (direction: 1 | -1 | 0) => boolean; turn: NrSlideTurn | null; holdChapter?: boolean; /** The way a held page leaves once its chapter is there; null: a jump. */ chapterTurn?: NrSlideTurn['direction'] | null }
interface HeldPage { hold: true; old: HTMLElement | null }
interface Snapshot { nonce: number; direction: NrSlideTurn['direction']; old: HTMLElement | null; fade: boolean }

/** A title page's picture (opening/frontFold.ts `frontPicture`) on a sheet that starts at `top` in the window. */
function placeFront(picture: HTMLElement, top: number): HTMLElement {
  const copy = picture.cloneNode(true) as HTMLElement, { left, top: y, width, height } = copy.dataset
  Object.assign(copy.style, { position: 'absolute', left: `${left}px`, top: `${Number(y) - top}px`, right: 'auto', bottom: 'auto', width: `${width}px`, height: `${height}px` })
  return copy
}

function motionMode(): 'slide' | 'fade' | 'none' {
  if (typeof document === 'undefined') return 'none'
  if (document.documentElement.dataset.eink === 'true') return 'none'
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'fade'
  return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' ? 'slide' : 'none'
}


/** Classes of the page wrap that start a motion of its own (production's first reveal) or hide it while the place resolves. */
const WRAP_STATE_CLASSES = ['is-first-reveal', 'is-resolving']

/** Lay a sheet's paper, and over it, under the words, the shade at its spine. */
function dressSheet(sheet: HTMLElement, paper: Paper) {
  if (paper.stock) sheet.append(paper.stock)
  else {
    sheet.style.background = paper.background
    if (paper.blend) sheet.style.backgroundBlendMode = paper.blend
  }
  if (!paper.shade) return
  const shade = document.createElement('div')
  shade.className = 'nr-slide-fold'
  shade.style.background = paper.shade
  sheet.append(shade)
}

/**
 * The page as it stands: a strip of paper the screen's width, with the painted passage copied where it lies.
 *
 * The copy stands in a shell of the page wrap itself (its classes and data attributes, none of its children), placed
 * where the wrap is, so every rule that reaches the page through the wrap (`.lab-page-wrap[data-nr-surface] >
 * .lab-passage …`, the phone's column and stage) sets the copy exactly as it sets the page. A copy laid straight into
 * the slide layer missed those rules: its stage took production's phone padding and its clip, so the text stood 2.4 px
 * lower than the page and the last line could be clipped off, and both showed as a jump and a missing last line at the
 * start and the end of every turn (owner, 10 Dec 2026, on a real iPhone).
 */
function copyPage(wrap: HTMLElement, paper: Paper, sheetTop: number, print: HTMLElement[] = []): HTMLElement | null {
  const passage = [...wrap.children].find(child => child.classList.contains('lab-passage')) as HTMLElement | undefined
  if (!passage) return null
  const wrapBox = wrap.getBoundingClientRect()
  const passageBox = passage.getBoundingClientRect()
  const page = document.createElement('div')
  page.className = 'nr-slide-page'
  dressSheet(page, paper)
  const shell = wrap.cloneNode(false) as HTMLElement
  shell.classList.remove(...WRAP_STATE_CLASSES)
  shell.removeAttribute('role')
  Object.assign(shell.style, {
    position: 'absolute', left: `${wrapBox.left}px`, top: `${wrapBox.top - sheetTop}px`, width: `${wrapBox.width}px`, height: `${wrapBox.height}px`,
    margin: '0', animation: 'none', transform: 'none', opacity: '1', visibility: 'visible',
    // The words keep to the page area, as the page's own do; the paper runs on past it.
    clipPath: 'inset(0 -100vw)',
  })
  const copy = passage.cloneNode(true) as HTMLElement
  Object.assign(copy.style, {
    position: 'absolute', left: `${passageBox.left - wrapBox.left}px`, top: `${passageBox.top - wrapBox.top}px`,
    width: `${passageBox.width}px`, height: `${passageBox.height}px`, margin: '0',
  })
  shell.append(copy)
  // Under the words, as on the page.
  page.append(...print.map(quiet), quiet(shell))
  return page
}

export class NrPageSlide extends Component<SlideProps> {
  private layer: HTMLDivElement | null = null
  /** React's own element; the layer is this one, or in the document one of its own (`lift`). */
  private anchor: HTMLDivElement | null = null
  private running: Animation[] = []
  /** The turn whose new page is still to be copied (componentDidUpdate's microtask). */
  private pending: number | null = null
  /** The old page held over a chapter on its way. */
  private held: HTMLElement | null = null
  private stopWarming: (() => void) | null = null

  /** The sheet of paper that moves: the room's box, the whole window. */
  private sheet(): { top: number; height: number } {
    const box = this.layer?.closest('.lab')?.querySelector(':scope > .nr-room')?.getBoundingClientRect()
    return box?.height ? { top: box.top, height: box.height } : { top: 0, height: window.innerHeight }
  }

  /** The bar's own paper steps aside while the sheets move under its words (core/styles.css). */
  private sliding(on: boolean) {
    this.layer?.closest('.lab')?.querySelector(':scope > .nr-header')?.toggleAttribute('data-nr-sliding', on)
  }

  state: { beside: { page: ReactNode; host: HTMLElement } | null } = { beside: null }

  componentDidMount() { if (this.layer) this.stopWarming = warmPaper(this.layer); this.listen(true) }

  /**
   * With the paper behind Safari's bars (realism/NrPaperBleed.tsx) the sheets run under the bars, and only the document
   * does: the layer then lies in the document, beside the reader's body, whose clip and whose fixed page end at the bars.
   */
  private lift() {
    const root = document.documentElement.hasAttribute('data-nr-bleed') ? this.anchor?.closest<HTMLElement>('.lab') : null
    const lifted = !!this.layer && this.layer !== this.anchor
    // Asked before every turn, not once: the paper may be laid after this mounts, and turning the phone takes it away.
    if (!!root === lifted || this.layer?.childElementCount) return
    if (lifted) this.layer?.remove()
    this.layer = this.anchor
    if (!root) return
    this.layer = document.createElement('div')
    this.layer.className = 'nr-slide-layer is-lifted'
    this.layer.setAttribute('aria-hidden', 'true')
    root.append(this.layer)
  }

  private wrap(): HTMLElement | null { return this.anchor?.parentElement ?? null }

  /** Lay the layer over the sheet: from the window's top, or the document's. */
  private spread(box: { top: number; height: number }) {
    const layer = this.layer
    if (!layer) return
    const from = layer === this.anchor ? 0 : layer.parentElement?.getBoundingClientRect().top ?? 0
    Object.assign(layer.style, { top: `${box.top - from}px`, height: `${box.height}px` })
  }

  /** A sheet's paper. The spine's shade is on it only while the page itself still shows it. */
  private paper(sheet: 0 | 1 | 2): Paper {
    const root = this.layer?.closest<HTMLElement>('.lab')
    const style = root ? getComputedStyle(root) : null
    const colour = style?.backgroundColor ?? ''
    const paper = colour && colour !== 'rgba(0, 0, 0, 0)' ? colour : 'var(--nr-paper)'
    // The page's faint fold on its spine side (rule 7.13; realism/styles.css), read now, as this page has it.
    // Declared on the room, not the root (realism/styles.css: the root's leaf flip would restyle the whole page).
    const room = this.room()
    const roomStyle = room ? getComputedStyle(room) : null
    const fold = sheet === 0 && !room?.hasAttribute('data-nr-calm') ? roomStyle?.getPropertyValue('--nr-phone-fold').trim() ?? '' : ''
    const shade = fold && !/^(none|initial)$/.test(fold) ? fold : ''
    // The page's paper stock (realism/styles.css --nr-phone-paper: the theme's tile multiplied over its lifted paper),
    // laid from the room's own origin so the grain does not shift when the copy gives way to the page.
    const grain = roomStyle?.getPropertyValue('--nr-phone-paper').trim() ? roomStyle.getPropertyValue('--nr-paper-grain').trim() : ''
    if (!grain || !roomStyle) return { background: paper, shade }
    const stock = room ? paperStock(room, sheet) : null
    const fibre = roomStyle.getPropertyValue('--nr-fibre').trim()
    return {
      background: fibre
        ? `${grain} 0 0 / 716px 716px, linear-gradient(#ffffff80, #ffffff80), ${grain} 0 0 / 716px 716px, ${paper}`
        : `${grain} 0 0 / 512px 512px, ${roomStyle.getPropertyValue('--nr-paper-lift').trim() || paper}`,
      blend: [roomStyle.getPropertyValue('--nr-stock-blend').trim() || 'multiply', 'normal'].join(', '), stock, shade,
    }
  }

  private room() { return this.layer?.closest('.lab')?.querySelector<HTMLElement>(':scope > .nr-room') ?? null }

  /** The spine's shade steps aside while pages move, and returns once they have stood still for a moment. */
  private calm() {
    window.clearTimeout(this.calmTimer)
    this.sliding(true)
    this.room()?.setAttribute('data-nr-calm', '')
  }

  private settleCalm() {
    window.clearTimeout(this.calmTimer)
    this.calmTimer = window.setTimeout(() => {
      this.room()?.removeAttribute('data-nr-calm')
      // The bar takes its own paper, shade and all, once the page's shade is back under it.
      this.calmTimer = window.setTimeout(() => this.sliding(false), SHADE_IN_MS)
    }, CALM_MS)
  }

  // ── Swipe to fold ──────────────────────────────────────────────────────────────────────────────────────────────────

  private press: { id: number; x: number; y: number; at: number; word: boolean; margin: boolean; /** On the bar or the page number: a swipe there folds, a tap is theirs. */ edge: boolean; link: boolean; /** On the book's title pages: a tap is theirs. */ front: boolean; claimed?: boolean; target: EventTarget | null; trail: TrailPoint[] } | null = null
  private fold: { parts: FoldParts; direction: 1 | -1; at: FoldAt; from: number; chapter: number; turn: () => void; landing?: 'moving' | 'waiting'; turned?: boolean; home: number | undefined } | null = null
  private landTimer = 0
  private calmTimer = 0
  private surface: HTMLElement | null = null

  private listen(on: boolean) {
    // The whole reader, not only the text: a thumb lands in the page's outer margin, and a swipe starts anywhere from
    // the top bar to the foot (Anders, 24 Dec 2026: "is it possible to swipe the full screen? top to bottom?").
    const surface = on ? this.anchor?.closest<HTMLElement>('.lab') ?? this.wrap() : this.surface
    this.surface = on ? surface : null
    if (!surface) return
    const set = (on ? surface.addEventListener : surface.removeEventListener).bind(surface) as typeof surface.addEventListener
    // Heard at the document: a greyed bar keeps its press from everything below (NrHeader).
    if (on) document.addEventListener('pointerdown', this.onDown, true)
    else document.removeEventListener('pointerdown', this.onDown, true)
    // Held on blank paper, the press became a note (marking/NrPaperNotes).
    if (on) document.addEventListener('nr-press-taken', this.onTaken)
    else document.removeEventListener('nr-press-taken', this.onTaken)
    set('pointermove', this.onMove, true)
    set('pointerup', this.onUp, true); set('pointercancel', this.onUp, true)
    set('touchstart', this.onTouchStart, { passive: false }); set('touchmove', this.onTouchMove, { passive: false })
  }

  /**
   * A swipe from the screen's edge is Safari's own way back or forward: it slides a picture of another page in, neither
   * the fold nor the slide (Anders, 24 Dec 2026: "I think we shud only have fold and then the tap"). Safari leaves a
   * touch alone only if its very start is claimed. The turn itself hears pointer events, which this does not touch;
   * buttons and links keep theirs, as they need the click.
   */
  private onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0], target = event.target instanceof Element ? event.target : null
    if (event.touches.length !== 1 || !event.cancelable || !target || touch.clientX > SAFARI_EDGE && touch.clientX < window.innerWidth - SAFARI_EDGE) return
    if (target.closest('button, a, input, textarea, select, [contenteditable="true"]') || document.documentElement.hasAttribute('data-nr-open') || !this.props.onEdge?.(0)) return
    if (target === this.surface || target.matches('.lab-body, .nr-room') || target.closest('.lab-page-wrap, .nr-header.is-phone, .nr-foot.is-phone, .nr-front.is-page')) {
      event.preventDefault()
      if (this.press) this.press.claimed = true
    }
  }

  private onTouchMove = (event: TouchEvent) => { if (this.press && this.fold && event.cancelable) event.preventDefault() }

  private onTaken = () => { if (!this.fold) this.press = null }

  private onDown = (event: PointerEvent) => {
    if (this.press) { if (event.pointerId !== this.press.id) this.letGo(false); return }
    if (event.pointerType === 'mouse' || !event.isPrimary || !this.props.neighbour || motionMode() !== 'slide') return
    const target = event.target instanceof Element ? event.target : null
    if (!target || !this.surface?.contains(target)) return
    const edge = !!target.closest('.nr-header.is-phone, .nr-foot.is-phone') && !document.documentElement.hasAttribute('data-nr-open')
    // The chapter end's links are the page's own words: a tap is theirs, a swipe that starts on one folds.
    const link = !edge && !!target.closest('.lab-passage .nr-end button')
    // So are the pills and links of the title pages; a list that opens of its own keeps its press.
    const front = !!target.closest('.nr-front.is-page') && !target.closest('select, input, textarea')
    const margin = edge || target === this.surface || target.matches('.lab-body, .lab-page-wrap, .nr-room')
    if (!front && (!margin && !target.closest('.lab-passage') || !edge && !link && target.closest('button, a, input, textarea, select') || margin && !this.props.onEdge?.(0))) return
    // A page still coming down is put down at once: the next one can be taken straight away.
    // Turned only now, under the finger, the text it touched is gone and the passage never hears this press: it is ours.
    // Kept by the turn, the same line takes the new page's words, and the passage does hear it: one tap turned twice.
    const pending = !!this.fold && !this.fold.turned
    if (!this.finishFold()) return
    const early = pending && !target.isConnected
    this.press = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, word: !early && !(event as NrPaperPress).nrPaper && !!target.closest('.lab-hearing-line'), margin: margin || early, edge, link: link || front && !!target.closest('button, a'), front, target, trail: [{ at: event.timeStamp, x: event.clientX }] }
  }

  private onMove = (event: PointerEvent) => {
    const press = this.press
    if (!press || event.pointerId !== press.id) return
    const dx = event.clientX - press.x, dy = event.clientY - press.y
    if (!this.fold) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= FOLD_START) {
        // A finger resting on a word is selecting (LabPassage's long press).
        if (press.word && event.timeStamp - press.at >= LAB_PAGE_LONG_PRESS_MS) this.press = null
        return
      }
      if (Math.abs(dx) <= Math.abs(dy) * 1.2 || (press.word && event.timeStamp - press.at >= LAB_PAGE_LONG_PRESS_MS) || !this.takeFold(dx < 0 ? 1 : -1, dx)) { if (!press.margin) this.press = null; return }
      // The press is the fold's now: the passage neither selects nor turns with it.
      press.target?.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: press.id, pointerType: event.pointerType }))
    }
    press.trail.push({ at: event.timeStamp, x: event.clientX })
    while (press.trail.length > 2 && event.timeStamp - press.trail[0].at > 90) press.trail.shift()
    const fold = this.fold
    if (!fold) return
    const { width, height } = fold.parts, travel = fold.direction > 0 ? Math.min(0, dx - fold.from) : Math.max(0, dx - fold.from)
    fold.at = foldUnder(fold.direction, press.x, press.y - this.sheet().top, travel, dy, width, height)
    drawFold(fold.parts, fold.at)
  }

  private onUp = (event: PointerEvent) => {
    const press = this.press
    if (!press || event.pointerId !== press.id || !event.isTrusted && event.type === 'pointercancel') return
    // Nothing else hears a press in the margin: a tap there, or a swipe with no page to fold, turns.
    if (press.margin && !this.fold && event.type === 'pointerup') {
      const dx = event.clientX - press.x, dy = event.clientY - press.y, still = Math.max(Math.abs(dx), Math.abs(dy)) <= 10
      const direction = still ? !press.edge && event.timeStamp - press.at <= 500 ? labTapPageDirection(press.x, 0, window.innerWidth) : null : labSwipePageDirection(dx, dy)
      this.press = null
      if (direction) this.props.onEdge?.(direction)
      return
    }
    // A touch claimed from Safari at the screen's edge has no click of its own.
    if (press.front && press.claimed && !this.fold && event.type === 'pointerup' && event.timeStamp - press.at <= 500
      && Math.max(Math.abs(event.clientX - press.x), Math.abs(event.clientY - press.y)) <= 10) {
      press.target?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: event.clientX, clientY: event.clientY }))
    }
    // A swipe that began on a button of the bar, or on a chapter end's link, is not a press of it.
    if ((press.edge || press.link) && this.fold && event.type === 'pointerup') {
      const swallow = (click: Event) => { click.preventDefault(); click.stopPropagation() }
      document.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => document.removeEventListener('click', swallow, true), 350)
    }
    const speed = handSpeed(press.trail, { at: event.timeStamp, x: event.clientX }, 90)
    this.letGo(!!this.fold && event.type === 'pointerup' && foldTurns(this.fold.direction, event.clientX - press.x, speed))
  }

  /** Take the page: picture this one and the one beside it, and lay the fold over the reader. */
  private takeFold(direction: 1 | -1, dx: number): boolean {
    this.lift()
    const layer = this.layer, wrap = this.wrap(), beside = this.props.neighbour?.(direction)
    if (!layer || !wrap || !beside) return false
    this.clear()
    const box = this.sheet(), width = layer.getBoundingClientRect().width || window.innerWidth
    // The page beside this one is rendered in a shell of the page wrap, pictured, and taken out again in this same task:
    // nothing that looks for the reader's page ever meets it.
    const host = wrap.cloneNode(false) as HTMLElement
    host.classList.remove(...WRAP_STATE_CLASSES)
    host.removeAttribute('data-testid'); host.removeAttribute('role'); host.removeAttribute('id')
    const at = wrap.getBoundingClientRect()
    Object.assign(host.style, { position: 'absolute', left: `${at.left}px`, top: `${at.top - box.top}px`, width: `${at.width}px`, height: `${at.height}px`, margin: '0', animation: 'none', visibility: 'hidden' })
    this.spread(box)
    layer.append(host)
    let other: HTMLElement | null = null
    if (beside.picture || !beside.page) {
      host.remove()
      other = beside.picture ? this.frontSheet(beside.picture, this.paper(1), box.top) : copyPage(wrap, this.paper(1), box.top, this.props.print?.(wrap, beside.chapter, box.top))
    } else try {
      flushSync(() => this.setState({ beside: { page: beside.page, host } }))
      other = copyPage(host, this.paper(1), box.top, this.props.print?.(host, beside.chapter, box.top))
    } finally {
      flushSync(() => this.setState({ beside: null }))
      host.remove()
    }
    const here = beside.here ? this.frontSheet(beside.here, this.paper(0), box.top) : copyPage(wrap, this.paper(0), box.top, this.props.print?.(wrap, this.props.chapter, box.top))
    if (!other || !here) { layer.replaceChildren(); return false }
    if (!beside.here) this.printEdges(here, null, box.top)
    if (!beside.picture) this.printEdges(other, beside, box.top)
    // The way back to the library stands in the corner of both.
    const leave = !beside.picture && beside.here?.querySelector('.nr-title-back')
    if (leave) other.append(quiet(leave.cloneNode(true) as HTMLElement))
    const front = direction > 0 ? here : other, under = direction > 0 ? other : here
    // The other side of the paper, with the print faintly through it.
    const back = document.createElement('div')
    back.className = 'nr-slide-page is-back'
    dressSheet(back, this.paper(2))
    const through = front.querySelector(':scope > :is(.lab-page-wrap, .nr-front)')?.cloneNode(true)
    if (through) back.append(through)
    const parts = buildFold(under, front, back, width, box.height)
    this.fold = { parts, direction, at: { edge: direction > 0 ? width : -width, y: 0, tilt: 0 }, from: Math.sign(dx) * FOLD_START, chapter: beside.chapter, home: this.props.chapter, turn: beside.turn }
    layer.append(parts.root)
    this.calm()
    for (const shade of layer.querySelectorAll('.nr-slide-fold')) shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHADE_OUT_MS, fill: 'both' })
    for (const edge of this.edges(true)) edge.setAttribute('data-nr-folding', '')
    // Under the pictures the chapter behind the title pages may show (opening/styles.css).
    layer.closest('.lab')?.toggleAttribute('data-nr-front-fold', !!beside.here)
    return true
  }

  /** The bar's words and the page number: printed on the sheet, they fold with it. */
  private edges(front = false): HTMLElement[] {
    const root = this.layer?.closest('.lab')
    return root ? [...root.querySelectorAll<HTMLElement>(`.nr-header.is-phone, .nr-foot.is-phone, .nr-title-back${front ? ', .nr-front.is-page' : ''}`)].filter(edge => !edge.closest('.nr-slide-layer')) : []
  }

  /** A picture of one of the title pages on its sheet of paper. */
  private frontSheet(picture: HTMLElement, paper: Paper, top: number): HTMLElement {
    const sheet = document.createElement('div')
    sheet.className = 'nr-slide-page'
    dressSheet(sheet, paper)
    sheet.append(quiet(placeFront(picture, top)))
    return sheet
  }

  private printEdges(sheet: HTMLElement, beside: NrNeighbour | null, top: number) {
    for (const edge of this.edges()) {
      const box = edge.getBoundingClientRect(), copy = edge.cloneNode(true) as HTMLElement
      copy.setAttribute('data-nr-sliding', '')
      Object.assign(copy.style, { position: 'absolute', left: `${box.left}px`, top: `${box.top - top}px`, right: 'auto', bottom: 'auto', width: `${box.width}px`, height: `${box.height}px`, margin: '0', transform: 'none' })
      if (beside) {
        if (edge.classList.contains('nr-foot')) copy.replaceChildren(...beside.foot === null ? [] : [Object.assign(document.createElement('button'), { className: 'nr-progress', textContent: beside.foot })])
        // Into another chapter the bar's chapter name changes as the page lands, as it does after a slide.
      }
      sheet.append(quiet(copy))
    }
  }

  private letGo(turning: boolean) {
    this.press = null
    const fold = this.fold
    if (!fold || fold.landing) return
    const { width } = fold.parts, end = (fold.direction > 0) === turning ? -width : width
    fold.landing = 'moving'; fold.turned = !turning
    // Put back, the page it lands on is the one it was.
    if (!turning && fold.home !== undefined) fold.chapter = fold.home
    const animations = settleFold(fold.parts, fold.at, end, turning)
    this.running = animations
    if (turning) {
      // The turn itself once the page is on its way: the reader's work then never holds up its first frame.
      const go = () => { if (this.fold === fold) this.goFold() }
      if (document.hidden) go()
      else { requestAnimationFrame(() => requestAnimationFrame(go)); window.setTimeout(go, 80) }
    }
    Promise.all(animations.map(animation => animation.finished)).then(() => { if (this.fold === fold) { fold.landing = 'waiting'; this.landFold() } }, () => {})
    this.landTimer = window.setTimeout(() => { if (this.fold === fold) this.clear() }, LANDING_MS)
  }

  private goFold() {
    const fold = this.fold
    if (!fold || fold.turned) return
    fold.turned = true
    fold.turn()
  }

  /** The picture gives way once the page itself stands under it. */
  private landFold() {
    const fold = this.fold
    if (!fold || fold.landing !== 'waiting' || !fold.turned) return
    if (!this.away()) this.clear()
  }

  /** Put a page still coming down in its place now. False: its chapter is still on its way. */
  private finishFold(): boolean {
    if (!this.fold) return true
    flushSync(() => this.goFold())
    if (this.away()) return false
    this.clear()
    return true
  }

  /** The page turned to is not the reader's yet. */
  private away(): boolean {
    return !!this.props.holdChapter || !!this.fold && this.props.chapter !== undefined && this.props.chapter !== this.fold.chapter
  }

  getSnapshotBeforeUpdate(previous: SlideProps): Snapshot | HeldPage | null {
    // Under a fold on its way down the reader's own page changes unseen.
    if (this.fold?.turned) return null
    if (this.props.holdChapter) {
      // Snapshot only the painted passage before React hides the incoming
      // unmeasured one. No chapter data or page map is copied into state.
      const wrap = this.wrap()
      if (previous.holdChapter || !wrap) return null
      this.clear()
      return { hold: true, old: copyPage(wrap, this.paper(0), this.sheet().top, this.props.print?.(wrap, previous.chapter, this.sheet().top)) }
    }
    // The chapter is laid out: the page held over it leaves as in any turn.
    if (previous.holdChapter && this.held) {
      const old = this.held, mode = motionMode(), direction = this.props.chapterTurn
      this.held = null
      if (direction && mode !== 'none') return { nonce: (this.props.turn?.nonce ?? 0) + .5, direction, old, fade: mode === 'fade' }
    }
    const turn = this.props.turn
    if (!turn || turn.nonce === previous.turn?.nonce) return null
    const wrap = this.wrap()
    if (!wrap) return null
    const mode = motionMode()
    if (mode === 'none') return null
    // A change while one runs: the first ends at once (its copies are not copied into the next).
    this.clear()
    return { nonce: turn.nonce, direction: turn.direction, old: copyPage(wrap, this.paper(0), this.sheet().top, this.props.print?.(wrap, previous.chapter, this.sheet().top)), fade: mode === 'fade' }
  }

  componentDidUpdate(previous: SlideProps, _state: unknown, snapshot: Snapshot | HeldPage | null) {
    if (this.fold) { this.landFold(); if (this.fold) return }
    if (previous.holdChapter && !this.props.holdChapter && !snapshot) this.clear()
    this.lift()
    const layer = this.layer
    const wrap = this.wrap()
    if (!snapshot || !snapshot.old || !layer || !wrap) return
    // The layer spans the window: fixed, so the page wrap's own clip does not cut it.
    const box = this.sheet()
    this.spread(box)
    this.calm()
    if ('hold' in snapshot) {
      layer.append(snapshot.old)
      this.held = snapshot.old
      return
    }
    if (snapshot.fade) {
      layer.append(snapshot.old)
      this.run([snapshot.old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'linear', fill: 'both' })])
      return
    }
    // The old page covers the page area at once. The new one is copied once this commit's own corrections are in: the
    // reader's after-paint check (LabApp, a parent's layout effect, which runs after this) may still move a last line
    // that does not clear the foot to the next page, in a synchronous render of the same task. A copy taken here
    // showed that line through the slide and the page lost it as the slide lifted (owner, 11 Dec 2026, on a real
    // iPhone: "the last lines appearing and disappearing"). A microtask runs after those renders and before the frame
    // is painted, so the slide starts on the same frame.
    if (snapshot.old.parentElement !== layer) layer.append(snapshot.old)
    this.pending = snapshot.nonce
    queueMicrotask(() => {
      if (this.pending !== snapshot.nonce || !snapshot.old?.isConnected) return
      this.pending = null
      const incoming = copyPage(wrap, this.paper(1), this.sheet().top, this.props.print?.(wrap, this.props.chapter, this.sheet().top))
      if (!incoming) { this.clear(); return }
      const forward = snapshot.direction === 'next'
      layer.append(incoming)
      const timing: KeyframeAnimationOptions = { duration: SLIDE_MS, easing: TURN_EASE, fill: 'both' }
      const shade = snapshot.old.querySelector(':scope > .nr-slide-fold')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHADE_OUT_MS, fill: 'both' })
      this.run([
        ...shade ? [shade] : [],
        snapshot.old.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${forward ? -100 : 100}%)` }], timing),
        incoming.animate([{ transform: `translateX(${forward ? 100 : -100}%)` }, { transform: 'translateX(0)' }], timing),
      ])
    })
  }

  componentWillUnmount() { const lifted = this.layer; this.stopWarming?.(); this.listen(false); this.press = null; this.goFold(); this.clear(); window.clearTimeout(this.calmTimer); this.room()?.removeAttribute('data-nr-calm'); this.sliding(false); if (lifted?.classList.contains('is-lifted')) lifted.remove() }

  private run(animations: Animation[]) {
    this.running = animations
    const last = animations[animations.length - 1]
    last.finished.then(() => { if (this.running === animations) this.clear() }, () => {})
  }

  private clear() {
    const running = this.running
    this.running = []
    this.pending = null
    this.held = null
    for (const animation of running) animation.cancel()
    window.clearTimeout(this.landTimer)
    if (this.fold) {
      for (const edge of this.edges(true)) edge.removeAttribute('data-nr-folding')
      this.layer?.closest('.lab')?.removeAttribute('data-nr-front-fold')
    }
    this.fold = null
    this.layer?.replaceChildren()
    this.settleCalm()
  }

  render() {
    const { beside } = this.state
    return <><div className="nr-slide-layer" ref={element => { this.anchor = element; if (element && !this.layer) this.layer = element }} data-motion="M-07" aria-hidden="true" />{beside && createPortal(beside.page, beside.host)}</>
  }
}
