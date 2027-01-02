// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { LAB_PAGE_LONG_PRESS_MS, LAB_SCROLL_LONG_PRESS_MS, labLongPressMs, labPressFramesToWait, labPassageBlocksNativeTouch, labLongPressCancelledByMove, LAB_PHONE_QUERY, labNeedsGestureAudioUnlock, bindLabVisualViewportHeight, labShouldResetViewportPan, labTextEntryFocused, isIosHandheldUserAgent, isLabPhoneSurface, labAfterTalk, labBottomSlot, labChromeInsetPx, labPhoneBarMode, labPageGeometryChanged, labPaginationPaintRoot, labReadablePageHeightPx, labShowPageTurn, labShowPhoneBar, labShowReaderRail, labStatusLine, labSwipePageDirection, labSwipeTurnDirection, labVerticalSwipePageDirection, labSelectionEdgeDirection, labSelectionEdgeArmedAt, labNativeSelectionBlocksTurn, labTapPageDirection, labKeyboardPageDirection, labVisibleChrome, labVisualViewportHeightPx, labVisibleBottomPx, labVoicePhaseLabel, lastContentClearsChrome, labPageFitsPaint, labScrollportOverflows, labChromeJumped, labBarMoved, lastPaintedTextBottom, measureLabBarTop, measureLabOnScreenBarTop, measureLabPageMetrics, measurePaintedOverflow, nextPaintShrinkTo, settlePageTotal, shouldGrowPaintedPage, stabilizeLabPageMetrics,
  labShouldAutofocusComposer,
} from './labChrome'

describe('lab chrome states', () => {
  it('keeps one status line per state', () => {
    expect(labStatusLine('reading', 'Book 1')).toBe('Reading · Book 1')
    expect(labStatusLine('hearing', 'Book 1')).toBe('Hearing · Book 1')
    expect(labStatusLine('talking', 'Book 1')).toBe('Talking · tap × to stop')
    expect(labStatusLine('talking', 'Book 1', 'desktop')).toBe('Talking · tap × to stop')
    expect(labStatusLine('talking', 'Book 1', 'phone')).toBe('Talking · tap the circle to stop')
  })

  it('shows Reading when the book is peeked over Hearing', () => {
    expect(labVisibleChrome('hearing', true)).toBe('reading')
    expect(labVisibleChrome('hearing', false)).toBe('hearing')
    expect(labVisibleChrome('talking', false)).toBe('talking')
  })

  it('returns Talk to Hearing only when that is where they came from', () => {
    expect(labAfterTalk('hearing')).toBe('hearing')
    expect(labAfterTalk('reading')).toBe('reading')
  })

  it('names Connecting / Listening / Thinking / Speaking for the composer status', () => {
    expect(labVoicePhaseLabel('connecting')).toBe('Connecting')
    expect(labVoicePhaseLabel('listening')).toBe('Listening')
    expect(labVoicePhaseLabel('thinking')).toBe('Thinking')
    expect(labVoicePhaseLabel('speaking')).toBe('Speaking')
    expect(labVoicePhaseLabel('idle')).toBeNull()
  })
})

describe('lab pagination paint authority', () => {
  it('uses only the primary text column to author a Compare page map', () => {
    const passage = document.createElement('article')
    const primary = document.createElement('div')
    primary.className = 'lab-book-col'
    const compare = document.createElement('div')
    compare.className = 'lab-book-col lab-book-col-compare'
    passage.append(primary, compare)

    expect(labPaginationPaintRoot(passage)).toBe(primary)
    expect(labPaginationPaintRoot(primary)).toBe(primary)
  })
})

describe('lab phone surface', () => {
  it('treats iPhone Safari as phone even when the layout viewport is wide', () => {
    expect(isIosHandheldUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1')).toBe(true)
    expect(isLabPhoneSurface({
      matchMediaPhone: false,
      innerWidth: 980,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)',
    })).toBe(true)
    expect(isLabPhoneSurface({ override: 'desktop', userAgent: 'Mozilla/5.0 (iPhone)' })).toBe(false)
    expect(isLabPhoneSurface({ matchMediaPhone: true, userAgent: 'Mozilla/5.0 (Macintosh)' })).toBe(true)
    expect(isLabPhoneSurface({ matchMediaPhone: false, innerWidth: 390, userAgent: 'Mozilla/5.0 (Macintosh)' })).toBe(true)
    expect(isLabPhoneSurface({ matchMediaPhone: false, innerWidth: 1280, userAgent: 'Mozilla/5.0 (Macintosh)' })).toBe(false)
    expect(isLabPhoneSurface({
      matchMediaPhone: false,
      innerWidth: 980,
      maxTouchPoints: 5,
      screenWidth: 390,
      userAgent: 'Mozilla/5.0 (Macintosh)',
    })).toBe(true)
    expect(isLabPhoneSurface({
      matchMediaPhone: false,
      innerWidth: 980,
      maxTouchPoints: 0,
      screenWidth: 390,
      userAgent: 'Mozilla/5.0 (Macintosh)',
    })).toBe(false)
  })
})

describe('lab phone bar mode', () => {
  it('keeps Hearing transport off the talk sheet', () => {
    expect(labPhoneBarMode('reading', false, false)).toBe('reading')
    expect(labPhoneBarMode('hearing', false, false)).toBe('hearing')
    expect(labPhoneBarMode('hearing', true, false)).toBe('reading')
    expect(labPhoneBarMode('hearing', false, true)).toBe('talking')
    expect(labPhoneBarMode('talking', false, false)).toBe('talking')
    expect(labPhoneBarMode('talking', false, true)).toBe('talking')
  })
})

