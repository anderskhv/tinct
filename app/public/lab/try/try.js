/*
 * The About page (public/about.html; /try redirects here):
 * - Desktop (>= 900px): interactive 3-text margin reader (Meditations, Romans 7, Attention Is All You Need PDF)
 *   with continuous highlight sweep, cursor-free streaming, seamless Explain -> Argue continuation,
 *   warm-yellow Modern toggle + wholesale top-to-bottom ink dissolve, and single-pass word-synced Listen.
 * - Phone (<= 899px): one calm Meditations paper sheet under 4 plain-text tabs (Explain / Argue / Modern / Listen)
 *   with the same live choreography and uniform typography.
 * Zero network requests and zero programmatic scrolling.
 */
(function () {
  'use strict'

  var BOOKS = {
    meditations: {
      title: 'Meditations',
      chapter: 'Book 2',
      href: '/reader?book=meditations&chapter=1',
      openLabel: 'Open →',
      hasModern: true,
      editionNote: 'George Long translation (1862)',
      modernNote: 'Tinct Modern English · original one tap away',
      original: {
        lead: '1. ',
        hl: 'Begin the morning by saying to thyself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.',
        rest: ' But I who have seen the nature of the good that it is beautiful, and of the bad that it is ugly, and the nature of him who does wrong, that it is akin to me… can neither be injured by any of them, nor can I be angry with my kinsman, nor hate him.',
        p2: 'For we are made for co-operation, like feet, like hands, like eyelids, like the rows of the upper and lower teeth. To act against one another, then, is contrary to nature.',
      },
      modern: {
        lead: '1. ',
        hl: 'Begin each morning by telling yourself: today I will run into nosy, ungrateful, arrogant, deceitful, envious, and selfish people. They act this way because they do not know right from wrong.',
        rest: ' Still, I have seen that the good is noble and the bad is shameful, and that the wrongdoer is still my kin. None of them can harm me, nor can I be angry with my kinsman or hate him.',
        p2: 'For we were made to work together, like feet, like hands, like eyelids, like the upper and lower rows of teeth. To work against one another is against nature.',
      },
      explainBody: 'Marcus rehearses the day before it starts. He names the people who will irritate him, then reminds himself they act out of ignorance, not malice.',
      debateQ: 'Is he saying people only do bad things out of ignorance? Doesn’t that let them off the hook?',
      debateA: 'It’s Socrates’ old claim, and probably the weakest link in Stoicism. Marcus doesn’t excuse the act, but he refuses to believe anyone knowingly chooses evil. Augustine and Dostoevsky later push back hard on this.',
      audioSample: 'Begin each morning by telling yourself: today I will run into nosy, ungrateful, arrogant, deceitful, envious, and selfish people. They act this way because they do not know right from wrong. Still, none of them can harm me, nor can I be angry with my kin or hate them.',
    },
    romans: {
      title: 'The Bible',
      chapter: 'Romans 7',
      href: '/read/bible',
      openLabel: 'Open →',
      hasModern: true,
      editionNote: 'World English Bible',
      modernNote: 'Tinct Modern English · original one tap away',
      original: {
        lead: '15 ',
        hl: 'For I don’t know what I am doing. For I don’t practice what I desire to do; but what I hate, that I do.',
        rest: ' 16 But if what I don’t desire, that I do, I consent to the law that it is good. 17 So now it is no more I that do it, but sin which dwells in me. 18 For I know that in me, that is, in my flesh, dwells no good thing. For desire is present with me, but I don’t find it doing that which is good.',
        p2: '24 What a wretched man I am! Who will deliver me out of the body of this death?',
      },
      modern: {
        lead: '15 ',
        hl: 'I don’t even understand my own actions. I don’t do what I want to do; instead, I do the very thing I hate.',
        rest: ' 16 And if I do what I don’t want to do, that proves I agree the law is good. 17 As it is, it’s no longer really me doing it, but sin living inside me. 18 I know nothing good lives in my fallen nature: I have the desire to do right, but not the power to carry it out.',
        p2: '24 What a miserable condition I am in! Who can rescue me from this body bound for death?',
      },
      explainBody: 'Paul is arguing that the law diagnoses sin without curing it. Knowing the right thing and still doing the opposite shows that rules alone cannot change desire.',
      debateQ: 'Is Paul talking about himself as a Christian right now, or before faith? How do Augustine, Calvin, and the Catholic Church read it?',
      debateA: 'It’s one of the oldest splits in Christian reading. Augustine and Calvin read it as the ongoing fight inside a believer. Early Greek fathers read it as life under the law before the Spirit arrives in Romans 8. The Catholic reading holds both: grace heals the will, while disordered desire still pulls.',
      audioSample: 'I don’t even understand my own actions. I don’t do what I want to do; instead, I do the very thing I hate. And if I do what I don’t want to do, that proves I agree the law is good.',
    },
    attention: {
      title: 'Attention Is All You Need',
      chapter: 'Abstract · Vaswani et al. (2017)',
      href: '/byob',
      openLabel: 'Drop a PDF →',
      hasModern: false,
      editionNote: 'Uploaded PDF (arXiv:1706.03762) · private to your account',
      modernNote: 'Already in modern English',
      original: {
        lead: '',
        hl: 'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.',
        rest: ' Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.',
        p2: 'Recurrent models typically factor computation along the symbol positions of the input and output sequences. This inherently sequential nature precludes parallelization within training examples, which becomes critical at longer sequence lengths.',
      },
      modern: null,
      explainBody: 'Earlier language models processed a sentence one word at a time, left to right, which made them slow to train and quick to forget earlier words. Self-attention lets every word weigh every other word in parallel.',
      debateQ: 'If you drop recurrence completely, how does the model even know word order, like dog bites man vs man bites dog?',
      debateA: 'On its own, self-attention is order-blind. The authors solve this in Section 3.5 with positional encodings: sine and cosine waves added directly to each word vector so the model can measure both position and distance.',
      audioSample: 'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable.',
    },
  }

  var $ = function (selector, root) { return (root || document).querySelector(selector) }
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)) }

  var readerEl = $('[data-try-reader]')
  var phoneSheet = $('[data-try-phone-sheet]')
  if (!readerEl && !phoneSheet) return

  var phoneMedia = window.matchMedia ? window.matchMedia('(max-width: 899px)') : { matches: false }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  var currentBook = 'meditations'
  var currentStep = 0
  var edition = 'original'
  var cycleTimer = null
  var animTimers = []
  var paused = reduce
  var visible = true

  var momentBtns = $$('.try-moments [data-try-step]')
  var bookTabs = $$('[data-try-book]')
  var rTitle = $('[data-try-rtitle]')
  var rChapter = $('[data-try-rchapter]')
  var edOrig = $('[data-try-edition="original"]')
  var edMod = $('[data-try-edition="modern"]')
  var rPlay = $('[data-try-play]')
  var rOpen = $('[data-try-open]')
  var rPage = $('[data-try-page]')
  var rMargin = $('[data-try-margin]')

  function isPhone() { return !!phoneMedia.matches }

  function clearAnims() {
    animTimers.forEach(function (id) { clearTimeout(id); clearInterval(id) })
    animTimers = []
    if (rPlay) {
      rPlay.classList.remove('is-playing')
      rPlay.textContent = '▶ Listen'
    }
  }

  function later(fn, ms) {
    var id = setTimeout(fn, ms)
    animTimers.push(id)
    return id
  }

  function streamWords(el, text, msPerWord) {
    if (!el) return
    if (reduce) { el.textContent = text; return }
    var words = text.split(' ')
    var i = 0
    el.textContent = ''
    var id = setInterval(function () {
      i++
      el.textContent = words.slice(0, i).join(' ')
      if (i >= words.length) clearInterval(id)
    }, msPerWord)
    animTimers.push(id)
  }

  function setMomentProgress(durMs) {
    momentBtns.forEach(function (btn, idx) {
      if (idx === currentStep) btn.setAttribute('aria-current', 'step')
      else btn.removeAttribute('aria-current')
      btn.style.setProperty('--try-fill-ms', '0ms')
      btn.style.setProperty('--try-fill', '0')
      if (idx === currentStep) {
        void btn.offsetWidth
        if (!paused && visible && durMs > 0) {
          btn.style.setProperty('--try-fill-ms', durMs + 'ms')
          btn.style.setProperty('--try-fill', '1')
        } else {
          btn.style.setProperty('--try-fill', '1')
        }
      }
    })
  }

  function continuousWordsHtml(text, lit) {
    var words = text.split(' ')
    var cls = lit ? 'try-hl-word is-lit' : 'try-hl-word'
    return words.map(function (w, i) {
      return '<span class="' + cls + '">' + w + (i < words.length - 1 ? ' ' : '') + '</span>'
    }).join('')
  }

  // ---- Phone single-sheet choreography (Meditations only, calm & uniform typography) ----
  function renderPhone(seamlessFromExplain) {
    if (!phoneSheet) return
    var book = BOOKS.meditations

    if (currentStep === 0) {
      phoneSheet.innerHTML =
        '<div class="try-ps-meta"><span>Meditations · Book 2</span><span class="try-ps-pill" data-ps-pill>Original (1862)</span></div>' +
        '<p class="try-ps-quote" data-ps-quote>1. ' + continuousWordsHtml(book.original.hl, reduce) + '</p>' +
        '<div class="try-ps-note' + (reduce ? '' : ' is-enter') + '" data-ps-note>' +
          '<div class="try-ps-turn1" data-ps-turn1>' +
            '<span class="try-ps-label"><span class="try-ps-spark">✦</span> Explain</span>' +
            '<p data-ps-stream>' + (reduce ? book.explainBody : '') + '</p>' +
          '</div>' +
        '</div>'

      if (!reduce) {
        var wEls = $$('.try-hl-word', phoneSheet)
        var idx = 0
        later(function () {
          var sweep = setInterval(function () {
            if (idx < wEls.length) { wEls[idx].classList.add('is-lit'); idx++ }
            else clearInterval(sweep)
          }, 30)
          animTimers.push(sweep)
        }, 200)
        later(function () {
          var box = $('[data-ps-note]', phoneSheet)
          var out = $('[data-ps-stream]', phoneSheet)
          if (box) box.classList.add('is-in')
          streamWords(out, book.explainBody, 44)
        }, 1050)
      }

      var dur0 = 5800
      setMomentProgress(dur0)
      if (!paused && visible) cycleTimer = setTimeout(function () { goStep(1, false) }, dur0)

    } else if (currentStep === 1) {
      var existingNote = seamlessFromExplain ? $('[data-ps-note]', phoneSheet) : null
      if (existingNote && $('[data-ps-turn1]', phoneSheet)) {
        var pill = $('[data-ps-pill]', phoneSheet)
        if (pill) pill.textContent = 'Margin · 2 turns'
        var qEl = $('[data-ps-quote]', phoneSheet)
        if (qEl) qEl.classList.add('is-tucked')
        existingNote.classList.add('is-in', 'is-top')
        var out1 = $('[data-ps-stream]', phoneSheet)
        if (out1) out1.textContent = book.explainBody
        var t1 = $('[data-ps-turn1]', phoneSheet)
        if (t1) t1.classList.add('is-prior')

        var turn2 = document.createElement('div')
        turn2.className = 'try-ps-turn2'
        turn2.innerHTML = '<div class="try-user-bubble' + (reduce ? ' is-in' : '') + '" data-ps-userq>' + book.debateQ + '</div><p data-ps-reply>' + (reduce ? book.debateA : '<span class="try-thinking"><i></i><i></i><i></i></span>') + '</p>'
        existingNote.appendChild(turn2)
      } else {
        phoneSheet.innerHTML =
          '<div class="try-ps-meta"><span>Meditations · Book 2</span><span class="try-ps-pill">Margin · 2 turns</span></div>' +
          '<div class="try-ps-note is-top">' +
            '<div class="try-ps-turn1 is-prior">' +
              '<span class="try-ps-label"><span class="try-ps-spark">✦</span> Explain</span>' +
              '<p>' + book.explainBody + '</p>' +
            '</div>' +
            '<div class="try-ps-turn2">' +
              '<div class="try-user-bubble' + (reduce ? ' is-in' : '') + '" data-ps-userq>' + book.debateQ + '</div>' +
              '<p data-ps-reply>' + (reduce ? book.debateA : '<span class="try-thinking"><i></i><i></i><i></i></span>') + '</p>' +
            '</div>' +
          '</div>'
      }

      if (!reduce) {
        later(function () {
          var uq = $('[data-ps-userq]', phoneSheet)
          if (uq) uq.classList.add('is-in')
        }, 180)
        later(function () {
          streamWords($('[data-ps-reply]', phoneSheet), book.debateA, 46)
        }, 950)
      }

      var dur1 = 6800
      setMomentProgress(dur1)
      if (!paused && visible) cycleTimer = setTimeout(function () { goStep(2, false) }, dur1)

    } else if (currentStep === 2) {
      phoneSheet.innerHTML =
        '<div class="try-ps-meta"><span>Meditations · Book 2</span><span class="try-ps-pill' + (reduce ? ' is-modern' : '') + '" data-ps-pill>' + (reduce ? 'Modern English' : 'Original · 1862') + '</span></div>' +
        '<div class="try-wave-stage' + (reduce ? ' is-dissolving' : '') + '" data-ps-wave>' +
          '<p class="try-wave-orig">1. ' + book.original.hl + '</p>' +
          '<p class="try-wave-mod" aria-hidden="true">1. ' + book.modern.hl + '</p>' +
        '</div>' +
        '<div class="try-ps-note' + (reduce ? '' : ' is-enter') + '" data-ps-modnote>' +
          '<span class="try-ps-label"><span class="try-ps-spark">✦</span> Modern English</span>' +
          '<p>Same chapter, same line. The original is always one tap away.</p>' +
        '</div>'

      if (!reduce) {
        var modPill = $('[data-ps-pill]', phoneSheet)
        var wave = $('[data-ps-wave]', phoneSheet)
        var modNote = $('[data-ps-modnote]', phoneSheet)
        later(function () {
          if (modPill) modPill.classList.add('is-swapping')
          later(function () {
            if (modPill) {
              modPill.textContent = 'Modern English'
              modPill.classList.add('is-modern')
              modPill.classList.remove('is-swapping')
            }
            later(function () {
              if (wave) wave.classList.add('is-dissolving')
              later(function () { if (modNote) modNote.classList.add('is-in') }, 1500)
            }, 260)
          }, 280)
        }, 450)
      }

      var dur2 = 5800
      setMomentProgress(dur2)
      if (!paused && visible) cycleTimer = setTimeout(function () { goStep(3, false) }, dur2)

    } else {
      var words = book.audioSample.split(' ')
      var html = words.map(function (w) { return '<span class="try-audio-word">' + w + '</span>' }).join(' ')
      phoneSheet.innerHTML =
        '<div class="try-ps-meta"><span>Meditations · Book 2</span><span class="try-ps-pill is-modern">Synced audio</span></div>' +
        '<p class="try-ps-quote">1. ' + html + '</p>' +
        '<div class="try-ps-note">' +
          '<div class="try-audio-bar">' +
            '<span class="try-audio-wave" data-ps-wave-eq aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
            '<div class="try-audio-meta"><strong data-ps-atitle>Listening in sync</strong><small>Tracks every word across devices</small></div>' +
            '<span class="try-talk-pill">Talk · mic</span>' +
          '</div>' +
        '</div>'

      var els = $$('.try-audio-word', phoneSheet)
      var msPerWord = 185
      var totalDur = words.length * msPerWord + 900
      setMomentProgress(totalDur)
      if (els[0]) els[0].classList.add('is-now')
      if (!reduce) {
        var wi = 0
        var audioId = setInterval(function () {
          if (els[wi]) els[wi].classList.remove('is-now')
          wi++
          if (wi < els.length) {
            els[wi].classList.add('is-now')
          } else {
            clearInterval(audioId)
            var wq = $('[data-ps-wave-eq]', phoneSheet)
            var at = $('[data-ps-atitle]', phoneSheet)
            if (wq) wq.classList.add('is-done')
            if (at) at.textContent = 'Finished passage'
            if (!paused && visible) cycleTimer = setTimeout(function () { goStep(0, false) }, 900)
          }
        }, msPerWord)
        animTimers.push(audioId)
      }
    }
  }

  // ---- Desktop 3-text side-by-side reader choreography ----
  function renderDesktop(seamlessFromExplain) {
    if (!readerEl || !rPage || !rMargin) return
    var book = BOOKS[currentBook]
    if (rTitle) rTitle.textContent = book.title
    if (rChapter) rChapter.textContent = book.chapter
    if (rOpen) {
      rOpen.setAttribute('href', book.href)
      rOpen.textContent = book.openLabel
    }

    if (!book.hasModern) {
      edition = 'original'
      if (edMod) { edMod.disabled = true; edMod.setAttribute('aria-pressed', 'false') }
      if (edOrig) edOrig.setAttribute('aria-pressed', 'true')
    } else {
      if (edMod) { edMod.disabled = false; edMod.setAttribute('aria-pressed', String(edition === 'modern')) }
      if (edOrig) edOrig.setAttribute('aria-pressed', String(edition === 'original'))
    }

    var textData = (edition === 'modern' && book.modern) ? book.modern : book.original
    var note = (edition === 'modern' && book.modern) ? book.modernNote : book.editionNote

    if (currentStep === 0) {
      rPage.innerHTML =
        '<span class="try-edition-badge" data-d-badge>' + note + '</span>' +
        '<h2 class="try-book-heading">' + book.chapter + '</h2>' +
        '<p>' + textData.lead + continuousWordsHtml(textData.hl, reduce) + textData.rest + '</p>' +
        '<p>' + textData.p2 + '</p>'

      rMargin.innerHTML =
        '<div class="try-margin-card" data-d-card>' +
          '<div class="try-margin-kind"><span data-d-kind>Explain</span><span>Pinned to passage</span></div>' +
          '<div class="try-margin-body" data-d-turn1><p data-d-stream>' + (reduce ? book.explainBody : '') + '</p></div>' +
          '<div class="try-followup-row" data-d-foot><button type="button" class="try-followup-chip" data-try-argue>Respond →</button></div>' +
        '</div>'

      var argueBtn = $('[data-try-argue]', rMargin)
      if (argueBtn) argueBtn.addEventListener('click', function () { goStep(1, true) })

      if (!reduce) {
        var wEls = $$('.try-hl-word', rPage)
        var idx = 0
        later(function () {
          var sweep = setInterval(function () {
            if (idx < wEls.length) { wEls[idx].classList.add('is-lit'); idx++ }
            else clearInterval(sweep)
          }, 28)
          animTimers.push(sweep)
        }, 180)
        later(function () {
          streamWords($('[data-d-stream]', rMargin), book.explainBody, 42)
        }, 950)
      }

      var dur0 = 5800
      setMomentProgress(dur0)
      if (!paused && visible) cycleTimer = setTimeout(function () { goStep(1, false) }, dur0)

    } else if (currentStep === 1) {
      var existingCard = seamlessFromExplain ? $('[data-d-card]', rMargin) : null
      if (existingCard && $('[data-d-turn1]', rMargin)) {
        $$('.try-hl-word', rPage).forEach(function (w) { w.classList.add('is-lit') })
        var kind = $('[data-d-kind]', rMargin)
        if (kind) kind.textContent = 'Explain · 2 turns'
        var out1 = $('[data-d-stream]', rMargin)
        if (out1) out1.textContent = book.explainBody
        $('[data-d-turn1]', rMargin).classList.add('is-prior')
        var foot = $('[data-d-foot]', rMargin)
        if (foot) foot.remove()

        var turn2 = document.createElement('div')
        turn2.className = 'try-thread-turn'
        turn2.innerHTML = '<div class="try-user-bubble' + (reduce ? ' is-in' : '') + '" data-d-userq>' + book.debateQ + '</div><div class="try-ai-reply" data-d-reply>' + (reduce ? book.debateA : '<span class="try-thinking"><i></i><i></i><i></i></span>') + '</div>'
        existingCard.appendChild(turn2)

        var f2 = document.createElement('div')
        f2.className = 'try-followup-row'
        f2.innerHTML = '<span>Ask another follow-up…</span><span aria-hidden="true">🎤 · ↑</span>'
        existingCard.appendChild(f2)
      } else {
        rPage.innerHTML =
          '<span class="try-edition-badge">' + note + '</span>' +
          '<h2 class="try-book-heading">' + book.chapter + '</h2>' +
          '<p>' + textData.lead + '<span class="try-passage-hl">' + textData.hl + '</span>' + textData.rest + '</p>' +
          '<p>' + textData.p2 + '</p>'
        rMargin.innerHTML =
          '<div class="try-margin-card">' +
            '<div class="try-margin-kind"><span>Explain · 2 turns</span><span>Active debate</span></div>' +
            '<div class="try-margin-body is-prior"><p>' + book.explainBody + '</p></div>' +
            '<div class="try-thread-turn">' +
              '<div class="try-user-bubble' + (reduce ? ' is-in' : '') + '" data-d-userq>' + book.debateQ + '</div>' +
              '<div class="try-ai-reply" data-d-reply>' + (reduce ? book.debateA : '<span class="try-thinking"><i></i><i></i><i></i></span>') + '</div>' +
            '</div>' +
            '<div class="try-followup-row"><span>Ask another follow-up…</span><span aria-hidden="true">🎤 · ↑</span></div>' +
          '</div>'
      }

      if (!reduce) {
        later(function () {
          var uq = $('[data-d-userq]', rMargin)
          if (uq) uq.classList.add('is-in')
        }, 160)
        later(function () {
          streamWords($('[data-d-reply]', rMargin), book.debateA, 42)
        }, 920)
      }

      var dur1 = 6800
      setMomentProgress(dur1)
      if (!paused && visible) cycleTimer = setTimeout(function () { goStep(2, false) }, dur1)

    } else if (currentStep === 2) {
      if (book.hasModern && book.modern) {
        if (!reduce) {
          if (edOrig) edOrig.setAttribute('aria-pressed', 'true')
          if (edMod) edMod.setAttribute('aria-pressed', 'false')
        }
        rPage.innerHTML =
          '<span class="try-edition-badge" data-d-badge>' + (reduce ? book.modernNote : book.editionNote) + '</span>' +
          '<h2 class="try-book-heading">' + book.chapter + '</h2>' +
          '<div class="try-wave-stage' + (reduce ? ' is-dissolving' : '') + '" data-d-wave>' +
            '<div class="try-wave-orig"><p>' + book.original.lead + book.original.hl + book.original.rest + '</p><p>' + book.original.p2 + '</p></div>' +
            '<div class="try-wave-mod" aria-hidden="true"><p>' + book.modern.lead + book.modern.hl + book.modern.rest + '</p><p>' + book.modern.p2 + '</p></div>' +
          '</div>'
        rMargin.innerHTML =
          '<div class="try-margin-card">' +
            '<div class="try-margin-kind"><span>Modern English</span><span>Place preserved</span></div>' +
            '<div class="try-margin-body"><p>Same chapter, same line. The original is always one tap away, and your margin notes stay aligned.</p></div>' +
          '</div>'

        if (!reduce) {
          later(function () {
            var badge = $('[data-d-badge]', rPage)
            if (badge) badge.classList.add('is-swapping')
            if (edOrig) edOrig.setAttribute('aria-pressed', 'false')
            if (edMod) edMod.setAttribute('aria-pressed', 'true')
            later(function () {
              if (badge) { badge.textContent = book.modernNote; badge.classList.remove('is-swapping') }
              later(function () {
                var wave = $('[data-d-wave]', rPage)
                if (wave) wave.classList.add('is-dissolving')
              }, 220)
            }, 260)
          }, 420)
        }
      } else {
        rPage.innerHTML =
          '<span class="try-edition-badge">' + book.editionNote + '</span>' +
          '<h2 class="try-book-heading">' + book.chapter + '</h2>' +
          '<p>' + book.original.lead + '<span class="try-passage-hl">' + book.original.hl + '</span>' + book.original.rest + '</p>' +
          '<p>' + book.original.p2 + '</p>'
        rMargin.innerHTML =
          '<div class="try-margin-card">' +
            '<div class="try-margin-kind"><span>Edition switch</span><span>Modern text</span></div>' +
            '<div class="try-margin-body"><p>This PDF is already in modern English. Switch to Meditations or Romans 7 above to test the Original and Modern switch.</p></div>' +
          '</div>'
      }

      var dur2 = 6000
      setMomentProgress(dur2)
      if (!paused && visible) cycleTimer = setTimeout(function () { goStep(3, false) }, dur2)

    } else {
      var listenData = (book.hasModern && book.modern) ? book.modern : book.original
      var words = book.audioSample.split(' ')
      var spokenHtml = words.map(function (w, i) { return '<span class="try-audio-word" data-w="' + i + '">' + w + '</span>' }).join(' ')
      rPage.innerHTML =
        '<span class="try-edition-badge">' + (book.hasModern ? book.modernNote : book.editionNote) + '</span>' +
        '<h2 class="try-book-heading">' + book.chapter + '</h2>' +
        '<p>' + listenData.lead + spokenHtml + '</p>' +
        '<p>' + listenData.p2 + '</p>'
      rMargin.innerHTML =
        '<div class="try-audio-bar">' +
          '<span class="try-audio-wave" data-d-awave aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
          '<div class="try-audio-meta"><strong data-d-atitle>Listening in sync</strong><small>Tracks word by word across devices</small></div>' +
          '<span class="try-talk-pill">Talk · mic</span>' +
        '</div>' +
        '<div class="try-margin-card">' +
          '<div class="try-margin-kind"><span>Voice Talk</span><span>Hands-free</span></div>' +
          '<div class="try-margin-body"><p><strong>Pause and ask out loud mid-walk.</strong></p><p>The exchange stays pinned in your margin when you return to the page.</p></div>' +
        '</div>'

      if (rPlay) {
        rPlay.classList.add('is-playing')
        rPlay.textContent = '❚❚ Playing'
      }
      var wordEls = $$('.try-audio-word', rPage)
      var msPerWord = 185
      var totalDur = words.length * msPerWord + 900
      setMomentProgress(totalDur)
      if (wordEls[0]) wordEls[0].classList.add('is-now')
      if (!reduce) {
        var wi = 0
        var aId = setInterval(function () {
          if (wordEls[wi]) wordEls[wi].classList.remove('is-now')
          wi++
          if (wi < wordEls.length) {
            wordEls[wi].classList.add('is-now')
          } else {
            clearInterval(aId)
            if (rPlay) { rPlay.classList.remove('is-playing'); rPlay.textContent = '▶ Listen' }
            var aw = $('[data-d-awave]', rMargin)
            var at = $('[data-d-atitle]', rMargin)
            if (aw) aw.classList.add('is-done')
            if (at) at.textContent = 'Finished passage'
            if (!paused && visible) cycleTimer = setTimeout(function () { goStep(0, false) }, 900)
          }
        }, msPerWord)
        animTimers.push(aId)
      }
    }
  }

  function render(seamlessFromExplain) {
    clearAnims()
    clearTimeout(cycleTimer)
    if (isPhone()) renderPhone(seamlessFromExplain)
    else renderDesktop(seamlessFromExplain)
  }

  function goStep(step, userTriggered) {
    var seamless = (currentStep === 0 && step === 1)
    currentStep = step
    if (step === 2 && BOOKS[currentBook].hasModern) edition = 'modern'
    else if (step === 0) edition = 'original'
    if (userTriggered) paused = true
    render(seamless)
  }

  function selectBook(key) {
    if (!BOOKS[key]) return
    currentBook = key
    bookTabs.forEach(function (tab) { tab.setAttribute('aria-selected', String(tab.getAttribute('data-try-book') === key)) })
    if (!BOOKS[key].hasModern) edition = 'original'
    render(false)
  }

  momentBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { goStep(Number(btn.getAttribute('data-try-step')), true) })
  })
  bookTabs.forEach(function (tab) {
    tab.addEventListener('click', function () { selectBook(tab.getAttribute('data-try-book')) })
  })
  if (edOrig) edOrig.addEventListener('click', function () { edition = 'original'; paused = true; currentStep = 0; render(false) })
  if (edMod) edMod.addEventListener('click', function () { if (BOOKS[currentBook].hasModern) { edition = 'modern'; paused = true; currentStep = 2; render(false) } })
  if (rPlay) rPlay.addEventListener('click', function () { goStep(currentStep === 3 ? 0 : 3, true) })
  if (readerEl) readerEl.addEventListener('mouseenter', function () { paused = true; clearTimeout(cycleTimer) })

  if (phoneMedia.addEventListener) {
    phoneMedia.addEventListener('change', function () { render(false) })
  }

  var stageEl = $('.try-stage-wrap')
  if ('IntersectionObserver' in window && stageEl) {
    new IntersectionObserver(function (entries) {
      var nowVisible = entries[0].isIntersecting
      if (nowVisible === visible) return
      visible = nowVisible
      if (!visible) { clearTimeout(cycleTimer) }
      else if (!paused) { render(false) }
    }).observe(stageEl)
  }

  // ---- Top bar solid state + active section link ----
  var nav = $('.try-nav')
  var heroStart = $('[data-try-start]')
  function navState() {
    if (!nav) return
    nav.classList.toggle('is-scrolled', window.scrollY > 8)
    nav.classList.toggle('is-past-hero', !!heroStart && heroStart.getBoundingClientRect().bottom < nav.getBoundingClientRect().bottom)
  }
  window.addEventListener('scroll', navState, { passive: true })
  navState()

  var links = $$('.try-sections a')
  if ('IntersectionObserver' in window && links.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return
        links.forEach(function (link) { link.setAttribute('aria-current', String(link.getAttribute('href') === '#' + entry.target.id)) })
      })
    }, { rootMargin: '-40% 0px -50% 0px' })
    ;['try', 'shelf', 'pricing', 'questions'].forEach(function (id) {
      var el = document.getElementById(id)
      if (el) observer.observe(el)
    })
  }

  render(false)
})()
