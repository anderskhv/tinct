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

interface Snapshot { nonce: number; direction: NrSlideTurn['direction']; old: HTMLElement | null; fade: boolean }

function motionMode(): 'slide' | 'fade' | 'none' {
  if (typeof document === 'undefined') return 'none'
  if (document.documentElement.dataset.eink === 'true') return 'none'
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'fade'
  return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' ? 'slide' : 'none'
}

/** A copy made safe to lie over the page for 320 ms: no ids, no test ids, nothing focusable. */
function quiet(copy: HTMLElement): HTMLElement {
  for (const element of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) {
    element.removeAttribute('id')
    element.removeAttribute('data-testid')
    element.removeAttribute('tabindex')
    if (element.tagName === 'BUTTON' || element.tagName === 'A') element.setAttribute('tabindex', '-1')
  }
  copy.setAttribute('aria-hidden', 'true')
  copy.setAttribute('inert', '')
  return copy
}

/** The page as it stands: a strip of paper the screen's width, with the painted passage copied where it lies. */
function copyPage(wrap: HTMLElement, paper: string): HTMLElement | null {
  const passage = [...wrap.children].find(child => child.classList.contains('lab-passage')) as HTMLElement | undefined
  if (!passage) return null
  const wrapBox = wrap.getBoundingClientRect()
  const passageBox = passage.getBoundingClientRect()
  const page = document.createElement('div')
  page.className = 'nr-slide-page'
  page.style.background = paper
  const copy = quiet(passage.cloneNode(true) as HTMLElement)
  Object.assign(copy.style, {
    position: 'absolute', left: `${passageBox.left}px`, top: `${passageBox.top - wrapBox.top}px`,
    width: `${passageBox.width}px`, height: `${passageBox.height}px`, margin: '0',
  })
  page.append(copy)
  return page
}

export class NrPageSlide extends Component<{ turn: NrSlideTurn | null }> {
  private layer: HTMLDivElement | null = null
  private running: Animation[] = []

  private paper(): string {
    const root = this.layer?.closest<HTMLElement>('.lab')
    const colour = root ? getComputedStyle(root).backgroundColor : ''
    return colour && colour !== 'rgba(0, 0, 0, 0)' ? colour : 'var(--nr-paper)'
  }

  getSnapshotBeforeUpdate(previous: { turn: NrSlideTurn | null }): Snapshot | null {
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

  componentDidUpdate(_previous: unknown, _state: unknown, snapshot: Snapshot | null) {
    const layer = this.layer
    const wrap = layer?.parentElement
    if (!snapshot || !snapshot.old || !layer || !wrap) return
    // The layer spans the screen's width over the page area: fixed, so the page wrap's own clip does not cut it.
    const box = wrap.getBoundingClientRect()
    Object.assign(layer.style, { top: `${box.top}px`, height: `${box.height}px` })
    if (snapshot.fade) {
      layer.append(snapshot.old)
      this.run([snapshot.old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'linear', fill: 'both' })])
      return
    }
    const incoming = copyPage(wrap, this.paper())
    if (!incoming) return
    const forward = snapshot.direction === 'next'
    layer.append(snapshot.old, incoming)
    const timing: KeyframeAnimationOptions = { duration: SLIDE_MS, easing: TURN_EASE, fill: 'both' }
    this.run([
      snapshot.old.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${forward ? -100 : 100}%)` }], timing),
      incoming.animate([{ transform: `translateX(${forward ? 100 : -100}%)` }, { transform: 'translateX(0)' }], timing),
    ])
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
    for (const animation of running) animation.cancel()
    this.layer?.replaceChildren()
  }

  render() {
    return <div className="nr-slide-layer" ref={element => { this.layer = element }} data-motion="M-07" aria-hidden="true" />
  }
}