describe('lab visual viewport height', () => {
  it('prefers visualViewport.height so 100dvh cannot hide the footer', () => {
    expect(labVisualViewportHeightPx(667, 844)).toBe(667)
    expect(labVisualViewportHeightPx(undefined, 844)).toBe(844)
    expect(labVisualViewportHeightPx(0, 390)).toBe(390)
    expect(labVisualViewportHeightPx()).toBe(0)
    // A shorter visual viewport with nothing to type into and no zoom is stale (iOS after a checkout): the window's height wins.
    expect(labVisualViewportHeightPx(600, 844, { textEntryFocused: false, scale: 1 })).toBe(844)
    expect(labVisualViewportHeightPx(600, 844, { textEntryFocused: true, scale: 1 })).toBe(600)
    expect(labVisualViewportHeightPx(600, 844, { textEntryFocused: false, scale: 1.8 })).toBe(600)
    expect(labVisualViewportHeightPx(844, 844, { textEntryFocused: false, scale: 1 })).toBe(844)
  })
})

describe('lab keyboard pan reset', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('treats only text entry as keyboard ownership', () => {
    document.body.innerHTML = '<input id="t" type="text"><input id="b" type="button"><textarea id="a"></textarea><button id="c"></button>'
    expect(labTextEntryFocused(document.getElementById('t'))).toBe(true)
    expect(labTextEntryFocused(document.getElementById('a'))).toBe(true)
    expect(labTextEntryFocused(document.getElementById('b'))).toBe(false)
    expect(labTextEntryFocused(document.getElementById('c'))).toBe(false)
    expect(labTextEntryFocused(document.body)).toBe(false)
    expect(labTextEntryFocused(null)).toBe(false)
  })

  it('resets the keyboard pan, and a document scroll iOS left behind once the keyboard is down, but not a pinch-zoom pan', () => {
    expect(labShouldResetViewportPan({ offsetTop: 444, scrollY: 0, textEntryFocused: true })).toBe(true)
    expect(labShouldResetViewportPan({ offsetTop: 0, scrollY: 300, textEntryFocused: true })).toBe(true)
    expect(labShouldResetViewportPan({ offsetTop: 0, scrollY: 0, textEntryFocused: true })).toBe(false)
    expect(labShouldResetViewportPan({ textEntryFocused: true })).toBe(false)
    // Keyboard down, document still scrolled (iPhone, 10 Nov 2026): the header above the screen, taps missing.
    expect(labShouldResetViewportPan({ offsetTop: 0, scrollY: 62, textEntryFocused: false, scale: 1 })).toBe(true)
    expect(labShouldResetViewportPan({ offsetTop: 0, scrollY: 62, textEntryFocused: false })).toBe(true)
    // The reader's own pinch-zoom pan stays.
    expect(labShouldResetViewportPan({ offsetTop: 444, scrollY: 300, textEntryFocused: false, scale: 2 })).toBe(false)
    expect(labShouldResetViewportPan({ offsetTop: 120, scrollY: 0, textEntryFocused: false, scale: 1.6 })).toBe(false)
    expect(labShouldResetViewportPan({ offsetTop: 0, scrollY: 0, textEntryFocused: false })).toBe(false)
  })

  it('measures the height again when the page comes back to the front, and takes the window over a stale shorter visual viewport', () => {
    document.body.innerHTML = '<div id="host"></div>'
    const host = document.getElementById('host') as HTMLElement
    const viewport = { height: 600, offsetTop: 0, scale: 1, addEventListener: vi.fn(), removeEventListener: vi.fn() }
    const original = window.visualViewport
    const innerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight')
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 })
    try {
      const unbind = bindLabVisualViewportHeight(host)
      expect(host.style.getPropertyValue('--lab-vvh')).toBe('600px')
      // Back from a checkout: the window is tall again, the visual viewport still says 600 and no resize came.
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 })
      document.dispatchEvent(new Event('visibilitychange'))
      expect(host.style.getPropertyValue('--lab-vvh')).toBe('844px')
      unbind()
      document.dispatchEvent(new Event('visibilitychange'))
      expect(host.style.getPropertyValue('--lab-vvh')).toBe('')
    } finally {
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: original })
      if (innerHeight) Object.defineProperty(window, 'innerHeight', innerHeight)
      else Reflect.deleteProperty(window, 'innerHeight')
    }
  })

  it('scrolls the window back to the top when Safari pans the focused composer under the URL bar', () => {
    document.body.innerHTML = '<div id="host"></div><input id="ask" type="text">'
    const host = document.getElementById('host') as HTMLElement
    const listeners = new Map<string, () => void>()
    const viewport = {
      height: 400,
      offsetTop: 444,
      scale: 1.9, // pinch-zoomed: the shorter visual viewport is real
      addEventListener: (type: string, fn: () => void) => { listeners.set(type, fn) },
      removeEventListener: (type: string) => { listeners.delete(type) },
    }
    const original = window.visualViewport
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport })
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    try {
      const unbind = bindLabVisualViewportHeight(host)
      expect(host.style.getPropertyValue('--lab-vvh')).toBe('400px')
      // Nothing focused: a pinch-zoom pan is the user's, leave it alone.
      expect(scrollTo).not.toHaveBeenCalled()

      ;(document.getElementById('ask') as HTMLInputElement).focus()
      listeners.get('resize')?.()
      expect(scrollTo).toHaveBeenCalledWith(0, 0)
      scrollTo.mockClear()
      listeners.get('scroll')?.()
      expect(scrollTo).toHaveBeenCalledWith(0, 0)

      scrollTo.mockClear()
      viewport.offsetTop = 0
      listeners.get('resize')?.()
      expect(scrollTo).not.toHaveBeenCalled()

      unbind()
      expect(listeners.size).toBe(0)
      expect(host.style.getPropertyValue('--lab-vvh')).toBe('')
    } finally {
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: original })
    }
  })
})

