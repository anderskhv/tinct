import { expect, it } from 'vitest'
import { openingFit } from './NrFrontispiece'

it('fits the phone cut alongside a short title, with clear air before the drawing', () => {
  const opening = openingFit(338, 51, 122, true)!
  expect(opening.scale).toBe(2.75)
  expect(opening.width).toBe(112)
  expect(opening.width + 16 + opening.scale * 51).toBeLessThanOrEqual(338)
})

it('removes the cut before shrinking a name and leaves wrapped headings to the reader', () => {
  expect(openingFit(260, 74, 120, true)).toEqual({ scale: 2.75, width: 0 })
  expect(openingFit(260, 41, 120, true, 217)?.width).toBe(0)
  expect(openingFit(260, 242, 120, true)).toBeNull()
  expect(openingFit(260, 40, 280, true)).toBeNull()
  expect(openingFit(0, 0, 0, true)).toBeNull()
})

it('reserves the spread’s illustration for the facing leaf', () => {
  expect(openingFit(532, 62, 132, false)).toEqual({ scale: 2.75, width: 0 })
})

it('reserves the enlarged standalone title before fitting the phone engraving', () => {
  expect(openingFit(338, null, 183, true)?.width).toBeLessThanOrEqual(88)
  expect(openingFit(338, null, 220, true)?.width).toBe(0)
  expect(openingFit(338, null, 290, true)).toBeNull()
  expect(openingFit(338, null, 80, true)?.width).toBe(112)
})
