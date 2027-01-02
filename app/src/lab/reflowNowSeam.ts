/**
 * The lines on the page moved in this task, and what is placed by the words is asked to look again at once, not in
 * the next frame: beside the docked chat a turn sets the arriving spread at its own size just before the turning leaf
 * copies it (newReader/core/chatAside.ts, NrLeafTurn.tsx), and a mark measured a frame later would ride the leaf where
 * the words were. Listeners that wait for a frame read `reflowingNow()` during the `resize` event this sends. It stands
 * outside the new reader: the highlights are on the first page's module graph (readerInitialGraph.test.ts).
 */
let now = false

export const reflowingNow = (): boolean => now

export function tellReflowNow() {
  now = true
  try { window.dispatchEvent(new Event('resize')) } finally { now = false }
}