describe('lab settled page geometry', () => {
  it('invalidates page breaks when the readable box changes size', () => {
    const settled = { width: 390, height: 844 }
    expect(labPageGeometryChanged(settled, { width: 375, height: 667 })).toBe(true)
    expect(labPageGeometryChanged(settled, { width: 390, height: 720 })).toBe(true)
    expect(labPageGeometryChanged(settled, { width: 390.5, height: 843.5 })).toBe(false)
    expect(labPageGeometryChanged(null, settled)).toBe(false)
  })
})

describe('selection drags never turn the page by accident', () => {
  const page = { left: 0, right: 390, top: 100, bottom: 800 }
  it('finds the phone page-turn zones at the top and bottom, the spread zones at the outer sides', () => {
    expect(labSelectionEdgeDirection(200, 110, page, false, 32)).toBe(-1)
    expect(labSelectionEdgeDirection(200, 790, page, false, 32)).toBe(1)
    expect(labSelectionEdgeDirection(5, 400, page, false, 32)).toBeNull()
    expect(labSelectionEdgeDirection(5, 400, page, true, 32)).toBe(-1)
    expect(labSelectionEdgeDirection(385, 110, page, true, 32)).toBe(1)
  })
  it('turns a spread below the right page\'s last line and above the left page\'s first, never across the gutter', () => {
    // Anders, 16 Dec 2026 (Philippians 2): the selection reached the right page's foot and could not go on.
    const spread = { left: 0, right: 1200, top: 60, bottom: 860 }, text = { top: 120, bottom: 790 }
    expect(labSelectionEdgeDirection(900, 800, spread, true, 32, text)).toBe(1)
    expect(labSelectionEdgeDirection(300, 110, spread, true, 32, text)).toBe(-1)
    // The foot of the left leaf and the head of the right, crossed on the way over the gutter, stay quiet.
    expect(labSelectionEdgeDirection(300, 800, spread, true, 32, text)).toBeNull()
    expect(labSelectionEdgeDirection(900, 110, spread, true, 32, text)).toBeNull()
    // On the lines themselves, nothing; without the text box, only the outer sides.
    expect(labSelectionEdgeDirection(900, 780, spread, true, 32, text)).toBeNull()
    expect(labSelectionEdgeDirection(900, 800, spread, true, 32)).toBeNull()
    expect(labSelectionEdgeArmedAt(900, 780, spread, true, 32, text)).toBe(true)
  })
  it('turns a single page only above its first line and below its last, never over the lines', () => {
    // Owner, 30 Dec 2026, iPhone, Revelation 19: a selection carried onto the next page and let go on its first line
    // turned the page back.
    const text = { top: 101, bottom: 770 }
    expect(labSelectionEdgeDirection(200, 110, page, false, 32, text)).toBeNull()
    expect(labSelectionEdgeDirection(200, 100, page, false, 32, text)).toBe(-1)
    expect(labSelectionEdgeDirection(200, 60, page, false, 32, text)).toBe(-1)
    expect(labSelectionEdgeDirection(200, 790, page, false, 32, text)).toBe(1)
    expect(labSelectionEdgeDirection(200, 840, page, false, 32, text)).toBe(1)
    // A page whose last line runs into the foot: only below it.
    expect(labSelectionEdgeDirection(200, 790, page, false, 32, { top: 101, bottom: 795 })).toBeNull()
    expect(labSelectionEdgeDirection(200, 796, page, false, 32, { top: 101, bottom: 795 })).toBe(1)
    // A chapter's first page: the heading above the first line still turns back, as before.
    expect(labSelectionEdgeDirection(200, 120, page, false, 32, { top: 240, bottom: 770 })).toBe(-1)
    expect(labSelectionEdgeArmedAt(80, 110, page, false, 32, text)).toBe(true)
  })
  it('does not arm the edge hold for a selection that starts inside a page-turn zone', () => {
    // Esther 10, 2026-10-07: long-press on the page's first word, drag right.
    expect(labSelectionEdgeArmedAt(80, 110, page, false, 32)).toBe(false)
    expect(labSelectionEdgeArmedAt(80, 790, page, false, 32)).toBe(false)
    expect(labSelectionEdgeArmedAt(80, 400, page, false, 32)).toBe(true)
    expect(labSelectionEdgeArmedAt(5, 400, page, true, 32)).toBe(false)
  })
  it('treats a native selection inside the page as a selection, and nothing else', () => {
    const inside = {} as Node, outside = {} as Node
    const surface = { contains: (node: Node | null) => node === inside }
    const sel = (over: Partial<Selection>) => ({ isCollapsed: false, rangeCount: 1, anchorNode: inside, focusNode: inside, ...over }) as Selection
    expect(labNativeSelectionBlocksTurn(sel({}), surface)).toBe(true)
    expect(labNativeSelectionBlocksTurn(sel({ anchorNode: outside }), surface)).toBe(true)
    expect(labNativeSelectionBlocksTurn(sel({ isCollapsed: true }), surface)).toBe(false)
    expect(labNativeSelectionBlocksTurn(sel({ rangeCount: 0 }), surface)).toBe(false)
    expect(labNativeSelectionBlocksTurn(sel({ anchorNode: outside, focusNode: outside }), surface)).toBe(false)
    expect(labNativeSelectionBlocksTurn(null, surface)).toBe(false)
  })
})

