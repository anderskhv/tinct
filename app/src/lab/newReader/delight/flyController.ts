/**
 * Book mode's opening, the reader's side of it as one state machine (step 4b; Anders, 16 Dec 2026): everything LabApp
 * would otherwise carry. LabApp only decides that an opening is wanted, imports this module (a lazy chunk, with
 * readerOpening.ts behind it), calls `update` after each render and hands it its page turns (`forward`, `back`). The
 * reader's state is read from the root's attributes (`readState`), so LabApp carries no more than the trigger.
 *
 * Stages, written on the reader root as `data-nr-fly` (opening/styles.css):
 *   pending  the opening is being made (the book hidden; LabApp's `data-nr-fly-boot` stands for it until this loads)
 *   flyleaf  at rest on the marbled endpaper | the title page (on the right), chapter 1 under the flyleaf
 *   first    the flyleaf has turned: a blank page | chapter 1
 *   back     the flyleaf is turning back over the endpaper
 * A return flown from the shelf (`data-nr-delight-opening="flight-return"`) opens the board onto the reader's page.
 */
import { readerOpening, warmEndpaper, type ReaderOpening } from './readerOpening'
import { openingTwo } from '../opening/openingTwo'
import { BOARD_SWING_MS } from '../opening/openingScene'

/** The second opening's swing (D12): the board's 600–1800 ms of S.open played in 700 ms, from the moment the book lands. */
const SWING_FROM = 600, SWING_MS = BOARD_SWING_MS

export interface FlyState {
  /** Book mode on the desktop's leather book (spread, plate, not e-ink). */
  book: boolean
  /** The landing (the title page) is up in Book mode. */
  landing: boolean
  /** A first opening's landing, not yet seen. */
  fresh: boolean
  /** The landing is laid out and settled (LabApp's nrLandingReady). */
  landingReady: boolean
  /** The landing's title page is drawn. */
  leafReady: boolean
  settled: boolean
  laidOut: boolean
  /** The reader lands somewhere (a landing or front matter): a return's board does not open there. */
  lands: boolean
  bookId: string
  reduced: boolean
}

