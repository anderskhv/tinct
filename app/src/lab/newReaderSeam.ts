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
import type { NrChatTalkModule } from './newReader/ai/chat/module'

/** The new reader's seam for the open book; `null` whenever the switch is off. */
export const NewReaderSeamContext = createContext<NrSeam | null>(null)

export function useNewReaderSeam(): NrSeam | null {
  return useContext(NewReaderSeamContext)
}

let loadedCore: NrCoreModule | null = null
let loading: Promise<NrCoreModule | null> | null = null

/**
 * Loads the new reader's core (its components, styles and data) once. `main.tsx` awaits it before the first render
 * when the switch is on, so the reader never paints today's face first. A failed load leaves today's face.
 */
export function loadNewReaderCore(): Promise<NrCoreModule | null> {
  if (!loading) {
    // The initials table is asked for beside the core, not after it: one round trip, not two (V3).
    const initials = import('./newReader/initials/initials.json').catch(() => null)
    // Chat and Talk (slice S4 part b) come beside the core, so the t's chat and Talk are ready with the first paint.
    const chatTalk = loadNewReaderChatTalk()
    loading = import('./newReader/core')
      .then(async module => { await initials; await chatTalk; await module.prepareNewReaderCore(); loadedCore = module; return module })
      .catch(() => null)
  }
  return loading
}

/** The loaded core, or `null` (not asked for, still loading, or failed). Read once per render by LabApp. */
export function newReaderCore(): NrCoreModule | null {
  return loadedCore
}

let loadedChatTalk: NrChatTalkModule | null = null
let loadingChatTalk: Promise<NrChatTalkModule | null> | null = null

/** Loads the new reader's chat and Talk (newReader/ai/chat, slice S4 part b) once; a failed load leaves production's. */
export function loadNewReaderChatTalk(): Promise<NrChatTalkModule | null> {
  loadingChatTalk ??= import('./newReader/ai/chat')
    .then(module => { loadedChatTalk = module; return module })
    .catch(() => null)
  return loadingChatTalk
}

/** The loaded chat and Talk, or `null`. Read once per render by LabApp, only when the core is on. */
export function newReaderChatTalk(): NrChatTalkModule | null {
  return loadedChatTalk
}
