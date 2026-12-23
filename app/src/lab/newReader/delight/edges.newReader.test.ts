import { describe, expect, it } from 'vitest'
import { boardPrintBox } from './edges'

describe('inside front cover', () => {
  it('keeps straight, equally inset head and foot edges all the way to the spine', () => {
    for (const w of [428, 690, 1309]) {
      const box = boardPrintBox(w, 700, 19)
      expect(box.top).toBe(700 - box.top - box.height)
      expect(box.left + box.width).toBe(w)
    }
  })
  it('uses the original board rim even if it is wider than the head inset', () => {
    expect(boardPrintBox(720, 700, 24)).toEqual({ left: 24, top: 17, width: 696, height: 666 })
  })
})
