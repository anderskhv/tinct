/**
 * Scroll mode (leather book step 5; Anders, 16 Dec 2026; PROPOSAL.md § 3): the desktop margin reader drawn as a scroll.
 * Ported from the approved reference docs/design/leather-book-2026-12-11/delight/delight.js (`buildScroll`, `setScroll`,
 * `placeEnd`, `S.scrollread`, `S.scrollend`, `S.fromlib.scrollFrame`); the timelines are motion.ts / scrollBar.ts,
 * parity-tested against the reference at 1e-6.
 *
 * - The top roller stays at y 58, 16 px wider than the sheet each side. The sheet runs from its axis to the bottom of
 *   the screen; only the top has a fade (6 → 34 px) and a curl shade.
 * - The lower roller belongs to the end of the chapter: its top 56 px under the chapter's end, moving with the text,
 *   the next chapter's name 30 px under it. Both rollers' grain moves with scrollTop, so they turn.
 * - The top bar: quiet on arrival, away on scrolling down, back in full on scrolling up (scrollBar.ts).
 * - Arriving at the start of a book: the rollers appear, grow from the book's width, and the lower roller runs down
 *   the screen and off it, unrolling the sheet (1540–2900 of `S.fromlib` 'scroll').
 *
 * Nothing here writes a place: the reader's own scroller scrolls, and only the frame around the text is drawn. The
 * text page (production's) is unchanged. Loaded lazily (LabApp), never before the reader is ready.
 */
import './scrollMode.css'
import { manualClock, play, register } from './clock'
import { QUIET, scrollEndFrame, scrollGeo, scrollOpenFrame, scrollReadFrame, type Rect, type ScrollGeo } from './motion'
import { ScrollBar, SCROLL_FLIP_MS, type ScrollBarState } from './scrollBar'

/** The top of the window where the pointer brings the bar back (rule 6.8; NrHeader's TOP_ZONE_PX). */
const TOP_ZONE_PX = 56
/** Scrolling up brings the bar back only this near the top of the scroll (Anders, 17 Dec 2026). */
const SCROLL_TOP_ZONE_PX = 120
import { leatherCoverForBook } from '../realism/covers'
import { READER_REANCHOR_EVENT } from '../../sharedReader/readerReanchor'

/** The rollers' leather: the binding's (realism/covers.ts, the plate's own choice for this book), its top colour. */
export function rollerLeather(bookId: string | null, clothTop: string, clothBottom: string): string {
  return leatherCoverForBook(bookId, clothTop, clothBottom).top
}

export interface ScrollModeOptions {
  /** The binding's leather (its top colour), as the rollers are wrapped in it. */
  colour: string
  /** The next chapter's (or part's) name after `chapterNumber`, or null at the end of the book. */
  nextTitle: (chapterNumber: number) => string | null
  /** Is `chapterNumber` the book's last? Only its end carries the lower roller. */
  bookEnd: (chapterNumber: number) => boolean
  /** 'unroll': the opening plays (a book opened at its start); 'none': a returning reader, straight to the page. */
  arrive: 'unroll' | 'none'
  /** Where the book came from on the shelf (the library's tap), when it did. */
  from?: Rect | null
  reducedMotion?: boolean
}

export interface ScrollMode { destroy(): void; relayout(): void }

/** The scroll's geometry on this window: the reference's, with the sheet where production's margin reader sets it. */
export function scrollGeoFor(innerWidth: number, innerHeight: number, sheet: { left: number; width: number } | null): ScrollGeo {
  const g = scrollGeo(innerWidth, innerHeight)
  if (!sheet || !(sheet.width > 0)) return g
  const sx = sheet.left, sw = sheet.width
  return { ...g, sx, sw, book: { x: sx + sw / 2 - 150, y: 96, w: 300, h: 420 } }
}

/** "Act 1, Scene 5. A Hall in Capulet's House." → name · italic rest →, as the reference sets the next chapter. */
function nextHTML(title: string): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
  const cut = title.match(/^(.+?)(?:\.\s+| — |: )(.+?)\.?$/)
  return cut ? `${esc(cut[1])} · <i>${esc(cut[2])}</i> <b>→</b>` : `${esc(title.replace(/\.$/, ''))} <b>→</b>`
}

function roller(kind: string, colour: string): HTMLElement {
  const r = document.createElement('div')
  r.className = `nr-roller ${kind}`
  r.style.setProperty('--c', colour)
  r.innerHTML = '<div class="grain"></div><div class="shade"></div><i class="fin l"></i><i class="fin r"></i>'
  return r
}