describe('lab page gestures', () => {
  it('maps horizontal swipes and ignores vertical selection-like movement', () => {
    expect(labSwipePageDirection(-70, 8)).toBe(1)
    expect(labSwipePageDirection(70, -8)).toBe(-1)
    expect(labSwipePageDirection(30, 2)).toBeNull()
    expect(labSwipePageDirection(70, 65)).toBeNull()
  })

  // Phone: swipe up/down turns pages like left/right (Anders, 12 Nov 2026).
  it('maps a clear, quick vertical swipe: up is next, down is previous', () => {
    expect(labVerticalSwipePageDirection(4, -80, 200)).toBe(1)
    expect(labVerticalSwipePageDirection(-4, 80, 200)).toBe(-1)
    // Too short, too slow, or not clearly vertical: nothing.
    expect(labVerticalSwipePageDirection(0, -40, 200)).toBeNull()
    expect(labVerticalSwipePageDirection(0, 41, 200)).toBe(-1)
    expect(labVerticalSwipePageDirection(0, -120, 701)).toBeNull()
    expect(labVerticalSwipePageDirection(60, -90, 200)).toBeNull()
    expect(labVerticalSwipePageDirection(59, -90, 200)).toBe(1)
    expect(labVerticalSwipePageDirection(0, -120, Number.NaN)).toBeNull()
  })

  it('keeps sideways and diagonal swipes exactly as before, and vertical only where offered', () => {
    const turn = (deltaX: number, deltaY: number, vertical = true, pointerType = 'touch', durationMs = 200) =>
      labSwipeTurnDirection({ deltaX, deltaY, durationMs, vertical, pointerType })
    for (const [dx, dy] of [[-70, 8], [70, -8], [30, 2], [70, 65], [-200, 0], [60, 0], [80, 80]]) {
      expect(turn(dx, dy)).toBe(labSwipePageDirection(dx, dy))
    }
    // A slow sideways swipe still turns, as it always has.
    expect(turn(-70, 8, true, 'touch', 3000)).toBe(1)
    // Diagonal: neither axis.
    expect(turn(-60, -70)).toBeNull()
    expect(turn(60, 85)).toBeNull()
    expect(turn(0, -90)).toBe(1)
    expect(turn(0, 90)).toBe(-1)
    expect(turn(0, -90, true, 'pen')).toBe(1)
    // Off the phone page, and for a mouse (a vertical drag selects text).
    expect(turn(0, -90, false)).toBeNull()
    expect(turn(0, -90, true, 'mouse')).toBeNull()
    expect(turn(-70, 8, true, 'mouse')).toBe(1)
  })

  it('turns only from the outer thirds', () => {
    expect(labTapPageDirection(20, 0, 390)).toBe(-1)
    expect(labTapPageDirection(370, 0, 390)).toBe(1)
    expect(labTapPageDirection(195, 0, 390)).toBeNull()
  })
})

