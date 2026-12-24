import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { bibleEngravings } from './bibleEngravings'
import { engraving } from './titleEngravings'

it('gives every Bible half-title its own printable engraving across editions', () => {
  const names = new Set<string>()
  for (const edition of ['web-en', 'webc-en', 'bsb-en', 'kjv-en']) {
    const data = JSON.parse(readFileSync('public/data/editions/bible-' + edition + '.json', 'utf8'))
    type Section = { title: string; chapters?: number[]; sections?: Section[] }
    function visit(section: Section) {
      if (section.chapters?.length) names.add(section.title)
      section.sections?.forEach(visit)
    }
    data.sections.forEach(visit)
  }
  expect(names.size).toBeGreaterThanOrEqual(66)
  const scenes = new Set<string>()
  for (const name of names) {
    expect(bibleEngravings[name], name).toBeTruthy()
    const svg = engraving('bible:' + name)!
    expect(svg, name).toContain('<svg')
    expect(svg, name).not.toMatch(/undefined|NaN/)
    scenes.add(svg)
  }
  expect(scenes.size).toBe(names.size)
})
