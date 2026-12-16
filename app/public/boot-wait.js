// The reader page's quiet "Opening your book" line on a slow connection (index.html #boot-wait; one-shot E5).
// A file of its own, not an inline script: the site's Content-Security-Policy is script-src 'self' (seo.ts), which
// refuses inline scripts. Classic script, no module: it runs before the reader's bundles arrive.
(function () {
  var note = document.getElementById('boot-wait')
  if (!note || location.pathname !== '/reader') return
  var timer = 0
  var observer = null
  // Ready, or the reader is already drawing its own loading page (bars): either way this line has nothing to add.
  function ready() { return document.querySelector('[data-testid="lab-root"][data-reader-ready="true"], [data-testid="nr-loading"]') != null }
  function stop() { window.clearTimeout(timer); if (observer) observer.disconnect(); note.className = ''; note.textContent = '' }
  timer = window.setTimeout(function () {
    if (ready()) return stop()
    note.textContent = 'Opening your book'
    note.className = 'is-shown'
    timer = window.setTimeout(stop, 60000)
  }, 800)
  if (typeof MutationObserver === 'function') {
    observer = new MutationObserver(function () { if (ready()) stop() })
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-reader-ready'] })
  }
})()
