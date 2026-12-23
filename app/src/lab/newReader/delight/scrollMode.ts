/**
 * Scroll mode (leather book step 5; Anders, 16 Dec 2026; PROPOSAL.md § 3): the desktop margin reader drawn as a scroll.
 * Ported from the approved reference docs/design/leather-book-2026-12-11/delight/delight.js (`buildScroll`, `setScroll`,
 * `placeEnd`, `S.scrollread`, `S.scrollend`, `S.fromlib.scrollFrame`); the timelines are motion.ts / scrollBar.ts,
 * parity-tested against the reference at 1e-6.
 *
 * - The top roller stands at y 58 at the start of the book, 16 px wider than the sheet each side, the sheet running
 *   from its axis; it goes up and away with the paper as the reader scrolls on, and in the middle of the book there is
 *   no roller, only paper (owner feedback 18 Dec 2026). It is drawn over the reader, so the top bar's band never cuts
 *   its finials, and moved by the scroll itself (a scroll timeline; `translate` set here where there is none).
 * - The lower roller belongs to the end of the chapter: its top 56 px under the chapter's end, moving with the text,
 *   the next chapter's name 30 px under it. Both rollers' grain moves with scrollTop, so they turn.
 * - The top bar: quiet on arrival, away on scrolling down, back in full on scrolling up anywhere in the book and on a
 *   press at the top of the window (scrollBar.ts; owner feedback 18 Dec 2026).
 * - Arriving at the start of a book: the rollers appear, grow from the book's width, and the lower roller runs down
 *   the screen and off it, unrolling the sheet (1540–2900 of `S.fromlib` 'scroll').
 *   With `?opening=2` the shelf's flight comes first (opening/scrollFlight.ts) and this unroll is made ahead as
 *   keyframes of transform and opacity, held, and started by the flight (`handedOpen`).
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
/** The top roller has left the screen once the scroll has gone this far (its shade ends at y 119). */
const ROLLER_AWAY_PX = 160
import { leatherCoverForBook } from '../realism/covers'
import { READER_REANCHOR_EVENT } from '../../sharedReader/readerReanchor'
import { tellGeometry } from '../../sharedReader/readerGeometry'
import { SCROLL_OPEN, SCROLL_OPEN_READY, startAfterTip, type ScrollOpen, type ScrollOpenStart } from '../opening/scrollHandOver'

/** The rollers' leather: the binding's (realism/covers.ts, the plate's own choice for this book), its top colour. */
export function rollerLeather(bookId: string | null, clothTop: string, clothBottom: string): string {
  return leatherCoverForBook(bookId, clothTop, clothBottom).top
}

export interface ScrollModeOptions {
  /** The binding's leather (its top colour), as the rollers are wrapped in it. */
  colour: string
  /** The next chapter's (or part's) name after `chapterNumber`, or null at the end of the book. */
  nextBook?: (chapterNumber: number) => string | null
  nextTitle: (chapterNumber: number) => string | null
  /** Is `chapterNumber` the book's first? Only its sheet hangs from the top roller. */
  bookStart: (chapterNumber: number) => boolean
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
  const frontSheet = () => root.querySelector<HTMLElement>('.nr-front.is-sheet')
  root.setAttribute('data-nr-scroll', '1')

  const layer = document.createElement('div')
  layer.className = 'nr-scroll-layer'
  layer.setAttribute('aria-hidden', 'true')
  const curl = document.createElement('div'); curl.className = 'nr-scroll-curl is-top'
  const top = roller('is-top', options.colour)
  layer.append(curl, top)
  root.append(layer)

