/**
 * The seam between today's reader and the new reader (docs/design/reader-redesign/build/FLAG.md § 5).
 *
 * The new reader's code lives in `newReader/` and reaches the page only through `import()`, so a reader with the
 * switch off never downloads it. Shared components that both readers draw from (the chapter heading and chapter end,
 * which the paginators also measure) ask this context whether the new face is on; with the switch off it is `null`
 * and they draw exactly what they drew before. Only types are imported from `newReader/` here: this file adds
 * nothing of the new reader to the first page (readerInitialGraph.test.ts).
 */
import { pageLocation } from './readerFrame'
import { createContext, createElement, useContext, useEffect, useRef, useState } from 'react'
import type { NrCoreModule, NrSeam } from './newReader/core/seam'
import type { NrAiModule } from './newReader/ai/seam'
import type { NrPanelsModule } from './newReader/panels'
import { provideNrAiSettingsModules } from './nrAiSettingsModules'
/** S7's panel-only module (types only here, as above). */
type NrLaterModule = typeof import('./newReader/editions/later')

/** Slice S6's module (the title page, the quiet lines, The End). */
export type NrOpeningModule = typeof import('./newReader/opening')

/** The new reader's seam for the open book; `null` whenever the switch is off. */
export const NewReaderSeamContext = createContext<NrSeam | null>(null)

// AI settings opened outside LabApp's tree (openAiSettingsLayer) draws the new reader's card from these modules. The
// import() stays here, in the reader's entry, so no other bundle entry reaches the new reader (nrAiSettingsModules.ts).
provideNrAiSettingsModules(() => Promise.all([import('./newReader/panels'), import('./newReader/ai')]))

export function useNewReaderSeam(): NrSeam | null {
  return useContext(NewReaderSeamContext)
}

let loadedCore: NrCoreModule | null = null
let loadedPanels: NrPanelsModule | null = null
let panelsSettled = false
// Vite dispatches preloadError before the import settles. Let that attempt's
// scheduled reload yield to the explicit retry, without disabling later recovery.
let handledFailures = 0
export function readerRecoveryCount(): number { return handledFailures }
/** An optional part failed to load and its caller goes on without it. */
export const countHandledFailure = () => { handledFailures++ }

/** A missing optional cover must leave the last page and its controls in place.
 * Vite may resolve a prevented preload failure with an empty module. */
export async function loadFinishedView() {
  const view = await import('./newReader/opening/NrFinished').catch(() => null)
  if (!view?.default) { handledFailures++; return null }
  return view.default
}

/** Independent of the failed modules. Reader stays mounted behind a menu
 * failure. A failed core never mounts the reader until the user chooses. */
export function ReaderLoadRecovery({ core, onContinue, beforeReload }: {
  core?: boolean
  onContinue: () => void
  beforeReload?: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current
    node?.showModal()
    return () => node?.close()
  }, [])
  // A browser can remember a failed module URL for the life of the document.
  // Only an explicit reload gets a fresh module map and the current asset names.
  return createElement('dialog', {
    ref, className: 'lab-reader-load-error', 'data-testid': 'nr-load-recovery',
    'aria-labelledby': 'nr-load-reason', style: { position: 'fixed', margin: 0 },
    onCancel: (event: React.SyntheticEvent) => { event.preventDefault(); if (!core) onContinue() },
  },
  createElement('p', { id: 'nr-load-reason' }, core ? 'The new reader couldn’t load.' : 'The reader’s menus couldn’t load.'),
  createElement('button', { type: 'button', className: 'lab-reader-load-action', onClick: () => {
    beforeReload?.()
    pageLocation().reload()
  } }, 'Reload and try again'),
  createElement('button', { type: 'button', className: 'lab-reader-load-action', onClick: onContinue },
    core ? 'Use the standard reader this time' : 'Keep reading'))
}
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
 * when the switch is on, so the reader never paints today's face first. A failed load asks before falling back.
 */
