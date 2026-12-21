import { useLayoutEffect, useRef } from 'react'
import './frontispiece.css'

/** One stamp on the page, including in the turn's cloned strips. Load the catalogue only
 * for a visible opening. The large Moby-Dick plate has its own book-specific CSS mask. */
export function NrFrontispiece({ bookId, phone = false }: { bookId: string; phone?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const ship = !phone && bookId === 'moby-dick'
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || ship) return
    let disposed = false
    void import('./titleEngravings').then(({ engraving }) => {
      if (disposed) return
      const svg = engraving(bookId)
      if (!svg) return
      const mask = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
      node.style.maskImage = mask
      node.style.webkitMaskImage = mask
      node.dataset.ink = 'ready'
    }).catch(() => { /* An offline book still opens at once. */ })
    return () => { disposed = true }
  }, [bookId, ship])
  return <span key={bookId} ref={ref} aria-hidden="true"
    className={phone ? 'nr-opening-vignette' : 'nr-frontispiece'}
    data-ink={ship ? 'whaler' : undefined} />
}

/** Fit into the existing chapter head, without changing its line boxes or the first paragraph.
 * Long headings keep their usual setting. The phone drops the cut before squeezing the name. */
export function openingFit(measure: number, name: number | null, unit: number, phone: boolean, links = 0) {
  // A standalone title is enlarged, unlike the small unit above a subtitle.
  const unitOnly = name === null
  name ??= 1
  if ((unitOnly && unit * 1.28 > measure) || measure <= 0 || name <= 0 || unit <= 0 || unit > measure || name > measure) return null
  const gap = 16
  const width = Math.min(112, Math.floor(measure / 3))
  const scale = Math.min(2.75, (measure - 4) / name)
  if (scale < 1.15) return null
  const free = measure - Math.max(name * scale, unit * (unitOnly ? 1.28 : .7), links) - gap
  return { scale, width: phone && free >= 80 ? Math.min(width, Math.floor(free)) : 0 }
}
