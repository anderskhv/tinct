// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { marginReaderFirstLine } from './labDesktopLayout'

/** A Margin reader whose words stand on lines 20 px apart, four words to a line, with the reader's box from `top` to `bottom`. */
function reader(options: { top: number; bottom: number; lineStart: number; words: number; chapter?: number; neighbour?: number }) {
  const root = document.createElement('div')
  const host = document.createElement('div')
  host.dataset.testid = 'continuous-reader'
  root.append(host)
  host.getBoundingClientRect = () => ({ top: options.top, bottom: options.bottom, height: options.bottom - options.top, left: 0, right: 600, width: 600, x: 0, y: options.top, toJSON: () => ({}) })
  const section = (chapter: number | undefined, offset: number) => {
    const node = document.createElement('section')
    if (chapter !== undefined) node.dataset.bookScrollChapter = String(chapter)
    for (let index = 0; index < options.words; index++) {
      const word = document.createElement('span')
      word.dataset.testid = 'lab-word'
      word.dataset.paragraphIndex = String(Math.floor(index / 10))
      word.dataset.wordIndex = String(index % 10)
      const top = offset + options.lineStart + Math.floor(index / 4) * 20
      word.getBoundingClientRect = () => ({ top, bottom: top + 18, height: 18, left: 0, right: 10, width: 10, x: 0, y: top, toJSON: () => ({}) })
      node.append(word)
    }
    return node
  }
  if (options.neighbour !== undefined) host.append(section(options.neighbour, -10000))
  host.append(section(options.chapter, 0))
  return root
}

describe('marginReaderFirstLine', () => {
  it('names the first word of the first line shown whole, not one cut by the top of the screen', () => {
    // Lines at 95, 115, 135...: the box starts at 100, so the line at 95 is cut; the next (words 4-7) is whole.
    expect(marginReaderFirstLine(reader({ top: 100, bottom: 700, lineStart: 95, words: 200 }), 3)).toEqual({ paragraphIndex: 0, wordIndex: 4 })
    // Far down the chapter: line 30 (words 120-123) starts exactly at the top.
    expect(marginReaderFirstLine(reader({ top: 100, bottom: 700, lineStart: 100 - 30 * 20, words: 400 }), 3)).toEqual({ paragraphIndex: 12, wordIndex: 0 })
  })

  it('reads only the reader\'s own chapter in book scroll', () => {
    const root = reader({ top: 100, bottom: 700, lineStart: 140, words: 40, chapter: 7, neighbour: 6 })
    expect(marginReaderFirstLine(root, 7)).toEqual({ paragraphIndex: 0, wordIndex: 0 })
    // Its chapter is not painted: no place from the screen.
    expect(marginReaderFirstLine(root, 8)).toBeNull()
  })

  it('is null with no Margin reader, or no whole line on screen', () => {
    expect(marginReaderFirstLine(document.createElement('div'), 1)).toBeNull()
    expect(marginReaderFirstLine(null, 1)).toBeNull()
    // Every line ends above the box: the chapter's end has scrolled away.
    expect(marginReaderFirstLine(reader({ top: 5000, bottom: 5600, lineStart: 0, words: 40 }), 1)).toBeNull()
  })
})

describe('marginTextStayed', () => {
  it('holds while the bar only moves the reader and scrolls it by as much, not when the reader scrolls', async () => {
    const { marginTextStayed } = await import('./labDesktopLayout')
    const seen = { boxTop: 0, scrollTop: 38697 }
    expect(marginTextStayed(seen, 0, 38697)).toBe(true)
    // The bar comes back: the reader starts 56 px lower and scrolls 56 px on, so its text stays put.
    expect(marginTextStayed(seen, 56, 38753)).toBe(true)
    expect(marginTextStayed(seen, 56, 38697)).toBe(false)
    expect(marginTextStayed(seen, 0, 38900)).toBe(false)
  })
})
