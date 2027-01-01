import { expect, it } from 'vitest'
import { paneTakesBook3d } from './pane'

it('lies under an iPad lying flat (the spread) and a computer, never an upright iPad (one tall page)', () => {
  expect(paneTakesBook3d('flat')).toBe(true)
  expect(paneTakesBook3d(null)).toBe(true)
  expect(paneTakesBook3d('tall')).toBe(false)
})
