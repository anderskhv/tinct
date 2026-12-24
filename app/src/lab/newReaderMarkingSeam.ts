/**
 * The seam between today's reader and the new reader's marking (slice S3: the selection bar, More, the marker, notes,
 * margin numbers, cards, undo, define and share; docs/design/reader-redesign/SLICES.md).
 *
 * Like newReaderSeam.ts: the marking code lives in `newReader/marking/` and reaches the page only through `import()`,
 * requested with the new reader's core (`loadNewReaderCore`) so it is in memory before the first render. With the
 * switch off nothing here is ever loaded and `newReaderMarking()` is `null`. Only types are imported from
 * `newReader/` here.
 */
import type * as Marking from './newReader/marking'

export type NrMarkingModule = typeof Marking

let loaded: NrMarkingModule | null = null
let loading: Promise<NrMarkingModule | null> | null = null
let settled = false
const listeners = new Set<() => void>()

/** Loads the marking module once. A failed load leaves today's selection bar and marks. It never holds back the first
 * page (V3): it arrives while the reader settles, and LabApp draws again then (onNewReaderMarking). */
export function loadNewReaderMarking(): Promise<NrMarkingModule | null> {
  loading ??= import('./newReader/marking').then(module => { loaded = module; return module }).catch(() => null)
    .then(module => { settled = true; for (const listener of [...listeners]) listener(); return module })
  return loading
}

/** True once the marking module has loaded or failed. */
export function newReaderMarkingSettled(): boolean {
  return settled
}

/** Calls `listener` once the marking module has loaded or failed; returns the unsubscribe. */
export function onNewReaderMarking(listener: () => void): () => void {
  if (settled) { listener(); return () => {} }
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** The loaded marking module, or `null` (switch off, still loading, or failed). */
export function newReaderMarking(): NrMarkingModule | null {
  return loaded
}
