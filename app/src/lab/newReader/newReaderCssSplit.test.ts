import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { laterSelector, splitNewReaderCss, styleRules } from '../../../scripts/newReaderCssSplit'

// The new reader's styles in a first-page part and a later part (V3; newReaderStyles.ts, laterStyles.ts). The split
// must lose and duplicate nothing, keep every rule that can style a first page in the first part, and put in the later
// part only rules for parts that load later: panels, sheets, the ribbon and its tray, scrims, the front matter.

const read = (area: string) => readFileSync(join(__dirname, area, 'styles.css'), 'utf8')
const SPLIT = ['panels', 'audio', 'opening']

describe('the new reader\'s style split', () => {
  it.each(SPLIT)('%s: every rule is in exactly one part, in its order', area => {
    const css = read(area)
    const first = styleRules(splitNewReaderCss(css, 'first'))
    const later = styleRules(splitNewReaderCss(css, 'later'))
    const all = styleRules(css)
    expect(first.length + later.length).toBe(all.length)
    expect([...first, ...later].sort()).toEqual([...all].sort())
    // Each part keeps the file's own order.
    expect(all.filter(rule => first.includes(rule))).toEqual(first)
    expect(all.filter(rule => later.includes(rule))).toEqual(later)
  })

  it('keeps on the first page what a first page shows', () => {
    const first = SPLIT.map(area => splitNewReaderCss(read(area), 'first')).join('\n')
    for (const needed of [
      '.nr-header-t-dot', // the t's dot (panels' file)
      '.nr-header.is-desktop.is-quiet .nr-header-play', // the quiet bar's play (audio's file)
      '.nr-slide-layer', // the phone's page slide
      '.book-scroll-chapter:has(.nr-end[data-book-end="true"])', // the end of the book in the margin reader
      '[data-position-resolving="true"]:not([data-nr-front="open"])', // the veil while the place is found
      '.lab-hearing-word', // the spoken word
      '.nr-notice', // the quiet lines
    ]) expect(first).toContain(needed)
  })

  it('leaves for later only the parts that load later', () => {
    const later = SPLIT.map(area => splitNewReaderCss(read(area), 'later')).join('\n')
    for (const part of ['.nr-ribbon', '.nr-panel.is-phone-sheet', '.nr-tp-title', '[data-nr-open~="desktop"]', '.nr-speed']) expect(later).toContain(part)
    // Split again, the later part has nothing for the first page, and the first part nothing for later.
    expect(styleRules(splitNewReaderCss(later, 'first'))).toEqual([])
    expect(styleRules(splitNewReaderCss(SPLIT.map(area => splitNewReaderCss(read(area), 'first')).join('\n'), 'later'))).toEqual([])
  })

  it('reads a selector as later only when it cannot match without a later part', () => {
    expect(laterSelector('[data-new-reader="1"] .nr-c-row')).toBe(true)
    expect(laterSelector('[data-new-reader="1"] .nr-sheet-grab > span')).toBe(true)
    expect(laterSelector('[data-new-reader="1"] :where(.nr-panel button)')).toBe(true)
    expect(laterSelector('[data-new-reader="1"] :is(.nr-scrim, .nr-catcher).is-sheet')).toBe(true)
    expect(laterSelector('[data-new-reader="1"] :is(.nr-panel, .nr-header) .x')).toBe(false)
    expect(laterSelector('.lab[data-position-resolving="true"]:not([data-nr-front="open"]) .lab-page-wrap > *')).toBe(false)
    for (const plain of ['.nr-cloth', '.nr-sep', '.nr-sheet', '.nr-chapter-head', '.nr-tp', '.nr-header-t', '[data-testid="nr-audio-word"]']) {
      expect(laterSelector(`[data-new-reader="1"] ${plain}`)).toBe(plain === '.nr-tp')
    }
  })

  it('keeps @media around the rules it holds, in either part', () => {
    const css = '@media (max-width: 600px) { .a { color: red } .nr-panel { color: blue } }\n@keyframes spin { to { rotate: 1turn } }'
    expect(splitNewReaderCss(css, 'first')).toBe('@media (max-width: 600px) {\n.a { color: red }\n}\n@keyframes spin { to { rotate: 1turn } }')
    expect(splitNewReaderCss(css, 'later')).toBe('@media (max-width: 600px) {\n.nr-panel { color: blue }\n}')
  })
})
