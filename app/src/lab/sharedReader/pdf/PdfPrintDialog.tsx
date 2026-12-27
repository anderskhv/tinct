/** "Print with notes" (26 Dec 2026), loaded only when it is opened. No window (style D, Anders, 27 Dec 2026): the choices stand
    in the page's own margin, where notes and answers sit; a phone gets the reader's sheet, and a page too wide to leave a
    margin the small card under the bar. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { pdfPrintPages, preparePdfPrint, type PdfPrintCard, type PdfPrintMark, type PdfPrintOptions, type PreparedPrint } from './pdfPrint'
import './pdfPrint.css'

export interface PdfPrintDialogProps { title: string; pages: number; marks: PdfPrintMark[]; cards: PdfPrintCard[]; bytes: () => Promise<ArrayBuffer | null>; onClose: () => void }

type Seat = { kind: 'margin' | 'card' | 'sheet'; top: number; left?: number; width?: number }
/** Where there is room: beside the page when its margin holds the choices (GAP from the paper's edge). */
const PANEL = 304, GAP = 40
function seatFor(panel: HTMLElement | null): Seat {
  const lab = panel?.closest('.lab'), top = Math.max(0, Math.round(document.querySelector('[data-testid="nr-header"], .lab-header')?.getBoundingClientRect().bottom ?? 0))
  if (lab?.classList.contains('is-phone')) return { kind: 'sheet', top }
  const edge = Math.max(0, ...[...document.querySelectorAll('.pdf-original-reader .pdf-original__page')].map(page => page.getBoundingClientRect().right))
  return edge && window.innerWidth - edge >= PANEL + GAP + 16 ? { kind: 'margin', top, left: Math.round(edge + GAP), width: PANEL } : { kind: 'card', top }
}

export default function PdfPrintDialog({ title, pages, marks, cards, bytes, onClose }: PdfPrintDialogProps) {
  const ref = useRef<HTMLElement>(null)
  const [options, setOptions] = useState<Omit<PdfPrintOptions, 'pages'>>({ layout: 'beside', highlights: true, notes: true, answers: false })
  const [wanted, setWanted] = useState<PdfPrintOptions['pages']>('marked')
  const [done, setDone] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const work = useRef<AbortController | null>(null), prepared = useRef<PreparedPrint | null>(null)
  const marked = useMemo(() => pdfPrintPages(pages, marks, cards, { ...options, pages: 'marked' }), [pages, marks, cards, options])
  const choice = marked.length ? wanted : 'all'
  const plan = useMemo(() => choice === 'marked' ? marked : pdfPrintPages(pages, marks, cards, { ...options, pages: 'all' }), [choice, marked, pages, marks, cards, options])
  const [seat, setSeat] = useState<Seat | null>(null)
  useLayoutEffect(() => {
    const place = () => setSeat(seatFor(ref.current))
    place(); window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [])
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement
    ref.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close.current() } }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      work.current?.abort(); prepared.current?.dispose()
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [])
  const print = async () => {
    const run = work.current = new AbortController()
    prepared.current?.dispose(); prepared.current = null
    setFailed(false); setDone(0)
    try {
      const file = await bytes()
      if (!file) throw new Error('No file')
      const ready = await preparePdfPrint(file, plan, options.layout, title, setDone, run.signal)
      if (!ready) return
      if (run.signal.aborted) { ready.dispose(); return }
      prepared.current = ready
      ready.print()
    } catch { if (!run.signal.aborted) setFailed(true) } finally { if (work.current === run) setDone(null) }
  }
  const total = plan.length, busy = done !== null
  const pick = (name: string, on: boolean, label: string, set: () => void, disabled = false) => <label className={`pdf-print-pick${on ? ' is-on' : ''}${disabled ? ' is-off' : ''}`}>
    <input type="radio" name={name} checked={on} disabled={disabled || busy} onChange={set} /><span>{label}</span></label>
  const check = (key: 'highlights' | 'notes' | 'answers', label: string) => <label className={`pdf-print-pick${options[key] ? ' is-on' : ''}`}>
    <input type="checkbox" checked={options[key]} disabled={busy} onChange={event => setOptions({ ...options, [key]: event.target.checked })} /><span>{label}</span></label>
  return <>
    {seat?.kind === 'sheet' && <div className="pdf-print-dim" onClick={onClose} />}
    <section ref={ref} className="pdf-print-dialog" data-testid="pdf-print-dialog" role="dialog" aria-modal={seat?.kind === 'sheet' || undefined} aria-labelledby="pdf-print-title" tabIndex={-1} data-seat={seat?.kind}
      style={{ '--print-top': `${seat?.top ?? 0}px`, left: seat?.left, width: seat?.width } as CSSProperties} onKeyDown={event => event.stopPropagation()}>
      <form onSubmit={event => { event.preventDefault(); if (!busy) void print() }}>
        <h2 id="pdf-print-title">Print with notes</h2>
        <fieldset><legend>Notes</legend>
          {pick('pdf-print-layout', options.layout === 'beside', 'Beside the page', () => setOptions({ ...options, layout: 'beside' }))}
          {pick('pdf-print-layout', options.layout === 'after', 'After each page', () => setOptions({ ...options, layout: 'after' }))}
        </fieldset>
        <fieldset><legend>Include</legend>{check('highlights', 'Highlights')}{check('notes', 'My notes')}{check('answers', 'AI answers')}</fieldset>
        <fieldset><legend>Pages</legend>
          {pick('pdf-print-pages', choice === 'marked', 'Marked', () => setWanted('marked'), !marked.length)}
          {pick('pdf-print-pages', choice === 'all', `All ${pages}`, () => setWanted('all'))}
        </fieldset>
        {failed && <p role="alert">The pages could not be prepared. Try again.</p>}
        <div className="pdf-print-actions">
          {busy ? <><p role="status">Preparing page {Math.min(done + 1, total)} of {total}</p><button type="button" className="pdf-print-stop" onClick={() => work.current?.abort()}>Stop</button></>
            : <><button type="submit" className="pdf-print-go" data-testid="pdf-print-go">Print {total} {total === 1 ? 'page' : 'pages'}</button><button type="button" className="pdf-print-cancel" onClick={onClose}>Cancel</button></>}
        </div>
      </form>
    </section>
  </>
}
