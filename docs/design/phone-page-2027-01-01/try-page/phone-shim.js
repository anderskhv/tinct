/* The real reader, in a page of its own: nothing here is in the app. Its address, its storage, its servers and its voice are stood in for;
   everything you see and touch is the reader's own build with ?book3d=1. */
(function () {
  'use strict'
  var BASE = new URL('./', document.baseURI).href
  function memory() {
    var map = new Map()
    return new Proxy({
      get length() { return map.size }, key: function (i) { return Array.from(map.keys())[i] ?? null }, getItem: function (k) { return map.has(String(k)) ? map.get(String(k)) : null },
      setItem: function (k, v) { map.set(String(k), String(v)) }, removeItem: function (k) { map.delete(String(k)) }, clear: function () { map.clear() },
    }, {
      get: function (t, p) { if (p in t) { var v = t[p]; return typeof v === 'function' ? v.bind(t) : v } return map.has(p) ? map.get(p) : undefined },
      set: function (t, p, v) { map.set(String(p), String(v)); return true }, deleteProperty: function (t, p) { map.delete(String(p)); return true },
      ownKeys: function () { return Array.from(map.keys()) }, getOwnPropertyDescriptor: function (t, p) { return map.has(p) ? { value: map.get(p), writable: true, enumerable: true, configurable: true } : undefined },
    })
  }
  var kept = null, store = null
  try { store = window.sessionStorage; kept = store.getItem('try3d') } catch (e) { /* no storage in this frame */ }
  var three = false, sheet = told('sheet', 'foot')
  try { Object.defineProperty(window, 'localStorage', { value: memory(), configurable: true }); Object.defineProperty(window, 'sessionStorage', { value: memory(), configurable: true }) } catch (e) { /* the frame's own then */ }
  // The reader reads its address here (the build's `location` is pointed at this object).
  function told(k, d) { try { return window.name.indexOf(k + '=') >= 0 ? window.name.split(k + '=')[1].split(';')[0] : d } catch (e) { return d } }
  var open_ = told('open', 'first'), view = told('view', 'book'), wide = window.innerWidth >= 900 && screen.width > 500
  // The shelf in front, as the library stands before its reader: from it the book is opened.
  var shelf = three && wide && told('shelf', 'on') !== 'off', first = shelf && open_ === 'first' && view === 'book'
  // Its books: a usual one, the longest there is, and a thin one.
  var BOOKS = { meditations: { title: 'Meditations', by: 'Marcus Aurelius', on: 'Carry on, Book 2', chapter: 2, edition: 'original-en' }, bible: { title: 'The Bible', by: 'King James Version', on: 'Carry on, Psalm 23', chapter: 501, edition: 'kjv-en' }, 'the-manual': { title: 'The Manual', by: 'Epictetus', on: 'Carry on, halfway', chapter: 20, edition: 'original-en' } }
  var bookId = BOOKS[told('book', '')] ? told('book', '') : 'meditations', B = BOOKS[bookId]
  var at = new URL('https://reader.local/reader?' + (first ? '' : 'book=' + bookId + '&chapter=' + (+told('chapter', 0) || B.chapter) + '&' + (bookId === 'bible' ? 'edition=kjv-en&' : '')) + 'newReader=1&sharedReader=1&opening=2&book3d=0' + (told('read', '') ? '&read=' + told('read', '') : '') + (told('light', '') ? '&light=' + told('light', '') : '') + '&phonePage=' + (sheet === '0' ? 0 : 3) + (shelf && view === 'scroll' ? '&view=margin' : ''))
  if (first) window.sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: bookId, primaryEditionKey: B.edition, startFresh: true, resumeLatest: true, savedPlace: { bookId: bookId, chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 }, firstOpening: true }))
  if (shelf) document.documentElement.setAttribute('data-book3d-arrive', '')
  function away() { note('That leaves the book. This page has only the reader.') }
  window.__TL = {
    get pathname() { return at.pathname }, get search() { return at.search }, get href() { return at.href }, get origin() { return at.origin }, get hash() { return at.hash }, set href(v) { away() },
    assign: away, replace: away, reload: function () { location.reload() }, toString: function () { return at.href },
  }
  // Its history, kept here: closing a menu steps back in it, and must never step out of this page.
  var past = [{ url: at, state: null }], here_ = 0
  function put(state, url, replace) {
    var next = at
    if (url != null) { try { next = new URL(url, at) } catch (e) { /* as it was */ } }
    if (!replace) here_++
    past.length = here_; past[here_] = { url: next, state: state }; at = next
  }
  function step(n) {
    var to = here_ + n
    if (!n || to < 0 || to >= past.length) return
    here_ = to
    setTimeout(function () { at = past[here_].url; window.dispatchEvent(new PopStateEvent('popstate', { state: past[here_].state })) }, 0)
  }
  var own = { pushState: function (state, _t, url) { put(state, url, false) }, replaceState: function (state, _t, url) { put(state, url, true) }, go: function (n) { step(n || 0) }, back: function () { step(-1) }, forward: function () { step(1) } }
  Object.keys(own).forEach(function (name) { Object.defineProperty(history, name, { configurable: true, writable: true, value: own[name] }) })
  Object.defineProperty(history, 'state', { configurable: true, get: function () { return past[here_].state } })
  var said = 0
  function note(text) {
    var el = document.getElementById('try-note')
    if (!el) { el = document.createElement('div'); el.id = 'try-note'; el.setAttribute('role', 'status'); document.body.append(el) }
    el.textContent = text; el.hidden = false; clearTimeout(said); said = setTimeout(function () { el.hidden = true }, 3200)
  }
  document.addEventListener('click', function (e) { var a = e.target instanceof Element && e.target.closest('a[href^="/"]'); if (a) { e.preventDefault(); away() } }, true)

  // ---- Its files, wherever this page is kept
  function here(url) { return typeof url === 'string' && /^\/(?!\/)/.test(url) ? BASE + url.slice(1) : url }
  ;[[HTMLImageElement, 'src'], [HTMLScriptElement, 'src'], [HTMLLinkElement, 'href'], [HTMLMediaElement, 'src']].forEach(function (pair) {
    var own = Object.getOwnPropertyDescriptor(pair[0].prototype, pair[1])
    Object.defineProperty(pair[0].prototype, pair[1], { configurable: true, enumerable: true, get: own.get, set: function (v) { own.set.call(this, here(v)) } })
  })
  var setAttribute = Element.prototype.setAttribute
  Element.prototype.setAttribute = function (name, value) { return setAttribute.call(this, name, (name === 'src' || name === 'href') && !(this instanceof HTMLAnchorElement) ? here(value) : value) }

  // ---- Its servers
  var fetched = window.fetch.bind(window)
  function json(value, status) { return new Response(JSON.stringify(value), { status: status || 200, headers: { 'Content-Type': 'application/json' } }) }
  var book = null
  function read(name) { return fetched(BASE + 'try/' + name).then(function (r) { return r.json() }) }
  function plain(s) { return String(s || '').toLowerCase().replace(/[^a-z]+/g, ' ').trim() }
  function answer(text) {
    var parts = text.match(/\S+\s*/g) || [text], send = new TextEncoder(), i = 0
    function event(e) { return send.encode('event: ' + e.type + '\ndata: ' + JSON.stringify(e) + '\n\n') }
    return new Response(new ReadableStream({
      start: function (c) { c.enqueue(event({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', content: [], usage: { input_tokens: 1, output_tokens: 1 } } })); c.enqueue(event({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } })) },
      pull: function (c) {
        return new Promise(function (go) {
          setTimeout(function () {
            if (i < parts.length) { c.enqueue(event({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: parts.slice(i, i + 4).join('') } })); i += 4 }
            else { c.enqueue(event({ type: 'content_block_stop', index: 0 })); c.enqueue(event({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 9 } })); c.enqueue(event({ type: 'message_stop' })); c.close() }
            go()
          }, i ? 45 : 320)
        })
      },
    }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
  }
  // ---- Its companion: no AI here. Each answer is one of these, written for this page, of the lengths real answers have; each says so.
  var MARK = ' *Sample text: this page has no live AI.*'
  var EXPLAIN = [
    'Marcus is giving himself a rule he can use at once. He does not ask what other people should do. He asks what is up to him now, and the answer is small: the next act, done with care.',
    'The sentence turns on a contrast he uses all through the book. On one side stands what happens to us; on the other, what we make of it. The first belongs to nature, and complaint does not change it. The second is ours, and here he puts all his effort.\n\nNotice the tone. He writes to himself, as an order, because he expects to forget it by tomorrow.',
'He starts from something close at hand and moves to the whole of nature in one step. That is his habit in these notes: the small case first, then the law it belongs to.\n\nFor a Stoic the world is one living thing, and each of us is a part of it, as a hand is part of a body. A hand that works against the other hand has misunderstood what it is. So the advice here is less about being kind than about seeing clearly. Someone who sees what they belong to will act well without being told.\n\nRead the last words again. He does not promise that this makes life pleasant. He promises that nothing outside can make it bad, because the only real harm is the harm we do to our own judgement.\n\nHe wrote this on campaign, between duties, with no reader in mind. That is why it sounds like an order. It is one, and he is the soldier who receives it.',
    'He takes an ordinary thing and looks at it as a doctor would, without the names that make it grand or terrible. This is a Stoic exercise: strip the event down to what it is, then ask what it needs from you.\n\nThe method has two steps. First, describe the thing plainly. Then ask which virtue it calls for: patience, honesty, courage or restraint. He does both here in a few words.\n\nIt also shows why the *Meditations* repeat themselves. They are practice, the same movement made again until it comes by itself.',
  ]
  var FOLLOW = ['Yes, in part. He keeps the thought and changes its use: for the older Stoics it is a point of doctrine, for him something to say to himself in the morning.', 'Because he was writing for nobody. The notes have no reader to persuade, so he leaves out the argument and keeps only the reminder.\n\nThat is why a line can seem abrupt when you meet it alone. Read with the two or three before it, it usually answers one of them.', 'Not quite. He never says that feelings are wrong. He says that the judgement behind them can be looked at, and then the feeling often changes.']
  if (bookId === 'bible') {
    EXPLAIN = [
      'The line says one thing in two ways. Hebrew poetry seldom rhymes sounds; it rhymes thoughts, so the second half answers the first and makes it plainer.',
      'The King James translators worked in 1611 and kept close to the order of the Hebrew. That is why the sentence moves in short steps, each joined to the last by *and*.\n\nRead aloud, the steps make a rhythm. The translation was meant to be heard in church as much as read at home.',
      'The picture comes from ordinary work. A listener at the time would have known it from the fields, and would not have needed it explained.\n\nThe writer does not stop to say what it stands for. The picture is followed through, one detail after another, until it carries the meaning by itself.\n\nNotice who acts in each part. The verbs belong to one side almost throughout, and the other side receives. When that changes, the change is the point of the passage.\n\nOlder words here have shifted since 1611. Compare shows a modern translation on the facing page, which is the quickest way to see where the sense has moved and where only the sound has.',
      'This picks up words used earlier and gives them back changed. The writers of these books often quote one another, and expect it to be noticed.\n\nThe effect is of one long conversation, carried on over centuries.',
    ]
    FOLLOW = ['Yes, in part. The older sense is still there under the newer one, and the translators kept both where they could.', 'Because the form does the work. Two short halves leave a pause between them, and the reader fills it.\n\nThat is easier to hear than to see, so try the line aloud.', 'Not quite. The word was wider in 1611 than it is now. A modern translation on the facing page shows the difference.']
  }
  if (bookId === 'the-manual') {
    EXPLAIN = [
      'Epictetus splits everything in two: what is up to us and what is not. Most of his advice comes back to that one line.',
      'He puts the weight on the opinion, not on the event. What happens is outside us; what we say to ourselves about it is ours, and that is the part he asks us to work on.\n\nThe tone is a teacher\u2019s. These are notes from his classes, cut down to what a student could carry about.',
      'The example is small on purpose. He starts from something that happens to anyone, so that nobody can say the rule is only for hard times.\n\nThen he turns it into practice. First name the thing for what it is. Next ask whether it is up to you. If it is not, let it go; if it is, act.\n\nHe is not saying that nothing matters. He is saying that trouble starts when we stake our peace on things we do not control.',
    ]
    FOLLOW = ['Yes, in part. The older Stoics taught it as a doctrine; he gives it as something to do.', 'Because it is meant to be remembered. A short order is easier to find again when you need it.', 'Not quite. He does not ask you to feel nothing, only to look at the judgement behind the feeling.']
  }
  var turn = 0
  function pick(list, words) { for (var n = 0, i = 0; i < words.length; i++) n = (n * 31 + words.charCodeAt(i)) >>> 0; return list[n % list.length] }
  function plainer(s) {
    var swap = { thou: 'you', thee: 'you', thy: 'your', thine: 'your', hath: 'has', doth: 'does', dost: 'do', shalt: 'shall', unto: 'to', whatsoever: 'whatever', wherefore: 'so', art: 'are', hast: 'have', wilt: 'will', thyself: 'yourself', ought: 'should', oftentimes: 'often' }
    return String(s || '').replace(/\s+/g, ' ').trim().split(/(?<=[;:.?!])\s+/).slice(0, 5).map(function (part) { return part.replace(/[;:]$/, '.').replace(/[A-Za-z]+/g, function (w) { var n = swap[w.toLowerCase()]; return !n ? w : /^[A-Z]/.test(w) ? n[0].toUpperCase() + n.slice(1) : n }).replace(/^[a-z]/, function (c) { return c.toUpperCase() }) }).join(' ')
  }
  function ai(body) {
    return (book || (book = read('book-2.json'))).then(function (b) {
      var c = body && body.companion || body || {}, said = String(c.selection || c.context && c.context.selection || ''), words = plain(said), at = words ? b.text.findIndex(function (p) { return (' ' + plain(p) + ' ').indexOf(' ' + words + ' ') >= 0 }) : -1
      if (c.intent === 'explain' && at >= 0) return answer(b.explain[at])
      if (c.intent === 'explain') return answer(pick(EXPLAIN, words) + MARK)
      if (c.intent === 'simplify') return answer(plainer(said) + '\n\n' + MARK.trim())
      if (c.intent === 'define') return answer('**' + said.trim() + '**: what the word means here, in a sentence. Then a second sentence on how the author uses it, where that differs from today.' + MARK)
      return answer(FOLLOW[turn++ % FOLLOW.length] + MARK)
    })
  }
  function notes(kind) {
    var text = kind === 'primer' ? [['Where it stands', 'A short private notebook, written on campaign. Each entry stands alone.'], ['How it’s built', 'It begins with what he owes to others, then turns to the day in front of him and ends on how little time there is.'], ['Watch for', 'How often he gives himself an order, and how seldom he gives a reason.']]
      : [['What he sets out', 'He begins the day by expecting difficult people, and decides beforehand not to be made like them.'], ['The turn', 'From others he moves to himself: body, breath and the mind that rules them.'], ['Where it ends', 'Life is short, and only philosophy keeps the mind steady through it.']]
    if (bookId === 'the-manual') text = kind === 'primer' ? [['Where it stands', 'A handbook in short sections. A student of Epictetus took them down from his teaching.'], ['How it\u2019s built', 'One rule comes first, and the rest try it on daily life.'], ['Watch for', 'The phrase \u201cin our power\u201d. Each section leans on it.']]
      : [['What he sets out', 'A plain case from daily life, and the rule that answers it.'], ['The turn', 'He moves from what happened to what you think about it.'], ['Where it ends', 'With something to do the next time.']]
    if (bookId === 'bible') text = kind === 'primer' ? [['Where it stands', 'One chapter of a long library, written by many hands. What came just before it matters.'], ['How it’s built', 'Short verses, each with a pause in the middle. The second half answers the first.'], ['Watch for', 'Words that come back. A repeated word is usually the thread.']]
      : [['How it opens', 'The first verse sets the scene and says who is speaking.'], ['The turn', 'Part of the way through, the speaker or the picture changes, and the meaning changes with it.'], ['Where it ends', 'The last verse gathers what went before and points on.']]
    text[text.length - 1][1] += ' (Sample text: this page has no live AI.)'
    return new Promise(function (go) { setTimeout(function () { go(json({ beats: text.map(function (b) { return { title: b[0], text: b[1] } }) })) }, 700) })
  }
  var PACKS = /*PACKS*/{} // the Bible's chapter files, eight to a file here
  window.fetch = function (input, init) {
    var url
    try { url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, at) } catch (e) { return fetched(input, init) }
    if (url.protocol === 'blob:' || url.protocol === 'data:') return fetched(input, init)
    if (url.origin !== at.origin) return url.href.indexOf(BASE) === 0 ? fetched(url.href, { signal: init && init.signal }) : Promise.reject(new TypeError('This page has no network'))
    var pack = url.pathname.split('/data/editions-chapters/')[1]
    if (pack && PACKS[pack]) return read('packs/' + PACKS[pack] + '.json').then(function (all) { return new Response(all[pack.split('/')[1]], { status: 200, headers: { 'Content-Type': 'application/json' } }) })
    if (url.pathname.indexOf('/api/') === 0) {
      var body = {}
      try { body = JSON.parse(init && init.body || '{}') } catch (e) { /* none */ }
      if (url.pathname === '/api/lab-chat') return ai(body)
      if (url.pathname === '/api/lab-chapter-notes') return notes(body.kind)
      if (url.pathname === '/api/narration/voices') return Promise.resolve(json({ enabled: true, voices: [{ key: 'f', label: 'Ara', persona: 'female' }] }))
      if (url.pathname === '/api/narration/ensure') return read('voice.json').then(function (v) { return json({ paragraphs: (body.paragraphs || []).map(function (p) { var clip = v[p.index]; return clip ? Object.assign({}, clip, { textHash: p.textHash || '', chunks: clip.chunks.map(function (k) { return Object.assign({}, k, { url: BASE + 'try/' + k.url }) }) }) : { paragraph: p.index, status: 'failed', reason: 'unavailable' } }) }) })
      if (init && init.method && init.method !== 'GET') return Promise.resolve(new Response(null, { status: 204 }))
      return Promise.resolve(json({ error: 'not here' }, 404))
    }
    return fetched(BASE + url.pathname.slice(1) + '', { signal: init && init.signal })
  }
  navigator.sendBeacon = function () { return true }

  // ---- The one thing added to the page: today's book, to compare
  // In the two phones on a wide screen the mouse is the finger.
  if (told('finger', '') === '1') {
    Object.defineProperty(PointerEvent.prototype, 'pointerType', { configurable: true, get: function () { return 'touch' } })
    document.addEventListener('dragstart', function (e) { e.preventDefault() }, true)
    document.addEventListener('DOMContentLoaded', function () { var c = document.createElement('style'); c.textContent = '.lab-page-turn-btn{display:none!important}.lab-passage,.lab-passage *{user-select:none;-webkit-user-select:none}'; document.head.append(c) })
  }
  document.addEventListener('DOMContentLoaded', function () {
    if (shelf) showShelf()
    if (told('swap', '') !== '1') return
    var b = document.createElement('div')
    b.id = 'try-swap'; b.setAttribute('role', 'radiogroup'); b.setAttribute('aria-label', 'Which page')
    b.innerHTML = '<button type="button" role="radio">Today</button><button type="button" role="radio">Book</button><button type="button" role="radio">Scroll</button>'
    function now() { var r = document.querySelector('.lab'); return sheet === '0' ? 0 : r && r.dataset.nrPhoneScroll ? 2 : 1 }
    function mark() { var at = now(); [].forEach.call(b.children, function (x, i) { x.setAttribute('aria-checked', String(i === at)) }) }
    function say(name, value) { window.dispatchEvent(new CustomEvent(name, { detail: value })) }
    ;[].forEach.call(b.children, function (x, i) { x.onclick = function () {
      if (i === now()) return
      if (i === 0) { say('nr-phone-read', 'book'); setTimeout(function () { sheet = '0'; say('nr-phone-page', 0); window.dispatchEvent(new Event('resize')) }, 60); return }
      var was = sheet; sheet = 'foot'; if (was === '0') { say('nr-phone-page', 3); window.dispatchEvent(new Event('resize')) }
      setTimeout(function () { say('nr-phone-read', i === 2 ? 'scroll' : 'book') }, was === '0' ? 500 : 0)
    } })
    mark(); document.body.append(b)
    // It comes and goes with the reader's bar, so that a page being read is only the page.
    setInterval(function () { mark(); var h = document.querySelector('.nr-header.is-phone'); b.classList.toggle('is-away', !h || h.classList.contains('is-quiet') || document.documentElement.hasAttribute('data-nr-open')) }, 120)
    if (!three) return
    if (!wide) return
    var s = document.createElement('button')
    s.id = 'try-shelf'; s.type = 'button'; s.textContent = 'Back to the shelf'
    s.onclick = function () { keep(open_, view, bookId) }
    document.body.append(s)
  })
  function keep(o, v, b) { window.name = 'open=' + o + ';view=' + v + ';book=' + b + ';'; location.reload() }
  function showShelf() {
    var el = document.createElement('div'); el.id = 'try-library'
    function cover_(id) { return '<button type="button" class="tl-cover' + (id === bookId ? '' : ' is-other') + '" data-b="' + id + '" aria-label="' + (id === bookId ? 'Open ' : 'Choose ') + BOOKS[id].title + '"><img alt="" src="' + BASE + 'try/cover-' + id + '.webp"></button>' }
    el.innerHTML = '<div class="tl-in"><div class="tl-row">' + Object.keys(BOOKS).map(cover_).join('') + '</div><i class="tl-plank" aria-hidden="true"></i><h1>' + B.title + '</h1><p>' + B.by + '</p><div class="tl-sets"><div role="radiogroup" aria-label="Which opening"><button type="button" role="radio" data-o="first">First time</button><button type="button" role="radio" data-o="on">' + B.on + '</button></div><div role="radiogroup" aria-label="Layout"><button type="button" role="radio" data-v="book">Book</button><button type="button" role="radio" data-v="scroll">Scroll</button></div></div></div>'
    document.body.append(el)
    el.querySelectorAll('[data-o],[data-v]').forEach(function (b) {
      var o = b.dataset.o, v = b.dataset.v, on = o ? (view === 'scroll' ? 'on' : open_) === o : view === v
      b.setAttribute('aria-checked', String(on)); if (o === 'first' && view === 'scroll') b.disabled = true
      b.onclick = function () { if (!on) keep(o || open_, v || view, bookId) }
    })
    el.querySelectorAll('.is-other').forEach(function (b) { b.onclick = function () { keep(open_, view, b.dataset.b) } })
    var cover = el.querySelector('.tl-cover:not(.is-other)')
    cover.onclick = function () {
      cover.onclick = null; el.classList.add('is-taken')
      var img = cover.firstChild.getBoundingClientRect(), rect = { left: img.left, top: img.top, width: img.width, height: img.height }, from = Date.now()
      var take = function () { window.dispatchEvent(new CustomEvent('nr-book3d-arrive', { detail: { bookId: bookId, rect: view === 'scroll' ? null : rect } })) }
      var lies = false; window.addEventListener('nr-book3d-lies', function () { lies = true }, { once: true })
      if (view !== 'scroll') take()
      ;(function look() {
        var up = view === 'scroll' ? document.querySelector('.lab[data-nr-b3]') : lies
        if (!up && Date.now() - from < 9000) { requestAnimationFrame(look); return }
        el.style.transitionDuration = '.24s'
        el.classList.add('is-gone'); if (view === 'scroll') setTimeout(take, 240); setTimeout(function () { el.remove() }, 700)
      })()
    }
  }
})()
