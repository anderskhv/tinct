// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { careStroke } from '../../careHighlight'
import { quietPageCopy } from './quietPageCopy'

it('keeps marker gradients and filters local to each moving copy after the source page leaves', () => {
  const page = document.createElement('div')
  page.id = 'text'
  page.innerHTML = '<span class="lab-highlight-stroke">' +
    careStroke(120, 25, { rgb: '68,124,165', a: .4 }, 8, true, true, 'saved') + '</span>'
  const ids = new Set<string>()
  for (let i = 0; i < 2; i++) {
    const copy = quietPageCopy(page.cloneNode(true) as HTMLElement)
    expect(copy.id).toBe('')
    expect(copy.hasAttribute('inert')).toBe(true)
    const refs = [...copy.innerHTML.matchAll(/url\(#([^)]+)\)/g)]
    expect(refs.length).toBeGreaterThanOrEqual(3)
    for (const [, id] of refs) {
      expect(copy.querySelector('#' + id)).toBeTruthy()
      expect(ids.has(id)).toBe(false)
      ids.add(id)
    }
  }
})