export function loadNewReaderCore(): Promise<NrCoreModule | null> {
  if (!loading) {
    // The initial is part of the text. Panels can wait until there is a page to read.
    const initials = import('./newReader/initials/initials.json').catch(() => null)
    // The marking (slice S3, newReaderMarkingSeam.ts) is asked for by LabApp once the first page is ready (V3).
    // Slice S6's module (title page, quiet lines, The End) is asked for beside them and waits the first page only for a
    // first opening from the library, whose first paint is the title page (V3: the switch-on start stays within 10 %).
    const opening = import('./newReader/opening').catch(() => null).then(module => {
      loadedOpening = module
      openingSettled = true
      for (const listener of [...openingListeners]) listener()
      return module
    })
    const waitOpening = firstOpeningWaiting()
    // Start the optional art and the desktop board alongside the core. Neither should add
    // a network round trip after React mounts, or gate the first page if offline.
    if (waitOpening) void import('./newReader/opening/titleEngravings').catch(() => null)
    if (document.documentElement.hasAttribute('data-nr-delight-opening')) {
      void import('./newReader/delight/flyController').catch(() => null)
    }
    loading = import('./newReader/core')
      .then(async module => { await initials; if (waitOpening) await opening; await module.prepareNewReaderCore(); loadedCore = module; return module })
      .catch(() => { handledFailures++; return null })
  }
  return loading
}

let panelsRequested = false
/** Keep settings and the contents list out of the first text paint. The original PDF
 * viewer requests them on mount because it has no paginated reader-ready event. */
export function requestNewReaderPanels(): void {
  if (panelsRequested) return
  panelsRequested = true
  void import('./newReader/panels').catch(() => null).then(module => {
    if (!module) handledFailures++
    loadedPanels = module ?? null
    panelsSettled = true
    for (const listener of [...panelsListeners]) listener()
  })
}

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

let loadedLater: NrLaterModule | null = null
let laterLoading: Promise<NrLaterModule | null> | null = null
const laterListeners = new Set<() => void>()

/**
 * Slice S7's panel-only parts (the edition panel, the Bible's contents, reference search and translations;
 * `newReader/editions/later.ts`), asked for once the first page is up, or at once when a panel that needs them opens.
 * They never wait the first page (S1's V2, V3). A failed load leaves those panels without S7's parts.
 */
export function loadNewReaderLater(): Promise<NrLaterModule | null> {
  if (!laterLoading) {
    laterLoading = import('./newReader/editions/later')
      .then(module => { loadedLater = module; return module })
      .catch(() => null)
      .then(module => { for (const listener of [...laterListeners]) listener(); return module })
  }
  return laterLoading
}

/** S7's panel-only parts once loaded, else `null`; a component that draws them re-renders when they arrive. */
export function useNewReaderLater(): NrLaterModule | null {
  const [, arrived] = useState(0)
  useEffect(() => {
    if (loadedLater) return
    const listener = () => arrived(n => n + 1)
    laterListeners.add(listener)
    return () => { laterListeners.delete(listener) }
  }, [])
  return loadedLater
}

// Slice S4 (newReader/ai): the AI cards, chat, Talk and settings. Asked for once the core has loaded, never before the
// first paint (V3); LabApp redraws when it arrives (useNewReaderAi). Only types of it are imported here.
let loadedAi: NrAiModule | null = null
let aiLoading: Promise<NrAiModule | null> | null = null
const aiListeners = new Set<() => void>()
let aiFailed = false

/** A cold chapter card waits for the module. Only a failed import needs the legacy sheet. */
export function newReaderAiFailed(): boolean { return aiFailed }

export function loadNewReaderAi(): Promise<NrAiModule | null> {
  if (!aiLoading) {
    aiLoading = import('./newReader/ai')
      .then(module => { loadedAi = module; return module })
      .catch(() => { aiFailed = true; return null })
      .then(module => { aiListeners.forEach(listener => listener()); return module })
  }
  return aiLoading
}

/** The AI module while the switch is on: `null` until it has loaded (or with the switch off, when it is never asked). */
export function useNewReaderAi(on: boolean): NrAiModule | null {
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!on || loadedAi) return
    const listener = () => redraw(n => n + 1)
    aiListeners.add(listener)
    // Asked for once the reader is ready, so the AI module never competes with the first page (V3: navigation start
    // to data-reader-ready with the switch on within 1.10 of off). A reader that never says ready still gets it.
    const ready = () => document.querySelector('[data-testid="lab-root"][data-reader-ready="true"]') != null
    let done = false
    const load = () => { if (done) return; done = true; observer?.disconnect(); window.clearTimeout(late); void loadNewReaderAi() }
    const observer = typeof MutationObserver === 'function' ? new MutationObserver(() => { if (ready()) load() }) : null
    const late = window.setTimeout(load, 4000)
    if (ready()) load()
    else observer?.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-reader-ready'] })
    return () => { aiListeners.delete(listener); observer?.disconnect(); window.clearTimeout(late) }
  }, [on])
  return on ? loadedAi : null
}
