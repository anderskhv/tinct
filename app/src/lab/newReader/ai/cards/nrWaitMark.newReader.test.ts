// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nrWaitBegin, nrWaitControl } from './nrWaitMark'

/**
 * The wait of an AI card on the phone and on a page (owner ruling, Anders, 18 Dec 2026: "wait, then rise"): the marks
 * on the pressed control and the live region's words. The browser check is scripts/check-new-reader-card-wait.mjs.
 */
const box = (el: Element, rect: Partial<DOMRect>) => { el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}), ...rect }) as DOMRect }

describe('the wait shown on what was pressed', () => {
  let root: HTMLElement
  let explain: HTMLButtonElement
  beforeEach(() => {
    document.body.innerHTML = '<div class="lab" data-new-reader="1"><div data-testid="nr-selection-bar"><button data-testid="nr-selection-explain">Explain</button><button data-testid="nr-selection-more">···</button></div></div>'
    root = document.querySelector('.lab')!
    explain = document.querySelector('[data-testid="nr-selection-explain"]')!
    for (const button of document.querySelectorAll('button')) box(button, { left: 10, right: 70, top: 100, bottom: 138, width: 60, height: 38 })
  })
  afterEach(() => { document.documentElement.removeAttribute('data-nr-wait-passage'); vi.restoreAllMocks() })

  it('is the control just pressed, else the kind’s own control', () => {
    expect(nrWaitControl('explain')).toBe(explain)
    expect(nrWaitControl('define')).toBe(document.querySelector('[data-testid="nr-selection-more"]'))
    document.querySelector<HTMLButtonElement>('[data-testid="nr-selection-more"]')!.click()
    expect(nrWaitControl('explain')).toBe(document.querySelector('[data-testid="nr-selection-more"]'))
    expect(nrWaitControl('summary')).toBe(document.querySelector('[data-testid="nr-selection-more"]'))
  })

  it('marks the control busy, draws its line, says the answer is being prepared, and takes it all back', () => {
    const again = vi.fn()
    const end = nrWaitBegin({ control: explain, preparing: 'Preparing the answer', ready: 'The answer is ready', onAgain: again })
    expect(explain.getAttribute('aria-busy')).toBe('true')
    expect(root.querySelectorAll('.nr-wait-u')).toHaveLength(1)
    expect(root.querySelector('.nr-wait-u')!.getAttribute('aria-hidden')).toBe('true')
    expect(document.documentElement.hasAttribute('data-nr-wait-passage')).toBe(true)
    const live = root.querySelector('[data-testid="nr-wait-live"]')!
    expect(live.getAttribute('aria-live')).toBe('polite')
    expect(live.textContent).toBe('Preparing the answer')
    // Pressed again: the answer is called off, and the press reaches nothing else.
    const reached = vi.fn()
    explain.addEventListener('click', reached)
    explain.click()
    expect(again).toHaveBeenCalledTimes(1)
    expect(reached).not.toHaveBeenCalled()
    end('ready')
    expect(explain.hasAttribute('aria-busy')).toBe(false)
    expect(root.querySelector('.nr-wait-u')).toBeNull()
    expect(document.documentElement.hasAttribute('data-nr-wait-passage')).toBe(false)
    expect(live.textContent).toBe('The answer is ready')
    explain.click()
    expect(reached).toHaveBeenCalledTimes(1)
  })

  it('leaves room for descenders without encroaching on the heading above Summary', () => {
    explain.className = 'nr-head-link'
    explain.textContent = 'Summary'
    box(explain, { left: 92, top: 121, right: 146, bottom: 139, width: 54, height: 18 })
    const end = nrWaitBegin({ control: explain, preparing: 'Preparing', ready: 'Ready' })
    try {
      const trace = root.querySelector<HTMLElement>('.nr-wait-u.is-trace')!
      expect(trace.style.top).toBe('122px')
      expect(trace.style.height).toBe('21px')
      expect(trace.style.left).toBe('87px')
      expect(trace.style.width).toBe('64px')
      expect(trace.querySelectorAll('svg *')).toHaveLength(1)
      expect(trace.querySelector('rect')?.getAttribute('pathLength')).toBe('100')
    } finally { end('off') }
  })

  it('goes round a pressed word’s wash exactly: its box, no padding, its corners (owner video, 1 Jan 2027)', () => {
    const end = nrWaitBegin({ control: null, line: () => ({ left: 200, top: 305, right: 286, bottom: 328, radius: 0 }), preparing: 'Preparing', ready: 'Ready', onAgain: null })
    try {
      const trace = root.querySelector<HTMLElement>('.nr-wait-u.is-trace')!
      expect([trace.style.left, trace.style.top, trace.style.width, trace.style.height]).toEqual(['200px', '305px', '86px', '23px'])
      expect(trace.querySelector('rect')?.getAttribute('rx')).toBe('0')
    } finally { end('off') }
    // Without a wash, the word's own box, cleared by 2 px at each end, with round corners as before.
    const word = nrWaitBegin({ control: null, line: () => ({ left: 200, top: 300, right: 286, bottom: 329 }), preparing: 'Preparing', ready: 'Ready', onAgain: null })
    try {
      const trace = root.querySelector<HTMLElement>('.nr-wait-u.is-trace')!
      expect([trace.style.left, trace.style.width]).toEqual(['198px', '90px'])
      expect(trace.querySelector('rect')?.getAttribute('rx')).toBe('6')
    } finally { word('off') }
  })

  it('says nothing more when the answer is called off, and ends once', () => {
    const end = nrWaitBegin({ control: explain, preparing: 'Preparing the answer', ready: 'The answer is ready', onAgain: null })
    end('off')
    end('ready')
    expect(root.querySelector('[data-testid="nr-wait-live"]')!.textContent).toBe('')
    expect(explain.hasAttribute('aria-busy')).toBe(false)
  })
})
