/**
 * Scroll mode's flight from the shelf (?opening=2), drawn by the reader's opening script while the reader loads: the
 * reference's `S.fromlib` 'scroll' (docs/design/leather-book-2026-12-11/delight/delight.js `scrollFrame`; PROPOSAL.md
 * § 3). The book lifts from the card's own rectangle, flies to a 300 × 420 book at the top of the sheet (arc 40 px,
 * turned −24°·sin, 4 % larger at the top of the arc), and tips back on its top edge (0 → 86°) onto the top roller's
 * axis, fading into the roller the reader draws (scrollMode.ts).
 *
 * The book is drawn once and moved by the compositor (keyframes sampled from `scrollFlightFrame`). The tip needs the
 * reader: ready in time, it starts at 1250 as in the reference, 270 ms before the flight ends; a reader that is later
 * finds the book at the top of the sheet, moving, and the tip starts then.
 */
import { E, lerp, seg, scrollGeo, type Rect, type ScrollGeo } from '../delight/motion'
import { SCROLL_OPEN, type ScrollOpen, type ScrollOpenStart } from './scrollHandOver'

export interface ScrollFlightFrame { R: Rect; rot: number; sc: number; shadow: number; tipX: number; opacity: number; brightness: number }

/**
 * The reference's frame with the flight's clock and the tip's apart (`flown`, `tipped`; the same number in the
 * reference). `dx`: the sheet's centre as the reader laid it out, less the estimate the flight set off for.
 */
export function scrollFlightFrame(flown: number, tipped: number, A: Rect, g: ScrollGeo, dx = 0): ScrollFlightFrame {
  const lift = E.out(seg(flown, 500, 640)), p = seg(flown, 620, 1520), e = E.inOut(p), arc = Math.sin(Math.PI * p)
  const B = g.book, tip = E.inOut(seg(tipped, 1250, 1640))
  const R = { x: lerp(A.x, B.x, e) + dx * tip, y: lerp(A.y, B.y, e) - 40 * arc, w: lerp(A.w, B.w, e), h: lerp(A.h, B.h, e) }
  R.y = lerp(R.y, g.top + g.d / 2 - 2, tip)
  const rot = -24 * arc
  return {
    R, rot, sc: 1 + .04 * arc, shadow: .25 + .5 * lift + .4 * arc, tipX: Number((86 * tip).toFixed(2)), opacity: 1 - seg(tipped, 1560, 1660),
    brightness: Number((1 - .45 * Math.sin(Math.abs(rot) * Math.PI / 180)).toFixed(3)),
  }
}

/** The scroll's geometry before the reader is laid out (the reference's), and with its sheet once it is. */
export function scrollFlightGeo(W: number, H: number, sheet: { left: number; width: number } | null): ScrollGeo {
  const g = scrollGeo(W, H)
  if (!sheet || !(sheet.width > 0)) return g
  return { ...g, sx: sheet.left, sw: sheet.width, book: { ...g.book, x: sheet.left + sheet.width / 2 - 150 } }
}

export interface CoverInset { px: number; py: number; pw: number; ph: number }

interface LeatherBook {
  leatherOf(id: string): { top: string; bottom: string }
  leatherGrain(): Promise<HTMLImageElement>
  flightStyles(): void
  drawCover(x: CanvasRenderingContext2D, w: number, h: number, o: { art: HTMLImageElement; colours: { top: string; bottom: string }; leather: HTMLImageElement; unit: number }): CoverInset
}

export interface ScrollFlightOptions {
  bookId: string
  cover: string
  /** The tapped card on the shelf. */
  from: Rect
  W: number
  H: number
  layer: HTMLElement
  /** The flying book is on screen, in the card's place. */
  shown(book: HTMLElement, shade: HTMLElement, box: Rect, inset: CoverInset | null): void
  landed(waiting: boolean): void
  /** The reader's scroll is made: the library's picture goes under it (false: it could not). */
  under(start: ScrollOpenStart): boolean
  /** The book has gone into the roller. */
  done(): void
  fail(): void
}
export interface ScrollFlight { ready(open: ScrollOpen): void; stop(): void }

const STEP = 1000 / 60