describe('lab chrome inset invariant', () => {
  it('keeps the glyph sample stable when only page text changes', () => {
    const current = { height: 520, width: 360, lineHeight: 40, headlineHeight: 64, avgCharWidth: 11 }
    const nextPage = { height: 520, width: 360, lineHeight: 40, headlineHeight: 0, avgCharWidth: 4 }
    expect(stabilizeLabPageMetrics(current, nextPage, 64)).toEqual(current)
  })

  it('insets by the measured chrome height plus 8px, never a guessed rem', () => {
    expect(labChromeInsetPx(112)).toBe(120)
    expect(labChromeInsetPx(0)).toBe(8)
    expect(labChromeInsetPx(-4)).toBe(8)
  })

  it('keeps last content bottom strictly above chrome top', () => {
    // Invariant: last content bottom y < chrome top y - 24px.
    expect(lastContentClearsChrome(575, 600)).toBe(true)
    expect(lastContentClearsChrome(576, 600)).toBe(false)
    expect(lastContentClearsChrome(599, 600)).toBe(false)
    expect(lastContentClearsChrome(600, 600)).toBe(false)
    expect(lastContentClearsChrome(640, 600)).toBe(false)
  })

  it('shrinks a painted page by the last line, never below one word', () => {
    expect(nextPaintShrinkTo(0, 80, 8)).toBe(72)
    expect(nextPaintShrinkTo(0, 80, 0)).toBe(70)
    expect(nextPaintShrinkTo(0, 2, 8)).toBe(1)
    expect(nextPaintShrinkTo(10, 11, 4)).toBe(11)
  })

  it('does not regrow a page after a one-word trial establishes the painted bound', () => {
    expect(shouldGrowPaintedPage(null, 80, 40)).toBe(true)
    expect(shouldGrowPaintedPage('peel', 80, 40)).toBe(true)
    expect(shouldGrowPaintedPage('grow', 80, 40)).toBe(true)
    expect(shouldGrowPaintedPage('bounded', 80, 40)).toBe(false)
    expect(shouldGrowPaintedPage('bounded', 200, 40)).toBe(false)
  })

  it('does not eat Genesis page 1 down to the verse number when last-line count is the whole pack', () => {
    expect(nextPaintShrinkTo(0, 80, 80)).toBe(70)
    expect(nextPaintShrinkTo(0, 80, 79)).toBe(70)
    expect(nextPaintShrinkTo(0, 95, 95)).toBeGreaterThan(80)
  })

  it('treats a visualViewport or bar.top change as one Safari chrome jump', () => {
    expect(labChromeJumped({ viewportHeight: 667, barTop: 560 }, { viewportHeight: 667, barTop: 560 })).toBe(false)
    expect(labChromeJumped({ viewportHeight: 667, barTop: 560 }, { viewportHeight: 628, barTop: 560 })).toBe(true)
    expect(labChromeJumped({ viewportHeight: 667, barTop: 560 }, { viewportHeight: 667, barTop: 520 })).toBe(true)
  })

  it('remesures only when the painted bar actually moved', () => {
    expect(labBarMoved(560, 560)).toBe(false)
    expect(labBarMoved(560, 520)).toBe(true)
    expect(labBarMoved(0, 560)).toBe(false)
    expect(labBarMoved(560, 0)).toBe(false)
  })

  it('ignores the hidden measure host when reading last ink on the wrap', () => {
    document.body.innerHTML = `
      <div class="lab-page-wrap">
        <article class="lab-passage">
          <p class="lab-hearing-line"><span class="vis">Visible</span></p>
        </article>
        <div class="lab-page-measure">
          <article class="lab-passage">
            <p class="lab-hearing-line"><span class="hid">Hidden</span></p>
          </article>
        </div>
      </div>
    `
    const wrap = document.querySelector('.lab-page-wrap') as HTMLElement
    const host = document.querySelector('.lab-page-measure') as HTMLElement
    const vis = document.querySelector('.vis') as HTMLElement
    const hid = document.querySelector('.hid') as HTMLElement
    vis.getBoundingClientRect = () => ({ top: 380, bottom: 400, height: 20, width: 40, left: 15, right: 55, x: 15, y: 380, toJSON() {} })
    hid.getBoundingClientRect = () => ({ top: 880, bottom: 900, height: 20, width: 40, left: 15, right: 55, x: 15, y: 880, toJSON() {} })
    expect(lastPaintedTextBottom(wrap)).toBe(400)
    expect(lastPaintedTextBottom(host)).toBe(900)
  })

  it('reads the last painted text bottom from headline and lines', () => {
    document.body.innerHTML = `
      <div class="lab-page-wrap">
        <h1 class="lab-passage-headline">Book 1</h1>
        <p class="lab-hearing-line">Tell me, O Muse</p>
      </div>
    `
    const wrap = document.querySelector('.lab-page-wrap') as HTMLElement
    const headline = document.querySelector('.lab-passage-headline') as HTMLElement
    const line = document.querySelector('.lab-hearing-line') as HTMLElement
    headline.getBoundingClientRect = () => ({ top: 80, bottom: 160, height: 80, width: 360, left: 15, right: 375, x: 15, y: 80, toJSON() {} })
    line.getBoundingClientRect = () => ({ top: 160, bottom: 520, height: 360, width: 360, left: 15, right: 375, x: 15, y: 160, toJSON() {} })
    expect(lastPaintedTextBottom(wrap)).toBe(520)
  })

  it('uses the higher on-screen bar, not 100vh or a lower in-flow wrapper', () => {
    document.body.innerHTML = `
      <div class="lab-page-wrap">
        <p class="lab-hearing-line"><span>In</span><span> the</span></p>
      </div>
      <div class="lab-bottom-chrome" style="position:relative">
        <nav class="lab-page-turn"></nav>
        <footer class="lab-phone-bar"></footer>
      </div>
    `
    const wrap = document.querySelector('.lab-page-wrap') as HTMLElement
    const chrome = document.querySelector('.lab-bottom-chrome') as HTMLElement
    const rail = document.querySelector('.lab-page-turn') as HTMLElement
    const phone = document.querySelector('.lab-phone-bar') as HTMLElement
    const line = document.querySelector('.lab-hearing-line') as HTMLElement
    const word = line.querySelector('span') as HTMLElement
    chrome.getBoundingClientRect = () => ({ top: 620, bottom: 720, height: 100, width: 1024, left: 0, right: 1024, x: 0, y: 620, toJSON() {} })
    rail.getBoundingClientRect = () => ({ top: 620, bottom: 656, height: 36, width: 1024, left: 0, right: 1024, x: 0, y: 620, toJSON() {} })
    phone.getBoundingClientRect = () => ({ top: 560, bottom: 620, height: 60, width: 1024, left: 0, right: 1024, x: 0, y: 560, toJSON() {} })
    line.getBoundingClientRect = () => ({ top: 80, bottom: 600, height: 520, width: 700, left: 15, right: 715, x: 15, y: 80, toJSON() {} })
    word.getBoundingClientRect = () => ({ top: 560, bottom: 590, height: 30, width: 40, left: 15, right: 55, x: 15, y: 560, toJSON() {} })
    expect(measureLabBarTop(document, chrome)).toBe(560)
    const painted = measurePaintedOverflow(wrap, chrome)
    expect(painted).not.toBeNull()
    expect(painted!.chromeTop).toBe(560)
    expect(lastContentClearsChrome(painted!.lastBottom, painted!.chromeTop)).toBe(false)
  })

  it('keeps last ink above the bar after a shrink step', () => {
    expect(nextPaintShrinkTo(0, 80, 8, 121, 36)).toBeLessThan(72)
    expect(lastContentClearsChrome(535, 560)).toBe(true)
    expect(settlePageTotal(15, 14)).toBe(15)
    expect(settlePageTotal(14, 15)).toBe(14)
    expect(settlePageTotal(12, 12)).toBe(12)
    expect(settlePageTotal(1, null)).toBe(1)
  })

  it('treats inner passage/wrap scroll or last ink on the bar as an invalid page', () => {
    expect(labPageFitsPaint({ lastBottom: 535, chromeTop: 560 })).toBe(true)
    expect(labPageFitsPaint({ lastBottom: 536, chromeTop: 560 })).toBe(false)
    expect(labPageFitsPaint({ lastBottom: 535, chromeTop: 560, scrollOverflow: true })).toBe(false)
    document.body.innerHTML = `
      <div class="lab-page-wrap">
        <article class="lab-passage">
          <p class="lab-hearing-line"><span>In</span></p>
        </article>
      </div>
    `
    const wrap = document.querySelector('.lab-page-wrap') as HTMLElement
    const passage = document.querySelector('.lab-passage') as HTMLElement
    Object.defineProperty(wrap, 'scrollHeight', { configurable: true, value: 520 })
    Object.defineProperty(wrap, 'clientHeight', { configurable: true, value: 520 })
    Object.defineProperty(passage, 'scrollHeight', { configurable: true, value: 520 })
    Object.defineProperty(passage, 'clientHeight', { configurable: true, value: 513 })
    expect(labScrollportOverflows(wrap)).toBe(true)
    Object.defineProperty(passage, 'scrollHeight', { configurable: true, value: 513 })
    expect(labScrollportOverflows(wrap)).toBe(false)
  })

  it('allows terminal action scrolling without treating UI as ink or accepting source overflow', () => {
    document.body.innerHTML = '<div class="lab-page-wrap"><article class="lab-passage has-chapter-end"><p class="lab-hearing-line"><span data-testid="lab-word">last</span></p><section class="lab-chapter-end"><button>Discuss</button></section></article></div>'
    const wrap = document.querySelector('.lab-page-wrap') as HTMLElement
    const passage = document.querySelector('.lab-passage') as HTMLElement
    Object.defineProperty(passage, 'scrollHeight', { configurable: true, value: 700 })
    Object.defineProperty(passage, 'clientHeight', { configurable: true, value: 500 })
    expect(labScrollportOverflows(wrap)).toBe(false)
    expect(labPageFitsPaint({ lastBottom: 590, chromeTop: 560, scrollOverflow: labScrollportOverflows(wrap) })).toBe(false)
    passage.querySelector('.lab-chapter-end')!.remove()
    expect(labScrollportOverflows(wrap)).toBe(true)
  })

  it('clamps chrome top to the visualViewport while an ordinary composer owns the keyboard', () => {
    expect(labVisibleBottomPx({ height: 628, offsetTop: 0 }, 844)).toBe(628)
    expect(labVisibleBottomPx({ height: 628, offsetTop: 12 }, 844)).toBe(640)
    expect(labVisibleBottomPx(undefined, 844)).toBe(844)
    document.body.innerHTML = `
      <footer class="lab-phone-bar"></footer><input id="composer">
    `
    document.getElementById('composer')!.focus()
    const phone = document.querySelector('.lab-phone-bar') as HTMLElement
    phone.getBoundingClientRect = () => ({ top: 720, bottom: 800, height: 80, width: 390, left: 0, right: 390, x: 0, y: 720, toJSON() {} })
    const original = window.visualViewport
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { height: 628, offsetTop: 0, addEventListener() {}, removeEventListener() {} },
    })
    try {
      expect(measureLabBarTop(document)).toBe(720)
      expect(measureLabOnScreenBarTop(document)).toBe(628)
    } finally {
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: original })
    }
  })

  it('uses ink rects so a stretched hearing line does not look like overflow', () => {
    document.body.innerHTML = `
      <div class="lab-page-wrap">
        <h1 class="lab-passage-headline">Genesis 1</h1>
        <p class="lab-hearing-line"><span>¹</span><span> In</span><span> the</span></p>
      </div>
    `
    const wrap = document.querySelector('.lab-page-wrap') as HTMLElement
    const headline = document.querySelector('.lab-passage-headline') as HTMLElement
    const line = document.querySelector('.lab-hearing-line') as HTMLElement
    headline.getBoundingClientRect = () => ({ top: 80, bottom: 130, height: 50, width: 360, left: 15, right: 375, x: 15, y: 80, toJSON() {} })
    line.getBoundingClientRect = () => ({ top: 130, bottom: 520, height: 390, width: 360, left: 15, right: 375, x: 15, y: 130, toJSON() {} })
    const rangeProto = Range.prototype as Range & { getClientRects: () => DOMRectList }
    const original = rangeProto.getClientRects
    rangeProto.getClientRects = function getClientRects() {
      const host = this.commonAncestorContainer as Node
      const el = host.nodeType === 1 ? host as Element : host.parentElement
      if (el && (el as Element).classList?.contains('lab-hearing-line')) {
        const rect = { top: 130, bottom: 172, height: 42, width: 200, left: 15, right: 215, x: 15, y: 130, toJSON() {} } as DOMRect
        return [rect] as unknown as DOMRectList
      }
      return [] as unknown as DOMRectList
    }
    try {
      expect(lastPaintedTextBottom(wrap)).toBe(172)
    } finally {
      rangeProto.getClientRects = original
    }
  })
})


