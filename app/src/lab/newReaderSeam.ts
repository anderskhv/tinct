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
  // The panels (slice S2) load beside the core; a failed panel load leaves today's panels.
  loading ??= Promise.all([import('./newReader/core'), import('./newReader/panels').catch(() => null)])
    .then(async ([module, panels]) => { await module.prepareNewReaderCore(); loadedCore = module; loadedPanels = panels; return module })
    .catch(() => null)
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
