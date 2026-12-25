import { expect, it } from 'vitest'
import { turnsFlyleaf } from './flyController'

const book = { left: 20, right: 1004, top: 58, bottom: 610 }

it('turns the title page for a swipe to the left or a tap on the right-hand page, and for nothing else', () => {
  expect(turnsFlyleaf({ x: 800, y: 300 }, { x: 600, y: 320 }, book)).toBe(true)
  expect(turnsFlyleaf({ x: 980, y: 300 }, { x: 981, y: 301 }, book)).toBe(true)
  expect(turnsFlyleaf({ x: 300, y: 300 }, { x: 500, y: 300 }, book)).toBe(false)
  expect(turnsFlyleaf({ x: 300, y: 300 }, { x: 300, y: 300 }, book)).toBe(false)
  expect(turnsFlyleaf({ x: 800, y: 500 }, { x: 760, y: 200 }, book)).toBe(false)
  expect(turnsFlyleaf({ x: 800, y: 30 }, { x: 800, y: 30 }, book)).toBe(false)
})