/** The reader's state, from the reader root (LabApp's data-* attributes). */
export function readState(root: HTMLElement | null): FlyState | null {
  if (!root) return null
  const d = root.dataset, fine = matchMedia('(hover: hover) and (pointer: fine)').matches
  const settled = d.nrSettled === 'true', laidOut = d.readerReady === 'true'
  const leafReady = !!root.querySelector('[data-testid="nr-front-landing"] [data-testid="nr-title-page"]')
  return {
    book: d.nrLayout === 'spread' && fine && d.eink !== 'true' && document.documentElement.dataset.eink !== 'true',
    landing: d.nrFlyBoot != null, fresh: d.nrFlyBoot === 'pending', landingReady: settled && laidOut && leafReady, leafReady, settled, laidOut,
    lands: d.nrFront != null, bookId: d.bookId || 'bible', reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
}

export interface FlyHooks {
  /** The library's picture may go (openingBridge ready, the spread); also when a return's board does not open here. */
  ready: () => void
  /** Back onto the landing (LabApp: setNrFront({ mode: 'land', fresh: false })). */
  land: () => void
}

type Stage = 'pending' | 'flyleaf' | 'first' | 'back' | null

export function flyController(hooks: FlyHooks) {
  const h = { ...hooks, root: () => document.querySelector<HTMLElement>('.lab[data-new-reader="1"]') }
  let s: FlyState | null = null
  let stage: Stage = null
  let op: ReaderOpening | null = null
  let busy = false
  let looking = false
  let warmed = false
  const two = openingTwo()
  // The second opening (D12): the plate's runtime and pictures are asked for while the book still flies (the opening is
  // cut from the plate), and the opening's overlay (openingRun.ts, `window.__tinctOpening`) says when the flown book
  // lies still where the reader draws it: the board opens only then.
  if (two) void import('../realism/plateRuntime').then(rt => rt.loadBookPlate(true)).catch(() => {})
  const landed = (): Promise<void> => (window as unknown as { __tinctOpening?: { landed?: () => Promise<void> } }).__tinctOpening?.landed?.() ?? Promise.resolve()
  let ret = document.documentElement.getAttribute('data-nr-delight-opening') === 'flight-return'
  const flown = () => !!document.documentElement.getAttribute('data-nr-delight-opening')?.startsWith('flight')

  const show = (next: Stage) => {
    stage = next
    const root = h.root()
    if (!root) return
    if (next) root.setAttribute('data-nr-fly', next); else root.removeAttribute('data-nr-fly')
  }
  const drop = () => { op?.dispose(); op = null }

  /** The opening's pictures, cut from the plate once it is drawn. */
  const mount = async (variant: 'after' | 'return' = 'after'): Promise<ReaderOpening | null> => {
    const root = h.root()
    if (!root || !s) return null
    const plate = two ? ':is([data-nr-plate="painting"], [data-nr-plate="fading"], [data-nr-plate="ready"]) > .nr-book-plate' : '[data-nr-plate="ready"] > .nr-book-plate'
    for (let i = 0; i < 240 && !root.querySelector(plate); i++) await new Promise((r) => requestAnimationFrame(r))
    return readerOpening({ root, bookId: s.bookId, reduced: s.reduced, variant, onPages: (pages) => { if (variant === 'after') show(stage === 'back' && pages === 'first' ? 'back' : pages) } }).catch(() => null)
  }

  const turn = async (dir: 1 | -1) => {
    busy = true
    try {
      op ??= await mount()
      if (!op) { show(dir === 1 ? 'first' : 'flyleaf'); return }
      await op.turn(dir)
    } finally { busy = false }
  }

  // The old board follows the live block during a resize. Recut its bitmap once the drag stops.
  let fullscreen = h.root()?.dataset.fullscreen
  let timer = 0
  const onResize = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (busy) { onResize(); return }
      if (stage === 'flyleaf' && op && two && flown()) {
        // The flight still covers the reader. Bake the swing at the new
        // live size, keeping the original handover and the original clock.
        const after = landed()
        drop()
        busy = true
        void mount().then(next => {
          busy = false
          if (!next || stage !== 'flyleaf' || op) { next?.dispose(); return }
          op = next
          if (flown()) void next.open(SWING_FROM, { after, span: SWING_MS })
          else next.rest()
        })
      } else if (stage === 'flyleaf') void rest()
      else if (op) drop()
    }, 250)
  }
  window.addEventListener('resize', onResize)

  const rest = async () => {
    const previous = op
    // A replacement in flight must not swallow a click on the visible title.
    if (!previous) busy = true
    try {
      const o = await mount()
      if (!o || op !== previous || (previous && busy) || stage !== 'flyleaf') { o?.dispose(); return }
      // Swap only after the new board is ready: otherwise the white page
      // beneath it flashes through as the replacement artwork is decoded.
      previous?.dispose()
      op = o
      o.rest()
    } finally { if (!previous) busy = false }
  }

  const step = () => {
    if (!s) return
    // A return flown from the shelf: the board opens onto the reader's own page.
    if (ret) {
      // Not Book mode's landing (the Bible has none): the library's picture goes once the reader has settled. The reader
      // may not render again after it settles, so look again each frame until it has (release 3: the Bible's first
      // opening waited behind the picture for the 6 s give-up when no render followed).
      if (!s.book || s.lands) {
        if (s.settled) { ret = false; show(null); h.ready() }
        else if (!looking) { looking = true; requestAnimationFrame(() => { looking = false; s = readState(h.root()); step() }) }
        return
      }
      if (stage !== 'pending') show('pending')
      if (busy || !s.settled || !s.laidOut) return
      busy = true
      void mount('return').then(async (o) => {
        const lands = two ? landed() : undefined
        ret = false; busy = false; show(null); h.ready()
        if (!o) return
        // The swing is made ready while the book still flies, and played when it lands.
        if (lands) await o.open(SWING_FROM, { after: lands, span: SWING_MS })
        else await o.open(450)
        if (!o.manual) o.dispose()
      })
      return
    }
    if (!s.book || !s.landing) { if (stage) { drop(); show(null) } return }
    if (stage === null) show(s.fresh ? 'pending' : 'flyleaf')
    // While the book flies in (on the compositor), its endpaper and its board's cover are made.
    if (two && stage === 'pending' && !warmed && s.laidOut) {
      warmed = true
      const bookId = s.bookId
      setTimeout(() => { const root = h.root(); if (root) warmEndpaper(root, bookId) }, 0)
    }
    if (busy) return
    if (stage === 'pending' && s.landingReady) {
      busy = true
      void mount().then((o) => {
        busy = false
        op = o
        const lands = two && flown() ? landed() : undefined
        show('flyleaf')
        h.ready()
        // From the library's flight the book is already on the table: S.open from t = 450 (S.fromlib hands over there).
        // The second opening (D12): the swing is made ready while the book still flies, and played when it lands.
        if (lands) void o?.open(SWING_FROM, { after: lands, span: SWING_MS })
        else void o?.open(flown() ? 450 : 0)
      })
    } else if (stage === 'flyleaf' && !op && s.leafReady && s.settled) void rest()
    else if (stage === 'back' && s.leafReady) void turn(-1)
  }

  return {
    update() {
      const root = h.root()
      // The in-app F toggle changes the page box even when the browser
      // does not resize its window. Recut the endpaper and flyleaf too.
      if (root?.dataset.fullscreen !== fullscreen) {
        fullscreen = root?.dataset.fullscreen
        onResize()
      }
      s = readState(root)
      step()
    },
    /** The page turn forward: from the title page it turns the flyleaf. */
    forward(): boolean {
      if (stage !== 'flyleaf' || busy) return false
      const bookId = s?.bookId
      void turn(1).then(() => {
        // React must leave the fresh-title hold before the next page turn.
        // Do not release it for a cancelled turn or a different book.
        if (stage === 'first' && s?.fresh && s.landing && s.bookId === bookId) h.land()
      })
      return true
    },
    /** Back from chapter 1's first page: the flyleaf turns back over the endpaper (nothing before the endpaper). */
    back(): boolean {
      // No turned leaf to bring back (the landing went away, e.g. for a whole-book card, and its pictures with it): the
      // title page comes back at rest, live, as after the opening (release 3: it stayed hidden in 'back', the links dead).
      if (!op && (stage === null || !s?.landing)) { show('flyleaf'); h.land(); return true }
      if (stage === 'first' || !s?.landing) { show('back'); h.land() }
      return true
    },
    dispose() { window.clearTimeout(timer); window.removeEventListener('resize', onResize); drop(); show(null) },
  }
}
export type FlyController = ReturnType<typeof flyController>
