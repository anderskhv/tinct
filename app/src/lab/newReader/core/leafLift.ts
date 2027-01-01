/**
 * Lifting a page of the two-page book into the hand (leafPull.ts hears the hand): the pictures the leaf is cut from, and the
 * leaf held at the hand's place. NrLeafTurn keeps what the leaf is doing and turns the reader. No page can be pulled before
 * the first one has settled, so this comes with leafPull.ts after it, and the reader's first files carry none of it. What it
 * needs of theirs is handed to it (`LiftTools`), as the soft leaf's is: importing it would split the reader's first bundle.
 */
import { startTransition } from 'react'
import { flushSync } from 'react-dom'
import type { CurlParts } from './NrLeafCurl'
import type { Aloft, LiftTools, NrBeside, NrLeafTurn, Picture } from './NrLeafTurn'
import type { Direction, LiftedLeaf } from './leafPull'
import type { SoftLeaf } from './softLeaf'

export { pullEdge } from './leafPull'

type Side = 'left' | 'right'

/** Let go, the leaf plays on a little faster than a turn; back, at least at this speed and never longer than BACK_MS. */
const ON_SPEED = 1.08, BACK_SPEED = .84, BACK_MS = 260

export function lift(turner: NrLeafTurn, tools: LiftTools, direction: Direction, y: number): LiftedLeaf | 'wait' | null {
  const { copyPage, onPixels } = tools
  const layer = turner.layer, wrap = layer?.parentElement
  if (!layer || !wrap) return null
  // The next page is taken before the last is quite down: that one lands now.
  if (turner.pulled?.at === 'falling') turner.land(turner.pulled)
  if (turner.pulled?.at === 'landing' || turner.held) return 'wait'
  const soft = (window as { nrSoftLeaf?: SoftLeaf }).nrSoftLeaf
  if (!soft) return 'wait'
  const title = direction > 0 ? turner.props.pull?.title(() => turner.cancel()) : null
  if (title === 'wait') return title
  if (title) return liftTitle(turner, tools, wrap, title.turn, soft, y)
  const beside = turner.props.pull?.beside(direction)
  if (!beside || beside === 'wait') return beside ?? null
  turner.clear()
  const forward = direction > 0, foldSide: Side = forward ? 'right' : 'left', heldSide: Side = forward ? 'left' : 'right'
  const folding = copyPage(wrap, foldSide, false, { soft, marks: document }), held = copyPage(wrap, heldSide, false, { soft, marks: document })
  if (!folding || !held) return null
  const [under, unfolding] = picture(turner, tools, wrap, beside, picture => [foldSide, heldSide].map(side => copyPage(picture.host, side, true, { soft, marks: picture.marks.parentElement! })))
  if (!under || !unfolding) return null
  turner.watchSize(wrap)
  const { x, y: down } = onPixels(wrap)
  Object.assign(layer.style, { left: x ? `${-x}px` : '', top: down ? `${-down}px` : '' })
  turner.turning(true)
  under.classList.add('is-under')
  layer.append(under)
  return take(turner, tools, layer, { folding, held, unfolding, forward }, beside.turn, soft, y)
}

/**
 * The two pages of the spread beside this one, as copies laid where a leaf's pages lie (the 3D book prints them ahead,
 * in idle time, so a leaf turned quickly never shows plain paper: book3d/attach.ts `lookAhead`). The page the leaf
 * uncovers first, then the one on its back. Nothing of the reader changes: the picture is deaf, and gone again at once.
 */
export function besidePages(turner: NrLeafTurn, tools: LiftTools, direction: Direction): [HTMLElement, HTMLElement] | null {
  const { copyPage } = tools
  const layer = turner.layer, wrap = layer?.parentElement
  const soft = (window as { nrSoftLeaf?: SoftLeaf }).nrSoftLeaf
  if (!layer || !wrap || !soft || turner.pulled || turner.held) return null
  const beside = turner.props.pull?.beside(direction)
  if (!beside || beside === 'wait') return null
  const forward = direction > 0, foldSide: Side = forward ? 'right' : 'left', heldSide: Side = forward ? 'left' : 'right'
  const [under, back] = picture(turner, tools, wrap, beside, picture => [foldSide, heldSide].map(side => copyPage(picture.host, side, true, { soft, marks: picture.marks.parentElement! })))
  return under && back ? [under, back] : null
}

