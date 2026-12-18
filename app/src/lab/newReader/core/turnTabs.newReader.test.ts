// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { installTurnTabs } from './turnTabs'

const move = (x: number, y: number, pointerType = 'mouse') => {
  const event = new Event('pointermove') as PointerEvent
  Object.assign(event, { clientX: x, clientY: y, pointerType })
  window.dispatchEvent(event)
}
const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }))

describe('turn tabs (owner feedback 18 Dec 2026): each shown only while the pointer is in its zone at the book\'s edge', () => {
  const root = document.createElement('div')
  const rect = { left: 100, right: 900, top: 60, bottom: 800 } as DOMRect // the tabs' middle is at y 430
  let stop = () => {}
  afterEach(() => stop())
  const tabs = () => root.getAttribute('data-nr-tabs')
  it('shows a tab in its own zone only, hides it at once outside; a turning key hides it until the pointer moves; never on touch', () => {
    stop = installTurnTabs(root, { book: () => rect })
    expect(tabs()).toBeNull()
    move(500, 430) // the middle of the book: no tab
    expect(tabs()).toBeNull()
    move(880, 430)
    expect(tabs()).toBe('next')
    move(920, 400) // the tab on the board's edge
    expect(tabs()).toBe('next')
    move(700, 430) // off the zone, still on the book
    expect(tabs()).toBeNull()
    move(880, 200) // the right edge, far above the tab
    expect(tabs()).toBeNull()
    move(120, 500)
    expect(tabs()).toBe('prev')
    move(1200, 430)
    expect(tabs()).toBeNull()
    move(880, 430)
    key('ArrowRight')
    expect(tabs()).toBeNull()
    key('a')
    expect(tabs()).toBeNull()
    move(882, 432)
    expect(tabs()).toBe('next')
    for (const k of ['ArrowLeft', ' ', 'PageUp', 'PageDown']) { move(880, 430); key(k); expect(tabs(), k).toBeNull() }
    move(880, 430, 'touch')
    expect(tabs()).toBeNull()
  })
})
