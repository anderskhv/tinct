/** Keep the last complete Scroll frame until the replacement spread has paper, ink and a cover. */
export function revealBook(changeLayout: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.eink === 'true') {
    changeLayout()
    return
  }
  const html = document.documentElement
  html.dataset.nrSwitchBook = '1'
  const transition = document.startViewTransition(() => new Promise<void>(resolve => {
    const done = () => { observer.disconnect(); clearTimeout(timer); resolve() }
    const observer = new MutationObserver(() => {
      if (document.querySelector('.lab[data-nr-layout="spread"] .nr-book[data-nr-plate="ready"]')) done()
    })
    const timer = setTimeout(done, 650)
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-nr-plate', 'data-nr-layout'], subtree: true })
    changeLayout()
  }))
  void transition.finished.finally(() => { delete html.dataset.nrSwitchBook })
}
