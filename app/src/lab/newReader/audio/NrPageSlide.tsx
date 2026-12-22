import { quietPageCopy as quiet } from '../core/quietPageCopy'
import { Component } from 'react'

/**
 * The page change on the phone and the one-pane layouts (spec/MOTION.md M-07). One slide for every source: key, tap,
 * swipe and narration all call production's goToPage, which sets the reader's page and `pageTurn` in one commit.
 *
 * The new page is put in place underneath at once (production's own render). This layer, the last child of the page
 * wrap, lays two copies over the page area, the full width of the screen between the top bar and the foot: the old
 * page, copied before React changes it (getSnapshotBeforeUpdate), and the new one, copied after (componentDidUpdate).
 * Next: the old page goes from translateX(0) to translateX(-100%) while the new one comes from translateX(100%) to 0;
 * previous is the mirror image. 320 ms, easing `turn`. The top bar and the foot stay still. Reduced motion: the old
 * page fades out over the new one, 200 ms linear. E-ink: no motion. Copies are inert and carry no test ids.
 * Every part is a Web Animation of the same length, so a still can be taken at any share of it (STATE-PAGE.md § 3).
 */
export interface NrSlideTurn { direction: 'next' | 'previous'; nonce: number }

const SLIDE_MS = 320
const FADE_MS = 200
const TURN_EASE = 'cubic-bezier(.45,0,.55,1)'

/** How many comma-separated layers a background value has (commas inside brackets do not count). */
function topLevelParts(value: string): number {
  let depth = 0, parts = 1
  for (const ch of value) { if (ch === '(') depth++; else if (ch === ')') depth--; else if (ch === ',' && depth === 0) parts++ }
  return parts
}

/** A sliding copy's paper: its background and, with the paper stock, how its layers blend. */
interface Paper { background: string; blend?: string }

interface SlideProps { turn: NrSlideTurn | null; holdChapter?: boolean }
interface HeldPage { hold: true; old: HTMLElement | null }
interface Snapshot { nonce: number; direction: NrSlideTurn['direction']; old: HTMLElement | null; fade: boolean }

function motionMode(): 'slide' | 'fade' | 'none' {
  if (typeof document === 'undefined') return 'none'
  if (document.documentElement.dataset.eink === 'true') return 'none'
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'fade'
  return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' ? 'slide' : 'none'
}


/** Classes of the page wrap that start a motion of its own (production's first reveal) or hide it while the place resolves. */
const WRAP_STATE_CLASSES = ['is-first-reveal', 'is-resolving']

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
function copyPage(wrap: HTMLElement, paper: Paper): HTMLElement | null {
  const passage = [...wrap.children].find(child => child.classList.contains('lab-passage')) as HTMLElement | undefined
  if (!passage) return null
  const wrapBox = wrap.getBoundingClientRect()
  const passageBox = passage.getBoundingClientRect()
  const page = document.createElement('div')
  page.className = 'nr-slide-page'
  page.style.background = paper.background
  if (paper.blend) page.style.backgroundBlendMode = paper.blend
  const shell = wrap.cloneNode(false) as HTMLElement
  shell.classList.remove(...WRAP_STATE_CLASSES)
  shell.removeAttribute('role')
  Object.assign(shell.style, {
    position: 'absolute', left: `${wrapBox.left}px`, top: '0px', width: `${wrapBox.width}px`, height: `${wrapBox.height}px`,
    margin: '0', animation: 'none', transform: 'none', opacity: '1', visibility: 'visible',
  })
  const copy = passage.cloneNode(true) as HTMLElement
  Object.assign(copy.style, {
    position: 'absolute', left: `${passageBox.left - wrapBox.left}px`, top: `${passageBox.top - wrapBox.top}px`,
    width: `${passageBox.width}px`, height: `${passageBox.height}px`, margin: '0',
  })
  shell.append(copy)
  page.append(quiet(shell))
  return page
}

export class NrPageSlide extends Component<SlideProps> {
  private layer: HTMLDivElement | null = null
  private running: Animation[] = []
  /** The turn whose new page is still to be copied (componentDidUpdate's microtask). */
  private pending: number | null = null

