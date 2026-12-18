/**
 * Whether a book opening behind ?opening=2 is still playing over or in the reader (newReader/opening/openingRun.ts;
 * Anders, 18 Dec 2026: "my first book opening on phone was rather choppy, my second one was smooth", and the same on
 * the desktop). While it is, the reader starts none of its later loads (the panels' parts, the marking, the AI module,
 * the book saved for offline, the library's page kept for the way back): a first opening fetches and compiles them, a
 * later one has them, and under the moving book that work was the difference. They start when the opening is over.
 * Always false with the new reader's switch off, without ?opening=2 and with no opening running.
 *
 * It stands here, beside LabApp, because LabApp may import nothing of newReader/ before the first page
 * (readerInitialGraph.test.ts); the key and the attribute are openingTwo.ts's and openingRun.ts's.
 */
import { useEffect, useState } from 'react'

import { NR_OPENING_BUSY_MAX_MS, NR_OPENING_TAIL_MS, openingTwoAttribute, openingTwoRuns } from './nrOpeningBusy'

export { NR_OPENING_BUSY_MAX_MS, NR_OPENING_TAIL_MS, openingTwoRuns }

export function useNrOpeningBusy(newReader: boolean): boolean {
  const [busy, setBusy] = useState(() => newReader && typeof document !== 'undefined' && openingTwoAttribute() !== null)
  useEffect(() => {
    if (!busy) return
    let view = openingTwoAttribute() ?? ''
    let tail = 0
    const look = () => {
      const now = openingTwoAttribute()
      if (now !== null) { view = now || view; return }
      observer.disconnect()
      tail = window.setTimeout(() => setBusy(false), NR_OPENING_TAIL_MS[view] ?? 0)
    }
    const observer = new MutationObserver(look)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-nr-book-opening'] })
    const late = window.setTimeout(() => setBusy(false), NR_OPENING_BUSY_MAX_MS)
    look()
    return () => { observer.disconnect(); window.clearTimeout(late); window.clearTimeout(tail) }
  }, [busy])
  return busy
}
