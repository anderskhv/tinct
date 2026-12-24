import { readFileSync } from 'node:fs'
import path from 'node:path'

// Psalms 23 and 121 fit on their opening page. Check all their source
// paragraphs, including the half-lines now joined in the same prose block.
export async function checkBereanProse(page, dist, chapter, margin = false) {
  const dir = path.join(dist, 'data/editions-chapters/bible-bsb-en')
  const load = file => JSON.parse(readFileSync(path.join(dir, file), 'utf8'))
  const { pack } = load('manifest.json').chapters.find(c => c.number === chapter)
  const { paragraphs } = load(pack).chapters[chapter]
  return page.evaluate(({ chapter, margin, paragraphs }) => {
    const scope = document.querySelector(margin ? `[data-book-scroll-chapter="${chapter}"]` : '.lab-page-wrap[data-nr-surface] > .lab-passage')
    const initial = scope?.querySelector('[data-testid="nr-initial"]')
    if (!initial) return { initial: false }
    const box = initial.getBoundingClientRect()
    const lines = [...scope.querySelectorAll(`.lab-hearing-line[data-chapter="${chapter}"]`)].filter(line => line.offsetWidth)
    const words = lines.flatMap(line => [...line.querySelectorAll('[data-testid="lab-word"], [data-testid="lab-opening-word"]')]).filter(w => w.offsetWidth)
    const byParagraph = paragraphs.map(() => [])
    const gaps = new Map()
    for (const word of words) {
      byParagraph[Number(word.dataset.paragraphIndex)]?.push(word.textContent)
      for (const r of word.getClientRects()) {
        if (r.bottom <= box.top || r.top >= box.bottom) continue
        const row = Math.round(r.top)
        gaps.set(row, Math.min(gaps.get(row) ?? Infinity, r.left - box.right))
      }
    }
    byParagraph[0].unshift(initial.dataset.letter)
    // Verse numbers are superscript in the source and 1 is omitted at the initial.
    const letters = text => text.replace(/[^\p{L}]/gu, '')
    const mismatch = paragraphs.findIndex((p, i) => letters(p) !== letters(byParagraph[i].join('')))
    const joined = lines.length > 0 && lines.length < paragraphs.length &&
      lines.every(line => !line.hasAttribute('data-nr-poetry') && getComputedStyle(line).textAlign === 'justify' &&
        parseFloat(getComputedStyle(line).textIndent) >= 0) &&
      lines.reduce((n, line) => n + line.querySelectorAll('.lab-prose-join').length, 0) === paragraphs.length - lines.length
    const clear = gaps.size >= 2 && [...gaps.values()].every(gap => gap >= 0)
    return { initial: true, joined, clear, mismatch, gaps: [...gaps.values()], blocks: lines.length, source: paragraphs.length }
  }, { chapter, margin, paragraphs })
}
