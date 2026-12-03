import { consumeDismissGesture } from '../../utils/consumeDismissGesture'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useReaderWindow } from '../useReaderWindow'
import { PhoneIcon, type LabPhoneCardProps } from '../marginPhone/LabPhoneCard'
import { desktopCardPlace, type CardBox } from './desktopCardPlace'
import { useReaderText } from '../../i18n/useReaderCopy'
import './desktopCard.css'

/** The same response body and Notebook flow as a phone card, placed outside selected ink. */
export function LabDesktopCard({ label, kind, onClose, onDelete, deleteLabel: deleteAsked, children, foot, testId = 'lab-phone-card', getAnchor, hasPassage = false, passageText, embedded = false, notebook = false }: LabPhoneCardProps & { getAnchor?: () => CardBox | null; hasPassage?: boolean; passageText?: string; embedded?: boolean }) {
  const t = useReaderText()
  const deleteLabel = deleteAsked ?? t('card.delete')
  const ref = useRef<HTMLElement | null>(null)
  const windowRef = useReaderWindow<HTMLElement>(`card-${kind}`, !embedded)
  const setRef = useCallback((node: HTMLElement | null) => { ref.current = node; windowRef(node) }, [windowRef])
  const customAnchor = useRef(getAnchor)
  customAnchor.current = getAnchor
  const close = useRef(onClose)
  close.current = onClose
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || embedded) return
    let frame = 0
    const place = () => {
      // A reader's deliberate placement wins over source remeasurement,
      // streaming replies, and scroll events; the shared hook clamps it.
      if (el.dataset.readerWindowPositioned === 'true') { el.style.visibility = ''; return }
      const top = Math.max(76, document.querySelector('.lab-header')?.getBoundingClientRect().bottom ?? 0)
      const bottom = window.innerHeight - 24
      const words = [...document.querySelectorAll('.lab .is-card-passage')]
      const boxes = words.flatMap(word => [...word.getClientRects()]).filter(box => box.width && box.height && box.bottom > top && box.top < bottom)
      // A closed/offscreen passage does not leave a response floating over unrelated text.
      const supplied = customAnchor.current?.()
      const fallback = document.querySelector('.continuous-reader-window, .lab-passage')?.getBoundingClientRect()
      el.style.visibility = customAnchor.current ? (supplied ? '' : 'hidden') : boxes.length || !hasPassage && !words.length ? '' : 'hidden'
      if (customAnchor.current && !supplied || !boxes.length && (hasPassage || words.length) && !supplied) return
      const ink = supplied ?? (boxes.length ? { left: Math.min(...boxes.map(b => b.left)), right: Math.max(...boxes.map(b => b.right)), top: Math.max(top, Math.min(...boxes.map(b => b.top))), bottom: Math.min(bottom, Math.max(...boxes.map(b => b.bottom))) } : { left: fallback?.left ?? 40, right: fallback?.right ?? window.innerWidth * .6, top: top + 20, bottom: top + 40 })
      const column = words[0]?.closest('.continuous-reader-window')?.getBoundingClientRect()
      // In Margin view use its reserved rail, even for a short selection within one line.
      const anchor = column ? { ...ink, left: Math.min(ink.left, column.left), right: Math.max(ink.right, column.right) } : ink
      const at = desktopCardPlace(anchor, { left: 20, right: window.innerWidth - 20, top, bottom })
      Object.assign(el.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, maxHeight: `${at.maxHeight}px` })
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; place() }) }
    place()
    // Passage marks are installed by the owning reader's layout effect.
    schedule()
    window.addEventListener('scroll', schedule, true)
    window.addEventListener('resize', schedule)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
    observer?.observe(el)
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule) }
  }, [getAnchor, hasPassage, kind, label, embedded])
  useEffect(() => {
    if (embedded) return
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); close.current() } }
    const outside = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (!target || ref.current?.contains(target) || target.closest?.('.lab-v2-sheet-layer, [aria-modal="true"], .lab-super-menu, .lab-pbar')) return
      consumeDismissGesture(event)
      close.current()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', outside, true) }
  }, [embedded])
  if (embedded) return <><div className="lab-pcard-body" data-testid="lab-phone-card-body">{children}</div>{foot}</>
  return <section ref={setRef} className="lab-pcard lab-desktop-card" role="dialog" aria-label={label} aria-description={passageText?.trim() || undefined} data-kind={kind} data-testid={testId} data-notebook={notebook || undefined} style={{ visibility: 'hidden' }}>
    <header className="lab-pcard-head" data-reader-window-handle>
      <span className="lab-pcard-label" data-testid="lab-phone-card-label">{label}</span>
      {onDelete && <button type="button" className="lab-pcard-bin" data-reader-window-control data-testid="lab-phone-card-delete" aria-label={deleteLabel} onClick={onDelete}><PhoneIcon name="trash" /></button>}
      <button type="button" className="lab-pcard-bin" data-reader-window-control aria-label={t('card.close')} onClick={onClose}><PhoneIcon name="close" /></button>
    </header>
    <div className="lab-pcard-body" data-reader-window-control data-testid="lab-phone-card-body">{children}</div>
    {foot && <div className="lab-desktop-card-foot" data-reader-window-control>{foot}</div>}
  </section>
}
