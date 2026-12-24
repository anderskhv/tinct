import { describe, expect, it } from 'vitest'
import { noteMarkX } from './notePoint'

describe('a note mark stays on its own page, clear of the fold', () => {
  const left = { left: 64, right: 735 }, right = { left: 735, right: 1406 }
  it('comes off the fold on either page, and off the outer edges', () => {
    for (const x of [735, 730, 900]) expect(noteMarkX(left, 'left', x) + 15).toBeLessThan(735 - 5)
    for (const x of [735, 740, 600]) expect(noteMarkX(right, 'right', x) - 15).toBeGreaterThan(735 + 5)
    expect(noteMarkX(left, 'left', 60) - 15).toBeGreaterThan(64)
    expect(noteMarkX(right, 'right', 1410) + 15).toBeLessThan(1406)
  })
  it('stands exactly where it was put anywhere else', () => {
    expect(noteMarkX(left, 'left', 400)).toBe(400)
    expect(noteMarkX(right, 'right', 1370)).toBe(1370)
  })
})
