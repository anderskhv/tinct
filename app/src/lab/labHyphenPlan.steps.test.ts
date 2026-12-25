// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { hyphenPlanFor, planHyphenation, planHyphenationSteps, resetHyphenPlans } from './labHyphenPlan'
import { labMeasureParagraphInto } from './labMeasureParagraph'
vi.mock('./labHyphenate', () => ({ hyphenatorReady: () => true, hyphenationBreaks: () => [] }))
afterEach(() => { vi.restoreAllMocks(); resetHyphenPlans(); document.body.replaceChildren() })
const paragraphs = ['A reader follows the first paragraph.', 'The second paragraph keeps every word.', 'The final paragraph remains present.']
const paint: Parameters<typeof planHyphenation>[3] = (p, words, text, plan) => { labMeasureParagraphInto(p, words, { text, from: 0 }, { plan }) }
function host() {
  const element = document.createElement('div'); document.body.append(element)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 320, left: 0, right: 320, top: 0, bottom: 20, height: 20 } as DOMRect)
  return element
}
it('yields between paragraphs and produces the same plans as uninterrupted planning', () => {
  const stage = host()
  const key = planHyphenation(stage, paragraphs, 'en', paint)
  const expected = paragraphs.map(text => [...hyphenPlanFor(text)!])
  resetHyphenPlans()
  const steps = planHyphenationSteps(stage, paragraphs, 'en', paint)
  expect(steps.next().done).toBe(false)
  expect(hyphenPlanFor(paragraphs[0])).not.toBeNull()
  expect(hyphenPlanFor(paragraphs[1])).toBeNull()
  let step = steps.next(); while (!step.done) step = steps.next()
  expect(step.value).toBe(key)
  expect(paragraphs.map(text => [...hyphenPlanFor(text)!])).toEqual(expected)
  expect(stage.childElementCount).toBe(0)
})
// The phone plans a chapter's opening page first and the rest after it is shown (LabNativePaginator planRest).
it('plans the opening paragraphs, then the rest, as it plans them in one go', () => {
  const stage = host()
  const key = planHyphenation(stage, paragraphs, 'en', paint)
  const expected = paragraphs.map(text => [...hyphenPlanFor(text)!])
  resetHyphenPlans()
  const indices: number[] = []
  const observe: typeof paint = (...args) => { indices.push(args[4]); paint(...args) }
  expect(planHyphenation(stage, paragraphs.slice(0, 1), 'en', observe)).toBe(key)
  expect(hyphenPlanFor(paragraphs[1])).toBeNull()
  expect(planHyphenation(stage, paragraphs, 'en', observe)).toBe(key)
  expect(indices).toEqual([0, 1, 2])
  expect(paragraphs.map(text => [...hyphenPlanFor(text)!])).toEqual(expected)
})
it('cleans up a cancelled measurement without planning the remaining source', () => {
  const stage = host()
  const steps = planHyphenationSteps(stage, paragraphs, 'en', paint)
  steps.next()
  expect(stage.querySelector('.is-hyphen-planning')).not.toBeNull()
  steps.return('')
  expect(stage.childElementCount).toBe(0)
  expect(hyphenPlanFor(paragraphs[1])).toBeNull()
  expect(planHyphenation(stage, paragraphs, 'en', paint)).not.toBe('')
  expect(hyphenPlanFor(paragraphs[2])).not.toBeNull()
})
it('measures only the opening paragraph beside its initial and restores the header before yielding', () => {
  const stage = host()
  const header = document.createElement('header')
  header.className = 'nr-chapter-head has-initial'
  header.hidden = true
  const states: boolean[] = []
  const observe: typeof paint = (...args) => { states.push(header.hidden); paint(...args) }
  planHyphenation(stage, paragraphs, 'en', paint)
  const steps = planHyphenationSteps(stage, paragraphs, 'en', observe, header)
  while (!steps.next().done) expect(header.hidden).toBe(true)
  expect(states).toEqual([false])
  const ahead = planHyphenationSteps(stage, ['A wholly different chapter begins here.'], 'en', paint)
  while (!ahead.next().done) expect(header.hidden).toBe(true)
  expect(hyphenPlanFor(paragraphs[0])).not.toBeNull()
  states.length = 0
  const reordered = planHyphenationSteps(stage, [paragraphs[1], paragraphs[0], paragraphs[2]], 'en', observe, header)
  while (!reordered.next().done) expect(header.hidden).toBe(true)
  expect(states).toEqual([false, true])
})
it.each([1, 2])('measures a letter’s body beside its initial after %i address lines', count => {
  const stage = host()
  const header = document.createElement('header')
  header.hidden = true
  header.className = 'nr-chapter-head has-initial'
  header.dataset.nrAddressLines = String(count)
  const measured: number[] = []
  const observe: typeof paint = (...args) => {
    if (!header.hidden) {
      measured.push(args[4])
      // A single planning paragraph occupies the stage. There are no
      // address rows above it to clear before the initial should float.
      expect(header.hasAttribute('data-nr-address-lines')).toBe(false)
    }
    paint(...args)
  }
  planHyphenation(stage, paragraphs, 'en', paint)
  const steps = planHyphenationSteps(stage, paragraphs, 'en', observe, header)
  while (!steps.next().done) {
    expect(header.hidden).toBe(true)
    expect(header.dataset.nrAddressLines).toBe(String(count))
  }
  expect(measured).toEqual([count])
})
