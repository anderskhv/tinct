import { useEffect, useState } from 'react'
import { loadCharacters, type VerifiedCharacters } from './characterCards'

/** How long the new reader waits for an idle moment before checking the cards anyway (ms). */
export const CHARACTER_IDLE_TIMEOUT_MS = 3000

/**
 * Calls `start` once the page is idle (at most CHARACTER_IDLE_TIMEOUT_MS from now) or at the reader's first
 * selection, whichever comes first; returns the cancel.
 */
function whenIdleOrSelecting(start: () => void): () => void {
  let done = false
  const go = () => {
    if (done) return
    done = true
    stop()
    start()
  }
  const idle = typeof window.requestIdleCallback === 'function'
    ? window.requestIdleCallback(go, { timeout: CHARACTER_IDLE_TIMEOUT_MS })
    : window.setTimeout(go, CHARACTER_IDLE_TIMEOUT_MS)
  document.addEventListener('selectionchange', go)
  function stop() {
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle)
    else window.clearTimeout(idle)
    document.removeEventListener('selectionchange', go)
  }
  return () => { done = true; stop() }
}

/**
 * Preload only. An asset arriving late must never replace an open selection.
 * `deferred` (the new reader): the check starts at idle or at the first selection, not with the first page, and its
 * verdict is kept per text version (characterCards.ts verifyCharacters), so it runs once per version.
 */
export function useCharacterCards(bookId?: string, editionKey?: string, deferred = false) {
  const [loaded, setLoaded] = useState<{ key: string; data: VerifiedCharacters | null } | null>(null)
  const key = `${bookId}:${editionKey}`
  useEffect(() => {
    let current = true
    const load = () => { void loadCharacters(bookId, editionKey, deferred).then(data => { if (current) setLoaded({ key, data }) }) }
    const cancel = deferred && bookId && editionKey && typeof window !== 'undefined' ? whenIdleOrSelecting(load) : (load(), null)
    return () => { current = false; cancel?.() }
  }, [key, bookId, editionKey, deferred])
  return loaded?.key === key ? loaded.data : null
}
