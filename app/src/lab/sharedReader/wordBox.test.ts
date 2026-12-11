// @vitest-environment jsdom
// A word the page draws nothing for is measured at the next drawn word (read-through 2, bug A).
import { describe, expect, it } from 'vitest'
import { drawnWord } from './wordBox'

const rect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: height ? 10 : 0, width: height ? 10 : 0, height, x: 0, y: top, toJSON: () => ({}) }) as DOMRect

function chapter(boxes: Array<[number, number]>) {
  const block = document.createElement('section')
  block.dataset.bookScrollChapter = '501'
  const words = boxes.map(([top, height], index) => {
    const word = document.createElement('span')
    word.setAttribute('data-testid', 'lab-word')
    word.dataset.paragraphIndex = '0'
    word.dataset.wordIndex = String(index)
    word.getBoundingClientRect = () => rect(top, height)
    block.append(word)
    return word
  })
  document.body.append(block)
  return words
}

describe('drawnWord', () => {
  it('is the word itself when it is drawn', () => {
    const words = chapter([[40, 20], [40, 20]])
    expect(drawnWord(words[0])).toBe(words[0])
  })

  it('is the next drawn word of the chapter when the word draws nothing (the Bible\'s hidden verse 1 number)', () => {
    const words = chapter([[0, 0], [0, 0], [43000, 28]])
    expect(drawnWord(words[0])).toBe(words[2])
    expect(drawnWord(words[1])).toBe(words[2])
  })

  it('is the word itself when nothing after it is drawn', () => {
    const words = chapter([[0, 0]])
    expect(drawnWord(words[0])).toBe(words[0])
  })
})