  let g = scrollGeoFor(innerWidth, innerHeight, null)
  let opening = false
  const geo = () => {
    // Keep the roller geometry fixed while its opening track is playing.
    if (opening) return
    const p = paper(), s = scroller()
    const r = p?.getBoundingClientRect()
    g = scrollGeoFor(innerWidth, innerHeight, r ? { left: r.left, width: r.width } : null)
    root.style.setProperty('--nr-scroll-desk', g.sx + 'px')
    const sheetTop = g.top + g.d / 2
    Object.assign(top.style, { left: g.sx - 16 + 'px', width: g.sw + 32 + 'px', top: g.top + 'px' })
    Object.assign(curl.style, { left: g.sx + 'px', width: g.sw + 'px', top: sheetTop + 'px' })
    // The book's first sheet starts at the top roller's axis, in the window's own coordinates.
    // (laid-out places, not drawn ones: the window may still be settling in, 10 px lower, when this is first read)
    // Include the inset inside the scrollport if the window resizes with the bar away.
    const wt = s ? (wrap()?.offsetTop ?? 0) + s.offsetTop + (parseFloat(getComputedStyle(s).paddingTop) || 0) : 56
    root.style.setProperty('--nr-scroll-axis', `${sheetTop - wt}px`)
  }
  // The top roller and its shade go up with the paper. A scroll timeline moves them where there is one (scrollMode.css,
  // which wins over this); this is the same place for a browser without.
  const away = (y: number) => {
    const t = `0 ${-Math.max(0, Math.min(ROLLER_AWAY_PX, y))}px`
    if (top.style.translate !== t) top.style.translate = curl.style.translate = t
  }

  // The scroll timeline is taken when the page is idle and no opening plays (scrollMode.css): until then, and in a
  // browser without one, `away` above moves the roller.
  let gone = false, timelineTimer = 0
  const takeTimeline = (after: number) => {
    window.clearTimeout(timelineTimer)
    timelineTimer = window.setTimeout(() => {
      const take = () => {
        // Closing can begin while this idle callback is queued. A frozen
        // scroll must stay on the JS roller until the dialog is dismissed.
        if (gone || opening || root.querySelector('.nr-end-close[aria-busy="true"], dialog.nr-finished')) return
        root.setAttribute('data-nr-scroll-tl', '1')
      }
      const idle = (window as unknown as { requestIdleCallback?: (run: () => void, options?: { timeout: number }) => void }).requestIdleCallback
      if (idle) idle(take, { timeout: 3000 }); else take()
    }, after)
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
      const first = options.bookStart(Number(section.dataset.bookScrollChapter ?? section.querySelector<HTMLElement>('[data-chapter-number]')?.dataset.chapterNumber ?? NaN))
      if (first !== section.hasAttribute('data-nr-scroll-start')) section.toggleAttribute('data-nr-scroll-start', first)
      const end = section.querySelector<HTMLElement>(':scope .nr-end')
      let r = section.querySelector<HTMLElement>(':scope > .nr-roller.is-end')
      let c = section.querySelector<HTMLElement>(':scope > .nr-scroll-curl.is-b')
      let n = section.querySelector<HTMLElement>(':scope > .nr-scroll-next')
      const number = Number(section.dataset.bookScrollChapter ?? section.querySelector<HTMLElement>('[data-chapter-number]')?.dataset.chapterNumber ?? NaN)
      // The lower roller belongs to the very end of the book, not to each chapter (Anders, 17 Dec 2026).
      const nextBook = i === lastIndex && end && options.nextBook?.(number)
      if (!end || (!nextBook && !options.bookEnd(number))) {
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
      const title = i === lastIndex && end.querySelector('[data-testid="nr-chapter-end-next"]') ? nextBook || options.nextTitle(number) : null
      if (!title) { n?.remove(); return }
      if (!n) {
        n = document.createElement('button'); n.setAttribute('type', 'button'); n.className = 'nr-scroll-next'
        n.addEventListener('click', () => section.querySelector<HTMLElement>('[data-testid="nr-chapter-end-next"]')?.click())
        section.append(n)
      }
      if (opening) n.style.visibility = 'hidden'
      if (n.dataset.title !== title) {
        n.dataset.title = title
        n.classList.toggle('is-book', !!nextBook)
        n.innerHTML = nextHTML(title)
        if (nextBook) {
          const top = roller('is-preview', options.colour)
          top.setAttribute('aria-hidden', 'true')
          n.prepend(top)
        }
      }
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
  const bar = new ScrollBar('quiet')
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
  // A press at the top of the window brings the bar back, by finger as by mouse (owner feedback 18 Dec 2026: "it
  // should appear at any scroll up or click on the top"). A finger's stays until the reader scrolls down.
  const pressTop = (event: PointerEvent) => {
    if (opening || bar.state === 'full' || event.clientY > TOP_ZONE_PX) return
    byPointer = event.pointerType !== 'touch'; easedAt = performance.now()
    bar.go('full', easedAt); tellHeader('full'); easeTo('full')
  }
  window.addEventListener('pointerdown', pressTop, { capture: true, passive: true })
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
  let inputAt = -Infinity, pressed = false, replaying = false, scrolledDuringOpen = false
  // An edition/menu tap can be followed immediately by a large programmatic scroll to the same words.
  // End the previous gesture there too, so its momentum window cannot hide the header during that relayout.
  const input = (event: Event) => {
    const control = event.target instanceof Element && event.target.closest('.nr-header, .nr-panel, .nr-card, input, textarea, [contenteditable="true"]')
    const scrollKey = !(event instanceof KeyboardEvent) || ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)
    inputAt = control || !scrollKey ? -Infinity : performance.now()
  }
  const press = (event: Event) => {
    if (event.type === 'pointerdown' || event.type === 'touchstart') {
      input(event)
      pressed = inputAt !== -Infinity
    } else {
      if (pressed) inputAt = performance.now()
      pressed = false
    }
  }
  const INPUTS = ['wheel', 'touchmove', 'keydown'] as const
  const PRESSES = ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel'] as const
  for (const name of INPUTS) window.addEventListener(name, input, { capture: true, passive: true })
  for (const name of PRESSES) window.addEventListener(name, press, { capture: true, passive: true })

  let raf = 0
  let progressTimer = 0
  let progressY = scroller()?.scrollTop ?? 0
  const onScroll = (event: Event) => {
    const s = scroller(), front = frontSheet()
    // The title page's own sheet, lying over the reader at the start of a book, is the scroll while it is there.
    if (front && event.target === front) { away(front.scrollTop); return }
    if (!s || event.target !== s) return
    const y = s.scrollTop, now = performance.now()
    const previousY = progressY
    progressY = Math.max(0, y)
    grains(y); if (!front) away(y)
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; ends() })
    if (replaying) return
    // A wheel gesture can straddle the last frame of the unroll. Remember its travel
    // without changing the controls under the animation.
    if (opening) { if (pressed || now - inputAt <= SCROLL_INPUT_MS) scrolledDuringOpen = true; return }
    if (!pressed && now - inputAt > SCROLL_INPUT_MS) { bar.forget(y, now); return }
    if (!front && progressY !== previousY) {
      clearTimeout(progressTimer)
      if (progressY < previousY) {
        root.dataset.nrScrolling = '1'
        progressTimer = window.setTimeout(() => { delete root.dataset.nrScrolling }, 1100)
      } else delete root.dataset.nrScrolling
    }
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

