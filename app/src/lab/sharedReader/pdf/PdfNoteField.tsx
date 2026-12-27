import { useEffect, useRef, useState, type FocusEvent } from 'react'
import { PhoneIcon } from '../../marginPhone/LabPhoneCard'
import { NoteField } from '../../notes/NoteField'
import { NoteView } from '../../notes/NoteView'

interface Props {
  id: string
  /** Read by screen readers; the placeholder says it on screen. */
  label: string
  placeholder: string
  value: string
  onChange: (text: string) => void
  onSave: () => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** A note already saved opens as the words written, and a tap edits them. */
  saved?: boolean
  phone?: boolean
}

/**
 * A PDF note, styled like the ask field on the other cards (approved mockup, 2 Nov 2026) and written in the books' own
 * note field, with its bold, italic and bullets (Anders, 27 Dec 2026). A saved note reads formatted until tapped.
 */
export function PdfNoteField({ id, label, placeholder, value, onChange, onSave, onBlur, saved = false, phone = false }: Props) {
  const [editing, setEditing] = useState(() => !saved || !value.trim())
  const field = useRef<HTMLElement | null>(null), opened = useRef(false)
  // A new note opens with the cursor in it, as in the books; its card may take a few frames to be placed and shown.
  useEffect(() => {
    if (!editing || phone || opened.current || value) return
    let frame = 0, tries = 0
    const reach = () => {
      const el = field.current
      if (!el || document.activeElement === el) return
      el.focus({ preventScroll: true })
      if (document.activeElement !== el && ++tries < 30) frame = requestAnimationFrame(reach)
    }
    reach()
    return () => cancelAnimationFrame(frame)
    // Once, as the card opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const el = field.current
    if (!editing || !opened.current || !el) return
    el.focus({ preventScroll: true })
    const range = document.createRange(), selection = window.getSelection()
    range.selectNodeContents(el); range.collapse(false)
    selection?.removeAllRanges(); selection?.addRange(range)
  }, [editing])
  if (!editing) return <button type="button" className="pdf-note-field__saved" data-testid="pdf-note-saved" aria-label={'Edit note: ' + value.trim()}
    onClick={() => { opened.current = true; setEditing(true) }}><NoteView>{value.trim()}</NoteView></button>
  return <form className="pdf-note-field" onSubmit={event => { event.preventDefault(); onSave() }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onBlur?.(event) }}>
    <NoteField value={value} onChange={onChange} placeholder={placeholder} ariaLabel={label} inputRef={field} className="pdf-note-field__text" testId={id} />
    <button type="submit" className="lab-pcard-send" aria-label="Save note" disabled={!value.trim()} onPointerDown={event => event.preventDefault()}><PhoneIcon name="up" /></button>
  </form>
}
