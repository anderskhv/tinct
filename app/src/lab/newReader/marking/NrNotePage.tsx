/**
 * A long note opened as a page (Anders, 1 Jan 2027, feedback item 9 and screenshot S1: "When a note in book mode becomes
 * long, it opens a full page (that is easy to close) – and maybe with chat on the side rather than at the bottom?";
 * approved mockup "Long note opens as a page").
 *
 * A sheet of the book's paper over the reader: the note on the left at reading size under "Your note · Genesis 2:1–3"
 * and the passage it is on, with B, I, list and delete at its foot; "⁂ Ask about this note" in a column on the right,
 * its thread over the follow-up field. Closed by ×, Escape or a press outside. It is an overlay: nothing under it is
 * laid out again, so the reader's place cannot move.
 *
 * One scroll area per column and none nested: the note scrolls on the left, the thread on the right. Where two columns
 * do not fit (a phone, a tablet held upright) the page is one column that scrolls as a whole, the Ask field held at its
 * foot. The note is production's note field (notes/noteEditor.ts), saved as the reader types, as in the card.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createNoteEditor, type NoteEditorHandle, type NoteEditorState } from '../../notes/noteEditor'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'
import { consumeDismissGesture } from '../../../utils/consumeDismissGesture'
import { useNrKeyboardSheet } from '../core/nrKeyboardSheet'
import type { NrNoteCardProps } from './NrNoteCard'

/** Where the page grows from and closes back into (the card's box), and whether the reader was typing in the card. */
let from: { box: DOMRect | null; typing: boolean } = { box: null, typing: false }
export function nrNotePageFrom(box: DOMRect | null, typing: boolean) { from = { box, typing } }

