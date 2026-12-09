/**
 * The seam between today's reader and the new reader (docs/design/reader-redesign/build/FLAG.md § 5).
 *
 * The new reader's code lives in `newReader/` and reaches the page only through `import()`, so a reader with the
 * switch off never downloads it. Shared components that both readers draw from (the chapter heading and chapter end,
 * which the paginators also measure) ask this context whether the new face is on; with the switch off it is `null`
 * and they draw exactly what they drew before. Only types are imported from `newReader/` here: this file adds
 * nothing of the new reader to the first page (readerInitialGraph.test.ts).
 */
import { createContext, useContext } from 'react'
import type { NrCoreModule, NrSeam } from './newReader/core/seam'
import type { NrPanelsModule } from './newReader/panels'

/** Slice S6's module (the title page, the quiet lines, The End). */
export type NrOpeningModule = typeof import('./newReader/opening')

/** The new reader's seam for the open book; `null` whenever the switch is off. */
export const NewReaderSeamContext = createContext<NrSeam | null>(null)

export function useNewReaderSeam(): NrSeam | null {
  return useContext(NewReaderSeamContext)
}

let loadedCore: NrCoreModule | null = null
let loadedPanels: NrPanelsModule | null = null
let panelsSettled = false
const panelsListeners = new Set<() => void>()
let loading: Promise<NrCoreModule | null> | null = null
let loadedOpening: NrOpeningModule | null = null
let openingSettled = false
const openingListeners = new Set<() => void>()

/** The library's first-opening hand-off is waiting for this page (read, not consumed: labReaderHandoff.ts consumes it). */
function firstOpeningWaiting(): boolean {
  try {
    const handoff = JSON.parse(window.sessionStorage.getItem('tinct:lab-reader-handoff') || 'null') as { firstOpening?: unknown } | null
    return handoff?.firstOpening === true
  } catch {
    return false
  }
}

/**
 * Loads the new reader's core (its components, styles and data) once. `main.tsx` awaits it before the first render
 * when the switch is on, so the reader never paints today's face first. A failed load leaves today's face.
 *
 * Only what paints the first page is asked for here (V3: the switch-on start within 10 % of switch-off): the core, the
 * first-page styles, the initials and slice S6's quiet lines. Everything else (the panels, the audio components, the
 * title page, their styles) is asked for once the first page is up, or at once when one of them is wanted first
 * (`loadNewReaderPanels`, the stand-ins in audio/lazy.tsx and opening/lazyFront.tsx).
 */
export function loadNewReaderCore(): Promise<NrCoreModule | null> {
  if (!loading) {
    // The initials table is asked for beside the core, not after it: one round trip, not two (V3).
    const initials = import('./newReader/initials/initials.json').catch(() => null)
    // The first page's styles, in the same wave (the core holds them too; this is the module LabApp used to ask for
    // after its first render, a request of its own late in the load).
    void import('./newReader/newReaderStyles').catch(() => null)
    // Slice S6's module (quiet lines, The End) is asked for beside them and is there for the first page. A first opening
    // from the library paints the title page first, so then the first page also waits for the front matter.
    const waitOpening = firstOpeningWaiting()
    const opening = import('./newReader/opening').catch(() => null).then(async module => {
      if (module && waitOpening) await module.loadFrontMatter()
      loadedOpening = module
      openingSettled = true
      for (const listener of [...openingListeners]) listener()
      return module
    })
    loading = import('./newReader/core')
      .then(async module => {
        await initials
        if (waitOpening) await opening
        await module.prepareNewReaderCore()
        loadedCore = module
        afterFirstPage(() => { void loadNewReaderPanels() })
        return module
      })
      .catch(() => null)
  }
  return loading
}

let panelsLoading: Promise<NrPanelsModule | null> | null = null

/**
 * The panels (slice S2) with the audio components (S5) and the title page (S6), and their styles: everything of the
 * new reader that no first page shows. Asked for once the first page is up, and at once when a panel is asked for
 * first (LabApp) or the reader first touches the page. They arrive together, so a panel that draws Audio settings
 * finds them; a failed panel load leaves today's panels.
 */
export function loadNewReaderPanels(): Promise<NrPanelsModule | null> {
  panelsLoading ??= Promise.all([
    import('./newReader/panels').catch(() => null),
    loadedCore?.loadNewReaderAudio(),
    loadedOpening?.loadFrontMatter(),
  ]).then(([module]) => {
    loadedPanels = module
    panelsSettled = true
    for (const listener of [...panelsListeners]) listener()
    return module
  })
  return panelsLoading
}

/**
 * Runs `then` once, soon after the reader first says it is ready (`data-reader-ready="true"`, what V3 times), when the
 * browser is idle, or at the reader's first touch or key before that, whichever comes first.
 */
function afterFirstPage(then: () => void): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  let done = false
  let observer: MutationObserver | null = null
  const intents = ['pointerdown', 'keydown', 'touchstart'] as const
  const run = () => {
    if (done) return
    done = true
    observer?.disconnect()
    for (const type of intents) window.removeEventListener(type, run, true)
    then()
  }
  const soon = () => {
    observer?.disconnect()
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 300 })
    else window.setTimeout(run, 50)
  }
  const ready = () => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-reader-ready') === 'true'
  for (const type of intents) window.addEventListener(type, run, { capture: true, passive: true })
  if (ready()) { soon(); return }
  if (typeof MutationObserver !== 'function') { window.setTimeout(run, 3000); return }
  observer = new MutationObserver(() => { if (ready()) soon() })
  observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-reader-ready'] })
}

/** The new reader's panels (slice S2) once loaded (`loadNewReaderPanels`); `null` until then, if they failed, or off. */
export function newReaderPanels(): NrPanelsModule | null {
  return loadedPanels
}

/** True once the panels have loaded or failed: until then the reader shows no panel of either kind. */
export function newReaderPanelsSettled(): boolean {
  return panelsSettled
}

/** Calls `listener` once the panels have loaded or failed; returns the unsubscribe. */
export function onNewReaderPanels(listener: () => void): () => void {
  if (panelsSettled) { listener(); return () => {} }
  panelsListeners.add(listener)
  return () => { panelsListeners.delete(listener) }
}

/** Slice S6's module, loaded beside the core; `null` until then, if it failed, or with the switch off. */
export function newReaderOpening(): NrOpeningModule | null {
  return loadedOpening
}

/** Calls `listener` once slice S6's module has loaded or failed; returns the unsubscribe. */
export function onNewReaderOpening(listener: () => void): () => void {
  if (openingSettled) { listener(); return () => {} }
  openingListeners.add(listener)
  return () => { openingListeners.delete(listener) }
}

/** The loaded core, or `null` (not asked for, still loading, or failed). Read once per render by LabApp. */
export function newReaderCore(): NrCoreModule | null {
  return loadedCore
}
