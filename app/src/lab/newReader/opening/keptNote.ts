/**
 * The final note as it is written at the end of a book (NrEndLeaf.tsx, NrFinished.tsx). It is kept with every letter, as the
 * reader's other notes are: the page may be left at any moment. Nothing written saves nothing: a box only looked at follows
 * the saved note, so one opened before another device's note came in never puts its old text, or its emptiness, over it.
 * Where both were written, both are kept, the other device's first.
 */
import { useEffect, useRef, useState } from 'react'

/** `more`: the same writing goes on, one step to undo. */
export type KeepNote = (note: string, more: boolean) => void

export function useKeptNote(note: string, onSave: KeepNote | undefined) {
  const [draft, setDraft] = useState<string | null>(null)
  /** What this box saved while it was written, and what was there before: anything else came from elsewhere. */
  const known = useRef(new Set<string>()), draftNow = useRef<string | null>(null), save = useRef(onSave)
  save.current = onSave
  const keep = (text: string) => { const more = known.current.size > 1; known.current.add(text.trim()); save.current?.(text.trim(), more) }
  const write = (text: string) => {
    const before = draftNow.current ?? note
    if (draftNow.current === null) known.current = new Set([note.trim()])
    draftNow.current = text; setDraft(text)
    if (text.trim() !== before.trim()) keep(text)
  }
  useEffect(() => {
    const mine = draftNow.current
    if (mine === null || !note.trim() || known.current.has(note.trim())) return
    const both = !mine.trim() || note.includes(mine.trim()) ? note : `${note.trim()}\n\n${mine}`
    draftNow.current = both; setDraft(both); known.current.add(note.trim())
    if (both.trim() !== note.trim()) keep(both)
  }, [note])
  /** The box is left: from now on it shows what is saved. */
  const rest = () => { draftNow.current = null; known.current = new Set(); setDraft(null) }
  return { text: draft ?? note, write, rest }
}
