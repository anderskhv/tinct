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
import { PHONE_LEATHER_SRC, PHONE_SHELF_SLACK, phoneShelfTone, readPhoneShelf } from './phoneShelf'
import { openingTwo } from './openingTwo'
import { PHONE_HOLD_CAP_MS, whenQuiet } from './phoneHold'

export { PHONE_LEATHER_SRC, PHONE_SHELF_KEY, readPhoneShelf, type PhoneShelf } from './phoneShelf'

/** The reference's time at the reader's first frame: the card has given under the finger and leaves the shelf. */
export const PHONE_START = 520
/** The page shows from here (the board starts to swing): the reader must be laid out by then. */
export const PHONE_PAGE = 1450
/** The reference's time for a moment of the motion, its two rests left out. */
export function phoneClock(t: number): number {
  const lifted = t > 1350 ? t + 100 : t
  return lifted > 2450 ? lifted + 200 : lifted
}
// Capture the same two image nodes before WebKit reveals the document,
// then move them onto the stage. A second decode can leave an empty desk.
export function primePhoneShelf(record: OpeningRecord) {
  const kept = readPhoneShelf(record.bookId, record.vw, record.vh)
  if (!kept?.picture || !kept.card?.startsWith('data:image/')) return null
  const root = document.createElement('div')
  root.setAttribute('aria-hidden', 'true')
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483000;'
  const image = new Image(), card = new Image()
  const tone = phoneShelfTone(kept)
  image.alt = card.alt = ''
  image.decoding = card.decoding = 'sync'
  image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0;'
  const { x, y, w, h } = record.rect
  card.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px`
  image.src = kept.picture
  card.src = kept.card
  root.append(image, card)
  document.documentElement.append(root)
  return { root, image, card, tone }
}

export interface PhoneSceneHost {
  preview: ReturnType<typeof primePhoneShelf>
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
  /** When the book started to move (performance.now()), or null while the first frame still stands (`?opening=2`). */
  movedAt: () => number | null
  stop: () => void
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
  let shelfAnim: Animation | null = null

  // The shelf behind the book, out of focus: a small copy drawn large, and black over both. A blur set anew every frame
  // was redrawn by Safari over the whole screen each time, under the moving book.
  let soft: HTMLCanvasElement | null = null
  const dim = document.createElement('div')
  dim.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;will-change:opacity;'
  const soften = async () => {
    const from = backdrop
    if (!(from instanceof HTMLImageElement)) return
    try {
      await from.decode()
      const w = Math.round(W / 5), h = Math.max(1, Math.round(w * from.naturalHeight / from.naturalWidth))
      const canvas = document.createElement('canvas'), x = canvas.getContext('2d')
      if (!x) return
      canvas.width = w; canvas.height = h
      x.imageSmoothingQuality = 'high'
      // By halves, so every point of the shelf counts in the small copy.
      let source: CanvasImageSource = from, sw = from.naturalWidth, sh = from.naturalHeight
      while (sw > w * 2) {
        const half = document.createElement('canvas')
        half.width = Math.max(w, Math.round(sw / 2)); half.height = Math.max(h, Math.round(sh / 2))
        half.getContext('2d')?.drawImage(source, 0, 0, half.width, half.height)
        source = half; sw = half.width; sh = half.height
      }
      x.drawImage(source, 0, 0, w, h)
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0;opacity:0;will-change:opacity;'
      from.after(canvas)
      soft = canvas
    } catch { /* it stays in focus, and dims */ }
  }

  const shelf = (filter: string, opacity: number, at: { brightness: number; blur: number }) => {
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
      dim.style.opacity = String(opacity ? 1 - at.brightness : 0)
      if (soft) soft.style.opacity = String(opacity ? Math.min(1, at.blur / 4) : 0)
      backdrop.style.opacity = String(opacity)
    }
  }

  // No view transition (WebKit): the shelf goes up at once, opaque, before the reader is drawn under it (Anders, 17 Dec
  // 2026, sg4, iPhone: black, then the reader's own first page, then a white page the book opened on). It was put up only
  // at the motion's first frame, once the cover, the leather and the marble were made, so the reader showed through
  // until then; and the library's picture was refused whenever the window's height had changed, as Safari's toolbar
  // changes it between the library and the reader, so the light paper stood in for the dark shelf. The picture is
  // laid from the top at the window's width: the toolbar takes or gives back only the foot.
  // Until the picture is decoded (a frame or two, more on a slow machine) its place shows the picture's own mean colour,
  // never the paper: on the light paper that was one white frame between the dark shelf and the opening (CI, WebKit).
  const preview = !host.vt() && Math.abs(record.vw - W) < 1 && Math.abs(record.vh - H) < PHONE_SHELF_SLACK ? host.preview : null
  const kept = host.vt() || preview ? null : readPhoneShelf(record.bookId, W, H, PHONE_SHELF_SLACK)
  const picture = kept?.picture ?? null
  if (preview) {
    backdrop = preview.image
    backdrop.dataset.nrShelf = 'picture'
    backdrop.style.backgroundColor = preview.tone || host.paper
    host.roomLayer.append(backdrop, dim, preview.card)
  } else if (!host.vt()) {
    backdrop = document.createElement(picture ? 'img' : 'div')
    if (picture) { (backdrop as HTMLImageElement).decoding = 'sync'; (backdrop as HTMLImageElement).src = picture }
    backdrop.dataset.nrShelf = picture ? 'picture' : 'paper'
    backdrop.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;display:block;object-fit:cover;object-position:50% 0;background:${(picture && phoneShelfTone(kept)) || host.paper};`
    host.roomLayer.append(backdrop, dim)
  }

  const prepared = (async () => {
    const [art, leather] = await Promise.all([image(record.cover), image(PHONE_LEATHER_SRC), soften()])
    const cloth = clothFor(record.bookId)
    const colours = leatherCoverForBook(record.bookId, cloth.top, cloth.bottom)
    const A = record.rect, R = phoneBookRect(A, W, H)
    const v = new PhoneView({
      A, W, H, leatherBottom: colours.bottom,
      fillTitle: !navigator.maxTouchPoints && H >= 660 && matchMedia('(hover: hover) and (pointer: fine)').matches,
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

  // Real time: the reference's clock from 520, resting at 1450 until the reader is laid out. The two moments the reference
  // stands still (1350–1450, before the board swings; 2450–2650, before the page comes up) are left out: the opening is
  // one motion (Anders, 26 Dec 2026).
  let t0 = -1
  let rested = 0
  let raf = 0
  const tick = (now: number) => {
    if (t0 < 0) t0 = now
    let t = phoneClock(PHONE_START + (now - t0) - rested)
    if (!copied && t > PHONE_PAGE) { rested += t - PHONE_PAGE; t = PHONE_PAGE }
    render(Math.min(t, PHONE_DUR))
    if (t >= PHONE_DUR) { requestAnimationFrame(() => host.finish()); return }
    raf = requestAnimationFrame(tick)
  }

  // `?opening=2`: the first frame is held until the reader is laid out (`swing`) and quiet (`settle`), or the cap.
  let holding = false
  let holdTimer = 0
  let stopQuiet = () => {}
  let moved: number | null = null
  const move = () => {
    if (!holding) return
    holding = false
    window.clearTimeout(holdTimer)
    stopQuiet()
    moved = performance.now()
    raf = requestAnimationFrame(tick)
  }
  const startScene = () => {
    if (!view) return
    // No view transition (WebKit): the backdrop put up at once (above) is the library's picture of its shelf
    // (shelf-picture.js), dimmed and blurred as the design dims the shelf; without one, the paper the library dimmed to.
    host.bookLayer.append(view.root)
    render(PHONE_START)
    preview?.card.remove()
    if (manual) { play('phone', { dur: PHONE_DUR, frame: render }); return }
    if (host.held) return
    if (openingTwo()) {
      holding = true
      stopQuiet = whenQuiet(move, () => copied)
      holdTimer = window.setTimeout(move, PHONE_HOLD_CAP_MS)
      return
    }
    moved = performance.now()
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
    movedAt: () => moved,
    stop: () => { cancelAnimationFrame(raf); stopQuiet(); window.clearTimeout(holdTimer); holding = false },
    startScene,
    swing,
    seek: (ms: number) => render(Math.min(PHONE_DUR, PHONE_START + ms)),
    landsAt,
  }
}
