/*
 * The About page (public/about.html; /try redirects here): interactive margin reader preview across
 * three texts (Meditations, Romans 7, and an uploaded arXiv PDF — Attention Is All You Need) showing
 * Explain, Argue/Follow-up, Modern English switch, and synced Listen/Talk. Zero network requests and
 * zero programmatic scrolling.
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
        hl: 'Begin the morning by saying to thyself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial.',
        rest: ' All these things happen to them by reason of their ignorance of what is good and evil. But I who have seen the nature of the good that it is beautiful, and of the bad that it is ugly, and the nature of him who does wrong, that it is akin to me… can neither be injured by any of them, nor can I be angry with my kinsman, nor hate him.',
        p2: 'For we are made for co-operation, like feet, like hands, like eyelids, like the rows of the upper and lower teeth. To act against one another, then, is contrary to nature.',
      },
      modern: {
        lead: '1. ',
        hl: 'Begin each morning by telling yourself: today I shall meet people who are meddling, ungrateful, arrogant, deceitful, envious, and careless of others.',
        rest: ' They act this way because they do not know good from bad. But I have seen that the good is noble and the bad is shameful, and that the wrongdoer is still my kin… So none of them can harm me, nor can I be angry with my kinsman or hate him.',
        p2: 'For we were made to work together, like feet, like hands, like eyelids, like the upper and lower rows of teeth. To work against one another is against nature.',
      },
      explainTitle: 'Marcus is rehearsing the day before it starts.',
      explainBody: 'He names every type of person who will irritate him — meddlers, ingrates, cynics — so none of them catches him off guard. His move comes next: they act from ignorance, not malice, and remain his kin.',
      debateQ: 'Isn’t this cool Stoic detachment rather than real forgiveness — does Marcus actually love these people?',
      debateA: 'Sharp pushback. Marcus grounds patience in shared reason (Stoic <em>oikeiosis</em>), not personal affection. Unlike Christian love of enemies, he guards his own tranquility first — treating others as flawed limbs of one body rather than people to suffer for.',
      audioSample: 'Begin each morning by telling yourself: today I shall meet people who are meddling, ungrateful, arrogant, deceitful, envious, and careless of others.',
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
      explainTitle: 'Paul is proving the law diagnoses sin without curing it.',
      explainBody: 'The split between knowing the right thing and doing it is Paul’s evidence that rules alone cannot transform desire. Agreeing with the law only exposes how trapped the will is.',
      debateQ: 'Is Paul talking about himself as a Christian right now, or before faith? How do Augustine, Calvin, and the Catholic Church read it?',
      debateA: 'One of the oldest splits in Christian reading. <strong>Augustine</strong> (later) and <strong>Calvin</strong> read it as the ongoing struggle of a believer. Early Greek fathers and many modern scholars read it as life under the Mosaic law before the Spirit (which arrives in Romans 8). The <strong>Catholic</strong> reading sees both: the lingering pull of disordered desire (<em>concupiscence</em>) even after grace.',
      audioSample: 'I don’t even understand my own actions. I don’t do what I want to do; instead, I do the very thing I hate.',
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
      explainTitle: 'They threw out reading one word at a time.',
      explainBody: 'Earlier language models (RNNs) processed a sentence left-to-right, step by step — slow to train and quick to forget earlier words. Self-attention lets every token weigh every other token in parallel.',
      debateQ: 'If you drop recurrence completely, how does the model even know word order — “dog bites man” vs “man bites dog”?',
      debateA: 'Great catch — on its own, self-attention is order-blind (a bag of words). The authors fix this in Section 3.5 with <strong>positional encodings</strong>: sine and cosine waves added directly to each word’s vector so the model can tell both where a word sits and how far apart any two words are.',
      audioSample: 'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.',
    },
  }

  var $ = function (selector, root) { return (root || document).querySelector(selector) }
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)) }

  var readerEl = $('[data-try-reader]')
  if (!readerEl) return

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  var currentBook = 'meditations'
  var currentStep = 0
  var edition = 'original'
  var timer = null
  var audioTimer = null
  var wordIndex = 0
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

  function stopAudio() {
    clearInterval(audioTimer)
    audioTimer = null
    if (rPlay) {
      rPlay.classList.remove('is-playing')
      rPlay.textContent = '▶ Listen'
    }
  }

  function renderReader() {
    stopAudio()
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

    if (currentStep === 3) {
      var words = book.audioSample.split(' ')
      var spokenHtml = words.map(function (w, i) { return '<span class="try-audio-word" data-w="' + i + '">' + w + '</span>' }).join(' ')
      rPage.innerHTML = '<span class="try-edition-badge">' + note + '</span>' +
        '<h2 class="try-book-heading">' + book.chapter + '</h2>' +
        '<p>' + textData.lead + spokenHtml + textData.rest + '</p>' +
        '<p>' + textData.p2 + '</p>'
      if (rPlay) {
        rPlay.classList.add('is-playing')
        rPlay.textContent = '❚❚ Playing'
      }
      wordIndex = 0
      var wordEls = $$('.try-audio-word', rPage)
      if (wordEls[0]) wordEls[0].classList.add('is-now')
      if (!reduce) {
        audioTimer = setInterval(function () {
          if (wordEls[wordIndex]) wordEls[wordIndex].classList.remove('is-now')
          wordIndex = (wordIndex + 1) % wordEls.length
          if (wordEls[wordIndex]) wordEls[wordIndex].classList.add('is-now')
        }, 250)
      }
    } else {
      rPage.innerHTML = '<span class="try-edition-badge">' + note + '</span>' +
        '<h2 class="try-book-heading">' + book.chapter + '</h2>' +
        '<p>' + textData.lead + '<span class="try-passage-hl">' + textData.hl + '</span>' + textData.rest + '</p>' +
        '<p>' + textData.p2 + '</p>'
    }

    var cardHtml = ''
    if (currentStep === 0) {
      cardHtml = '<div class="try-margin-card">' +
        '<div class="try-margin-kind"><span>Explain</span><span>Pinned to passage</span></div>' +
        '<div class="try-margin-body"><p><strong>' + book.explainTitle + '</strong> ' + book.explainBody + '</p></div>' +
        '<div class="try-followup-row"><button type="button" class="try-followup-chip" data-try-argue>Push back: “' + book.debateQ.slice(0, 42) + '…” →</button></div>' +
        '</div>'
    } else if (currentStep === 1) {
      cardHtml = '<div class="try-margin-card">' +
        '<div class="try-margin-kind"><span>Explain · 2 turns</span><span>Active debate</span></div>' +
        '<div class="try-margin-body"><p><strong>' + book.explainTitle + '</strong></p></div>' +
        '<div class="try-thread-turn">' +
          '<div class="try-user-bubble">' + book.debateQ + '</div>' +
          '<div class="try-ai-reply">' + book.debateA + '</div>' +
        '</div>' +
        '<div class="try-followup-row"><span>Ask another follow-up…</span><span aria-hidden="true">🎤 · ↑</span></div>' +
        '</div>'
    } else if (currentStep === 2) {
      var compareText = book.hasModern
        ? 'You’re reading <strong>Tinct Modern English</strong>. Tap <em>Original</em> above any time — your exact paragraph and margin notes stay aligned.'
        : 'This PDF is already in modern English. Switch to <strong>Meditations</strong> or <strong>Romans 7</strong> above to test the Original ↔ Modern toggle.'
      cardHtml = '<div class="try-margin-card">' +
        '<div class="try-margin-kind"><span>Edition switch</span><span>Place preserved</span></div>' +
        '<div class="try-margin-body"><p>' + compareText + '</p></div>' +
        '</div>'
    } else {
      cardHtml = '<div class="try-audio-bar">' +
        '<span class="try-audio-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
        '<div class="try-audio-meta"><strong>Listening in sync</strong><small>Tracks word by word across devices</small></div>' +
        '<span class="try-talk-pill">Talk · mic</span>' +
        '</div>' +
        '<div class="try-margin-card">' +
        '<div class="try-margin-kind"><span>Voice Talk</span><span>Hands-free</span></div>' +
        '<div class="try-margin-body"><p><strong>“Wait — pause there. Explain this without spoiling ahead.”</strong></p>' +
        '<p>Talk out loud mid-walk; the exchange stays pinned in your margin when you return to the page.</p></div>' +
        '</div>'
    }

    rMargin.innerHTML = '<div class="try-margin-links" aria-hidden="true"><span>✦ Primer</span><span>✦ Summary</span><span>✦ Quiz me</span></div>' + cardHtml
    var argueBtn = $('[data-try-argue]', rMargin)
    if (argueBtn) argueBtn.addEventListener('click', function () { goStep(1, true) })

    momentBtns.forEach(function (btn, idx) {
      if (idx === currentStep) btn.setAttribute('aria-current', 'step')
      else btn.removeAttribute('aria-current')
    })
  }

  function scheduleNext() {
    clearTimeout(timer)
    var dur = 6800
    momentBtns.forEach(function (btn, idx) {
      btn.style.setProperty('--try-fill-ms', '0ms')
      btn.style.setProperty('--try-fill', '0')
      if (idx === currentStep && !paused && visible) {
        void btn.offsetWidth
        btn.style.setProperty('--try-fill-ms', dur + 'ms')
        btn.style.setProperty('--try-fill', '1')
      }
    })
    if (paused || !visible) return
    timer = setTimeout(function () { goStep((currentStep + 1) % 4, false) }, dur)
  }

  function goStep(step, userTriggered) {
    currentStep = step
    if (step === 2 && BOOKS[currentBook].hasModern) edition = 'modern'
    else if (step === 0) edition = 'original'
    renderReader()
    if (userTriggered) {
      paused = true
      clearTimeout(timer)
      momentBtns.forEach(function (btn, idx) {
        btn.style.setProperty('--try-fill-ms', '0ms')
        btn.style.setProperty('--try-fill', idx === currentStep ? '1' : '0')
      })
    } else {
      scheduleNext()
    }
  }

  function selectBook(key) {
    if (!BOOKS[key]) return
    currentBook = key
    bookTabs.forEach(function (tab) { tab.setAttribute('aria-selected', String(tab.getAttribute('data-try-book') === key)) })
    if (!BOOKS[key].hasModern) edition = 'original'
    renderReader()
  }

  momentBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { goStep(Number(btn.getAttribute('data-try-step')), true) })
  })
  bookTabs.forEach(function (tab) {
    tab.addEventListener('click', function () { selectBook(tab.getAttribute('data-try-book')) })
  })
  if (edOrig) edOrig.addEventListener('click', function () { edition = 'original'; renderReader() })
  if (edMod) edMod.addEventListener('click', function () { if (BOOKS[currentBook].hasModern) { edition = 'modern'; renderReader() } })
  if (rPlay) rPlay.addEventListener('click', function () { goStep(currentStep === 3 ? 0 : 3, true) })
  readerEl.addEventListener('mouseenter', function () { paused = true; clearTimeout(timer) })

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting
      if (!paused) scheduleNext()
    }).observe(readerEl)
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

  renderReader()
  scheduleNext()
})()