/** Puts the leaf in the hand. */
function take(turner: NrLeafTurn, { quiet, copyPrint, bindingAtRest }: LiftTools, layer: HTMLElement, parts: CurlParts, turn: () => void, soft: SoftLeaf, y: number, binding = bindingAtRest): LiftedLeaf {
  const { folding } = parts, width = parseFloat(folding.style.width), height = parseFloat(folding.style.height)
  const tracks = turner.running = soft.mount(layer, parts, { quiet, copyPrint, bindingAtRest: binding }, soft.gripAt(height, y))()
  const duration = Number(tracks[0].effect!.getTiming().duration), at = soft.followEdge(width, height, y)
  let share = 0
  // Never its very ends: there a track is over, and the browser may drop what it holds.
  const show = () => { for (const track of tracks) track.currentTime = duration * Math.max(.0001, Math.min(.9999, share)) }
  for (const track of tracks) track.pause()
  show()
  const pulled: Aloft = turner.pulled = { at: 'held', turn, moves: turner.moves() }
  return {
    draw: distance => {
      if (turner.pulled !== pulled) return
      share = at(distance)
      show()
    },
    letGo: turns => {
      if (turner.pulled !== pulled) return
      pulled.at = turns ? 'falling' : 'returning'
      const speed = turns ? ON_SPEED : -Math.max(BACK_SPEED, duration * share / BACK_MS)
      for (const track of tracks) { track.playbackRate = speed; track.play() }
      tracks[0].finished.then(() => {
        if (turner.pulled !== pulled) return
        if (turns) turner.land(pulled)
        else turner.clear()
      }, () => {})
    },
  }
}

/**
 * The title page of Book mode's opening, on the right of the marbled endpaper. The opening draws the endpaper above the
 * book (delight/bookOpening.ts), so the leaf turns in a copy of the book's box above that. Under it lies chapter 1 as it stands,
 * on its back the page facing chapter 1.
 */
function liftTitle(turner: NrLeafTurn, tools: LiftTools, wrap: HTMLElement, turn: () => void, soft: SoftLeaf, y: number): LiftedLeaf | null {
  const { copyPage, onPixels, quiet, pulledPrint, bindingAtRest } = tools
  const layer = turner.layer!, root = wrap.closest<HTMLElement>('.lab'), front = root?.querySelector<HTMLElement>('.nr-front.is-landing:not(.nr-delight-fx *)')
  if (!root || !front) return null
  turner.clear()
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
  const air = turner.air = wrap.cloneNode(false) as HTMLElement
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
  turner.watchSize(wrap)
  turner.turning(true)
  const taken = take(turner, tools, over, { folding, held: unfolding.cloneNode(false) as HTMLElement, unfolding, forward: true }, turn, soft, y, (layer, margin) => {
    const fold = bindingAtRest(layer, margin)
    // Its left half is the paper's; the endpaper lies there.
    if (fold) fold.style.clipPath = 'inset(0 0 0 50%)'
    return fold
  })
  return taken
}

/** Renders the spread beside this one where the live one stands, unseen, for as long as `copy` takes to copy it. */
function picture<T>(turner: NrLeafTurn, { pulledPrint }: LiftTools, wrap: HTMLElement, beside: NrBeside, copy: (picture: Picture) => T): T {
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
    flushSync(() => turner.setState({ picture }))
    if (turner.layer) pulledPrint.get(turner.layer)?.beside(host, beside.through)
    const numbers = beside.marks(host)
    if (numbers) flushSync(() => turner.setState({ picture: { ...picture, numbers } }))
    return copy(picture)
  } finally {
    host.remove()
    aside.remove()
    // React takes its own time over it, once the leaf is up: the picture is out of the page already.
    startTransition(() => turner.setState(({ picture: now }) => now?.host === host ? { picture: null } : null))
  }
}
