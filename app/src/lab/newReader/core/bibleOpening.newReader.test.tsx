// @vitest-environment jsdom
// The Bible's chapter openings in the new reader (production read-through of 10 Dec 2026): the initial draws the first
// letter once (bug 5), the World English Bible's superscription brackets are not drawn (bug 10), and a psalm's verse
// lines are measured with the indents they are drawn with (bug 11).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { initialIsWord, initialLetter } from './initials'
import { nrPlainWord } from '../../LabPassage'

const css = (file: string) => readFileSync(join(__dirname, file), 'utf8')

describe('the Bible chapter initial', () => {
  it('takes its letter after verse 1 and the superscription brackets', () => {
    expect(initialLetter('¹ In the beginning God created')).toBe('I')
    expect(initialLetter('¹ A Psalm of David.')).toBe('A')
    expect(initialLetter('¹ <<A Psalm by David.>> Yahweh is my shepherd')).toBe('A')
    expect(initialLetter('¹ The LORD is my shepherd; I shall not want.')).toBe('T')
  })

  it('draws a one-letter first word whole, verse number or not ("¹ A Psalm", "¹ I will lift up")', () => {
    expect(initialIsWord('¹ A Psalm of David.')).toBe(true)
    expect(initialIsWord('¹ <<A Psalm by David.>> Yahweh')).toBe(true)
    expect(initialIsWord('¹ I will lift up my eyes')).toBe(true)
    expect(initialIsWord('¹ In the beginning')).toBe(false)
    expect(initialIsWord('I stuffed a shirt or two')).toBe(true)
    expect(initialIsWord('Some chapters back')).toBe(false)
  })

  it('hides the first letter the page draws after the hidden verse number, and the verse unit of a one-letter word', () => {
    const core = css('styles.css')
    expect(core).toMatch(/\.nr-chapter-head\.has-initial:not\(\.has-word-initial\):not\(\[hidden\]\) ~ \.lab-hearing-stage > \.lab-hearing-line:first-child \.nr-first-letter/)
    expect(core).toMatch(/\.nr-chapter-head\.has-word-initial:not\(\[hidden\]\) ~ \.lab-hearing-stage > \.lab-hearing-line:first-child > \.lab-verse-unit:first-child/)
  })
})

describe('the World English Bible superscription', () => {
  it('is drawn without its brackets, the word otherwise unchanged', () => {
    expect(nrPlainWord('<<A')).toBe('A')
    expect(nrPlainWord('David.>>')).toBe('David.')
    expect(nrPlainWord('“<<For')).toBe('“For')
    expect(nrPlainWord('Yahweh')).toBe('Yahweh')
    expect(nrPlainWord('<<')).toBe('<<')
  })
})

describe("a psalm's verse lines", () => {
  it('outweigh the page text rule that indented and justified them', () => {
    const editions = css('../editions/styles.css')
    expect(editions).toMatch(/html\[data-new-reader="1"\] \.lab\[data-new-reader="1"\] :is\(\.lab-page-wrap\[data-nr-surface\], \.lab-desktop-measure, \.lab-native-page-measure, \[data-testid="nr-text"\]\) \.lab-hearing-line\[data-nr-poetry\] \{\s*text-align: left;[^}]*text-indent: -1\.2em;/)
  })
})
