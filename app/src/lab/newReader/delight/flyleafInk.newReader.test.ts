// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { inkFlyleaf } from './bookOpening'

function leaf() {
  const strips = Array.from({ length: 44 }, () => {
    const bk = document.createElement('div')
    bk.innerHTML = '<div class="page l"><img class="nr-fly-print"></div>'
    return { bk }
  })
  const ink = document.createElement('span')
  ink.className = 'nr-frontispiece'
  return { strips, ink }
}

it('carries the same plate on every strip in both directions, keeping reverse print separate', () => {
  const { strips, ink } = leaf()
  ink.dataset.ink = 'whaler'
  inkFlyleaf(strips, ink)
  inkFlyleaf(strips, ink)
  for (const { bk } of strips) {
    expect(bk.querySelectorAll('.nr-frontispiece[data-ink="whaler"]')).toHaveLength(1)
    expect(bk.querySelector('.nr-fly-print')).toBeTruthy()
  }
  inkFlyleaf(strips, null)
  expect(strips.some(({ bk }) => bk.querySelector('.nr-frontispiece'))).toBe(false)
})

it('copies a late mask during the turn without delaying it, and stops watching on disposal', async () => {
  const { strips, ink } = leaf()
  const other = leaf()
  inkFlyleaf(strips, ink)
  inkFlyleaf(other.strips, ink)?.()
  ink.style.maskImage = 'url("test.svg")'
  ink.dataset.ink = 'ready'
  await Promise.resolve()
  for (const { bk } of strips) expect(bk.querySelector<HTMLElement>('.nr-frontispiece')?.style.maskImage).toBe(ink.style.maskImage)
  expect(other.strips.some(({ bk }) => bk.querySelector('.nr-frontispiece'))).toBe(false)
})
