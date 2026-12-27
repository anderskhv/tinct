/*
 * State page harness add-on for slice S1 (../harness.js, "Slice add-ons"). Only slice S1 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
  var F = H.fixture || {}
  var state = H.state || {}
  // `place.page` alone (STATE-PAGE.md § 3): a page index with no word. The hand-off then carries no paragraph, so the
  // reader opens that page (LabApp's restorePageRef) instead of the page that holds paragraph 0.
  var place = state.place || {}
  if (typeof place.page === 'number' && place.page > 0 && place.paragraph === undefined && place.word === undefined) {
    try {
      var handoff = JSON.parse(window.sessionStorage.getItem('tinct:lab-reader-handoff') || 'null')
      if (handoff && handoff.savedPlace) {
        delete handoff.savedPlace.paragraphIndex
        delete handoff.savedPlace.wordIndex
        window.sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
      }
    } catch (e) { /* no hand-off */ }
  }
  // A phone held sideways reads the margin reader (production's handheld margin, labDesktopLayout.ts
  // readsMarginOnHandheld; F026, F027). STATE-PAGE.md § 3 gives it the address `layout=phone`, and any layout in the
  // address turns that rule off, so the phone reader would open. The device alone decides here (QUESTIONS.md Q-S1-08).
  if (F.layout === 'phone-sideways') {
    try {
      var sideways = new URL(location.href)
      if (sideways.searchParams.get('layout') === 'phone') {
        sideways.searchParams.delete('layout')
        history.replaceState(history.state, '', sideways.pathname + sideways.search + sideways.hash)
      }
    } catch (e) { /* the address stays */ }
  }
  // A step that presses a reader's letter key (F036: "f" for full screen). Production's letter shortcuts belong to the
  // desktop commands (public/omarchy/experience.js), which a reader opts into once; the state page opts in for a
  // fixture whose steps press such a key, as that reader would have.
  var steps = Array.isArray(state.steps) ? state.steps : []
  if (steps.some(function (step) { return step && step.do === 'key' && /^([a-z]|\?)$/.test(String(step.key)) })) {
    try { window.localStorage.setItem('tinct:desktop-commands:v1', 'on') } catch (e) { /* no storage */ }
    // Full screen is put away for readers (Anders, 23 Dec 2026); its frame keeps the hidden code checked.
    if (steps.some(function (step) { return step && step.do === 'key' && step.key === 'f' })) { try { window.localStorage.setItem('tinct:nr-fullscreen', '1') } catch (e) { /* no storage */ } }
  }
  // A route that names one chapter file (QUESTIONS.md Q-005). The build serves chapter-sharded editions in packs, so
  // the reader never asks for `chNNNN.json` and the route would match nothing. The edition's manifest is answered with
  // that chapter's entry pointing at its own file again, so the reader asks for it there and the route applies to it.
  var routes = state.routes || {}
  var routed = {}
  Object.keys(routes).forEach(function (key) {
    var match = /^\/data\/editions-chapters\/([^/]+)\/ch(\d{4})\.json$/.exec(key)
    if (match) (routed[match[1]] = routed[match[1]] || []).push(Number(match[2]))
  })
  if (Object.keys(routed).length) {
    var routerFetch = window.fetch
    window.fetch = function (input, init) {
      var text = typeof input === 'string' ? input : input && input.url ? input.url : String(input)
      var url
      try { url = new URL(text, location.href) } catch (e) { return routerFetch(input, init) }
      var manifest = /^\/data\/editions-chapters\/([^/]+)\/manifest\.json$/.exec(url.pathname)
      if (!manifest || !routed[manifest[1]]) return routerFetch(input, init)
      return routerFetch(input, init).then(function (response) {
        if (!response.ok) return response
        return response.clone().json().then(function (data) {
          ;(data.chapters || []).forEach(function (entry) {
            if (routed[manifest[1]].indexOf(entry.number) < 0 || !entry.pack) return
            delete entry.pack
            entry.path = 'ch' + String(entry.number).padStart(4, '0') + '.json'
          })
          return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } })
        }, function () { return response })
      })
    }
  }
  // Hyphenation off (`state.hyphenation`, STATE-PAGE.md § 3). harness.js turns it off on the painted text
  // (`nr-text`); the paginators measure their pages in hidden copies that carry no `nr-text`, so they measured with
  // hyphenation and painted without: a chapter's opening page got a line more than its column holds (F020, F347,
  // F349). The measuring copies follow the painted text. QUESTIONS.md Q-S1-15.
  if (!state.hyphenation) {
    var measureHyph = document.createElement('style')
    measureHyph.setAttribute('data-state-page', 'hyphenation-measure')
    measureHyph.textContent = ':is(.lab-page-measure, .lab-native-page-flow) :is(.lab-hearing-line, .lab-hearing-line *) { -webkit-hyphens: manual !important; hyphens: manual !important; }'
    document.head.appendChild(measureHyph)
  }
  // A still from the middle of a motion (`state.motion`, STATE-PAGE.md § 3). compare.cjs pauses the motion after the
  // steps, two frames, the fonts and the top bar have settled; on a slow machine that is later than the motion's own
  // length (M-06 runs 620 ms, and production's render of the turn holds the main thread for part of it), and the
  // motion is over before it is caught. The state page holds each animation of that motion at its start as it is
  // made; compare.cjs then sets it to its share of the length, so the picture is the same on any machine.
  // QUESTIONS.md Q-S1-14.
  if (state.motion && state.motion.id && typeof Element !== 'undefined' && Element.prototype.animate) {
    // Two leaves can turn a page: the soft one, once the photographed book is on screen, and the simpler one before that
    // and on a slow machine (softLeaf.ts, `wanted`). F023 is measured on the simpler one, and which of them turned was
    // left to how soon the book was drawn: the same build passed and failed on GitHub (28 Dec 2026). The still asks for
    // the leaf it measures; the checks that set it to 0 have the soft one.
    if (state.motion.id === 'M-06') { try { sessionStorage.setItem('tinct:nr-simple-leaf', '1') } catch (e) { /* as the machine turns it */ } }
    var motionSelector = '[data-motion="' + String(state.motion.id).replace(/"/g, '') + '"]'
    var animate = Element.prototype.animate
    Element.prototype.animate = function () {
      var animation = animate.apply(this, arguments)
      try { if (this.closest && this.closest(motionSelector)) animation.pause() } catch (e) { /* runs as made */ }
      return animation
    }
  }
  // A frame drawn with another book's cloth (DATA.md § 2, `state.cloth`). The book object reads the fixture's cloth
  // before the book's own (newReader/core/styles.css, "The cloth"); the reader root sets its own --nr-cloth-* from
  // the book, so the harness's value on <html> would be shadowed there.
  if (state.cloth && state.cloth.top && state.cloth.bottom) {
    document.documentElement.style.setProperty('--nr-fixture-cloth-top', state.cloth.top)
    document.documentElement.style.setProperty('--nr-fixture-cloth-bottom', state.cloth.bottom)
  }
})()
