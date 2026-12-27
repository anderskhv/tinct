/** "Print with notes" (26 Dec 2026; as a leaf of the book under the reader's bar, Anders, 27 Dec 2026): loaded only when it is opened. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { openPrintPreview, pdfPrintPages, preparePdfPrint, type PdfPrintCard, type PdfPrintMark, type PdfPrintOptions, type PreparedPrint, type PrintPreview } from './pdfPrint'
import './pdfPrint.css'

export interface PdfPrintDialogProps { title: string; pages: number; marks: PdfPrintMark[]; cards: PdfPrintCard[]; bytes: () => Promise<ArrayBuffer | null>; onClose: () => void }

export default function PdfPrintDialog({ title, pages, marks, cards, bytes, onClose }: PdfPrintDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [options, setOptions] = useState<Omit<PdfPrintOptions, 'pages'>>({ layout: 'beside', highlights: true, notes: true, answers: false })
  const [wanted, setWanted] = useState<PdfPrintOptions['pages']>('marked')
  const [done, setDone] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const work = useRef<AbortController | null>(null), prepared = useRef<PreparedPrint | null>(null)
  const marked = useMemo(() => pdfPrintPages(pages, marks, cards, { ...options, pages: 'marked' }), [pages, marks, cards, options])
  const choice = marked.length ? wanted : 'all'
  const plan = useMemo(() => choice === 'marked' ? marked : pdfPrintPages(pages, marks, cards, { ...options, pages: 'all' }), [choice, marked, pages, marks, cards, options])
  // The first page that carries something, as it will print.
  const shown = plan.find(entry => entry.notes.length) ?? plan.find(entry => entry.washes.length) ?? plan[0]
  const preview = useRef<Promise<PrintPreview> | null>(null), stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!shown) return
    let live = true
    preview.current ??= bytes().then(file => { if (!file) throw new Error('No file'); return openPrintPreview(file) })
    void preview.current.then(made => made.sheets(shown, options.layout)).then(sheets => { if (live) stage.current?.replaceChildren(sheets) }).catch(() => { /* Printing itself says when the file cannot be drawn. */ })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `bytes` is made afresh on every render of the reader; the file is the same.
  }, [shown, options.layout])
  useEffect(() => () => { void preview.current?.then(made => made.dispose(), () => {}) }, [])
  // It hangs from the reader's bar, wherever that ends.
  const [top] = useState(() => Math.max(0, Math.round(document.querySelector('[data-testid="nr-header"], .lab-header')?.getBoundingClientRect().bottom ?? 0)))
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) { if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '') }
    return () => { work.current?.abort(); prepared.current?.dispose() }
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
  return <dialog ref={ref} className="pdf-print-dialog" data-testid="pdf-print-dialog" aria-labelledby="pdf-print-title" style={{ '--print-top': `${top}px` } as CSSProperties}
    onCancel={event => { event.preventDefault(); onClose() }} onKeyDown={event => event.stopPropagation()}
    onClick={event => { if (event.target === ref.current) onClose() }}>
    <form onSubmit={event => { event.preventDefault(); if (!busy) void print() }}>
      <header><h2 id="pdf-print-title">Print with notes</h2><button type="button" className="pdf-print-close" aria-label="Close" onClick={onClose}>×</button></header>
      <div className={`pdf-print-stage${options.layout === 'after' && shown?.notes.length ? ' is-two' : ''}`} ref={stage} aria-hidden="true" />
      <fieldset><legend>Notes</legend>
        {pick('pdf-print-layout', options.layout === 'beside', 'Beside the page', () => setOptions({ ...options, layout: 'beside' }))}
        {pick('pdf-print-layout', options.layout === 'after', 'After each page', () => setOptions({ ...options, layout: 'after' }))}
      </fieldset>
      <fieldset><legend>Include</legend>{check('highlights', 'Highlights')}{check('notes', 'My notes')}{check('answers', 'AI answers')}</fieldset>
      <fieldset><legend>Pages</legend>
        {pick('pdf-print-pages', choice === 'marked', 'Marked', () => setWanted('marked'), !marked.length)}
        {pick('pdf-print-pages', choice === 'all', `All ${pages}`, () => setWanted('all'))}
      </fieldset>
      <footer>
        {busy ? <><p role="status">Preparing page {Math.min(done + 1, total)} of {total}</p><button type="button" className="pdf-print-stop" onClick={() => work.current?.abort()}>Stop</button></>
          : <>{failed && <p role="alert">The pages could not be prepared. Try again.</p>}<button type="submit" className="pdf-print-go" data-testid="pdf-print-go">Print {total} {total === 1 ? 'page' : 'pages'} →</button></>}
      </footer>
    </form>
  </dialog>
}