export function scrollFlight(o: ScrollFlightOptions): ScrollFlight {
  const doc = document
  let stopped = false, open: ScrollOpen | null = null, tryTip = () => {}
  let wrap: HTMLElement | null = null
  const el = (css: string, parent: HTMLElement, tag = 'div') => { const n = doc.createElement(tag); n.style.cssText = css; parent.append(n); return n }
  const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
  const sheet = () => {
    const b = doc.querySelector<HTMLElement>('.lab[data-new-reader="1"] .lab-page-wrap[data-nr-surface] .continuous-reader-paper')?.getBoundingClientRect()
    return b && b.width > 0 ? { left: b.left, width: b.width } : null
  }
  // The library's own copy of the leather book (already in the cache from the shelf), as Book mode's flight draws it.
  const url = '/lab/library_2/leather-book.js?v=20261219scene'
  ;(import(/* @vite-ignore */ url) as Promise<LeatherBook>).then(async L => {
    const [art, grain] = await Promise.all([image(o.cover), L.leatherGrain()])
    if (stopped) return
    const colours = L.leatherOf(o.bookId)
    L.flightStyles()
    const A = o.from, g = scrollFlightGeo(o.W, o.H, sheet()), B = g.book
    const dpr = window.devicePixelRatio || 1
    wrap = el('position:fixed;inset:0;pointer-events:none;will-change:opacity;', o.layer)
    wrap.setAttribute('data-nr-scroll-flight-book', '')
    // `lift`: the book kept moving while a late reader is waited for.
    const lift = el(`position:absolute;inset:0;transform-origin:${B.x + B.w / 2}px ${B.y + B.h}px;transform-style:preserve-3d;`, wrap)
    const pad = 60, shadow = doc.createElement('canvas')
    shadow.width = Math.round(B.w + 2 * pad); shadow.height = Math.round(B.h + 2 * pad)
    const sx = shadow.getContext('2d')
    if (sx) { sx.shadowColor = 'rgba(10,8,4,.5)'; sx.shadowBlur = 26; sx.shadowOffsetY = 21; sx.fillStyle = 'rgba(10,8,4,1)'; sx.fillRect(pad, pad, B.w, B.h); sx.globalCompositeOperation = 'destination-out'; sx.fillRect(pad, pad, B.w, B.h) }
    shadow.style.cssText = `position:absolute;left:${B.x - pad}px;top:${B.y - pad}px;width:${B.w + 2 * pad}px;height:${B.h + 2 * pad}px;transform-origin:50% ${pad}px;will-change:transform,opacity;`
    lift.append(shadow)
    // The book at the size it lands at, turning and tipping on its top edge (the reference's origin, 50 % 0).
    const bk = el(`position:absolute;left:${B.x}px;top:${B.y}px;width:${B.w}px;height:${B.h}px;transform-style:preserve-3d;transform-origin:50% 0;will-change:transform;`, lift)
    bk.className = 'flybook'
    const fore = el(`position:absolute;top:0;left:${B.w}px;width:${B.w * .075}px;height:100%;transform-origin:0 50%;transform:rotateY(90deg);backface-visibility:hidden;`, bk)
    fore.className = 'fore'; fore.style.setProperty('--leather', colours.bottom)
    const front = doc.createElement('canvas')
    front.className = 'front'
    front.width = Math.round(B.w * dpr); front.height = Math.round(B.h * dpr)
    const x = front.getContext('2d')
    x?.setTransform(dpr, 0, 0, dpr, 0, 0)
    const inset = x && L.drawCover(x, B.w, B.h, { art, colours, leather: grain, unit: B.h })
    bk.append(front)
    const dark = el('position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;backface-visibility:hidden;will-change:opacity;', bk)

    /** Keyframes of the book, its shadow and its shade over `n` samples of the reference's frame. */
    const sample = (n: number, at: (i: number) => ScrollFlightFrame) => {
      const book: Keyframe[] = [], cast: Keyframe[] = [], shade: Keyframe[] = [], fade: Keyframe[] = []
      for (let i = 0; i <= n; i++) {
        const f = at(i), R = f.R, kx = f.sc * R.w / B.w, ky = f.sc * R.h / B.h, offset = i / n
        const move = `translate(${(R.x + R.w / 2 - B.x - B.w / 2).toFixed(3)}px, ${(R.y - B.y).toFixed(3)}px)`
        // The perspective's centre is the book's own (the reference's wrapper, perspective-origin at R's centre).
        book.push({ offset, transform: `${move} translateY(${(R.h / 2).toFixed(3)}px) perspective(1700px) translateY(${(-R.h / 2).toFixed(3)}px) scale3d(${kx.toFixed(5)}, ${ky.toFixed(5)}, ${kx.toFixed(5)}) rotateY(${f.rot.toFixed(3)}deg) rotateX(${f.tipX}deg)` })
        // The shadow is drawn once, blurred, and moves with the book; tipping, it shortens to the book's own depth.
        cast.push({ offset, transform: `${move} scale(${kx.toFixed(5)}, ${(ky * Math.max(.02, Math.cos(f.tipX * Math.PI / 180))).toFixed(5)})`, opacity: String(Math.min(1, .3 + .7 * f.shadow)) })
        shade.push({ offset, opacity: String(Number((1 - f.brightness).toFixed(3))) })
        fade.push({ offset, opacity: String(f.opacity) })
      }
      return { book, cast, shade, fade }
    }
    const span = SCROLL_OPEN.land - SCROLL_OPEN.lift
    const flying = sample(Math.round(span / STEP), i => scrollFlightFrame(SCROLL_OPEN.lift + span * i / Math.round(span / STEP), 0, A, g))
    const timing: KeyframeAnimationOptions = { duration: span, easing: 'linear', fill: 'forwards' }
    const flight = bk.animate(flying.book, timing)
    shadow.animate(flying.cast, timing); dark.animate(flying.shade, timing)
    o.shown(bk, dark, B, inset)

    let landed = false, tipped = false
    let calm = (): Promise<unknown> => Promise.resolve()
    /** The tip, from where the flight's clock stands at its start (1250 in time; 1520 for a reader that was late). */
    const tip = (flown: number, start: ScrollOpenStart) => {
      const g1 = scrollFlightGeo(o.W, o.H, sheet()), dx = g1.sx + g1.sw / 2 - (g.sx + g.sw / 2)
      const dur = SCROLL_OPEN.gone - SCROLL_OPEN.tip, n = Math.round(dur / STEP)
      const k = sample(n, i => scrollFlightFrame(Math.min(SCROLL_OPEN.land, flown + dur * i / n), SCROLL_OPEN.tip + dur * i / n, A, g, dx))
      if (!o.under(start)) { o.fail(); return }
      open!.play(start)
      const t: KeyframeAnimationOptions = { duration: dur, easing: 'linear', fill: 'forwards', delay: start.at == null ? start.lead : 0 }
      const runs = [bk.animate(k.book, t), shadow.animate(k.cast, t), dark.animate(k.shade, t), wrap!.animate(k.fade, t)]
      if (start.at != null) for (const r of runs) r.startTime = start.at
      void runs[0].finished.catch(() => undefined).then(() => { if (!stopped) o.done() })
    }
    tryTip = () => {
      if (!open || tipped || stopped) return
      // The book can be created between paints. Its first visible sample can already be one step into
      // the flight, so wait for the second step before moving the shelf under it. The half-step tolerance
      // covers fractional frame times. The flight and the tip still run on the original timeline.
      if (!landed && Number(flight.currentTime ?? 0) < STEP * 1.5) { requestAnimationFrame(tryTip); return }
      const flown = Number(flight.currentTime ?? 0), lead = SCROLL_OPEN.tip - SCROLL_OPEN.lift - flown
      // In time: the tip is set to start at the flight's 1250, on the flight's own clock.
      if (!landed && lead >= 40) {
        tipped = true
        const began = typeof flight.startTime === 'number' ? flight.startTime : null
        tip(SCROLL_OPEN.tip, { at: began == null ? null : began + SCROLL_OPEN.tip - SCROLL_OPEN.lift, lead })
      } else if (landed) {
        tipped = true
        void calm().then(() => { if (!stopped) tip(SCROLL_OPEN.land, { at: null, lead: 0 }) })
      }
    }
    // A reader already laid out when the book appears (the first frame was held for it, openingRun.ts `deskHeld`): the
    // tip is set two frames on, so the library's picture goes under the reader in a frame of its own, not in the frame
    // the flying book takes the card's place.
    if (open) requestAnimationFrame(() => requestAnimationFrame(tryTip))
    await flight.finished.catch(() => undefined)
    if (stopped) return
    landed = true
    o.landed(!open && !tipped)
    if (!open && !tipped) {
      // A reader not ready when the book lands: the book keeps moving at the top of the sheet until it is.
      const loop = lift.animate([{ transform: 'none' }, { transform: 'translateY(-6px) scale(1.008)' }], { duration: 1200, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' })
      calm = () => {
        calm = () => Promise.resolve()
        const at = getComputedStyle(lift).transform
        loop.cancel()
        return lift.animate([{ transform: at }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }).finished.catch(() => undefined)
      }
    }
    tryTip()
  }).catch(() => { if (!stopped) o.fail() })
  return {
    ready(o2) { open = o2; tryTip() },
    stop() { stopped = true; wrap?.remove() },
  }
}
