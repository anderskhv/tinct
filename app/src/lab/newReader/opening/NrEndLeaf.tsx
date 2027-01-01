/**
 * The reader's last words on the book, written on the paper itself: on the blank page beside The End, or under it where the
 * last words of the text stand beside. It is the final note the closed book asks for (NrFinished.tsx), the same note kept in the same place. Only with the 3D book.
 */
import { useEffect, useState } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { NOTE_MAX_CHARS } from '../../notes/noteMarkdown'
import { useKeptNote, type KeepNote } from './keptNote'

export function NrEndLeaf({ note, onSave }: { note: string; onSave: KeepNote }) {
  const t = useReaderText()
  const [writing, setWriting] = useState(false)
  const kept = useKeptNote(note, onSave)
  // Pressed anywhere on this page or on the bare paper of The End.
  useEffect(() => {
    const begin = () => setWriting(true)
    window.addEventListener('nr-end-write', begin)
    return () => window.removeEventListener('nr-end-write', begin)
  }, [])
  return <section className="nr-end-leaf" data-testid="nr-end-leaf" aria-label={t('nr.end.noteFinal')}
    onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
    onClick={event => { event.stopPropagation(); setWriting(true) }}>
    {!writing ? note && <p>{note}</p>
      : <textarea autoFocus value={kept.text} maxLength={NOTE_MAX_CHARS} aria-label={t('nr.end.noteFinal')} placeholder={t('nr.end.noteFinal')} onChange={event => kept.write(event.target.value)} onBlur={() => { kept.rest(); setWriting(false) }}
        onFocus={event => event.target.setSelectionRange(event.target.value.length, event.target.value.length)}
        onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); event.currentTarget.blur() } }} />}
  </section>
}
