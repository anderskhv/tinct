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

/** Loads the marking module once. A failed load leaves today's selection bar and marks. */
export function loadNewReaderMarking(): Promise<NrMarkingModule | null> {
  loading ??= import('./newReader/marking').then(module => { loaded = module; return module }).catch(() => null)
  return loading
}

/** The loaded marking module, or `null` (switch off, still loading, or failed). */
export function newReaderMarking(): NrMarkingModule | null {
  return loaded
}