/** A scroll this soon after the reader's own wheel, touch or key is the reader's (smooth scrolling runs on after it). */
const SCROLL_INPUT_MS = 900
const SHEET_PARTS = ':is(.book-scroll-chapter, .continuous-reader-window) > :is(.nr-roller, .nr-scroll-next, .nr-scroll-curl)'

export function mountScrollMode(root: HTMLElement, options: ScrollModeOptions): ScrollMode {
  const scroller = () => root.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface] [data-testid="continuous-reader"]')
  const paper = () => scroller()?.querySelector<HTMLElement>('.continuous-reader-paper') ?? null
  const header = () => root.querySelector<HTMLElement>('[data-testid="nr-header"]')
  const wrap = () => root.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface]')
  root.setAttribute('data-nr-scroll', '1')

  const layer = document.createElement('div')
  layer.className = 'nr-scroll-layer'
  layer.setAttribute('aria-hidden', 'true')
  const head = document.createElement('div'); head.className = 'nr-scroll-head'
  const curl = document.createElement('div'); curl.className = 'nr-scroll-curl is-top'
  const top = roller('is-top', options.colour)
  layer.append(head, curl, top)
  root.append(layer)

  let g = scrollGeoFor(innerWidth, innerHeight, null)
  let opening = false
  const geo = () => {
    // While the opening scales the sheet its box is not the sheet's: the geometry stands as it was measured before.
    if (opening) return
    const p = paper(), s = scroller()
    const r = p?.getBoundingClientRect()
    g = scrollGeoFor(innerWidth, innerHeight, r ? { left: r.left, width: r.width } : null)
    const sheetTop = g.top + g.d / 2
    Object.assign(top.style, { left: g.sx - 16 + 'px', width: g.sw + 32 + 'px', top: g.top + 'px' })
    Object.assign(curl.style, { left: g.sx + 'px', width: g.sw + 'px', top: sheetTop + 'px' })
    Object.assign(head.style, { left: g.sx + 'px', width: g.sw + 'px', top: sheetTop + 'px' })
    // The window's top fade, in the window's own coordinates: transparent to 6 px under the axis, whole from 34 px.
    const wt = s?.getBoundingClientRect().top ?? 56
    root.style.setProperty('--nr-scroll-fade0', `${sheetTop + 6 - wt}px`)
    root.style.setProperty('--nr-scroll-fade1', `${sheetTop + 34 - wt}px`)
  }

  // ── The chapter ends: a lower roller 56 px under each end, the next chapter's name 30 px under it (last sheet only) ──
  const ends = () => {
    const p = paper()
    if (!p) return
    // A sheet per chapter (whole-book scroll, "Continue into the next chapter"), else the one chapter's window.
    let sections = Array.from(p.querySelectorAll<HTMLElement>('.book-scroll-chapter'))
    if (!sections.length) sections = Array.from(p.querySelectorAll<HTMLElement>(':scope > .continuous-reader-window'))
    const lastIndex = sections.length - 1
    sections.forEach((section, i) => {
      const end = section.querySelector<HTMLElement>(':scope .nr-end')
      let r = section.querySelector<HTMLElement>(':scope > .nr-roller.is-end')
      let c = section.querySelector<HTMLElement>(':scope > .nr-scroll-curl.is-b')
      let n = section.querySelector<HTMLElement>(':scope > .nr-scroll-next')
      const number = Number(section.dataset.bookScrollChapter ?? section.querySelector<HTMLElement>('[data-chapter-number]')?.dataset.chapterNumber ?? NaN)
      // The lower roller belongs to the very end of the book, not to each chapter (Anders, 17 Dec 2026).
      if (!end || !options.bookEnd(number)) {
        r?.remove(); c?.remove(); n?.remove()
        if (section.style.getPropertyValue('--nr-scroll-cut')) section.style.removeProperty('--nr-scroll-cut')
        return
      }
      if (!r) { r = roller('is-end', options.colour); r.setAttribute('aria-hidden', 'true'); section.append(r) }
      if (!c) { c = document.createElement('div'); c.className = 'nr-scroll-curl is-b'; c.setAttribute('aria-hidden', 'true'); section.append(c) }
      // during the opening the lower roller is the one unrolling the sheet; the chapter's own comes after
      if (opening) { r.style.visibility = c.style.visibility = 'hidden' }
      const s = section.getBoundingClientRect(), e = end.getBoundingClientRect()
      const y = Math.round((e.bottom - s.top + 56) * 100) / 100
      if (r.style.top !== y + 'px') { r.style.top = y + 'px'; c.style.top = (y + g.d / 2 - 46) + 'px' }
      // The sheet is cut at the roller's axis (placeEnd's clip): a sheet taller than its end (the book's last) ends there.
      const cut = Math.max(0, Math.round(s.height - (y + g.d / 2)))
      if (section.style.getPropertyValue('--nr-scroll-cut') !== cut + 'px') section.style.setProperty('--nr-scroll-cut', cut + 'px')
      // At the end of the scroll the text goes until the roller is about 190 px above the bottom of the screen.
      if (i === lastIndex) {
        const sc = scroller()
        if (sc) {
          const want = sc.scrollTop + (s.top + y) - sc.getBoundingClientRect().top + 190 - (innerHeight - sc.getBoundingClientRect().bottom)
          // room after the last sheet only (never under it: the sheet's own height stands), so nothing above moves
          const now = parseFloat(getComputedStyle(p).paddingBottom) || 0, next = Math.max(0, Math.min(400, Math.round(now + want - sc.scrollHeight)))
          if (Math.abs(next - now) >= 1) p.style.paddingBottom = next + 'px'
        }
      }
      // The next chapter waits under the roller only where the scroll stops: the last sheet (the next one follows otherwise).
      const title = i === lastIndex && end.querySelector('[data-testid="nr-chapter-end-next"]') ? options.nextTitle(number) : null
      if (!title) { n?.remove(); return }
      if (!n) {
        n = document.createElement('div'); n.className = 'nr-scroll-next'
        n.addEventListener('click', () => section.querySelector<HTMLElement>('[data-testid="nr-chapter-end-next"]')?.click())
        section.append(n)
      }
      if (opening) n.style.visibility = 'hidden'
      if (n.dataset.title !== title) { n.dataset.title = title; n.innerHTML = nextHTML(title) }
      n.style.top = (y + g.d + 30) + 'px'
    })
  }

  // ── The rollers turn with the paper ────────────────────────────────────────────────────────────────────────────
  const grains = (y: number) => {
    for (const gr of root.querySelectorAll<HTMLElement>('.nr-roller > .grain')) {
      if (gr.parentElement?.classList.contains('is-unroll')) continue
      gr.style.backgroundPositionY = -y + 'px'
    }
  }

  // ── The top bar ────────────────────────────────────────────────────────────────────────────────────────────────
  const bar = new ScrollBar('quiet', SCROLL_TOP_ZONE_PX)
  let barRaf = 0
  const paintBar = (v: { bar: number; modes: number; lift: number }) => {
    const h = header()
    if (!h) return
    h.style.setProperty('--nr-sb-bar', String(v.bar))
    h.style.setProperty('--nr-sb-modes', String(v.modes))
    h.style.setProperty('--nr-sb-lift', `${v.lift}px`)
  }
  const tellHeader = (state: ScrollBarState) => {
    root.setAttribute('data-nr-scroll-bar', state)
    root.dispatchEvent(new CustomEvent('nr-scroll-bar', { detail: { quiet: state !== 'full' } }))
  }
  const animateBar = () => {
    cancelAnimationFrame(barRaf)
    root.removeAttribute('data-nr-scroll-ease')
    const tick = () => {
      const now = performance.now()
      paintBar(bar.value(now))
      if (bar.moving(now)) barRaf = requestAnimationFrame(tick)
    }
    tick()
  }
  tellHeader('quiet')
  paintBar(bar.value(performance.now()))

  // The bar comes back with the pointer at the top, keyboard focus, a press or a panel (NrHeader decides those; rule 6.8
  // applies in Scroll, lead's ruling of 16 Dec 2026). Brought back by the pointer, it goes quiet again when the pointer
  // leaves the top 56 px, unless focus is in the bar or a panel hangs from it; a bar brought back by scrolling up stays.
  let byPointer = false, easedAt = -Infinity
  // These returns (rule 6.8) are not the design's scroll timeline: the bar goes to its end values at once and a CSS
  // transition of the same 240 ms eases it there (data-nr-scroll-ease; scrollMode.css), so a picture taken at rest is
  // the end state.
  const easeTo = (state: ScrollBarState) => {
    cancelAnimationFrame(barRaf)
    root.setAttribute('data-nr-scroll-ease', '1')
    paintBar(state === 'full' ? { bar: 1, modes: 1, lift: 0 } : { bar: QUIET, modes: 0, lift: Number((-6 * (1 - QUIET)).toFixed(2)) })
  }
  // The header lit (a panel hangs from it, the pointer at the top, keyboard focus): the bar in full, so a panel hangs at
  // the shared join (rule 9.2c; lead's ruling 17 Dec 2026). Also when Scroll mounts or its unroll ends with it lit.
  const takeHeader = () => {
    const h = header()
    // During the unroll only a panel takes the bar (it hangs from it at once); the pointer waits for the unroll's end.
    if ((opening && !document.querySelector('[data-testid="nr-panel"]')) || !h || h.getAttribute('data-quiet') !== 'false' || bar.state === 'full') return
    byPointer = true; easedAt = performance.now()
    bar.go('full', performance.now()); root.setAttribute('data-nr-scroll-bar', 'full'); easeTo('full')
  }
  const headerSeen = new MutationObserver(takeHeader)
  const pointerAway = (event: PointerEvent) => {
    if (!byPointer || bar.state !== 'full' || event.pointerType === 'touch' || event.clientY <= TOP_ZONE_PX) return
    const h = header()
    if (!h || (h.matches(':focus-within') && !!document.activeElement?.matches(':focus-visible'))) return
    if (document.querySelector('[data-testid="nr-panel"]')) return
    const now = performance.now()
    if (now - easedAt < SCROLL_FLIP_MS) return
    byPointer = false
    bar.go('quiet', now); tellHeader('quiet'); easeTo('quiet')
  }
  window.addEventListener('pointermove', pointerAway, { passive: true })
  const watchHeader = () => { const h = header(); if (h) headerSeen.observe(h, { attributes: true, attributeFilter: ['data-quiet'] }) }
  watchHeader()
  // Scroll mounting under a header that stays lit: only a panel hanging from it keeps it lit through the 'quiet' told
  // above (NrHeader takes the told state whatever lit it, and a later return comes as a change of data-quiet, seen
  // above). So the bar is taken here for a panel, and not for a header that has not answered yet: the margin
  // reader's header starts lit and answers two renders of the whole reader later, and "two frames on" read it before it
  // had on a slow frame. The bar then stood in full over a quiet header until the pointer moved, and that move's return
  // to quiet began the 500 ms in which a scroll does not move the bar (CI on main, 17 Dec 2026, Scroll check B1: "a
  // downward scroll takes the bar away", title 0.5; 1 landing in 3 here).
  requestAnimationFrame(() => requestAnimationFrame(() => { if (document.querySelector('[data-testid="nr-panel"]')) takeHeader() }))

  // Only the reader's own scrolling counts (as NrHeader's margin bar): opening at a place, a jump from contents or
  // narration following the voice scroll the page too.
  let inputAt = -Infinity, pressed = false, replaying = false
  const input = () => { inputAt = performance.now() }
  const press = (event: Event) => { pressed = event.type === 'pointerdown' || event.type === 'touchstart'; input() }
  const INPUTS = ['wheel', 'touchmove', 'keydown'] as const
  const PRESSES = ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel'] as const
  for (const name of INPUTS) window.addEventListener(name, input, { capture: true, passive: true })
  for (const name of PRESSES) window.addEventListener(name, press, { capture: true, passive: true })

  let raf = 0
  const onScroll = (event: Event) => {
    const s = scroller()
    if (!s || event.target !== s) return
    const y = s.scrollTop, now = performance.now()
    grains(y)
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; ends() })
    if (replaying || opening) return
    if (!pressed && now - inputAt > SCROLL_INPUT_MS) { bar.forget(y, now); return }
    if (bar.sample(y, now)) { byPointer = false; tellHeader(bar.state); animateBar() }
  }
  document.addEventListener('scroll', onScroll, { capture: true, passive: true })
  // The reader putting the held word back after the text above changed size is not the reader scrolling, however soon
  // after a wheel it comes (the 900 ms above cannot tell them apart): the bar measures from the moved place.
  const onReanchor = (event: Event) => {
    const by = (event as CustomEvent<{ by: number }>).detail?.by
    if (event.target === scroller() && typeof by === 'number') bar.shift(by)
  }
  document.addEventListener(READER_REANCHOR_EVENT, onReanchor, { capture: true })

  const relayout = () => { geo(); ends(); grains(scroller()?.scrollTop ?? 0); watchHeader() }
  const resize = new ResizeObserver(() => relayout())
  const s0 = scroller(); if (s0) resize.observe(s0)
  const p0 = paper(); if (p0) resize.observe(p0)
  const mutations = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; ends() }) })
  if (p0) mutations.observe(p0, { childList: true, subtree: true })
  relayout()
  bar.forget(scroller()?.scrollTop ?? 0, performance.now())

  // ── Studies under the manual clock (`?animClock=manual`): reading and the chapter's end (delight.js S.scrollread,
  // S.scrollend), the scroll driven exactly as the reference drives it. Nothing registers without the query. ──────────
  // The reading study starts where the reader is (the reference's sheet starts at its top): offsets from there.
  let readBase: number | null = null
  const offRead = register('scroll-read', {
    dur: 4800,
    frame: (t) => {
      const s = scroller(); if (!s) return
      replaying = true
      const b = new ScrollBar('quiet'), path = (u: number) => scrollReadFrame(u).y
      for (let u = 0; u <= Math.floor(t); u++) b.sample(path(u), u)
      if (t !== Math.floor(t)) b.sample(path(t), t)
      if (readBase == null) readBase = s.scrollTop
      s.scrollTop = readBase + path(t); grains(s.scrollTop); ends()
      paintBar(b.value(t)); root.setAttribute('data-nr-scroll-bar', b.state)
      requestAnimationFrame(() => { replaying = false })
    },
  })
  const offEnd = register('scroll-end', {
    dur: 3600,
    frame: (t) => {
      const s = scroller(); if (!s) return
      replaying = true
      s.scrollTop = scrollEndFrame(t, s.scrollHeight - s.clientHeight); grains(s.scrollTop); ends()
      requestAnimationFrame(() => { replaying = false })
    },
  })

  // ── The opening (delight.js S.fromlib.scrollFrame, from 1540 ms: the rollers appear on the top roller's axis, grow
  // from the book's width, and the lower roller unrolls the sheet down and off the screen) ─────────────────────────
  let stopOpen: (() => void) | null = null
  let unroll: HTMLElement | null = null, unrollCurl: HTMLElement | null = null
  const openFrame = (t: number) => {
    const A = options.from ?? g.book
    const f = scrollOpenFrame(t, A, g, innerHeight)
    const w = wrap()
    if (!unroll) {
      unroll = roller('is-unroll', options.colour); layer.append(unroll)
      unrollCurl = document.createElement('div'); unrollCurl.className = 'nr-scroll-curl is-top'; unrollCurl.style.background = 'linear-gradient(0deg, rgba(40,28,10,.30), rgba(40,28,10,.08) 40%, rgba(40,28,10,0))'
      layer.append(unrollCurl)
    }
    const sheetTop = g.top + g.d / 2
    Object.assign(unroll.style, { left: g.sx - 16 + 'px', width: g.sw + 32 + 'px', top: f.lowerY + 'px' })
    Object.assign(unrollCurl!.style, { left: g.sx + 'px', width: g.sw + 'px', top: (f.lowerY + g.d / 2 - 46) + 'px' })
    const ug = unroll.querySelector<HTMLElement>('.grain'); if (ug) ug.style.backgroundPositionY = f.lowerGrainY + 'px'
    for (const r of [top, unroll]) { r.style.opacity = String(f.rollers); r.style.transform = `scaleX(${f.scaleX})` }
    // the curl shades and the paper under the top roller belong to the sheet: they unroll with it
    for (const e of [curl, head]) e.style.transform = `scaleX(${f.sheetScaleX})`
    curl.style.opacity = head.style.opacity = String(f.rollers)
    // the sheet under the top roller unrolls too: cut at the lower roller's axis (placeEnd's clip)
    const axis = f.lowerY + g.d / 2
    head.style.clipPath = `inset(0 0 ${Math.max(0, sheetTop + 34 - axis)}px 0)`
    curl.style.clipPath = `inset(0 0 ${Math.max(0, sheetTop + 46 - axis)}px 0)`
    unrollCurl!.style.opacity = String(f.rollers)
    unrollCurl!.style.transform = `scaleX(${f.sheetScaleX})`
    if (w) {
      const wr = w.getBoundingClientRect()
      w.style.transformOrigin = `${g.sx + g.sw / 2 - wr.left}px 0`
      w.style.transform = `scaleX(${f.sheetScaleX})`
      // the sheet is cut at the lower roller's axis (placeEnd's clip)
      w.style.clipPath = `inset(0 -40px ${Math.max(0, innerHeight - (f.lowerY + g.d / 2))}px -40px)`
    }
    for (const e of root.querySelectorAll<HTMLElement>(SHEET_PARTS)) e.style.visibility = 'hidden'
    // the top bar arrives quiet, as after a page turn; the controls stay away
    // A panel opened mid-unroll takes the bar at once (each frame looks: the header's change may come between frames).
    takeHeader()
    if (bar.state !== 'full') paintBar({ bar: f.bar, modes: f.modes, lift: Number((-6 * (1 - f.bar)).toFixed(2)) })
  }
  const openEnd = () => {
    opening = false
    root.removeAttribute('data-nr-scroll-open')
    unroll?.remove(); unrollCurl?.remove(); unroll = unrollCurl = null
    for (const r of [top, curl, head]) { r.style.opacity = ''; r.style.transform = ''; r.style.clipPath = '' }
    const w = wrap(); if (w) { w.style.transform = ''; w.style.clipPath = ''; w.style.transformOrigin = '' }
    for (const e of root.querySelectorAll<HTMLElement>(SHEET_PARTS)) e.style.visibility = ''
    paintBar(bar.value(performance.now()))
    bar.forget(scroller()?.scrollTop ?? 0, performance.now())
    // A panel opened (or the pointer came to the top) during the unroll: the bar takes the header's state now.
    takeHeader()
  }
  /** The opening's own time where it starts: with no flight from the shelf, the rollers appear at once. */
  const OPEN_FROM = 1500
  if (options.arrive === 'unroll') {
    opening = true
    root.setAttribute('data-nr-scroll-open', '1')
    root.setAttribute('data-nr-scroll-arrive', 'unroll')
    if (manualClock()) {
      // the whole timeline, exactly as the reference's, for the frame checks; the scene stays until the page goes
      play('scroll-open', { dur: 3600, frame: openFrame })
    } else {
      const from = options.from ? 0 : OPEN_FROM
      openFrame(from)
      const html = document.documentElement
      let waiting: MutationObserver | null = null
      const start = () => {
        waiting?.disconnect(); waiting = null
        if (!opening) return
        const run = play('scroll-open', { dur: 3600 - from, frame: (t) => openFrame(t + from) }, { reducedMotion: !!options.reducedMotion })
        stopOpen = run.stop
        void run.done.then(() => { if (opening) openEnd() })
      }
      // The shelf's hand-off (opening/openingRun.ts) is still over the page: the scroll unrolls once it has gone.
      if (html.hasAttribute('data-nr-book-opening')) {
        waiting = new MutationObserver(() => { if (!html.hasAttribute('data-nr-book-opening')) start() })
        waiting.observe(html, { attributes: true, attributeFilter: ['data-nr-book-opening'] })
        stopOpen = () => { waiting?.disconnect() }
      } else start()
    }
  }

  return {
    relayout,
    destroy() {
      stopOpen?.()
      if (opening) openEnd()
      offRead(); offEnd()
      cancelAnimationFrame(raf); cancelAnimationFrame(barRaf)
      document.removeEventListener('scroll', onScroll, { capture: true })
      document.removeEventListener(READER_REANCHOR_EVENT, onReanchor, { capture: true })
      window.removeEventListener('pointermove', pointerAway)
      for (const name of INPUTS) window.removeEventListener(name, input, { capture: true })
      for (const name of PRESSES) window.removeEventListener(name, press, { capture: true })
      resize.disconnect(); mutations.disconnect(); headerSeen.disconnect()
      layer.remove()
      for (const e of root.querySelectorAll(SHEET_PARTS)) e.remove()
      const h = header()
      if (h) for (const p of ['--nr-sb-bar', '--nr-sb-modes', '--nr-sb-lift']) h.style.removeProperty(p)
      for (const p of ['--nr-scroll-fade0', '--nr-scroll-fade1']) root.style.removeProperty(p)
      const pp = paper(); if (pp) pp.style.paddingBottom = ''
      for (const e of root.querySelectorAll<HTMLElement>('.book-scroll-chapter, .continuous-reader-window')) e.style.removeProperty('--nr-scroll-cut')
      root.removeAttribute('data-nr-scroll'); root.removeAttribute('data-nr-scroll-ease'); root.removeAttribute('data-nr-scroll-bar'); root.removeAttribute('data-nr-scroll-open'); root.removeAttribute('data-nr-scroll-arrive')
      root.dispatchEvent(new CustomEvent('nr-scroll-bar', { detail: { quiet: false, gone: true } }))
    },
  }
}

export { QUIET }
