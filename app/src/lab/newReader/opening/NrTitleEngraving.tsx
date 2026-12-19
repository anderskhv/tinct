import { useLayoutEffect, useRef } from 'react'
import './titleEngraving.css'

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
    const width = phone ? 172 : 210
    const height = width * 147 / 320
    let disposed = false
    const place = () => {
      // Anchor to the existing positioned page, leaving the account band's containing block intact.
      const titleBox = block.getBoundingClientRect(), pageBox = page.getBoundingClientRect()
      const room = titleBox.top - pageBox.top
      const gap = Math.min(phone ? 39 : 49, room - height - (phone ? 12 : 33))
      node.style.display = gap < 12 || block.clientWidth < width ? 'none' : 'block'
      node.style.left = titleBox.left - pageBox.left + titleBox.width / 2 + 'px'
      node.style.top = room - gap - height + 'px'
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(page)
    observer.observe(block)
    window.addEventListener('resize', place)
    void import('./titleEngravings').then(({ engraving }) => {
      if (disposed) return
      const svg = engraving(bookId)
      if (!svg) return
      const mask = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
      node.style.maskImage = mask
      node.style.webkitMaskImage = mask
      node.style.width = width + 'px'
      place()
    }).catch(() => { /* An offline title is still complete without its ornament. */ })
    return () => {
      disposed = true
      observer.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [bookId])
  return <span ref={ref} className="nr-title-engraving" aria-hidden="true" />
}
