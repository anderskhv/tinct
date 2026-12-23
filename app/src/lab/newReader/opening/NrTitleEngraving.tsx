import { useLayoutEffect, useRef } from 'react'
import './titleEngraving.css'

/** Leave a clear edge above the image and at least 16px before the first line of type
 * (including the title block's 4px inset). A smaller cut should still read as a drawing. */
export function engravingFit(room: number, measure: number, phone: boolean) {
  const edge = phone ? 12 : 24
  const width = Math.floor(Math.min(phone ? 172 : 210, measure, (room - edge - 12) * 320 / 147))
  if (width < 100) return null
  const height = width * 147 / 320
  const gap = Math.min(phone ? 39 : 49, room - height - edge)
  return { width, top: Math.max(edge, room - gap - height) }
}

/** Only spare headroom belongs to the engraving. It never participates in layout, hit testing
 * or pagination. The mask is a single image even when a page turn clones the title into strips. */
export function NrTitleEngraving({ bookId }: { bookId: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const node = ref.current
    const block = node?.parentElement
    const page = block?.closest('.nr-front-title, .nr-front-sheet, .nr-welcome')
    if (!node || !block || !page) return
    const phone = page.classList.contains('nr-welcome')
    let disposed = false, requested = false
    const place = () => {
      // Anchor to the existing positioned page, leaving the account band's containing block intact.
      // Its first line of type: on the book's page the block is as tall as the page.
      const titleBox = (block.querySelector('.nr-tp-author, .nr-tp-title') ?? block).getBoundingClientRect(), pageBox = page.getBoundingClientRect()
      const room = titleBox.top - pageBox.top
      const fit = engravingFit(room, block.clientWidth, phone)
      node.style.display = fit ? 'block' : 'none'
      if (!fit) return
      node.style.left = titleBox.left - pageBox.left + titleBox.width / 2 + 'px'
      node.style.top = fit.top + 'px'
      if (node.style.maskImage) node.style.width = fit.width + 'px'
      if (requested) return
      requested = true
      void import('./titleEngravings').then(({ engraving }) => {
        if (disposed) return
        const svg = engraving(bookId)
        if (!svg) return
        const mask = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
        node.style.maskImage = mask
        node.style.webkitMaskImage = mask
        place()
      }).catch(() => { /* An offline title is still complete without its ornament. */ })
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(page)
    observer.observe(block)
    window.addEventListener('resize', place)
    return () => {
      disposed = true
      observer.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [bookId])
  return <span ref={ref} className="nr-title-engraving" aria-hidden="true" />
}
