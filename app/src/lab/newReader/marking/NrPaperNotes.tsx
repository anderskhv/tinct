/**
 * The phone's notes on blank paper (paperNote.ts): their marks, a press held on blank paper that makes one, and a tap on
 * a mark that opens it. The marks lie under the page's words and under a turning page (which carries its own print of
 * them), and take no touch themselves: a swipe that starts on one folds the page like any other.
 *
 * Held, the mark appears under the finger; the note opens as the finger lifts, since iOS brings the keyboard up only
 * for a touch that ends. A finger that moves is a swipe, and a word under the finger is selected as before (LabPassage).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'
import type { NrNumbered } from './NrMarginNumbers'
import { NR_PAPER_LETTER, paperSpotAt, placePaperNotes, type PaperMark, type PaperSpot } from './paperNote'

/** As long as the platform's own long press: a rest of the thumb on the paper is no note. */
export const NR_PAPER_HOLD_MS = 450
const SLOP = 8, TAP_MS = 500, REACH = 20

/** A press on blank paper: LabPassage selects no word near it, and NrPageSlide lets a slow finger fold the page from it. */
export interface NrPaperPress extends PointerEvent { nrPaper?: boolean }

const pageWrap = () => document.querySelector('.lab[data-new-reader="1"] .lab-page-wrap:not(.nr-slide-layer *)')

export interface NrPaperNotesProps {
  items: readonly NrNumbered[]
  layoutKey: string
  openId?: string | null
  /** Off while anything lies over the page or is being selected. */
  enabled: boolean
  onNote: (spot: PaperSpot) => void
  onOpen: (id: string) => void
}

export function NrPaperNotes({ items, layoutKey, openId, enabled, onNote, onOpen }: NrPaperNotesProps) {
  const t = useReaderText()
  const [marks, setMarks] = useState<PaperMark[]>([])
  const [pending, setPending] = useState<PaperSpot | null>(null)
  const live = useRef({ items, onNote, onOpen, enabled })
  live.current = { items, onNote, onOpen, enabled }

  const placed = useRef(marks)
  const measure = useRef(() => {})
  measure.current = () => {
    const got = placePaperNotes(pageWrap(), live.current.items), was = placed.current
    if (was.length === got.length && was.every((mark, i) => mark.id === got[i].id && !(Math.abs(mark.x - got[i].x) >= .5 || Math.abs(mark.y - got[i].y) >= .5))) return
    placed.current = got
    setMarks(got)
  }
  // Every render of the reader may have moved the words. With no notes nothing is measured.
  useLayoutEffect(() => {
    if (!items.length && !placed.current.length) return
    measure.current()
    const frame = requestAnimationFrame(() => measure.current())
    return () => cancelAnimationFrame(frame)
  })
  useEffect(() => {
    const again = () => measure.current()
    const late = window.setTimeout(again, 150)
    window.addEventListener('resize', again)
    document.fonts?.addEventListener?.('loadingdone', again)
    return () => { window.clearTimeout(late); window.removeEventListener('resize', again); document.fonts?.removeEventListener?.('loadingdone', again) }
  }, [layoutKey])

  useEffect(() => {
    let press: { id: number; x: number; y: number; at: number; target: EventTarget | null; timer: number; mark?: string; spot?: PaperSpot; held?: boolean } | null = null
    const end = () => { if (press) window.clearTimeout(press.timer); press = null }
    /** The press is a note's: the passage neither turns nor selects with it, and no page folds. */
    const take = () => {
      const { target, id } = press!
      target?.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: id, pointerType: 'touch' }))
      document.dispatchEvent(new Event('nr-press-taken'))
    }
    const down = (event: PointerEvent) => {
      if (press) { end(); setPending(null); return }
      const target = event.target instanceof Element ? event.target : null
      if (!event.isPrimary || event.button > 0 || !live.current.enabled || !target?.closest('.lab[data-new-reader="1"]')) return
      if (target.closest('.nr-header, button, a, input, textarea, select, [role="dialog"], [contenteditable="true"]')) return
      const { clientX: x, clientY: y } = event
      const mark = placed.current.map(at => ({ id: at.id, far: Math.hypot(at.x - x, at.y - y) })).filter(at => at.far <= REACH).sort((a, b) => a.far - b.far)[0]?.id
      const spot = mark ? null : paperSpotAt(pageWrap(), x, y)
      if (!mark && !spot) return
      ;(event as NrPaperPress).nrPaper = true
      const mine = press = { id: event.pointerId, x, y, at: event.timeStamp, target: event.target, timer: 0, mark, spot: spot ?? undefined }
      if (spot) mine.timer = window.setTimeout(() => {
        if (press !== mine) return
        take()
        press = mine
        press.held = true
        setPending(spot)
        try { navigator.vibrate?.(8) } catch { /* not every phone */ }
      }, NR_PAPER_HOLD_MS)
    }
    const move = (event: PointerEvent) => {
      if (!press || press.held || event.pointerId !== press.id) return
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > SLOP) end()
    }
    const up = (event: PointerEvent) => {
      if (!press || event.pointerId !== press.id || !event.isTrusted && event.type === 'pointercancel') return
      const { held, mark, spot, at } = press
      const opens = event.type === 'pointerup' && (held || !!mark && event.timeStamp - at <= TAP_MS)
      if (opens || held) {
        event.stopPropagation()
        if (!held) take()
        // The click a browser makes of this touch would land on the note's own sheet.
        const swallow = (click: Event) => { click.preventDefault(); click.stopPropagation() }
        document.addEventListener('click', swallow, { capture: true, once: true })
        window.setTimeout(() => document.removeEventListener('click', swallow, true), 350)
      }
      end()
      // In this same touch, or iOS keeps the keyboard down.
      flushSync(() => {
        setPending(null)
        if (!opens) return
        if (held && spot) live.current.onNote(spot)
        else if (mark) live.current.onOpen(mark)
      })
    }
    // Held still, some browsers offer a menu of their own.
    const menu = (event: Event) => { if (press) event.preventDefault() }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    window.addEventListener('contextmenu', menu, true)
    return () => {
      end()
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
      window.removeEventListener('contextmenu', menu, true)
    }
  }, [])

  return <div className="nr-paper-notes" data-testid="nr-paper-notes">
    {marks.map(mark => <button key={mark.id} type="button" className={`nr-paper-note${openId === mark.id ? ' is-open' : ''}`} data-testid="nr-paper-note" data-anchor={mark.id}
      aria-label={t('nr.note.label' as ReaderCopyKey)} style={{ left: mark.x, top: mark.y }} onClick={() => onOpen(mark.id)} dangerouslySetInnerHTML={{ __html: NR_PAPER_LETTER }} />)}
    {pending && <span className="nr-paper-note is-new" data-testid="nr-paper-note-new" style={{ left: pending.x, top: pending.y }} dangerouslySetInnerHTML={{ __html: NR_PAPER_LETTER }} />}
  </div>
}
