import { Component } from 'react'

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
 *
 * A turn into another chapter is the same turn in two steps (owner, 10 Dec 2026: "when you turn the page to a new
 * chapter in 2 page spread it jumps instead of turning the page"). The next chapter's text arrives a moment after the
 * key press and is laid out over a few commits, so `hold` copies the old spread at the press and lays it over the book,
 * still, while the chapter loads and settles underneath; the `turn` that follows once it has settled turns those
 * copies rather than copying the page again. A hold no turn follows (the chapter failed, or its loading leaf is to
 * show) is lifted when `hold` goes back to null, and after HOLD_MS at the latest.
 */
export interface NrTurn { direction: 'next' | 'previous'; nonce: number }

const TURN_MS = 600
const FADE_MS = 200
const TURN_EASE = 'cubic-bezier(.45,0,.55,1)'
/** The longest a held spread waits for its chapter (the reader gives up waiting for the chapter to settle after 1200 ms). */
const HOLD_MS = 2000

type Side = 'left' | 'right'
interface Snapshot { nonce: number; direction: NrTurn['direction']; old: Record<Side, HTMLElement | null>; spread: HTMLElement | null; hold?: boolean }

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
  // A biblical book's half-title and a part's title stand on a page outside the passage (NrHalfTitle, NrPartTitle):
  // they turn with their page. They are laid out against the page wrap, which the inner box matches.
  for (const title of wrap.querySelectorAll<HTMLElement>(':scope > :is(.nr-half-title, .nr-part-title)')) {
    const box = title.getBoundingClientRect()
    const middle = box.left + box.width / 2
    if (box.width > 0 && middle >= pageBox.left && middle <= pageBox.right) inner.append(quiet(title.cloneNode(true) as HTMLElement))
  }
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

export class NrLeafTurn extends Component<{ turn: NrTurn | null; hold?: NrTurn | null }> {
  private layer: HTMLDivElement | null = null
  private running: Animation[] = []
  /** The old spread lying over the book while a chapter turn waits for its chapter (see the head of this file). */
  private held: Snapshot | null = null
  private heldTimer: number | null = null

  getSnapshotBeforeUpdate(previous: { turn: NrTurn | null; hold?: NrTurn | null }): Snapshot | null {
    const turn = this.props.turn
    const hold = this.props.hold ?? null
    const wrap = this.layer?.parentElement
    if (turn && turn.nonce !== previous.turn?.nonce) {
      const held = this.held
      if (!wrap) { this.clear(); return null }
      const mode = motionMode()
      if (mode === 'none') { this.clear(); return null }
      // The chapter turn's second step: the copies made at the key press are the old spread.
      this.clear()
      if (held && held.direction === turn.direction) return { ...held, nonce: turn.nonce, hold: false }
      // A turn while one runs: the first ends at once (its copies are not copied into the next).
      if (mode === 'fade') return { nonce: turn.nonce, direction: turn.direction, old: { left: null, right: null }, spread: copySpread(wrap) }
      return { nonce: turn.nonce, direction: turn.direction, old: { left: copyPage(wrap, 'left'), right: copyPage(wrap, 'right') }, spread: null }
    }
    if (hold && hold.nonce !== previous.hold?.nonce) {
      if (!wrap) return null
      const mode = motionMode()
      if (mode === 'none') return null
      this.clear()
      if (mode === 'fade') return { nonce: hold.nonce, direction: hold.direction, old: { left: null, right: null }, spread: copySpread(wrap), hold: true }
      return { nonce: hold.nonce, direction: hold.direction, old: { left: copyPage(wrap, 'left'), right: copyPage(wrap, 'right') }, spread: null, hold: true }
    }
    // The hold lifted with no turn after it: the arriving chapter shows as it stands.
    if (!hold && previous.hold && this.held) this.clear()
    return null
  }

  componentDidUpdate(_previous: unknown, _state: unknown, snapshot: Snapshot | null) {
    const layer = this.layer
    const wrap = layer?.parentElement
    if (!snapshot || !layer || !wrap) return
    if (snapshot.hold) {
      // The old spread lies over the book, still, until its turn comes.
      const parts = snapshot.spread ? [snapshot.spread] : [snapshot.old.left, snapshot.old.right].filter((part): part is HTMLElement => !!part)
      if (parts.length === 0) return
      layer.append(...parts)
      this.held = snapshot
      this.heldTimer = window.setTimeout(() => { if (this.held === snapshot) this.clear() }, HOLD_MS)
      return
    }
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
    if (this.heldTimer !== null) window.clearTimeout(this.heldTimer)
    this.heldTimer = null
    this.held = null
    this.layer?.replaceChildren()
  }

  render() {
    return <div className="nr-leaf-layer" ref={element => { this.layer = element }} data-motion="M-06" aria-hidden="true" />
  }
}
