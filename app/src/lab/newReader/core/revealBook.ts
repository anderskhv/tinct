/** Hold the old snapshot, keeping frame callbacks free to lay out and paint the new spread. */
export function revealBook(changeLayout: () => void) {
  const html = document.documentElement
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || html.dataset.eink === 'true') {
    changeLayout()
    return
  }
  html.dataset.nrSwitchBook = 'waiting'
  const transition = document.startViewTransition(changeLayout)
  const reveal = () => {
    observer.disconnect()
    clearTimeout(timer)
    html.dataset.nrSwitchBook = 'showing'
  }
  const observer = new MutationObserver(() => {
    if (document.querySelector('.lab[data-nr-layout="spread"] .nr-book[data-nr-plate="ready"]')) reveal()
  })
  // Fall back to the CSS book if the photograph is unavailable.
  const timer = setTimeout(reveal, 1500)
  observer.observe(document.body, { attributes: true, attributeFilter: ['data-nr-plate', 'data-nr-layout'], subtree: true })
  const cleanup = () => {
    observer.disconnect()
    clearTimeout(timer)
    delete html.dataset.nrSwitchBook
  }
  void transition.finished.then(cleanup, cleanup)
}
