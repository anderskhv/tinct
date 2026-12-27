/**
 * Print's choices (approved drawing, Anders, 27 Dec 2026), the same for a book and a PDF. No window (style D): they stand in
 * the page's own margin, where notes and answers sit; a phone gets the reader's sheet, and a page too wide to leave a margin
 * the small card under the bar.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useReaderText } from '../../i18n/useReaderCopy'
import { clearPaper, type PreparedPrint, type PrintChoices } from './printPaper'
import './printPanel.css'

export type PrintScope = 'chapter' | 'marked' | 'all'
export interface PrintPanelProps {
  /** One of several chapters is open: it is what prints unless the reader says otherwise. */
  chapter: boolean
  allLabel: string
  /** Whether anything is marked, with these choices. */
  marked: (choices: PrintChoices) => boolean
  /** Lays the paper out; null when `signal` stopped it. */
  prepare: (scope: PrintScope, choices: PrintChoices, progress: (done: number, total: number) => void, signal: AbortSignal) => Promise<PreparedPrint | null>
  onClose: () => void
}

type Seat = { kind: 'margin' | 'card' | 'sheet'; top: number; left?: number; width?: number }
/** Where there is room: beside the page when its margin holds the choices (GAP from the paper's edge). */
const PANEL = 304, GAP = 40
function seatFor(panel: HTMLElement | null): Seat {
  const lab = panel?.closest('.lab'), top = Math.max(0, Math.round(document.querySelector('[data-testid="nr-header"], .lab-header')?.getBoundingClientRect().bottom ?? 0))
  if (lab?.classList.contains('is-phone')) return { kind: 'sheet', top }
  const edge = Math.max(0, ...[...document.querySelectorAll('.pdf-original-reader .pdf-original__page, .continuous-reader-window')].map(page => page.getBoundingClientRect().right))
  return edge && window.innerWidth - edge >= PANEL + GAP + 16 ? { kind: 'margin', top, left: Math.round(edge + GAP), width: PANEL } : { kind: 'card', top }
}
/** The paper stays a while after the browser's print window: a phone draws it only then. */
const LINGER = 60_000

export function PrintPanel({ chapter, allLabel, marked, prepare, onClose }: PrintPanelProps) {
  const t = useReaderText(), ref = useRef<HTMLElement>(null)
  const [choices, setChoices] = useState<PrintChoices>({ notes: true, answers: false })
  const [wanted, setWanted] = useState<PrintScope>(chapter ? 'chapter' : 'all')
  const [done, setDone] = useState<{ done: number; total: number } | null>(null)
  const [failed, setFailed] = useState(false)
  const work = useRef<AbortController | null>(null), out = useRef(false)
  const some = marked(choices), scope = wanted === 'marked' && !some ? chapter ? 'chapter' : 'all' : wanted
  const [seat, setSeat] = useState<Seat | null>(null)
  useLayoutEffect(() => {
    const place = () => setSeat(seatFor(ref.current))
    place(); window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [])
  useLayoutEffect(() => {
    if (!seat) return
    document.documentElement.dataset.printSeat = seat.kind
    return () => { delete document.documentElement.dataset.printSeat }
  }, [seat])
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement
    ref.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close.current() } }
    const after = () => { out.current = true; close.current() }
    window.addEventListener('keydown', onKey, true); window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('afterprint', after)
      work.current?.abort()
      if (!out.current) clearPaper()
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [])
  const print = async () => {
    const run = work.current = new AbortController()
    setFailed(false); setDone({ done: 0, total: 0 })
    try {
      const ready = await prepare(scope, choices, (at, total) => { if (!run.signal.aborted) setDone({ done: at, total }) }, run.signal)
      if (!ready || run.signal.aborted) return
      window.addEventListener('afterprint', () => { window.setTimeout(ready.dispose, LINGER) }, { once: true })
      ready.print()
    } catch { if (!run.signal.aborted) { clearPaper(); setFailed(true) } } finally { if (work.current === run) setDone(null) }
  }
  const busy = done !== null
  const pick = (value: PrintScope, label: string, disabled = false) => <label className={`print-pick${scope === value ? ' is-on' : ''}${disabled ? ' is-off' : ''}`}>
    <input type="radio" name="print-pages" checked={scope === value} disabled={disabled || busy} onChange={() => setWanted(value)} /><span>{label}</span></label>
  const check = (key: keyof PrintChoices, label: string) => <label className={`print-pick${choices[key] ? ' is-on' : ''}`}>
    <input type="checkbox" checked={choices[key]} disabled={busy} onChange={event => setChoices({ ...choices, [key]: event.target.checked })} /><span>{label}</span></label>
  return <>
    {seat?.kind === 'sheet' && <div className="print-dim" onClick={onClose} />}
    <section ref={ref} className="print-panel" data-testid="print-panel" role="dialog" aria-modal={seat?.kind === 'sheet' || undefined} aria-labelledby="print-title" tabIndex={-1} data-seat={seat?.kind}
      style={{ '--print-top': `${seat?.top ?? 0}px`, left: seat?.left, width: seat?.width } as CSSProperties}
      // Its keys are its own, but Cmd+P still reaches the reader, so the browser's print window never opens over it.
      onKeyDown={event => { if (!event.metaKey && !event.ctrlKey) event.stopPropagation() }}>
      <form onSubmit={event => { event.preventDefault(); if (!busy) void print() }}>
        <h2 id="print-title">{t('menu.print')}</h2>
        <fieldset><legend>{t('print.pages')}</legend>
          {chapter && pick('chapter', t('print.chapter'))}
          {pick('marked', t('print.marked'), !some)}
          {pick('all', allLabel)}
        </fieldset>
        <fieldset><legend>{t('print.beside')}</legend>{check('notes', t('print.notes'))}{check('answers', t('print.answers'))}</fieldset>
        {failed && <p role="alert">{t('print.failed')}</p>}
        <div className="print-actions">
          {busy ? <><p role="status">{done.total > 1 ? t('print.progress', { n: Math.min(done.done + 1, done.total), total: done.total }) : t('print.preparing')}</p><button type="button" className="print-stop" onClick={() => { work.current?.abort(); setDone(null) }}>{t('print.stop')}</button></>
            : <><button type="submit" className="print-go" data-testid="print-go">{t('menu.print')}</button><button type="button" className="print-cancel" onClick={onClose}>{t('print.cancel')}</button></>}
        </div>
      </form>
    </section>
  </>
}
