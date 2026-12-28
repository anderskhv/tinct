export function watchSheetSwipe(root: HTMLElement, from: 'title' | 'chapter', turn: () => void) {
  const title = from === 'title'
  const atEdge = (box: HTMLElement) => title
    ? box.scrollTop + box.clientHeight >= box.scrollHeight - 2
    : box.scrollTop <= 2
  let start: { box: HTMLElement; point: Touch } | null = null
  const cancel = () => { start = null }
  const begin = (event: TouchEvent) => {
    cancel()
    const target = event.target
    if (event.touches.length !== 1 || !(target instanceof Element) ||
      target.closest('button, a, select, textarea, input, [contenteditable="true"], .nr-card, .nr-margin-note')) return
    const box = target.closest<HTMLElement>(title ? '.nr-front.is-sheet' : '.continuous-reader')
    if (box && atEdge(box)) start = { box, point: event.touches[0] }
  }
  const end = (event: TouchEvent) => {
    const first = start
    cancel()
    const last = event.changedTouches[0]
    if (!first || !last || first.point.identifier !== last.identifier || event.touches.length ||
      !root.contains(first.box) || !atEdge(first.box) || window.getSelection()?.isCollapsed === false) return
    const distance = title ? first.point.clientY - last.clientY : last.clientY - first.point.clientY
    if (distance >= 40 && distance > Math.abs(last.clientX - first.point.clientX)) turn()
  }
  const options = { passive: true, capture: true }
  root.addEventListener('touchstart', begin, options)
  root.addEventListener('touchend', end, options)
  root.addEventListener('touchcancel', cancel, options)
  return () => {
    root.removeEventListener('touchstart', begin, true)
    root.removeEventListener('touchend', end, true)
    root.removeEventListener('touchcancel', cancel, true)
  }
}
