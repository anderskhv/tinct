// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { installTurnTabs } from './turnTabs'

const move = (x: number, y: number, pointerType = 'mouse') => {
  const event = new Event('pointermove') as PointerEvent
  Object.assign(event, { clientX: x, clientY: y, pointerType })
  window.dispatchEvent(event)
}
const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }))

describe('turn tabs (Anders, 16 Dec 2026): shown only while a pointer is over the book', () => {
  const root = document.createElement('div')
  const rect = { left: 100, right: 900, top: 60, bottom: 800 } as DOMRect
  let stop = () => {}
  afterEach(() => stop())
  it('fades in over the book, out off it; a turning key hides them until the pointer moves; never on touch', () => {
    stop = installTurnTabs(root, { book: () => rect })
    expect(root.getAttribute('data-nr-tabs')).toBeNull()
    move(500, 400)
    expect(root.getAttribute('data-nr-tabs')).toBe('shown')
    move(1200, 400)
    expect(root.getAttribute('data-nr-tabs')).toBeNull()
    move(920, 400) // the tab on the board's edge counts as the book
    expect(root.getAttribute('data-nr-tabs')).toBe('shown')
    key('ArrowRight')
    expect(root.getAttribute('data-nr-tabs')).toBeNull()
    key('a')
    expect(root.getAttribute('data-nr-tabs')).toBeNull()
    move(510, 410)
    expect(root.getAttribute('data-nr-tabs')).toBe('shown')
    for (const k of ['ArrowLeft', ' ', 'PageUp', 'PageDown']) { move(500, 400); key(k); expect(root.getAttribute('data-nr-tabs'), k).toBeNull() }
    move(500, 400, 'touch')
    expect(root.getAttribute('data-nr-tabs')).toBeNull()
  })
})
