/**
 * The phone's book opening (leather book step 6; docs/design/leather-book-2026-12-11/delight/PROPOSAL.md § 4, reference
 * `S.phonemorph`), drawn by the reader page's opening script (openingRun.ts, view 'page': the phone and an upright iPad).
 *
 * The library hands over at the tap; the reader's first frame is the reference's 520 ms (the card leaves the shelf).
 * From there the motion is the reference's own frame function (delight/phoneView.ts on motion.ts `phoneFrame`):
 *   520–1350 the book lifts to the middle at its own 2:3 shape (the shelf dims and blurs behind it, 520–1300);
 *   1450–2450 the board swings open on its spine, the marbled endpaper on its back, the title page beside it;
 *   2650–3450 the right page, which is the reader's own title page copied at full screen and scaled evenly, comes up to
 *   fill the screen; at 3550 its folio appears; at 3900 the overlay goes and the reader underneath is the same picture.
 * The reader must be laid out before the page shows (1450): until it says so the book rests in the middle. The shelf is
 * the library's own picture, held by the view transition; without one, the paper the library dimmed to.
 *
 * Nothing here writes a place or a preference. If the cover or the leather cannot be loaded the scene is never shown
 * (openingRun settles: the reader appears directly). With `?animClock=manual` the scene only registers itself as `phone`
 * with delight/clock.ts: `window.__tinctAnim.frame('phone', t)` shows the reference's time t.
 */
import { endpaperURL, drawCover } from '../delight/cover'
import { play, manualClock } from '../delight/clock'
import { PHONE_DUR, phoneBookRect } from '../delight/motion'
import { PhoneView, PHONE_CSS } from '../delight/phoneView'
import { clothFor } from '../core/cloth'
import { leatherCoverForBook } from '../realism/covers'
import type { OpeningRecord } from './openingScene'

/** The reference's time at the reader's first frame: the card has given under the finger and leaves the shelf. */
export const PHONE_START = 520
/** The page shows from here (the board starts to swing): the reader must be laid out by then. */
export const PHONE_PAGE = 1450
/** The leather's grain tile (a copy of realism/leather-grain.webp at a stable address, for this classic script). */
export const PHONE_LEATHER_SRC = '/lab/delight/leather-grain.webp'

export interface PhoneSceneHost {
  record: OpeningRecord
  W: number
  H: number
  bookLayer: HTMLElement
  roomLayer: HTMLElement
  style: HTMLStyleElement
  /** The paper the library dimmed to when there is no view transition. */
  paper: string
  vt: () => ViewTransition | null
  /** The test hold (check-new-reader-opening.mjs): frames are shown only by `seek`. */
  held: boolean
  finish: () => void
}

export interface PhoneScene {
  /** Settles when the cover, the leather and the endpaper are ready; rejects when they cannot be. */
  prepared: Promise<void>
  startScene: () => void
  /** The reader is laid out: its title page goes into the page. */
  swing: (readyAt: number) => void
  /** Test hold: show the moment `ms` after the first frame. */
  seek: (ms: number) => void
  /** ms from the first frame at which the overlay is the reader. */
  landsAt: number
  stop: () => void
}

/** What the library keeps of the shelf at a phone's tap (library_2/app.js): its picture without the tapped cover, the cover. */
export interface PhoneShelf { v: 1; bookId: string; rect: { x: number; y: number; w: number; h: number }; cover: string; picture: string | null; card: string | null; vw: number; vh: number; at: number }
export const PHONE_SHELF_KEY = 'tinct:phone-shelf'
export function readPhoneShelf(bookId: string, W: number, H: number): PhoneShelf | null {
  try {
    const shelf = JSON.parse(sessionStorage.getItem(PHONE_SHELF_KEY) || 'null') as PhoneShelf | null
    return shelf && shelf.v === 1 && shelf.bookId === bookId && Math.abs(shelf.vw - W) < 1 && Math.abs(shelf.vh - H) < 1 && shelf.rect ? shelf : null
  } catch { return null }
}

const image = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image()
  img.decoding = 'async'
  img.onload = () => { img.decode().then(() => resolve(img), () => resolve(img)) }
  img.onerror = () => reject(new Error(`could not load ${src}`))
  img.src = src
})

