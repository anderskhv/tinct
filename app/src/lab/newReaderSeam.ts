/**
 * The seam between today's reader and the new reader (docs/design/reader-redesign/build/FLAG.md § 5).
 *
 * The new reader's code lives in `newReader/` and reaches the page only through `import()`, so a reader with the
 * switch off never downloads it. Shared components that both readers draw from (the chapter heading and chapter end,
 * which the paginators also measure) ask this context whether the new face is on; with the switch off it is `null`
 * and they draw exactly what they drew before. Only types are imported from `newReader/` here: this file adds
 * nothing of the new reader to the first page (readerInitialGraph.test.ts).
 */
import { createContext, useContext, useEffect, useState } from 'react'
import type { NrCoreModule, NrSeam } from './newReader/core/seam'
import type { NrAiModule } from './newReader/ai/seam'
import { loadNewReaderMarking } from './newReaderMarkingSeam'
import type { NrPanelsModule } from './newReader/panels'

/** The new reader's seam for the open book; `null` whenever the switch is off. */
export const NewReaderSeamContext = createContext<NrSeam | null>(null)

export function useNewReaderSeam(): NrSeam | null {
  return useContext(NewReaderSeamContext)
}

let loadedCore: NrCoreModule | null = null
let loadedPanels: NrPanelsModule | null = null
let loading: Promise<NrCoreModule | null> | null = null

/**
 * Loads the new reader's core (its components, styles and data) once. `main.tsx` awaits it before the first render
 * when the switch is on, so the reader never paints today's face first. A failed load leaves today's face.
 */
export function loadNewReaderCore(): Promise<NrCoreModule | null> {
  if (!loading) {
    // The initials table is asked for beside the core, not after it: one round trip, not two (V3). The panels (slice
    // S2) load beside the core; a failed panel load leaves today's panels.
    const initials = import('./newReader/initials/initials.json').catch(() => null)
    // The marking (slice S3, newReaderMarkingSeam.ts) beside it too.
    const marking = loadNewReaderMarking()
    loading = Promise.all([import('./newReader/core'), import('./newReader/panels').catch(() => null)])
      .then(async ([module, panels]) => { await initials; await Promise.all([module.prepareNewReaderCore(), marking]); loadedCore = module; loadedPanels = panels; return module })
      .catch(() => null)
  }
  return loading
}

/** The new reader's panels (slice S2), loaded with the core; `null` until then, or with the switch off. */
export function newReaderPanels(): NrPanelsModule | null {
  return loadedPanels
}

/** The loaded core, or `null` (not asked for, still loading, or failed). Read once per render by LabApp. */
export function newReaderCore(): NrCoreModule | null {
  return loadedCore
}

// Slice S4 (newReader/ai): the AI cards, chat, Talk and settings. Asked for once the core has loaded, never before the
// first paint (V3); LabApp redraws when it arrives (useNewReaderAi). Only types of it are imported here.
let loadedAi: NrAiModule | null = null
let aiLoading: Promise<NrAiModule | null> | null = null
const aiListeners = new Set<() => void>()

export function loadNewReaderAi(): Promise<NrAiModule | null> {
  if (!aiLoading) {
    aiLoading = import('./newReader/ai')
      .then(module => { loadedAi = module; aiListeners.forEach(listener => listener()); return module })
      .catch(() => null)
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
    void loadNewReaderAi()
    return () => { aiListeners.delete(listener) }
  }, [on])
  return on ? loadedAi : null
}