const still = () => document.documentElement.matches('[data-eink="true"]') || window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function NrNotePage(props: NrNoteCardProps) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement | null>(null)
  const field = useRef<HTMLDivElement | null>(null)
  const editor = useRef<NoteEditorHandle | null>(null)
  const change = useRef(props.onChange)
  change.current = props.onChange
  const closeRef = useRef(props.onClose)
  closeRef.current = props.onClose
  const [, setState] = useState<NoteEditorState>({ bold: false, italic: false, bullet: false })
  const [origin] = useState(() => { const at = from; from = { box: null, typing: false }; return at })
  useNrKeyboardSheet(ref, props.layout === 'phone')

  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    const made = createNoteEditor(el, { value: props.value, onChange: md => change.current(md), onState: setState })
    editor.current = made
    return () => { made.destroy(); editor.current = null }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { if (editor.current && editor.current.getValue() !== props.value) editor.current.setValue(props.value) }, [props.value])

  // "Reading size": the size the book's text is set in on this screen.
  useLayoutEffect(() => {
    const page = ref.current
    const word = document.querySelector('[data-testid="nr-text"] [data-testid="lab-word"]')
    const size = word ? parseFloat(getComputedStyle(word).fontSize) : NaN
    if (page && Number.isFinite(size)) page.style.setProperty('--nr-note-page-size', `${Math.max(17, Math.min(26, size))}px`)
  }, [])

  // The page grows out of the card and closes back into it.
  const box = (page: HTMLElement) => {
    const to = page.getBoundingClientRect(), at = origin.box
    if (!at || !to.width || !to.height) return null
    return [
      { transform: `translate(${at.left - to.left}px, ${at.top - to.top}px) scale(${at.width / to.width}, ${at.height / to.height})`, opacity: .4 },
      { transform: 'none', opacity: 1 },
    ]
  }
  useLayoutEffect(() => {
    const page = ref.current
    if (!page) return
    // The caret stays with a reader who was typing; otherwise the page itself takes the focus (a dialog).
    if (origin.typing && field.current) {
      field.current.focus({ preventScroll: true })
      const selection = window.getSelection()
      selection?.selectAllChildren(field.current)
      selection?.collapseToEnd()
    } else if (!page.contains(document.activeElement)) page.focus({ preventScroll: true })
    if (!page.animate || still()) return
    const frames = box(page)
    if (!frames) return
    const entering = page.animate(frames, { duration: 220, easing: 'cubic-bezier(.2,.8,.25,1)' })
    return () => entering.cancel()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const closing = useRef(false)
  const dismiss = () => {
    if (closing.current) return
    const page = ref.current
    const frames = page && typeof page.animate === 'function' && !still() ? box(page) : null
    if (!page || !frames) { closeRef.current(); return }
    closing.current = true
    page.inert = true
    const exit = page.animate([frames[1], { ...frames[0], opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'both' })
    exit.onfinish = exit.oncancel = () => { if (ref.current === page) closeRef.current() }
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Escape that ends a composition (an IME's candidate list) is not Escape for the page.
      if (event.isComposing) return
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); return }
      // The page is a modal dialog: Tab stays on it, so nothing under the scrim (a page turn) takes the focus.
      const page = ref.current
      if (event.key !== 'Tab' || !page || closing.current) return
      const stops = Array.from(page.querySelectorAll<HTMLElement>('button, textarea, input, [contenteditable="true"], [tabindex]'))
        .filter(el => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && el.getClientRects().length > 0)
      const first = stops[0], last = stops[stops.length - 1], active = document.activeElement
      if (!first) { event.preventDefault(); page.focus({ preventScroll: true }); return }
      if (!page.contains(active) || active === page) { event.preventDefault(); (event.shiftKey ? last : first).focus({ preventScroll: true }) }
      else if (event.shiftKey && active === first) { event.preventDefault(); last.focus({ preventScroll: true }) }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus({ preventScroll: true }) }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Closed, the focus goes back to the note's number beside the text (its mark), not to the top of the document.
  useEffect(() => {
    const id = props.markId
    return () => {
      // The mark can take the focus once it is drawn as closed again, which is a frame or a few later (WebKit).
      let tries = 0
      const back = () => {
        const active = document.activeElement
        if (active && active !== document.body && active.isConnected) return
        const mark = Array.from(document.querySelectorAll<HTMLElement>('button[data-anchor]')).find(el => el.dataset.anchor === id && el.getClientRects().length > 0)
        mark?.focus({ preventScroll: true })
        if (document.activeElement !== mark && ++tries < 8) window.setTimeout(back, 60)
      }
      requestAnimationFrame(back)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Follow the latest question once, then leave the reader free to scroll back (as the card does).
  const lastQuestion = useRef<Element | null>(null)
  useLayoutEffect(() => {
    const page = ref.current
    const questions = page?.querySelectorAll('.nr-card-question')
    const question = questions?.[questions.length - 1]
    if (!page || !question || lastQuestion.current === question) return
    lastQuestion.current = question
    for (let node = question.parentElement; node && node !== page.parentElement; node = node.parentElement) {
      const overflow = getComputedStyle(node).overflowY
      if (overflow !== 'auto' && overflow !== 'scroll') continue
      node.scrollTop += question.getBoundingClientRect().top - node.getBoundingClientRect().top - 8
      break
    }
  }, [props.askInline])

  const run = (name: 'bold' | 'italic' | 'bullet') => () => editor.current?.command(name)
  const hold = (event: { preventDefault(): void }) => event.preventDefault()
  const stop = (event: { stopPropagation(): void }) => event.stopPropagation()
  const where = props.where ?? t('nr.note.yours' as ReaderCopyKey)
  const ask = !!props.askField
  return (<>
    <div className="nr-note-page-scrim" data-testid="nr-note-page-scrim" aria-hidden="true"
      onPointerDown={event => { consumeDismissGesture(event.nativeEvent); event.stopPropagation(); dismiss() }} onPointerUp={stop} onClick={stop} onWheel={stop} />
    <div ref={ref} className={`nr-note-page is-${props.layout === 'phone' ? 'phone' : 'desk'}${ask ? ' has-ask' : ''}`} data-testid="nr-note-page" data-anchor={props.markId}
      role="dialog" aria-modal="true" aria-label={where} tabIndex={-1}
      onPointerDown={stop} onPointerUp={stop} onClick={stop} onWheel={stop} onTouchStart={stop} onTouchMove={stop} onTouchEnd={stop}>
      <button type="button" className="nr-note-page-x" data-testid="nr-note-page-close" aria-label={t('nr.note.closePage' as ReaderCopyKey)} title={t('nr.note.closePage' as ReaderCopyKey)} onClick={dismiss}>×</button>
      <div className="nr-note-page-sheet" data-testid="nr-note-page-sheet">
        <div className="nr-note-page-left">
          <p className="nr-note-page-where" data-testid="nr-note-page-where">{where}</p>
          {props.quote && <p className="nr-note-page-quote" data-testid="nr-note-page-quote">{props.quote}</p>}
          <div className="nr-note-page-body" data-testid="nr-note-page-body">
            <div ref={field} className="nr-note-input" data-testid="nr-card-input" data-placeholder={t('note.placeholder')} aria-label={t('nr.note.label' as ReaderCopyKey)} />
            {props.madeIn && <p className="nr-card-made-in" data-testid="nr-card-made-in">{props.madeIn}</p>}
          </div>
          <div className="nr-note-tools" data-testid="nr-note-tools" role="toolbar" aria-label={t('note.format' as ReaderCopyKey)}>
            <button type="button" className="nr-note-tool is-bold" data-testid="nr-note-tool" data-tool="bold" aria-label={t('note.bold' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('bold')}>B</button>
            <button type="button" className="nr-note-tool is-italic" data-testid="nr-note-tool" data-tool="italic" aria-label={t('note.italic' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('italic')}>I</button>
            <button type="button" className="nr-note-tool" data-testid="nr-note-tool" data-tool="list" aria-label={t('note.bulletedList' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('bullet')}>•</button>
            <button type="button" className="nr-note-tool is-remove" data-testid="nr-card-remove" aria-label={t('card.deleteNote')} title={t('card.deleteNote')} onClick={props.onDelete}>
              <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 5h11M7.2 5V3.4h3.6V5M5 5l.8 9.6h6.4L13 5" /></svg>
            </button>
          </div>
        </div>
        {ask && <div className="nr-note-page-right" data-testid="nr-note-page-ask">
          <p className="nr-note-page-ask-head"><span className="nr-note-ast" aria-hidden="true">⁂</span>{t('nr.note.askAbout' as ReaderCopyKey)}</p>
          <div className="nr-note-page-thread" data-testid="nr-note-page-thread">{props.askInline}</div>
          <div className="nr-note-page-field">{props.askField}</div>
        </div>}
      </div>
    </div>
  </>)
}