/** The reader's own page, copied for the sheet: its root laid out at full screen, ids and test ids taken off. */
function copyReader(W: number, H: number): { root: HTMLElement; folios: HTMLElement[]; paper: string } | null {
  const lab = document.querySelector<HTMLElement>('.lab[data-new-reader="1"]')
  if (!lab) return null
  const root = lab.cloneNode(true) as HTMLElement
  for (const [property, value] of [['position', 'absolute'], ['left', '0'], ['top', '0'], ['width', `${W}px`], ['height', `${H}px`],
    ['min-height', '0'], ['margin', '0'], ['overflow', 'hidden'], ['contain', 'layout paint'], ['pointer-events', 'none']]) root.style.setProperty(property, value)
  for (const node of [root, ...Array.from(root.querySelectorAll<HTMLElement>('[id], [data-testid]'))]) { node.removeAttribute('id'); node.removeAttribute('data-testid') }
  // Nothing in the copy is a layer of its own: it is one flat picture inside the moving page.
  for (const node of Array.from(root.querySelectorAll<HTMLElement>('*'))) if (getComputedStyle(node).willChange !== 'auto') node.style.willChange = 'auto'
  const body = getComputedStyle(document.body).backgroundColor
  const own = getComputedStyle(lab).backgroundColor
  const paper = own && own !== 'rgba(0, 0, 0, 0)' && own !== 'transparent' ? own : body
  return { root, folios: Array.from(root.querySelectorAll<HTMLElement>('.nr-front-folio')), paper }
}

export function phoneScene(host: PhoneSceneHost): PhoneScene {
  const { record, W, H } = host
  const manual = manualClock()
  let view: PhoneView | null = null
  let folios: HTMLElement[] = []
  let copied = false
  let backdrop: HTMLElement | null = null
  let shelfImage: HTMLImageElement | null = null
  let shelfAnim: Animation | null = null

  const shelf = (filter: string, opacity: number) => {
    const vt = host.vt()
    if (vt) {
      // The library's own picture (the view transition's old image) dims and blurs, then goes under the full page.
      const frames = [{ filter, opacity: String(opacity) }, { filter, opacity: String(opacity) }]
      try {
        if (!shelfAnim) {
          shelfAnim = document.documentElement.animate(frames, { duration: 1, fill: 'both', pseudoElement: '::view-transition-old(root)' })
          shelfAnim.pause()
        } else (shelfAnim.effect as KeyframeEffect).setKeyframes(frames)
      } catch { /* no pseudo-element animations: the picture stays as it is */ }
    } else if (backdrop) {
      backdrop.style.filter = filter
      backdrop.style.opacity = String(opacity)
    }
  }

  const prepared = (async () => {
    const picture = host.vt() ? null : readPhoneShelf(record.bookId, W, H)?.picture
    const [art, leather] = await Promise.all([image(record.cover), image(PHONE_LEATHER_SRC),
      picture ? image(picture).then(img => { shelfImage = img }, () => {}) : null])
    const cloth = clothFor(record.bookId)
    const colours = leatherCoverForBook(record.bookId, cloth.top, cloth.bottom)
    const A = record.rect, R = phoneBookRect(A, W, H)
    const v = new PhoneView({
      A, W, H, leatherBottom: colours.bottom,
      endpaper: endpaperURL(R.w, R.h, colours.top),
      paintCover: (x, w, h, unit) => drawCover(x, w, h, { art, colours: { top: colours.top, bottom: colours.bottom }, leather, unit }),
      shelf,
      patch: shown => { for (const folio of folios) folio.style.visibility = shown ? 'hidden' : '' },
    })
    v.drawCoverAt(v.R.w, v.R.h)
    host.style.textContent += PHONE_CSS + `#nr-opening .pho .sheet .in { width: ${W}px; height: ${H}px; }\n`
    view = v
  })()
  prepared.catch(() => {})

  const render = (t: number) => { view?.frame(t) }
  const landsAt = PHONE_DUR - PHONE_START

  // Real time: the reference's clock from 520, resting at 1450 until the reader is laid out.
  let t0 = -1
  let rested = 0
  let raf = 0
  const tick = (now: number) => {
    if (t0 < 0) t0 = now
    let t = PHONE_START + (now - t0) - rested
    if (!copied && t > PHONE_PAGE) { rested += t - PHONE_PAGE; t = PHONE_PAGE }
    render(Math.min(t, PHONE_DUR))
    if (t >= PHONE_DUR) { requestAnimationFrame(() => host.finish()); return }
    raf = requestAnimationFrame(tick)
  }

  const startScene = () => {
    if (!view) return
    if (!host.vt()) {
      // No view transition (WebKit): the library's picture of its shelf (shelf-picture.js), dimmed and blurred as the
      // design dims the shelf; without one, the paper the library dimmed to.
      backdrop = shelfImage ?? document.createElement('div')
      backdrop.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;background:${host.paper};display:block;`
      host.roomLayer.append(backdrop)
    }
    host.bookLayer.append(view.root)
    render(PHONE_START)
    if (manual) { play('phone', { dur: PHONE_DUR, frame: render }); return }
    if (host.held) return
    raf = requestAnimationFrame(tick)
  }

  const swing = () => {
    if (copied || !view) return
    const copy = copyReader(W, H)
    if (copy) {
      view.inner.append(copy.root)
      view.sheet.style.background = copy.paper
      folios = copy.folios
    }
    copied = true
  }

  return {
    prepared,
    stop: () => { cancelAnimationFrame(raf) },
    startScene,
    swing,
    seek: (ms: number) => render(Math.min(PHONE_DUR, PHONE_START + ms)),
    landsAt,
  }
}
