import { describe, expect, it } from 'vitest'
import { printKey } from './printKey'

const stroke = (id: string, path: string) => `<span class="lab-highlight-stroke" aria-hidden="true" data-highlight-id="${id}" style="left: 1px; top: 2px; clip-path: inset(0px 8px);"><svg width="40" height="26"><defs><filter id="tch1"></filter></defs><g filter="url(#tch1)"><path d="${path}"></path></g></svg></span>`
const line = (words: string, layers: string) => `<p class="lab-hearing-line">${words}${layers}</p>`
const word = (text: string, extra = '') => `<span data-testid="lab-word" class="lab-hearing-word${extra}">${text}</span>`

describe('the 3D book\'s print key', () => {
  const saved = stroke('hl-1', 'M0,0 L10,0')
  const still = line(word('In') + word('the'), saved)
  it('is the same while a selection is dragged over the page: a drag prints nothing', () => {
    const dragging = line(word('In', ' is-selecting') + word('the', ' is-selecting').replace('<span', '<span data-selection-word="the"'), saved + stroke('nr-first-pass', 'M0,0 L5,0'))
    const further = line(word('In', ' is-selecting') + word('the'), saved + stroke('nr-first-pass', 'M0,0 L9,0'))
    expect(printKey(dragging)).toBe(printKey(still))
    expect(printKey(further)).toBe(printKey(still))
  })
  it('changes when a highlight is saved, or its stroke changes', () => {
    expect(printKey(line(word('In', ' is-hl-rose') + word('the'), saved + stroke('hl-2', 'M0,0 L4,0')))).not.toBe(printKey(still))
    expect(printKey(line(word('In') + word('the'), stroke('hl-1', 'M0,0 L12,0')))).not.toBe(printKey(still))
  })
  it('is the same with and without an open card\'s passage named on its paragraphs: a card shut leaves nothing to print at the next drag', () => {
    const para = (on: boolean) => `<p class="lab-hearing-line" data-testid="nr-paragraph" data-paragraph="5"${on ? ' data-nr-on=""' : ''}>${word('And')}</p>`
    expect(printKey(para(false) + para(true))).toBe(printKey(para(false) + para(false)))
  })
  it('leaves out the voice\'s trail and where the page is seen, as before', () => {
    expect(printKey(line(word('In', ' is-spoken') + word('the'), saved))).toBe(printKey(still))
    expect(printKey(`<div style="transform: matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1);">${still}</div>`)).toBe(printKey(`<div>${still}</div>`))
  })
})