  private paper(): Paper {
    const root = this.layer?.closest<HTMLElement>('.lab')
    const style = root ? getComputedStyle(root) : null
    const colour = style?.backgroundColor ?? ''
    const paper = colour && colour !== 'rgba(0, 0, 0, 0)' ? colour : 'var(--nr-paper)'
    // The page's faint fold on its spine side (rule 7.13; realism/styles.css), read now, as this page has it: the old
    // page's before the turn, the new page's after it. A copy without it showed the fold vanish and come back.
    // Declared on the room, not the root (realism/styles.css: the root's leaf flip would restyle the whole page).
    const room = root?.querySelector<HTMLElement>(':scope > .nr-room')
    const roomStyle = room ? getComputedStyle(room) : null
    const fold = roomStyle?.getPropertyValue('--nr-phone-fold').trim() ?? ''
    const folds = fold && !/^(none|initial)$/.test(fold) ? fold : ''
    // The page's paper stock (realism/styles.css --nr-phone-paper: the theme's tile multiplied over its lifted paper),
    // laid from the room's own origin so the grain does not shift when the copy gives way to the page.
    const grain = roomStyle?.getPropertyValue('--nr-phone-paper').trim() ? roomStyle.getPropertyValue('--nr-paper-grain').trim() : ''
    if (grain && roomStyle) {
      const top = this.layer?.getBoundingClientRect().top ?? 0
      const fibre = roomStyle.getPropertyValue('--nr-fibre').trim()
      const stock = fibre
        ? `${grain} 0px ${-top}px / 716px 716px, linear-gradient(#ffffff80, #ffffff80), ${grain} 0px ${-top}px / 716px 716px, ${paper}`
        : `${grain} 0px ${-top}px / 512px 512px, ${roomStyle.getPropertyValue('--nr-paper-lift').trim() || paper}`
      const layers = folds ? topLevelParts(folds) : 0
      return { background: folds ? `${folds}, ${stock}` : stock, blend: [...Array(layers).fill('normal'), roomStyle.getPropertyValue('--nr-stock-blend').trim() || 'multiply', 'normal'].join(', ') }
    }
    return { background: folds ? `${folds}, ${paper}` : paper }
  }

  getSnapshotBeforeUpdate(previous: SlideProps): Snapshot | HeldPage | null {
    if (this.props.holdChapter) {
      // Snapshot only the painted passage before React hides the incoming
      // unmeasured one. No chapter data or page map is copied into state.
      const wrap = this.layer?.parentElement
      if (previous.holdChapter || !wrap) return null
      this.clear()
      return { hold: true, old: copyPage(wrap, this.paper()) }
    }
    const turn = this.props.turn
    if (!turn || turn.nonce === previous.turn?.nonce) return null
    const wrap = this.layer?.parentElement
    if (!wrap) return null
    const mode = motionMode()
    if (mode === 'none') return null
    // A change while one runs: the first ends at once (its copies are not copied into the next).
    this.clear()
    return { nonce: turn.nonce, direction: turn.direction, old: copyPage(wrap, this.paper()), fade: mode === 'fade' }
  }

  componentDidUpdate(previous: SlideProps, _state: unknown, snapshot: Snapshot | HeldPage | null) {
    if (previous.holdChapter && !this.props.holdChapter) this.clear()
    const layer = this.layer
    const wrap = layer?.parentElement
    if (!snapshot || !snapshot.old || !layer || !wrap) return
    // The layer spans the screen's width over the page area: fixed, so the page wrap's own clip does not cut it.
    const box = wrap.getBoundingClientRect()
    Object.assign(layer.style, { top: `${box.top}px`, height: `${box.height}px` })
    if ('hold' in snapshot) {
      layer.append(snapshot.old)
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
    layer.append(snapshot.old)
    this.pending = snapshot.nonce
    queueMicrotask(() => {
      if (this.pending !== snapshot.nonce || !snapshot.old?.isConnected) return
      this.pending = null
      const incoming = copyPage(wrap, this.paper())
      if (!incoming) { this.clear(); return }
      const forward = snapshot.direction === 'next'
      layer.append(incoming)
      const timing: KeyframeAnimationOptions = { duration: SLIDE_MS, easing: TURN_EASE, fill: 'both' }
      this.run([
        snapshot.old.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${forward ? -100 : 100}%)` }], timing),
        incoming.animate([{ transform: `translateX(${forward ? 100 : -100}%)` }, { transform: 'translateX(0)' }], timing),
      ])
    })
  }

  componentWillUnmount() { this.clear() }

  private run(animations: Animation[]) {
    this.running = animations
    const last = animations[animations.length - 1]
    last.finished.then(() => { if (this.running === animations) this.clear() }, () => {})
  }

  private clear() {
    const running = this.running
    this.running = []
    this.pending = null
    for (const animation of running) animation.cancel()
    this.layer?.replaceChildren()
  }

  render() {
    return <div className="nr-slide-layer" ref={element => { this.layer = element }} data-motion="M-07" aria-hidden="true" />
  }
}
