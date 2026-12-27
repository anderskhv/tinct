/**
 * Cmd+P / Ctrl+P opens the reader's own Print, and the browser's own print command (File, Print) gets the chapter laid
 * out for paper instead of a picture of the screen (Anders, 27 Dec 2026: "you should always be able to print, but the
 * format for print should always be the scroll reader"). In the reader's first files, so nothing else is loaded here.
 */
import { useEffect, useRef } from 'react'

export function printShortcut(event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>): boolean {
  if (event.altKey || event.shiftKey || event.ctrlKey === event.metaKey) return false
  const key = event.key.toLowerCase()
  // A Danish or Dvorak board says its own letter; only a board with no Latin letters goes by the key's place.
  return key === 'p' || event.code === 'KeyP' && !/^[a-z]$/.test(key)
}

/** `open` shows the choices. `lay` lays the chapter out at once, for the browser's own print command. */
export function usePrintCommand(open: () => void, lay?: () => void): void {
  const latest = useRef({ open, lay })
  latest.current = { open, lay }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || !printShortcut(event)) return
      event.preventDefault()
      latest.current.open()
    }
    const before = () => latest.current.lay?.()
    window.addEventListener('keydown', onKey)
    window.addEventListener('beforeprint', before)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeprint', before) }
  }, [])
}