describe('lab paused vs playing chrome slot', () => {
  it('shows page-turn only while paused', () => {
    expect(labBottomSlot(false)).toBe('page-turn')
    expect(labBottomSlot(true)).toBe('transport')
    expect(labShowPageTurn({ playing: false, phoneAsk: false, pageCount: 3 })).toBe(true)
    expect(labShowPageTurn({ playing: true, phoneAsk: false, pageCount: 3 })).toBe(false)
    expect(labShowPageTurn({ playing: false, phoneAsk: true, pageCount: 3 })).toBe(false)
    expect(labShowPageTurn({ playing: false, phoneAsk: false, pageCount: 1 })).toBe(false)
    expect(labShowPageTurn({ playing: false, phoneAsk: false, pageCount: 1, canNextChapter: true })).toBe(true)
    expect(labShowReaderRail({ phoneAsk: false, phoneChrome: false, pageCount: 1, playing: false, canNextChapter: true })).toBe(true)
    expect(labShowReaderRail({ phoneAsk: false, phoneChrome: true, pageCount: 3, playing: false })).toBe(true)
    expect(labShowReaderRail({ phoneAsk: false, phoneChrome: true, pageCount: 3, playing: true })).toBe(true)
    expect(labShowReaderRail({ phoneAsk: true, phoneChrome: true, pageCount: 3, playing: false })).toBe(false)
    expect(labShowReaderRail({ phoneAsk: false, phoneChrome: false, pageCount: 3, playing: false })).toBe(true)
    expect(labShowReaderRail({ phoneAsk: false, phoneChrome: false, pageCount: 3, playing: true })).toBe(false)
  })
})