  const relayout = () => { geo(); ends(); grains(scroller()?.scrollTop ?? 0); away(frontSheet()?.scrollTop ?? scroller()?.scrollTop ?? 0); watchHeader() }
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
  // The opening handed over by the shelf's flight (?opening=2; `handedOpen` below): every frame is transform and
  // opacity only, so it can be made ahead and played by the compositor. The sheet is then not cut by a clip-path: a
  // curtain showing what lies behind the sheet (the room, and the library's picture while it dissolves) covers it
  // from the lower roller's axis down, and moves down with the roller, its own content moving up by as much.
  let made = false
  let curtain: HTMLElement | null = null, behind: HTMLElement | null = null, turning: HTMLElement | null = null
  let handed: Animation[] = []
  const openFrame = (t: number) => {
    const A = options.from ?? g.book
    const f = scrollOpenFrame(t, A, g, innerHeight)
    if (!unroll) {
      unroll = roller('is-unroll', options.colour); layer.append(unroll)
      unrollCurl = document.createElement('div'); unrollCurl.className = 'nr-scroll-curl is-top'; unrollCurl.style.background = 'linear-gradient(0deg, rgba(40,28,10,.30), rgba(40,28,10,.08) 40%, rgba(40,28,10,0))'
      layer.append(unrollCurl)
    }
    const sheetTop = g.top + g.d / 2
    if (made) {
      const down = `translateY(${(f.lowerY - g.top).toFixed(3)}px)`
      Object.assign(unroll.style, { left: g.sx - 16 + 'px', width: g.sw + 32 + 'px', top: g.top + 'px', transform: `${down} scaleX(${f.scaleX})`, opacity: String(f.rollers) })
      Object.assign(unrollCurl!.style, { left: g.sx + 'px', width: g.sw + 'px', top: (g.top + g.d / 2 - 46) + 'px', transform: `${down} scaleX(${f.sheetScaleX})`, opacity: String(f.rollers) })
      top.style.opacity = String(f.rollers); top.style.transform = `scaleX(${f.scaleX})`
      curl.style.transform = `scaleX(${f.sheetScaleX})`; curl.style.opacity = String(f.rollers)
      if (turning) turning.style.transform = `translateY(${f.lowerGrainY.toFixed(3)}px)`
      if (curtain && behind) { curtain.style.transform = down; behind.style.transform = `translateY(${(g.top - f.lowerY).toFixed(3)}px)` }
      // The curtain already conceals the sheet while the rollers expand. Leave both
      // layers of print at native size. Starting a held scaleX track on them causes
      // Chromium to rasterise their type at the closed roller’s width for the whole run.
      for (const e of root.querySelectorAll<HTMLElement>(SHEET_PARTS)) e.style.visibility = 'hidden'
      return
    }
    Object.assign(unroll.style, { left: g.sx - 16 + 'px', width: g.sw + 32 + 'px', top: f.lowerY + 'px' })
    Object.assign(unrollCurl!.style, { left: g.sx + 'px', width: g.sw + 'px', top: (f.lowerY + g.d / 2 - 46) + 'px' })
    const ug = unroll.querySelector<HTMLElement>('.grain'); if (ug) ug.style.backgroundPositionY = f.lowerGrainY + 'px'
    for (const r of [top, unroll]) { r.style.opacity = String(f.rollers); r.style.transform = `scaleX(${f.scaleX})` }
    // the curl shades belong to the sheet: they unroll with it
    curl.style.transform = `scaleX(${f.sheetScaleX})`
    curl.style.opacity = String(f.rollers)
    // cut at the lower roller's axis (placeEnd's clip)
    const axis = f.lowerY + g.d / 2
    curl.style.clipPath = `inset(0 0 ${Math.max(0, sheetTop + 46 - axis)}px 0)`
    unrollCurl!.style.opacity = String(f.rollers)
    unrollCurl!.style.transform = `scaleX(${f.sheetScaleX})`
    // Without a shelf curtain the lower roller reveals the paper by clipping it.
    // The title has its own scrollport and its bottom edge differs from the reader’s.
    for (const sheet of [wrap(), frontSheet()]) {
      if (!sheet) continue
      const bottom = sheet.getBoundingClientRect().bottom
      sheet.style.clipPath = `inset(0 -40px ${Math.max(0, bottom - axis)}px -40px)`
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
    for (const a of handed) { try { a.cancel() } catch { /* gone */ } }
    handed = []
    curtain?.remove(); curtain = behind = turning = null
    made = false
    const api = window as unknown as { __tinctScrollOpen?: ScrollOpen }
    if (api.__tinctScrollOpen === handOver) delete api.__tinctScrollOpen
    for (const r of [top, curl]) { r.style.opacity = ''; r.style.transform = ''; r.style.clipPath = '' }
    for (const sheet of [wrap(), frontSheet()]) if (sheet) sheet.style.clipPath = ''
    for (const e of root.querySelectorAll<HTMLElement>(SHEET_PARTS)) e.style.visibility = ''
    // The paper is fully exposed. Let the margin rail measure its final click area.
    tellGeometry()
    paintBar(bar.value(performance.now()))
    const y = scroller()?.scrollTop ?? 0
    if (!scrolledDuringOpen) bar.forget(y, performance.now())
    else if (bar.sample(y, performance.now())) { byPointer = false; tellHeader(bar.state); animateBar() }
    // A panel opened (or the pointer came to the top) during the unroll: the bar takes the header's state now.
    takeHeader()
    takeTimeline(1500)
  }
  /**
   * The opening handed over by the shelf's flight (?opening=2; opening/scrollFlight.ts): the same frames, from 1500 to
   * 3600, made now as keyframes and held on the first; the flight starts them against the moment the book tips.
   */
  let handOver: ScrollOpen | null = null
  const handedOpen = (): boolean => {
    const w = wrap(), h = header()
    if (!w || !h) return false
    const FROM = SCROLL_OPEN.unroll, DUR = SCROLL_OPEN.end - FROM
    const sheetTop = g.top + g.d / 2
    made = true
    // What lies behind the sheet, from the lower roller's axis down: the room's colour, and the library's picture.
    curtain = document.createElement('div'); curtain.className = 'nr-scroll-curtain'
    curtain.style.cssText = `position:fixed;left:0;top:${sheetTop}px;width:${innerWidth}px;height:${innerHeight}px;overflow:hidden;z-index:41;pointer-events:none;will-change:transform;background:${getComputedStyle(root).backgroundColor};`
    behind = document.createElement('div')
    behind.style.cssText = `position:absolute;left:0;top:${-sheetTop}px;width:${innerWidth}px;height:${innerHeight}px;will-change:transform;`
    curtain.append(behind)
    layer.insertBefore(curtain, top)
    const shelf = document.querySelector<HTMLImageElement>('img[data-nr-opening-shelf]')
    const picture = shelf ? shelf.cloneNode() as HTMLImageElement : null
    if (picture) {
      picture.removeAttribute('data-nr-opening-shelf'); picture.setAttribute('data-nr-scroll-curtain-picture', '')
      picture.style.cssText = `position:absolute;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px;will-change:opacity;`
      behind.append(picture)
    }
    openFrame(FROM)
    // Over the title page's sheet (z 40) as over the chapter's: the curtain, and the lower roller on it.
    for (const e of [unroll, unrollCurl]) if (e) e.style.zIndex = '42'
    // The lower roller's grain turns as it runs: a strip of it as long as the run, moved inside the roller.
    const grain = unroll?.querySelector<HTMLElement>('.grain')
    if (unroll && grain) {
      unroll.classList.add('is-handed')
      turning = document.createElement('i'); turning.style.height = `${g.d + innerHeight + 70 - g.top}px`
      grain.append(turning)
    }
    const parts = [top, unroll, unrollCurl, curl, curtain, behind, turning].filter((e): e is HTMLElement => !!e)
    const n = Math.round(DUR / (1000 / 60)), tracks = parts.map(() => [] as Keyframe[])
    for (let i = 0; i <= n; i++) {
      openFrame(FROM + DUR * i / n)
      parts.forEach((e, k) => tracks[k].push({ offset: i / n, transform: e.style.transform || 'none', opacity: e.style.opacity || '1' }))
    }
    openFrame(FROM)
    const hold = (a: Animation) => { a.pause(); handed.push(a); return a }
    const runs = parts.map((e, k) => hold(e.animate(tracks[k], { duration: DUR, easing: 'linear', fill: 'both' })))
    // The bar comes with its room (as Book mode's): quiet, as after a page turn, while the library's picture dissolves.
    paintBar({ bar: QUIET, modes: 0, lift: Number((-6 * (1 - QUIET)).toFixed(2)) })
    const fade: KeyframeAnimationOptions = { duration: SCROLL_OPEN.dissolveMs, easing: SCROLL_OPEN.dissolveEase, fill: 'both' }
    const bars = hold(h.animate([{ opacity: 0 }, { opacity: 1 }], fade))
    const away = picture ? hold(picture.animate([{ opacity: 1 }, { opacity: 0 }], fade)) : null
    let played = false
    const api: ScrollOpen = {
      play(start: ScrollOpenStart) {
        if (played || !opening) return
        played = true
        for (const r of runs) startAfterTip(r, start, FROM - SCROLL_OPEN.tip)
        startAfterTip(bars, start, SCROLL_OPEN.dissolveAt - SCROLL_OPEN.tip)
        if (away && start.picture !== false) startAfterTip(away, start, SCROLL_OPEN.dissolveAt - SCROLL_OPEN.tip)
        else picture?.remove()
        void Promise.all(runs.map(r => r.finished.catch(() => undefined))).then(() => { if (opening && handOver === api) openEnd() })
      },
    }
    handOver = api
    // The overlay left without starting it (an interruption, a give-up): the scroll unrolls now, over the room alone.
    const html = document.documentElement
    const left = new MutationObserver(() => { if (!html.hasAttribute('data-nr-book-opening')) { left.disconnect(); api.play({ at: null, lead: SCROLL_OPEN.tip - FROM, picture: false }) } })
    left.observe(html, { attributes: true, attributeFilter: ['data-nr-book-opening'] })
    stopOpen = () => left.disconnect()
    const say = () => {
      if (!opening || handOver !== api) return
      ;(window as unknown as { __tinctScrollOpen?: ScrollOpen }).__tinctScrollOpen = api
      window.dispatchEvent(new Event(SCROLL_OPEN_READY))
    }
    // Said once the picture's copy can be drawn (it is the shelf's own, already decoded there).
    if (picture) picture.decode().then(say, say); else say()
    return true
  }
  /** The opening's own time where it starts: with no flight from the shelf, the rollers appear at once. */
  const OPEN_FROM = 1500
  if (options.arrive === 'unroll') {
    opening = true
    root.setAttribute('data-nr-scroll-open', '1')
    root.setAttribute('data-nr-scroll-arrive', 'unroll')
    const html0 = document.documentElement
    if (manualClock()) {
      // the whole timeline, exactly as the reference's, for the frame checks; the scene stays until the page goes
      play('scroll-open', { dur: 3600, frame: openFrame })
    } else if (html0.hasAttribute('data-nr-scroll-flight') && html0.hasAttribute('data-nr-book-opening') && !options.reducedMotion && handedOpen()) {
      // made and held: the shelf's flight starts it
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

  if (!opening) takeTimeline(1500)

  return {
    relayout,
    destroy() {
      gone = true; window.clearTimeout(timelineTimer); root.removeAttribute('data-nr-scroll-tl')
      stopOpen?.()
      if (opening) openEnd()
      offRead(); offEnd()
      cancelAnimationFrame(raf); cancelAnimationFrame(barRaf)
      clearTimeout(progressTimer)
      delete root.dataset.nrScrolling
      document.removeEventListener('scroll', onScroll, { capture: true })
      document.removeEventListener(READER_REANCHOR_EVENT, onReanchor, { capture: true })
      window.removeEventListener('pointermove', pointerAway)
      window.removeEventListener('pointerdown', pressTop, { capture: true })
      for (const name of INPUTS) window.removeEventListener(name, input, { capture: true })
      for (const name of PRESSES) window.removeEventListener(name, press, { capture: true })
      resize.disconnect(); mutations.disconnect(); headerSeen.disconnect()
      layer.remove()
      for (const e of root.querySelectorAll(SHEET_PARTS)) e.remove()
      const h = header()
      if (h) for (const p of ['--nr-sb-bar', '--nr-sb-modes', '--nr-sb-lift']) h.style.removeProperty(p)
      root.style.removeProperty('--nr-scroll-desk')
      root.style.removeProperty('--nr-scroll-axis')
      const pp = paper(); if (pp) pp.style.paddingBottom = ''
      for (const e of root.querySelectorAll<HTMLElement>('.book-scroll-chapter, .continuous-reader-window')) { e.style.removeProperty('--nr-scroll-cut'); e.removeAttribute('data-nr-scroll-start') }
      root.removeAttribute('data-nr-scroll'); root.removeAttribute('data-nr-scroll-ease'); root.removeAttribute('data-nr-scroll-bar'); root.removeAttribute('data-nr-scroll-open'); root.removeAttribute('data-nr-scroll-arrive')
      root.dispatchEvent(new CustomEvent('nr-scroll-bar', { detail: { quiet: false, gone: true } }))
    },
  }
}

export { QUIET }
