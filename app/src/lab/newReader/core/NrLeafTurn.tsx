import { Component } from 'react'
import { curlVariant, runCurl } from './NrLeafCurl'

/**
 * The page turn on the spread (spec/MOTION.md M-06; DESIGN-RULES.md 5.7). One turn for every source: key, click,
 * swipe and narration all call production's goToPage, which sets the reader's page and `pageTurn` in one commit.
 *
 * The new spread is put in place underneath at once (production's own render). This layer, the last child of the page
 * wrap, holds copies of the old pages over it while they turn: getSnapshotBeforeUpdate copies the old spread before
 * React changes it, componentDidUpdate copies the new page that unfolds. Copies are inert and carry no test ids except
 * `nr-text` on their book text (build/COMPARE.md § 5: a copy of book text is book text).
 *
 * Forward, 600 ms: leaf A (the old right page) folds to the spine over 0–300 ms with its shade darkening; leaf B (the
 * new left page) unfolds from the spine over 300–600 ms, its shade lifting; the old left page is held under leaf B
 * until the end. Backward is the mirror image. Reduced motion: the old spread fades out over 200 ms. E-ink: no motion.
 * Every part is a Web Animation of the same length, so a still can be taken at any share of it (STATE-PAGE.md § 3).
 */
export interface NrTurn { direction: 'next' | 'previous'; nonce: number }

const TURN_MS = 600
const FADE_MS = 200
const TURN_EASE = 'cubic-bezier(.45,0,.55,1)'

type Side = 'left' | 'right'
interface Snapshot { nonce: number; direction: NrTurn['direction']; old: Record<Side, HTMLElement | null>; spread: HTMLElement | null }

function motionMode(): 'turn' | 'fade' | 'none' {
  if (typeof document === 'undefined') return 'none'
  if (document.documentElement.dataset.eink === 'true') return 'none'
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'fade'
  return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' ? 'turn' : 'none'
}

/** The painted passage of the page wrap (not a measuring copy). */
function visiblePassage(wrap: HTMLElement): HTMLElement | null {
  return [...wrap.children].find(child => child.classList.contains('lab-passage')) as HTMLElement | undefined ?? null
}

/** A copy made safe to lie in the page for 600 ms: no ids, no test ids, nothing focusable. */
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

/**
 * One page of the spread as it stands, cut to its own leaf: the book furniture and the passage copied whole and
 * clipped to the page's box, so the copy is laid out by the same rules as the page it copies.
 */
function copyPage(wrap: HTMLElement, side: Side): HTMLElement | null {
  const book = wrap.querySelector<HTMLElement>(':scope > .nr-book')
  const page = book?.querySelector<HTMLElement>(`.nr-page.is-${side}`)
  const passage = visiblePassage(wrap)
  if (!book || !page || !passage) return null
  const wrapBox = wrap.getBoundingClientRect()
  const pageBox = page.getBoundingClientRect()
  const passageBox = passage.getBoundingClientRect()
  const leaf = document.createElement('div')
  leaf.className = `nr-leaf is-${side}`
  Object.assign(leaf.style, {
    left: `${pageBox.left - wrapBox.left}px`, top: `${pageBox.top - wrapBox.top}px`,
    width: `${pageBox.width}px`, height: `${pageBox.height}px`,
  })
  const inner = document.createElement('div')
  inner.className = 'nr-leaf-inner'
  Object.assign(inner.style, {
    left: `${wrapBox.left - pageBox.left}px`, top: `${wrapBox.top - pageBox.top}px`,
    width: `${wrapBox.width}px`, height: `${wrapBox.height}px`,
  })
  const pageCopy = quiet(page.cloneNode(true) as HTMLElement)
  // Only this page's column is copied in full (a turn copies three pages and must stay well inside a frame, V4); the
  // passage, its columns box and the other column are copied empty, so the grid lays the column where it stands.
  const passageCopy = quiet(passage.cloneNode(false) as HTMLElement)
  const computed = getComputedStyle(passage)
  Object.assign(passageCopy.style, {
    position: 'absolute', left: `${passageBox.left - wrapBox.left}px`, top: `${passageBox.top - wrapBox.top}px`,
    width: `${passageBox.width}px`, height: `${passageBox.height}px`, padding: computed.padding, boxSizing: computed.boxSizing,
    margin: '0', zIndex: '1',
  })
  const columnsBox = [...passage.children].find(child => child.classList.contains('lab-book-columns')) as HTMLElement | undefined
  if (columnsBox) {
    const columnsCopy = quiet(columnsBox.cloneNode(false) as HTMLElement)
    for (const column of [...columnsBox.children] as HTMLElement[]) {
      const box = column.getBoundingClientRect()
      const middle = box.left + box.width / 2
      const onThisPage = box.width > 0 && middle >= pageBox.left && middle <= pageBox.right
      const copy = quiet(column.cloneNode(onThisPage) as HTMLElement)
      // The copy's text on this page is book text (COMPARE.md § 5).
      if (onThisPage && column.matches('[data-testid="nr-text"]')) {
        copy.setAttribute('data-testid', 'nr-text')
        copy.setAttribute('data-compare', 'flow')
      }
      columnsCopy.append(copy)
    }
    passageCopy.append(columnsCopy)
  }
  inner.append(pageCopy, passageCopy)
  const shade = document.createElement('div')
  shade.className = 'nr-leaf-shade'
  leaf.append(inner, shade)
  return leaf
}