describe('lab readable page vs chrome rect', () => {
  it('uses chrome top as the page bottom, never a rem guess', () => {
    expect(labReadablePageHeightPx({ scrollportTop: 80, scrollportBottom: 560, chromeTop: 560 })).toBe(480)
    expect(labReadablePageHeightPx({ scrollportTop: 80, scrollportBottom: 560, chromeTop: 520 })).toBe(440)
  })

  it('measures page height from the chrome getBoundingClientRect top', () => {
    document.body.innerHTML = `
      <div class="lab-page-wrap">
        <article class="lab-passage">
          <h1 class="lab-passage-headline">Book 1</h1>
          <p class="lab-hearing-line">Tell me, O Muse</p>
        </article>
      </div>
      <div class="lab-bottom-chrome"></div>
    `
    const wrap = document.querySelector('.lab-page-wrap') as HTMLElement
    const chrome = document.querySelector('.lab-bottom-chrome') as HTMLElement
    const line = document.querySelector('.lab-hearing-line') as HTMLElement
    const headline = document.querySelector('.lab-passage-headline') as HTMLElement
    wrap.getBoundingClientRect = () => ({ top: 80, bottom: 560, height: 480, width: 390, left: 0, right: 390, x: 0, y: 80, toJSON() {} })
    chrome.getBoundingClientRect = () => ({ top: 560, bottom: 640, height: 80, width: 390, left: 0, right: 390, x: 0, y: 560, toJSON() {} })
    line.getBoundingClientRect = () => ({ top: 180, bottom: 220, height: 40, width: 360, left: 15, right: 375, x: 15, y: 180, toJSON() {} })
    headline.getBoundingClientRect = () => ({ top: 80, bottom: 160, height: 80, width: 360, left: 15, right: 375, x: 15, y: 80, toJSON() {} })
    const metrics = measureLabPageMetrics(wrap, chrome)
    expect(metrics).not.toBeNull()
    expect(metrics!.height).toBe(472)
    expect(metrics!.lineHeight).toBe(40)
    expect(metrics!.headlineHeight).toBe(80)
    expect(metrics!.avgCharWidth).toBeGreaterThan(0)
  })
})


describe('lab fullscreen', () => {
  it('hides Play/Chat/Talk in read fullscreen and keeps them for Talk', () => {
    expect(labShowPhoneBar({ phoneChrome: true, fullscreen: false, phoneAsk: false })).toBe(true)
    expect(labShowPhoneBar({ phoneChrome: true, fullscreen: true, phoneAsk: false })).toBe(false)
    expect(labShowPhoneBar({ phoneChrome: true, fullscreen: true, phoneAsk: true })).toBe(true)
    expect(labShowPhoneBar({ phoneChrome: false, fullscreen: false, phoneAsk: false })).toBe(false)
  })
})

describe('labKeyboardPageDirection', () => {
  it('maps the classic Reader keys and nothing else', () => {
    expect(labKeyboardPageDirection('ArrowRight')).toBe(1)
    expect(labKeyboardPageDirection('PageDown')).toBe(1)
    expect(labKeyboardPageDirection(' ')).toBe(1)
    expect(labKeyboardPageDirection(' ', true)).toBe(-1)
    expect(labKeyboardPageDirection('ArrowRight', true)).toBe(1)
    expect(labKeyboardPageDirection('ArrowLeft')).toBe(-1)
    expect(labKeyboardPageDirection('PageUp')).toBe(-1)
    expect(labKeyboardPageDirection('Enter')).toBeNull()
    expect(labKeyboardPageDirection('ArrowDown')).toBeNull()
  })
})

describe('chat composer autofocus', () => {
  it('focuses only on the desktop layout with a fine pointer', () => {
    expect(labShouldAutofocusComposer({ phoneChrome: false, pointerFine: true, maxTouchPoints: 0 })).toBe(true)
    // Phone: never, whatever the pointer says.
    expect(labShouldAutofocusComposer({ phoneChrome: true, pointerFine: true, maxTouchPoints: 0 })).toBe(false)
    expect(labShouldAutofocusComposer({ phoneChrome: true, pointerFine: null, maxTouchPoints: 5 })).toBe(false)
    // Tablet in the desktop layout: a coarse pointer means a keyboard would pop.
    expect(labShouldAutofocusComposer({ phoneChrome: false, pointerFine: false, maxTouchPoints: 5 })).toBe(false)
    // No matchMedia (older engines, jsdom): touch points decide, not the viewport width.
    expect(labShouldAutofocusComposer({ phoneChrome: false, pointerFine: null, maxTouchPoints: 0 })).toBe(true)
    expect(labShouldAutofocusComposer({ phoneChrome: false, pointerFine: undefined, maxTouchPoints: 2 })).toBe(false)
  })
})

describe('the phone surface media query', () => {
  it('keeps phones and upright tablets on the phone surface, and gives landscape tablets the desktop spread', () => {
    // Under 900px: phone in either orientation. 900–1024px: phone only when
    // upright. From 900px in landscape (an iPad is 1024+ wide there): desktop.
    expect(LAB_PHONE_QUERY).toBe('(max-width: 899px), ((max-width: 1024px) and (orientation: portrait))')
    const matches = (width: number, height: number) => {
      const portrait = height >= width
      return width <= 899 || (width <= 1024 && portrait)
    }
    expect(matches(390, 844)).toBe(true)
    expect(matches(768, 1024)).toBe(true)
    expect(matches(820, 1180)).toBe(true)
    expect(matches(1024, 768)).toBe(false)
    expect(matches(1180, 820)).toBe(false)
    expect(matches(1440, 900)).toBe(false)
    expect(matches(1024, 1366)).toBe(true)
  })
})

