// The reader page's quiet "Opening your book" line on a slow connection (index.html #boot-wait; one-shot E5).
// A file of its own, not an inline script: the site's Content-Security-Policy is script-src 'self' (seo.ts), which
// refuses inline scripts. Classic script, no module: it runs before the reader's bundles arrive.
(function () {
  var note = document.getElementById('boot-wait')
  if (!note || location.pathname !== '/reader') return
  var timer = 0
  // Continue has no opening overlay. Keep the shelf until the saved page (including the desktop plate)
  // is painted. The slow-load notice still gets its turn at 800 ms. First openings own their transition.
  var root = document.documentElement
  if (root.dataset.newReader === '1' && 'onpagereveal' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var style = document.createElement('style')
    style.textContent = '@view-transition{navigation:auto}'
    // During a book opening this would override the phone's WebKit opt-out. Install it for the trip back only.
    if (root.hasAttribute('data-nr-book-opening')) {
      // Only once this page is revealed: `pageshow` can come before the first paint.
      addEventListener('pagereveal', function () { requestAnimationFrame(function () { document.head.append(style) }) }, { once:true })
    } else addEventListener('pagereveal', function (event) {
      var transition = event.viewTransition
      if (!transition) return
      style.textContent = '::view-transition-new(root){animation:none;mix-blend-mode:normal}::view-transition-old(root){z-index:1;mix-blend-mode:normal;animation:hold-scene 3.5s linear both}@keyframes hold-scene{from,to{opacity:1}}'
      var from = document.referrer && new URL(document.referrer)
      var shelf = from && from.origin === location.origin && from.pathname === '/library'
      // The library snapshot already covers the book until its plate is ready.
      // Let that snapshot do the one fade instead of waiting for a second,
      // invisible fade underneath it. No snapshot means the normal veil stays.
      if (shelf) style.textContent += 'html[data-new-reader="1"] .lab[data-new-reader="1"][data-nr-enter="in"]::after{transition:none}'
      document.head.append(style)
      transition.finished.then(function () { style.remove() })
      var start = performance.now()
      function reveal() {
        if (!style.isConnected) return
        var page = document.querySelector('[data-reader-ready="true"]')
        // Once the shell exists its header can precede the text by several frames, especially on a phone.
        // Show the slow-load notice on schedule if the shell itself has not arrived.
        var limit = page ? 3000 : document.querySelector('[data-testid="lab-root"]') ? 1500 : 750
        var covered = page && (shelf ? page.getAttribute('data-nr-enter') === 'hold' : page.hasAttribute('data-nr-enter'))
        if ((!page || covered) && performance.now() - start < limit) {
          requestAnimationFrame(reveal)
          return
        }
        // The shelf already supplies the arrival motion. Show stationary text
        // through it, never a second animation moving the first lines.
        if (shelf && page && page.getAnimations) {
          page.getAnimations({subtree:true}).forEach(function (anim) {
            if ((anim.animationName === 'nr-settle' || anim.animationName === 'lab-first-reveal') && anim.playState === 'running') anim.finish()
          })
        }
        root.animate([{opacity:1},{opacity:0}],{duration:shelf ? 115 : 180,easing:'ease-out',fill:'forwards',pseudoElement:'::view-transition-old(root)'})
          .finished.then(function () { transition.skipTransition() }, function () {})
      }
      requestAnimationFrame(reveal)
    }, { once:true })
  }

  var own = new URLSearchParams(location.search).has('userBook')
  if (own) {
    note.setAttribute('aria-label', 'Opening your book')
    note.setAttribute('data-own', '')
  }
  var observer = null
  // Ready, or the reader is already drawing its own loading page (bars) or saying the book cannot open: either way this
  // line has nothing to add.
  function ready() { return document.querySelector('[data-testid="lab-root"][data-reader-ready="true"], [data-testid="nr-loading"], [data-testid="lab-reader-load-error"], [data-testid="nr-chapter-error"], [data-testid="nr-pdf-stage"][data-state="now"]') != null }
  function stop() { window.clearTimeout(timer); if (observer) observer.disconnect(); note.className = ''; note.textContent = ''; note.removeAttribute('aria-label') }
  timer = window.setTimeout(function () {
    if (ready()) return stop()
    note.textContent = own ? '⁂' : 'Opening your book'
    note.className = 'is-shown'
    timer = window.setTimeout(stop, 60000)
  }, own ? 120 : 800)
  if (typeof MutationObserver === 'function') {
    observer = new MutationObserver(function () { if (ready()) stop() })
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-reader-ready'] })
  }
})()