/** The whole old spread, for the reduced-motion fade. */
function copySpread(wrap: HTMLElement): HTMLElement | null {
  const left = copyPage(wrap, 'left')
  const right = copyPage(wrap, 'right')
  if (!left || !right) return null
  const spread = document.createElement('div')
  spread.className = 'nr-leaf-spread'
  spread.append(left, right)
  return spread
}

export class NrLeafTurn extends Component<{ turn: NrTurn | null }> {
  private layer: HTMLDivElement | null = null
  private running: Animation[] = []

  getSnapshotBeforeUpdate(previous: { turn: NrTurn | null }): Snapshot | null {
    const turn = this.props.turn
    if (!turn || turn.nonce === previous.turn?.nonce) return null
    const wrap = this.layer?.parentElement
    if (!wrap) return null
    const mode = motionMode()
    if (mode === 'none') return null
    // A turn while one runs: the first ends at once (its copies are not copied into the next).
    this.clear()
    if (mode === 'fade') return { nonce: turn.nonce, direction: turn.direction, old: { left: null, right: null }, spread: copySpread(wrap) }
    return { nonce: turn.nonce, direction: turn.direction, old: { left: copyPage(wrap, 'left'), right: copyPage(wrap, 'right') }, spread: null }
  }

  componentDidUpdate(_previous: unknown, _state: unknown, snapshot: Snapshot | null) {
    const layer = this.layer
    const wrap = layer?.parentElement
    if (!snapshot || !layer || !wrap) return
    if (snapshot.spread) {
      layer.append(snapshot.spread)
      this.run([snapshot.spread.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'linear', fill: 'both' })])
      return
    }
    const forward = snapshot.direction === 'next'
    // Forward: the old right page folds (A), the new left page unfolds (B), the old left page is held. Backward: mirrored.
    const foldSide: Side = forward ? 'right' : 'left'
    const heldSide: Side = forward ? 'left' : 'right'
    const folding = snapshot.old[foldSide]
    const held = snapshot.old[heldSide]
    const unfolding = copyPage(wrap, heldSide)
    if (!folding || !held || !unfolding) return
    // PROTOTYPE: the build's main-thread cost, for the variants' measurements (User Timing, read by the probe).
    performance.mark('nr-turn-build-start')
    const variant = curlVariant()
    if (variant) {
      this.run(runCurl(layer, variant, { folding, held, unfolding, forward }))
      performance.measure('nr-turn-build', 'nr-turn-build-start')
      return
    }
    held.classList.add('is-held')
    folding.style.transformOrigin = forward ? '0 50%' : '100% 50%'
    unfolding.style.transformOrigin = forward ? '100% 50%' : '0 50%'
    const foldShade = folding.querySelector<HTMLElement>('.nr-leaf-shade')!
    const unfoldShade = unfolding.querySelector<HTMLElement>('.nr-leaf-shade')!
    foldShade.style.background = `linear-gradient(${forward ? 90 : 270}deg, rgba(0,0,0,.35), rgba(0,0,0,.12))`
    unfoldShade.style.background = `linear-gradient(${forward ? 270 : 90}deg, rgba(0,0,0,.35), rgba(0,0,0,.10))`
    // Leaf B before leaf A: while one turns the other has no width, so neither covers the other, and the leaves'
    // text keeps the frame's order (the held page, then leaf B: F023's fourth text region).
    layer.append(held, unfolding, folding)
    const timing: KeyframeAnimationOptions = { duration: TURN_MS, fill: 'both' }
    this.run([
      folding.animate([
        { transform: 'scaleX(1)', offset: 0, easing: TURN_EASE }, { transform: 'scaleX(0)', offset: 0.5 }, { transform: 'scaleX(0)', offset: 1 },
      ], timing),
      foldShade.animate([{ opacity: 0, offset: 0, easing: TURN_EASE }, { opacity: 1, offset: 0.5 }, { opacity: 1, offset: 1 }], timing),
      unfolding.animate([
        { transform: 'scaleX(0)', offset: 0 }, { transform: 'scaleX(0)', offset: 0.5, easing: TURN_EASE }, { transform: 'scaleX(1)', offset: 1 },
      ], timing),
      unfoldShade.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.5, easing: TURN_EASE }, { opacity: 0, offset: 1 }], timing),
      // The held page stays for the whole turn: an animation of the same length keeps it a part of the motion.
      held.animate([{ opacity: 1 }, { opacity: 1 }], timing),
    ])
    performance.measure('nr-turn-build', 'nr-turn-build-start')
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
    if (this.layer) { this.layer.style.perspective = ''; this.layer.style.perspectiveOrigin = ''; this.layer.style.contain = '' }
  }

  render() {
    return <div className="nr-leaf-layer" ref={element => { this.layer = element }} data-motion="M-06" aria-hidden="true" />
  }
}