describe('labNeedsGestureAudioUnlock (opening Chat must not take a phone\'s headphones)', () => {
  const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'
  const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
  const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
  const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36'

  it('never unlocks on a desktop with a fine pointer (Mac, Windows), even with a touch-capable screen', () => {
    for (const userAgent of [MAC_CHROME, MAC_SAFARI, WIN]) {
      expect(labNeedsGestureAudioUnlock({ userAgent, maxTouchPoints: 0, primaryCoarse: false, primaryHoverNone: false })).toBe(false)
    }
    // A Windows touch laptop whose primary pointer is still the trackpad.
    expect(labNeedsGestureAudioUnlock({ userAgent: WIN, maxTouchPoints: 10, primaryCoarse: false, primaryHoverNone: false })).toBe(false)
    expect(labNeedsGestureAudioUnlock({})).toBe(false)
  })

  it('unlocks on iPhone, iPad (including iPadOS reporting a Mac) and touch-first devices', () => {
    expect(labNeedsGestureAudioUnlock({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe(true)
    expect(labNeedsGestureAudioUnlock({ userAgent: IPAD, maxTouchPoints: 5 })).toBe(true)
    expect(labNeedsGestureAudioUnlock({ userAgent: MAC_SAFARI, maxTouchPoints: 5, primaryCoarse: false, primaryHoverNone: false })).toBe(true)
    expect(labNeedsGestureAudioUnlock({ userAgent: ANDROID, maxTouchPoints: 5, primaryCoarse: true, primaryHoverNone: true })).toBe(true)
    expect(labNeedsGestureAudioUnlock({ userAgent: WIN, primaryCoarse: true })).toBe(true)
    expect(labNeedsGestureAudioUnlock({ userAgent: WIN, primaryHoverNone: true })).toBe(true)
  })
})

// Surface Duo / iPad, 6 Nov 2026: the Margin reader's text is a scroller.
describe('touch on a scrolling passage', () => {
  const base = { dragging: false, selecting: false, selectionShown: false, onWord: true }
  it('keeps every touch on a paginated word for the reader', () => {
    expect(labPassageBlocksNativeTouch({ ...base, type: 'touchstart', touchScroll: false })).toBe(true)
    expect(labPassageBlocksNativeTouch({ ...base, onWord: false, selectionShown: true, type: 'touchmove', touchScroll: false })).toBe(true)
    expect(labPassageBlocksNativeTouch({ ...base, onWord: false, type: 'touchstart', touchScroll: false })).toBe(false)
  })
  it('leaves a scroller touch to the browser unless it extends a long-press selection', () => {
    expect(labPassageBlocksNativeTouch({ ...base, type: 'touchstart', touchScroll: true })).toBe(false)
    expect(labPassageBlocksNativeTouch({ ...base, dragging: true, type: 'touchmove', touchScroll: true })).toBe(false)
    expect(labPassageBlocksNativeTouch({ ...base, selectionShown: true, type: 'touchmove', touchScroll: true })).toBe(false)
    expect(labPassageBlocksNativeTouch({ ...base, dragging: true, selecting: true, type: 'touchstart', touchScroll: true })).toBe(false)
    expect(labPassageBlocksNativeTouch({ ...base, dragging: true, selecting: true, type: 'touchmove', touchScroll: true })).toBe(true)
  })
  it('holds the long press about as long as the platform does in a scroller', () => {
    expect(labLongPressMs(false)).toBe(LAB_PAGE_LONG_PRESS_MS)
    expect(LAB_PAGE_LONG_PRESS_MS).toBe(160)
    expect(labLongPressMs(true)).toBe(LAB_SCROLL_LONG_PRESS_MS)
    expect(LAB_SCROLL_LONG_PRESS_MS).toBeGreaterThanOrEqual(400)
  })
  it('takes a due press on the next frame, and a frame later when its timer came late', () => {
    expect(labPressFramesToWait(0)).toBe(1)
    expect(labPressFramesToWait(4)).toBe(1)
    expect(labPressFramesToWait(90)).toBe(2)
    // Clocks that do not agree never hold the press back further.
    expect(labPressFramesToWait(-160)).toBe(1)
  })
  it('cancels a pending press on any movement past the slop in a scroller, only a quick flick on a page', () => {
    expect(labLongPressCancelledByMove({ touchScroll: true, distance: 8, elapsedMs: 50 })).toBe(false)
    expect(labLongPressCancelledByMove({ touchScroll: true, distance: 14, elapsedMs: 300 })).toBe(true)
    expect(labLongPressCancelledByMove({ touchScroll: false, distance: 14, elapsedMs: 50 })).toBe(true)
    expect(labLongPressCancelledByMove({ touchScroll: false, distance: 14, elapsedMs: 300 })).toBe(false)
    // Rested first, then on its way before the press was due: a swipe. Only crept by then: still a press.
    expect(labLongPressCancelledByMove({ touchScroll: false, distance: 40, elapsedMs: 135 })).toBe(true)
    expect(labLongPressCancelledByMove({ touchScroll: false, distance: 22, elapsedMs: 135 })).toBe(false)
    expect(labLongPressCancelledByMove({ touchScroll: false, distance: 40, elapsedMs: 160 })).toBe(false)
  })
})

