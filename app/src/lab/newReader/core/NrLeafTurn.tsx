import { quietPageCopy as quiet } from './quietPageCopy'
import { Component, startTransition, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { copyPrint, prepareLeafPrint, pulledPrint } from '../realism/copyPrint'
import type { NrThrough } from '../realism/showThrough'
import { bindingAtRest, leafClip, mountCurl, type CurlParts } from './NrLeafCurl'
import { NrBookPages, type NrLeaf } from './NrSpreadBook'
import type { Direction, LiftedLeaf, PullPort } from './leafPull'
import type { SoftLeaf } from './softLeaf'

/**
 * The page turn on the spread (spec/MOTION.md M-06; DESIGN-RULES.md 5.7). One turn for every source: key, click,
 * swipe and narration all call production's goToPage, which sets the reader's page and `pageTurn` in one commit.
 *
 * The new spread is put in place underneath at once (production's own render). This layer, the last child of the page
 * wrap, holds copies of the old pages over it while they turn: getSnapshotBeforeUpdate copies the old spread before
 * React changes it, componentDidUpdate copies the new page that comes down. Copies are inert and carry no test ids
 * except `nr-text` on their book text (build/COMPARE.md § 5: a copy of book text is book text).
 *
 * On a desktop the leaf is the soft one (softLeaf.ts, 560 ms, 26 Dec 2026). On a touch tablet, and until that file is
 * in, it is NrLeafCurl's. Forward, 620 ms: one leaf, the old right page on its front and the new left page on its back, turns over the spine
 * with a gentle curl in its paper margins, lifting slowly and settling (NrLeafCurl; owner ruling 10 Dec 2026). The old
 * left page is held under it until the end. Backward is the mirror image. Reduced motion: the old spread fades out
 * over 200 ms. E-ink: no motion. Every part is a Web Animation of the same length, so a still can be taken at any
 * share of it (STATE-PAGE.md § 3).
 *
 * A turn into another chapter is the same turn in two steps (owner, 10 Dec 2026: "when you turn the page to a new
 * chapter in 2 page spread it jumps instead of turning the page"). The next chapter's text arrives a moment after the
 * key press and is laid out over a few commits, so `hold` copies the old spread at the press and lays it over the book,
 * still, while the chapter loads and settles underneath; the `turn` that follows once it has settled turns those
 * copies rather than copying the page again. A hold no turn follows (the chapter failed, or its loading leaf is to
 * show) is lifted when `hold` goes back to null, and after HOLD_MS at the latest.
 *
 * A page can also be pulled over by hand (leafPull.ts; Anders, 27 Dec 2026). The spread beside this one is then rendered
 * for a picture only, from the pages the reader has already laid out (`beside`, spreadBeside.ts), and the soft leaf is
 * mounted between copies and held at the hand's place. Nothing of the reader moves until the leaf has come down: then
 * `turn` is called once, and the leaf lies over the reader until the page it turned to stands under it (`Pulled`).
 */
export interface NrTurn { direction: 'next' | 'previous'; nonce: number }

const FADE_MS = 200
/** Longer than this to draw the soft leaf where it lies, ms, and the simpler leaf turns instead: the next few frames cost as
 *  much again. A Mac takes 50 to 140; GitHub's machines without a graphics card 97 to 378 (27 Dec 2026). */
const SLOW = 160
/** While the frames come slower than this, ms, the turn moves only so far in each, for its first 8 at most. */
const STEP = 40
/** The desktop's own leaf (softLeaf.ts), once it is in and where it turns; else NrLeafCurl's. */
const softLeaf = (layer: HTMLElement | null) => { const soft = (window as { nrSoftLeaf?: SoftLeaf }).nrSoftLeaf; return soft && layer && soft.wanted(layer) ? soft : null }
/** The longest a held spread waits for its chapter (the reader gives up waiting for the chapter to settle after 1200 ms). */
const HOLD_MS = 2000

/** Safari draws the old pages once more before it draws the leaf cut from them, and the turn began later: there it is one task. */
const WHOLE_AT_ONCE = typeof navigator !== 'undefined' && !!navigator.vendor?.startsWith('Apple')

/** The spread beside this one, for a picture of it under a page being pulled. */
export interface NrBeside {
  /** Its text, as the reader would paint it, but deaf. */
  page: ReactNode
  /** A title standing on one of its pages, outside the text. */
  title: ReactNode
  left: NrLeaf
  right: NrLeaf
  frontispiece?: string
  /** Its first page stands alone on the right. */
  alone: boolean
  through: NrThrough
  /** Its note and AI marks, for the page as it stands in `host`. */
  marks: (host: HTMLElement) => ReactNode
  turn: () => void
}
export interface NrPull { free: (direction: Direction) => boolean; beside: (direction: Direction) => NrBeside | 'wait' | null; turn: (direction: Direction) => void
  /** The title page of Book mode's opening, when it is the page that lies there; `off` puts it back. */
  title: (off: () => void) => { turn: () => void } | 'wait' | null
  /** Counts every move the reader asks for, also one whose chapter has not come yet. */
  asked: () => number
  /** Set here, called by the reader before a key turns the page: a page falling into its turn lands first. */
  land: { current: () => void } }

/**
 * A page pulled by hand, from the press that lifts it to the page it leaves standing.
 *   held       it follows the hand, every track paused
 *   returning  let go too soon: it plays back to where it lay
 *   falling    let go past the turn: it plays on
 *   landing    down, and the turn asked for: it covers the reader until the new spread has come
 *   landed     the new spread stands under it, and takes its last measure
 */
type Pulled = { at: 'held' | 'returning' | 'falling'; turn: () => void; moves: number } | { at: 'landing'; asked: number | null } | { at: 'landed' }

type Aloft = Extract<Pulled, { turn: () => void }>

/** Let go, the leaf plays on a little faster than a turn; back, at least at this speed and never longer than BACK_MS. */
const ON_SPEED = 1.08, BACK_SPEED = .84, BACK_MS = 260
/** How long the leaf lies over the page it turned to: the page's strokes and note marks are placed over its first frames. */
const LANDED_MS = 150

type Side = 'left' | 'right'
interface Snapshot { nonce: number; direction: NrTurn['direction']; old: Record<Side, HTMLElement | null>; spread: HTMLElement | null; hold?: boolean }

function motionMode(): 'turn' | 'fade' | 'none' {
  if (typeof document === 'undefined') return 'none'
  if (document.documentElement.dataset.eink === 'true') return 'none'
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'fade'
  return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' ? 'turn' : 'none'
}

/** Whether a page can be pulled over by hand here: not with reduced motion, nor on e-ink. */
export const pullsPages = () => motionMode() === 'turn'

/**
 * Where the copies are laid out from: the page wrap's corner, on whole pixels of the window. In a window some 940 to 1070
 * px wide the wrap itself stands on half a pixel. A copy that moves is a picture of its own, set on the screen by its
 * corner: from there its words were drawn half a pixel aside, and jumped as each turn began and ended.
 */
function onPixels(wrap: HTMLElement) {
  const box = wrap.getBoundingClientRect()
  return { left: Math.floor(box.left), top: Math.floor(box.top), x: box.left - Math.floor(box.left), y: box.top - Math.floor(box.top) }
}

/** One page of the live spread: its text and its box. */
function arrived(wrap: HTMLElement, side: Side) {
  const spine = wrap.getBoundingClientRect(), middle = spine.left + spine.width / 2
  const column = [...visiblePassage(wrap)?.querySelectorAll<HTMLElement>('[data-testid="nr-text"]') ?? []].find(el => {
    const box = el.getBoundingClientRect()
    return box.width > 0 && (box.left + box.width / 2 < middle) === (side === 'left')
  })
  return { column, page: wrap.querySelector(`:scope > .nr-book .nr-page.is-${side}`)?.getBoundingClientRect() }
}

/** The painted passage of the page wrap (not a measuring copy). */
function visiblePassage(wrap: HTMLElement): HTMLElement | null {
  return [...wrap.children].find(child => child.classList.contains('lab-passage')) as HTMLElement | undefined ?? null
}


/**
 * The note and AI marks standing on one page, as inert copies laid out against the page wrap. They are drawn over the
 * book, outside its pages (marking/NrMarginNumbers), so without copies they hung still while their page turned under
 * them (Anders, 23 Dec 2026: "the notes doesnt stay on the page when it flips").
 */
function copyMarks(wrap: HTMLElement, side: Side, among: ParentNode = document): HTMLElement[] {
  const wrapBox = wrap.getBoundingClientRect()
  const page = wrap.querySelector<HTMLElement>(`:scope > .nr-book .nr-page.is-${side}`)?.getBoundingClientRect()
  if (!page) return []
  const marks: HTMLElement[] = []
  for (const mark of among.querySelectorAll<HTMLElement>('.nr-margin-numbers > .nr-margin-number')) {
    const box = mark.getBoundingClientRect(), middle = box.left + box.width / 2
    if (!box.width || middle < page.left || middle > page.right) continue
    const copy = quiet(mark.cloneNode(true) as HTMLElement)
    // A copy is a picture: nothing that looks for a mark by its note may find it.
    for (const name of ['kind', 'anchor', 'part', 'compare', 'audit', 'number', 'paperPoint']) delete copy.dataset[name]
    Object.assign(copy.style, { position: 'absolute', left: `${box.left - wrapBox.left}px`, top: `${box.top - wrapBox.top}px`, transform: 'none', pointerEvents: 'none', zIndex: '2' })
    marks.push(copy)
  }
  return marks
}

/**
 * One page of the spread as it stands, cut to its own leaf: the book furniture and the passage copied whole and
 * clipped to the page's box, so the copy is laid out by the same rules as the page it copies.
 */
function copyPage(wrap: HTMLElement, side: Side, arriving = false, pulled?: { soft: SoftLeaf; marks: ParentNode }): HTMLElement | null {
  const book = wrap.querySelector<HTMLElement>(':scope > .nr-book')
  const page = book?.querySelector<HTMLElement>(`.nr-page.is-${side}`)
  const passage = visiblePassage(wrap)
  if (!book || !page || !passage) return null
  const wrapBox = wrap.getBoundingClientRect(), from = onPixels(wrap)
  const pageBox = page.getBoundingClientRect()
  const passageBox = passage.getBoundingClientRect()
  const leaf = document.createElement('div')
  leaf.className = `nr-leaf is-${side}`
  Object.assign(leaf.style, {
    left: `${pageBox.left - from.left}px`, top: `${pageBox.top - from.top}px`,
    width: `${pageBox.width}px`, height: `${pageBox.height}px`, clipPath: leafClip(side, pageBox.width, pageBox.height, 0, pageBox.width),
  })
  const inner = document.createElement('div')
  inner.className = 'nr-leaf-inner'
  Object.assign(inner.style, {
    left: `${wrapBox.left - pageBox.left}px`, top: `${wrapBox.top - pageBox.top}px`,
    width: `${wrapBox.width}px`, height: `${wrapBox.height}px`,
  })
  const pageCopy = quiet(page.cloneNode(true) as HTMLElement)
  // The live page keeps its print while a copy of it is in the hand: it may lie back down.
  if (pulled) copyPrint(page, pageCopy)
  if (arriving) pageCopy.classList.add('nr-arriving')
  else if (!pulled && pageCopy.querySelector('.nr-ghost[data-print]')) pageCopy.classList.add('nr-departing')
  // Only this page's column is copied in full (a turn copies three pages and must stay well inside a frame, V4); the
  // passage, its columns box and the other column are copied empty, so the grid lays the column where it stands.
  const passageCopy = quiet(passage.cloneNode(false) as HTMLElement)
  const computed = getComputedStyle(passage)
  Object.assign(passageCopy.style, {
    position: 'absolute', left: `${passageBox.left - wrapBox.left}px`, top: `${passageBox.top - wrapBox.top}px`,
    width: `${passageBox.width}px`, height: `${passageBox.height}px`, padding: computed.padding, boxSizing: computed.boxSizing,
    margin: '0', zIndex: '1',
    // A chapter being laid out is hidden for a moment (LabPassage, pendingLayout): a key pressed then turned empty pages.
    visibility: 'visible',
  })
  const columnsBox = [...passage.children].find(child => child.classList.contains('lab-book-columns')) as HTMLElement | undefined
  if (columnsBox) {
    const columnsCopy = quiet(columnsBox.cloneNode(false) as HTMLElement)
    for (const column of [...columnsBox.children] as HTMLElement[]) {
      const box = column.getBoundingClientRect()
      const middle = box.left + box.width / 2
      const onThisPage = box.width > 0 && middle >= pageBox.left && middle <= pageBox.right
      const copy = quiet(column.cloneNode(onThisPage) as HTMLElement)
      // Where the column stands is the page wrap's to say (chapter 1 opens on the right: data-nr-opening), and the wrap
      // has moved on to the next spread by the time the copy turns: the copy keeps its own place.
      const placed = getComputedStyle(column)
      Object.assign(copy.style, { display: placed.display, gridColumnStart: placed.gridColumnStart, gridRowStart: placed.gridRowStart })
      // The copy's text on this page is book text (COMPARE.md § 5).
      if (onThisPage && column.matches('[data-testid="nr-text"]')) {
        copy.setAttribute('data-testid', 'nr-text')
        copy.setAttribute('data-compare', 'flow')
        const soft = pulled ? pulled.soft : softLeaf(wrap.querySelector<HTMLElement>(':scope > .nr-leaf-layer'))
        soft?.survey(leaf, column, pageBox, quiet)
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
  // The arriving page's marks are measured after this commit (componentDidUpdate adds them).
  if (pulled) inner.append(...copyMarks(wrap, side, pulled.marks))
  else if (!arriving) inner.append(...copyMarks(wrap, side))
  leaf.append(inner)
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

interface LeafTurnProps {
  turn: NrTurn | null
  hold?: NrTurn | null
  /** The two-page spread, whose pages can be pulled; it must stay the same object. */
  pull?: NrPull
  /** The page the reader is on: when it changes under a page in the hand, that page is let go. */
  place?: string
}
interface Picture { beside: NrBeside; host: HTMLElement; marks: HTMLElement; numbers?: ReactNode }

export class NrLeafTurn extends Component<LeafTurnProps, { picture: Picture | null }> {
  state: { picture: Picture | null } = { picture: null }
  private pulled: Pulled | null = null
  private unhear: (() => void) | null = null
  private gone = false
  private layer: HTMLDivElement | null = null
  private running: Animation[] = []
  /** The book over the opening's own drawings, where the title page turns. */
  private air: HTMLElement | null = null
  /** The old spread lying over the book while a chapter turn waits for its chapter (see the head of this file). */
  private held: Snapshot | null = null
  private heldTimer: number | null = null
  private landedTimer: number | null = null
  /** Moves that came without a pulled page, and those asked for by one. */
  private moved = 0
  private own = 0
  /** Counts the reader's moves, asked for or made, that no pulled page made. */
  private moves() { return this.moved + this.asked() - this.own }
  private asked() { return this.props.pull?.asked() ?? 0 }
  /** The turn whose leaf is still to be cut. */
  private cutting: Snapshot | null = null

  getSnapshotBeforeUpdate(previous: LeafTurnProps): Snapshot | null {
    const turn = this.props.turn
    const hold = this.props.hold ?? null
    const wrap = this.layer?.parentElement
    if (this.props.place !== previous.place && this.pulled?.at !== 'landing') this.moved++
    if (this.pulled) {
      const turned = turn && turn.nonce !== previous.turn?.nonce, held = hold && hold.nonce !== previous.hold?.nonce
      if (this.pulled.at === 'landing') {
        // The turn the leaf asked for has come: at once, or, into another chapter, held until that chapter stands.
        // Any other turn that comes first is the reader's own, over a page the leaf does not lead to.
        const foreign = turned && this.pulled.asked !== null && this.pulled.asked !== this.asked()
        if (foreign) this.clear()
        else if (turned) this.pulled = { at: 'landed' }
        else if (held) { if (this.heldTimer !== null) window.clearTimeout(this.heldTimer); this.heldTimer = window.setTimeout(() => { if (this.pulled?.at === 'landing') this.clear() }, HOLD_MS) }
        else if (!hold && previous.hold) this.clear()
        if (!foreign) return null
      }
      // Something else has turned the page, or moved the reader.
      if (turned || held || (this.pulled && this.pulled.at !== 'landed' && this.props.place !== previous.place)) this.clear()
    }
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

  componentDidMount() {
    if (!this.layer) return
    if (this.props.pull) this.props.pull.land.current = () => { if (this.pulled?.at === 'falling') this.land(this.pulled) }
    // Once the first page has settled: the reader's first bundle carries none of it.
    const load = () => { if (!this.gone) void import('./leafPull').then(({ pullEdge }) => { if (!this.gone && this.layer) this.unhear = pullEdge(this.layer, this.port) }).catch(() => {}) }
    if (typeof requestIdleCallback === 'function') requestIdleCallback(load, { timeout: 3000 }); else window.setTimeout(load, 1200)
  }

  /** What the hand may do with the book's pages (leafPull.ts). */
  private readonly port: PullPort = {
    free: direction => {
      const free = pullsPages() && !!this.props.pull?.free(direction)
      const soft = (window as { nrSoftLeaf?: SoftLeaf }).nrSoftLeaf
      if (free) soft?.near()
      if (free && !soft) void import('./softLeaf').then(() => {
        (window as { nrSoftLeaf?: SoftLeaf }).nrSoftLeaf?.near()
        const page = this.layer?.parentElement?.querySelector(':scope > .nr-book > .nr-page.is-right')?.getBoundingClientRect()
        if (page) (window as { nrSoftLeaf?: SoftLeaf }).nrSoftLeaf?.ready(page.width, page.height)
      }).catch(() => {})
      return free
    },
    lift: (direction, y) => this.lift(direction, y),
    turn: direction => this.props.pull?.turn(direction),
    moves: () => this.moves(),
    cancel: () => this.cancel(),
  }

  /** The leaf goes, and nothing has turned; one whose turn is made already stays until its page stands. */
  private cancel(): boolean {
    if (!this.pulled || this.pulled.at === 'landing' || this.pulled.at === 'landed') return false
    this.clear()
    return true
  }

  private lift(direction: Direction, y: number): LiftedLeaf | 'wait' | null {
    const layer = this.layer, wrap = layer?.parentElement
    if (!layer || !wrap) return null
    // The next page is taken before the last is quite down: that one lands now.
    if (this.pulled?.at === 'falling') this.land(this.pulled)
    if (this.pulled?.at === 'landing' || this.held) return 'wait'
    const soft = (window as { nrSoftLeaf?: SoftLeaf }).nrSoftLeaf
    if (!soft) return 'wait'
    const title = direction > 0 ? this.props.pull?.title(() => this.cancel()) : null
    if (title === 'wait') return title
    if (title) return this.liftTitle(wrap, title.turn, soft, y)
    const beside = this.props.pull?.beside(direction)
    if (!beside || beside === 'wait') return beside ?? null
    this.clear()
    const forward = direction > 0, foldSide: Side = forward ? 'right' : 'left', heldSide: Side = forward ? 'left' : 'right'
    const folding = copyPage(wrap, foldSide, false, { soft, marks: document }), held = copyPage(wrap, heldSide, false, { soft, marks: document })
    if (!folding || !held) return null
    const [under, unfolding] = this.picture(wrap, beside, picture => [foldSide, heldSide].map(side => copyPage(picture.host, side, true, { soft, marks: picture.marks.parentElement! })))
    if (!under || !unfolding) return null
    this.watchSize(wrap)
    const { x, y: down } = onPixels(wrap)
    Object.assign(layer.style, { left: x ? `${-x}px` : '', top: down ? `${-down}px` : '' })
    this.turning(true)
    under.classList.add('is-under')
    layer.append(under)
    return this.take(layer, { folding, held, unfolding, forward }, beside.turn, soft, y)
  }

  /** Puts the leaf in the hand. */
  private take(layer: HTMLElement, parts: CurlParts, turn: () => void, soft: SoftLeaf, y: number, binding = bindingAtRest): LiftedLeaf {
    const { folding } = parts, width = parseFloat(folding.style.width), height = parseFloat(folding.style.height)
    const tracks = this.running = soft.mount(layer, parts, { quiet, copyPrint, bindingAtRest: binding }, soft.gripAt(height, y))()
    const duration = Number(tracks[0].effect!.getTiming().duration), at = soft.followEdge(width, height, y)
    let share = 0
    // Never its very ends: there a track is over, and the browser may drop what it holds.
    const show = () => { for (const track of tracks) track.currentTime = duration * Math.max(.0001, Math.min(.9999, share)) }
    for (const track of tracks) track.pause()
    show()
    const pulled: Aloft = this.pulled = { at: 'held', turn, moves: this.moves() }
    return {
      draw: distance => {
        if (this.pulled !== pulled) return
        share = at(distance)
        show()
      },
      letGo: turns => {
        if (this.pulled !== pulled) return
        pulled.at = turns ? 'falling' : 'returning'
        const speed = turns ? ON_SPEED : -Math.max(BACK_SPEED, duration * share / BACK_MS)
        for (const track of tracks) { track.playbackRate = speed; track.play() }
        tracks[0].finished.then(() => {
          if (this.pulled !== pulled) return
          if (turns) this.land(pulled)
          else this.clear()
        }, () => {})
      },
    }
  }

  /**
   * The title page of Book mode's opening, on the right of the marbled endpaper. The opening draws the endpaper above the
   * book (delight/bookOpening.ts), so the leaf turns in a copy of the book's box above that. Under it lies chapter 1 as it stands,
   * on its back the page facing chapter 1.
   */
  private liftTitle(wrap: HTMLElement, turn: () => void, soft: SoftLeaf, y: number): LiftedLeaf | null {
    const layer = this.layer!, root = wrap.closest<HTMLElement>('.lab'), front = root?.querySelector<HTMLElement>('.nr-front.is-landing:not(.nr-delight-fx *)')
    if (!root || !front) return null
    this.clear()
    // Copied as they are once the title page has turned, with their print from behind.
    const stage = root.dataset.nrFly
    root.dataset.nrFly = 'first'
    pulledPrint.get(layer)?.landed()
    const under = copyPage(wrap, 'right', true, { soft, marks: document }), unfolding = copyPage(wrap, 'left', true, { soft, marks: document })
    root.dataset.nrFly = stage
    if (!under || !unfolding) return null
    // The opening keeps the foot out of sight until the turn.
    for (const page of [under, unfolding]) page.querySelectorAll<HTMLElement>('.nr-folio, .nr-foot').forEach(el => { el.style.visibility = '' })
    const folding = under.cloneNode(false) as HTMLElement, inner = under.firstElementChild!.cloneNode(false) as HTMLElement
    const paper = under.querySelector<HTMLElement>('.nr-page')!.cloneNode(true) as HTMLElement
    paper.querySelectorAll('.nr-ghost, .nr-folio, .nr-foot').forEach(el => el.remove())
    paper.classList.remove('nr-arriving')
    const box = wrap.getBoundingClientRect(), at = front.getBoundingClientRect(), title = quiet(front.cloneNode(true) as HTMLElement)
    Object.assign(title.style, { position: 'absolute', inset: 'auto', left: `${at.left - box.left}px`, top: `${at.top - box.top}px`, width: `${at.width}px`, height: `${at.height}px`, margin: '0', translate: 'none', transform: 'none', clipPath: 'none', animation: 'none', zIndex: '1' })
    inner.append(paper, title)
    folding.append(inner)
    const air = this.air = wrap.cloneNode(false) as HTMLElement
    for (const name of ['data-testid', 'id', 'role', 'data-nr-edge']) air.removeAttribute(name)
    air.classList.add('nr-title-air')
    air.setAttribute('aria-hidden', 'true')
    Object.assign(air.style, { position: 'fixed', inset: 'auto', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, margin: '0', translate: 'none', transform: 'none', clipPath: 'none', animation: 'none', transition: 'none', zIndex: '41', pointerEvents: 'none', background: 'none' })
    const book = wrap.querySelector<HTMLElement>(':scope > .nr-book')!.cloneNode(false) as HTMLElement, over = layer.cloneNode(false) as HTMLElement
    book.removeAttribute('data-testid')
    book.style.visibility = 'hidden'
    const { x, y: down } = onPixels(wrap)
    Object.assign(over.style, { left: x ? `${-x}px` : '', top: down ? `${-down}px` : '' })
    under.classList.add('is-under')
    over.append(under)
    air.append(book, over)
    root.append(air)
    this.watchSize(wrap)
    this.turning(true)
    const taken = this.take(over, { folding, held: unfolding.cloneNode(false) as HTMLElement, unfolding, forward: true }, turn, soft, y, (layer, margin) => {
      const fold = bindingAtRest(layer, margin)
      // Its left half is the paper's; the endpaper lies there.
      if (fold) fold.style.clipPath = 'inset(0 0 0 50%)'
      return fold
    })
    return taken
  }

  /** Renders the spread beside this one where the live one stands, unseen, for as long as `copy` takes to copy it. */
  private picture<T>(wrap: HTMLElement, beside: NrBeside, copy: (picture: Picture) => T): T {
    const box = wrap.getBoundingClientRect(), scale = box.width / (wrap.offsetWidth || 1) || 1
    const host = wrap.cloneNode(false) as HTMLElement
    for (const name of ['data-testid', 'id', 'role', 'data-nr-opening', 'data-nr-edge']) host.removeAttribute(name)
    host.classList.remove('is-first-reveal', 'is-resolving')
    if (beside.alone) host.dataset.nrOpening = 'right'
    Object.assign(host.style, { position: 'absolute', inset: '0 auto auto 0', margin: '0', width: `${box.width / scale}px`, height: `${box.height / scale}px`, visibility: 'hidden', animation: 'none', transform: 'none', transition: 'none' })
    const book = wrap.querySelector<HTMLElement>(':scope > .nr-book')!.cloneNode(false) as HTMLElement
    book.removeAttribute('data-testid')
    host.append(book)
    const marks = document.createElement('div'), aside = document.createElement('div')
    marks.className = 'nr-margin-numbers'
    aside.style.visibility = 'hidden'
    aside.append(marks)
    // Beside the wrap, not in it: the wrap's own rules for the spread that stands there (its page alone on the right) are not for this one.
    wrap.after(host)
    wrap.closest('.lab')?.append(aside)
    const stands = host.getBoundingClientRect()
    Object.assign(host.style, { left: `${(box.left - stands.left) / scale}px`, top: `${(box.top - stands.top) / scale}px` })
    const picture: Picture = { beside, host, marks }
    try {
      flushSync(() => this.setState({ picture }))
      if (this.layer) pulledPrint.get(this.layer)?.beside(host, beside.through)
      const numbers = beside.marks(host)
      if (numbers) flushSync(() => this.setState({ picture: { ...picture, numbers } }))
      return copy(picture)
    } finally {
      host.remove()
      aside.remove()
      // React takes its own time over it, once the leaf is up: the picture is out of the page already.
      startTransition(() => this.setState(({ picture: now }) => now?.host === host ? { picture: null } : null))
    }
  }

  /** The leaf is down: the reader turns, once, under it. */
  private land({ turn, moves }: Aloft) {
    // The reader has asked to be somewhere else since it was lifted.
    if (moves !== this.moves()) { this.clear(); return }
    for (const track of this.running) if (track.playState !== 'finished') track.finish()
    if (this.air) {
      // The page under the title page is the reader's own already: nothing is on its way.
      this.pulled = { at: 'landed' }
      this.landedTimer = window.setTimeout(() => this.clear(), LANDED_MS)
      flushSync(turn)
      return
    }
    const landing: Pulled = this.pulled = { at: 'landing', asked: null }, before = this.asked()
    flushSync(turn)
    landing.asked = this.asked()
    this.own += landing.asked - before
    const after = this.pulled as Pulled | null
    // Neither turned nor on its way to another chapter: the reader stayed, and so does its page.
    if (after?.at === 'landing' && !this.props.hold) this.clear()
  }

  componentDidUpdate(_previous: unknown, _state: unknown, snapshot: Snapshot | null) {
    const layer = this.layer
    const wrap = layer?.parentElement
    if (layer && this.pulled?.at === 'landed' && this.landedTimer === null) {
      pulledPrint.get(layer)?.landed()
      this.landedTimer = window.setTimeout(() => { if (this.pulled?.at === 'landed') this.clear() }, LANDED_MS)
    }
    if (!snapshot || !layer || !wrap) return
    this.watchSize(wrap)
    const { x, y } = onPixels(wrap)
    Object.assign(layer.style, { left: x ? `${-x}px` : '', top: y ? `${-y}px` : '' })
    if (snapshot.hold) {
      // The old spread lies over the book, still, until its turn comes.
      const parts = snapshot.spread ? [snapshot.spread] : [snapshot.old.left, snapshot.old.right].filter((part): part is HTMLElement => !!part)
      if (parts.length === 0) return
      layer.append(...parts)
      if (!snapshot.spread) this.turning(true)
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
    // Forward: the old right page turns over, the new left page is its back, the old left page is held. Backward: mirrored.
    const foldSide: Side = forward ? 'right' : 'left'
    const heldSide: Side = forward ? 'left' : 'right'
    const folding = snapshot.old[foldSide]
    const held = snapshot.old[heldSide]
    const unfolding = copyPage(wrap, heldSide, true)
    if (!folding || !held || !unfolding) return
    let marked: ArrayLike<HTMLElement> & Iterable<HTMLElement> = unfolding.querySelector('.lab-highlight-stroke')
      ? unfolding.querySelectorAll<HTMLElement>('.lab-hearing-line:has(> .lab-highlight-stroke)') : []
    prepareLeafPrint.get(layer)?.(folding, held, unfolding)
    const parts = { folding, held, unfolding, forward }
    const soft = softLeaf(layer)
    this.turning(true)
    const lift = (start: () => Animation[], soft: SoftLeaf | null, now = false) => {
      const mark = () => {
        if (!layer.contains(held)) return
        // The page coming into view under the leaf wears its own, below everything that moves.
        const under = document.createElement('div')
        under.className = 'nr-leaf-under'
        Object.assign(under.style, { left: `${x}px`, top: `${y}px` })
        under.append(...copyMarks(wrap, foldSide))
        if (under.childElementCount) layer.prepend(under)
        const marks = copyMarks(wrap, heldSide)
        if (marks.length) for (const inner of layer.querySelectorAll('.nr-strip.is-arriving > .nr-leaf-inner')) inner.append(...marks.filter(mark => soft?.shows(inner, mark) ?? true).map(mark => mark.cloneNode(true)))
      }
      if (now) mark(); else requestAnimationFrame(mark)
      this.keepUp(layer, wrap, foldSide, heldSide, soft)
      // The snapshots are already in place. Start every track on the same
      // paint tick, unless a newer turn or unmount has taken their place.
      requestAnimationFrame(() => {
        if (!layer.contains(held)) return
        this.run(start())
        begin(soft, this.running)
      })
    }
    // The turn's time runs once its frames come in time. Its first, lying flat, takes a Mac 50 to 140 ms to draw, and a
    // machine without a graphics card as long again for the next few: with the time running, that one showed 3 frames of
    // a turn (GitHub, 27 Dec 2026). Where the first comes in time, everything is as if it had run from the start.
    const begin = (soft: SoftLeaf | null, turning: Animation[]) => {
      // One already stopped is held by something else (a check looking at one moment): left alone.
      const waiting = turning.filter(animation => animation.playState !== 'paused')
      for (const animation of waiting) animation.pause()
      let last = performance.now(), frame = 0, at = 0
      const next = () => {
        if (this.running !== turning) return
        const took = performance.now() - last
        last += took
        // Where drawing the soft leaf took too long, the simpler leaf takes its place: nothing has moved.
        // Out of sight a page draws no frames: that says nothing about the machine.
        if (soft && !frame && took >= SLOW && took <= 2000 && !document.hidden && soft.tooSlow()) {
          this.running = []
          for (const animation of turning) animation.cancel()
          const { column, page } = arrived(wrap, heldSide)
          soft.whole(folding, quiet)
          soft.whole(unfolding, quiet, column, page)
          layer.replaceChildren()
          lift(mountCurl(layer, parts), null, true)
          return
        }
        at += Math.min(took, STEP)
        if (took > STEP && ++frame < 8) {
          for (const animation of waiting) animation.currentTime = at
          requestAnimationFrame(next)
        } else for (const animation of waiting) animation.startTime = Number(document.timeline.currentTime) - at
      }
      requestAnimationFrame(next)
    }
    if (soft) {
      // The old pages lie over the new, still, while the leaf is cut from them in a task of its own: with the page's
      // own change in one task, a slow machine stood still for longer than a frame may take (V4). It lays its own strokes (keepUp).
      marked = []
      const cut = () => { if (snapshot === this.cutting) lift(soft.mount(layer, parts, { quiet, copyPrint, bindingAtRest }), soft) }
      this.cutting = snapshot
      if (WHOLE_AT_ONCE) cut()
      else {
        layer.append(held, folding)
        const { port1, port2 } = new MessageChannel()
        port1.onmessage = () => { port1.close(); cut() }
        port2.postMessage(null)
      }
    } else lift(mountCurl(layer, parts), null)
    // The first synchronous paint precedes final justification. The reader
    // measures the strokes again in its next frame. Carry those exact SVGs
    // onto the still-hidden back of the sheet, without recopying its text.
    if (marked.length) requestAnimationFrame(() => {
      const live = visiblePassage(wrap)
      if (!live || !layer.contains(marked[0])) return
      for (const line of marked) {
        const paragraph = line.dataset.paragraph
        if (paragraph == null) continue
        const original = [...live.querySelectorAll<HTMLElement>(`.lab-hearing-line[data-paragraph="${paragraph}"]`)]
          .find(el => el.textContent === line.textContent)
        if (!original) continue
        const strokes = original.querySelectorAll<HTMLElement>(':scope > .lab-highlight-stroke')
        if (!strokes.length) continue
        line.querySelectorAll(':scope > .lab-highlight-stroke').forEach(el => el.remove())
        for (const stroke of strokes) line.append(quiet(stroke.cloneNode(true) as HTMLElement))
      }
    })
  }

  /**
   * After a chapter turn the arriving page is not finished when it is copied: its title takes its
   * size, its end loses "Next chapter" and its marks are placed over the next frames. The copies follow while the back
   * of the leaf is still out of sight, so nothing changes as it lands.
   */
  private keepUp(layer: HTMLElement, wrap: HTMLElement, foldSide: Side, heldSide: Side, soft: SoftLeaf | null) {
    const parts = '.lab-passage-header, .lab-chapter-end', on = layer.lastElementChild
    let printed = '', marked = '', frame = 0
    const look = () => {
      if (!on || layer.lastElementChild !== on) return
      if (++frame > 11) return
      requestAnimationFrame(look)
      if (![1, 3, 8].includes(frame)) return
      const spine = wrap.getBoundingClientRect(), middle = spine.left + spine.width / 2
      const live = [...visiblePassage(wrap)?.querySelectorAll<HTMLElement>(parts) ?? []].filter(el => {
        const box = el.getBoundingClientRect()
        return box.width > 0 && (box.left + box.width / 2 < middle) === (heldSide === 'left')
      })
      const { column, page } = arrived(wrap, heldSide)
      if (column && page && column.querySelector('.lab-highlight-stroke')) soft?.restroke(column, page)
      const now = live.map(el => el.outerHTML).join()
      if (now !== printed) {
        printed = now
        for (const face of layer.querySelectorAll('.is-arriving')) {
          const old = face.querySelectorAll<HTMLElement>(parts)
          if (old.length === live.length) old.forEach((el, i) => el.replaceWith(quiet(live[i].cloneNode(true) as HTMLElement)))
        }
      }
      const under = copyMarks(wrap, foldSide), back = copyMarks(wrap, heldSide)
      const placed = [...under, ...back].map(mark => mark.outerHTML).join()
      if (placed === marked) return
      marked = placed
      layer.querySelector(':scope > .nr-leaf-under')?.remove()
      if (under.length) {
        const box = document.createElement('div')
        box.className = 'nr-leaf-under'
        const { x, y } = onPixels(wrap)
        Object.assign(box.style, { left: `${x}px`, top: `${y}px` })
        box.append(...under)
        layer.prepend(box)
      }
      for (const inner of layer.querySelectorAll('.nr-strip.is-arriving > .nr-leaf-inner')) {
        inner.querySelectorAll(':scope > .nr-margin-number').forEach(mark => mark.remove())
        inner.append(...back.filter(mark => soft?.shows(inner, mark) ?? true).map(mark => mark.cloneNode(true)))
      }
    }
    requestAnimationFrame(look)
  }

  /**
   * The book changes size under a turn (the window is resized, the chat is docked): the copies are of the book as it was,
   * and turned on up to 200 px beside it. The turn ends there; the page it turned to stands.
   * Watched only while something turns, and on the book, which the reader
   * sizes last.
   */
  private sized: ResizeObserver | null = null
  private watchSize(wrap: HTMLElement) {
    this.sized?.disconnect()
    const book = wrap.querySelector<HTMLElement>('.nr-book')
    if (!book || typeof ResizeObserver !== 'function') return
    const width = book.offsetWidth, height = book.offsetHeight
    const sized = this.sized = new ResizeObserver(() => {
      if (book.offsetWidth === width && book.offsetHeight === height) return
      sized.disconnect()
      // Out of sight in this frame, gone in the next: taking the leaf away here made WebKit report a loop.
      if (this.layer) this.layer.style.opacity = '0'
      if (this.air) this.air.style.opacity = '0'
      // A turn already made still waits for its page, out of sight; any other is off from here.
      if (this.pulled?.at === 'landing') return
      this.pulled = null
      requestAnimationFrame(() => { if (this.sized !== sized) return; this.clear() })
    })
    this.sized.observe(book)
  }

  componentWillUnmount() { this.gone = true; if (this.props.pull) this.props.pull.land.current = () => {}; this.unhear?.(); this.clear() }

  /** While copies of the marks turn with their pages, the marks themselves are out of sight (marking/styles.lazy.css). */
  private turning(on: boolean) {
    this.layer?.closest('.lab')?.toggleAttribute('data-nr-turning', on)
  }

  private run(animations: Animation[]) {
    this.running = animations
    const last = animations[animations.length - 1]
    last.finished.then(() => { if (this.running === animations) this.clear() }, () => {})
  }

  private clear() {
    this.pulled = null
    if (this.landedTimer !== null) window.clearTimeout(this.landedTimer)
    this.landedTimer = null
    const running = this.running
    this.running = []
    for (const animation of running) animation.cancel()
    if (this.heldTimer !== null) window.clearTimeout(this.heldTimer)
    this.heldTimer = null
    this.held = null
    this.cutting = null
    this.sized?.disconnect()
    this.sized = null
    this.layer?.replaceChildren()
    this.air?.remove()
    this.air = null
    this.turning(false)
    if (this.layer) Object.assign(this.layer.style, { contain: '', left: '', top: '', opacity: '' })
  }

  render() {
    const { picture } = this.state
    return <>
      <div className="nr-leaf-layer" ref={element => { this.layer = element }} data-motion="M-06" aria-hidden="true" />
      {picture && <>
        {createPortal(<NrBookPages left={picture.beside.left} right={picture.beside.right} frontispiece={picture.beside.frontispiece} />, picture.host.firstElementChild!)}
        {createPortal(<>{picture.beside.page}{picture.beside.title}</>, picture.host)}
        {createPortal(picture.numbers, picture.marks)}
      </>}
    </>
  }
}
