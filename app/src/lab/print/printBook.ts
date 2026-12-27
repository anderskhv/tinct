/** A book's chapters set for paper (printPaper.ts): the words as the reader draws them, highlights, and notes beside them. */
import { isFigureToken, figureFor, holdFigureUrl } from '../labFigures'
import { isLabChapterNote, wordInHighlightRange, type LabHighlight } from '../labHighlights'
import { tokenizeHearingWords } from '../labHearing'
import { labMeasureJoinInto, labMeasureParagraphInto } from '../labMeasureParagraph'
import { poetryLineKind, proseRuns } from '../labPoetry'
import { transcriptTurns } from '../labTranscript'
import { hasNote, isNoteMark } from '../newReaderInks'
import { initialIsWord, initialLetter, initialMotif, initialSvg, printedChapterNumber } from '../newReader/core/initials'
import { ARGUMENT_CHARS, chapterHeadLines, localizedUnit } from '../newReader/core/text'
import { answerMarkdown, element, noteNode, printInk, PRINT_NEUTRAL, type PrintChoices } from './printPaper'

export interface PrintAnswer { label: string; paragraphIndex: number; fromWord: number; body: string }
export interface PrintChapter { bookId: string; number: number; title: string; paragraphs: string[]; marks: LabHighlight[]; answers: PrintAnswer[]; language: string; /** An own PDF's text opens without a drawn letter. */ plain?: boolean }

/** Whether anything stands on or beside this chapter. */
export const chapterMarked = (marks: readonly LabHighlight[], answers: readonly PrintAnswer[], choices: PrintChoices) =>
  marks.some(mark => !isLabChapterNote(mark) && mark.toWord !== mark.fromWord || choices.notes && hasNote(mark)) || choices.answers && answers.length > 0

/** Words side by side under one highlight, in one piece with the spaces between them. */
function washed(parent: Element, color: (word: Element) => string | null): void {
  // A verse number and its word count as one: the wash of the word.
  const of = (node: Node): string | null => {
    if (!(node instanceof Element)) return null
    if (node.classList.contains('lab-hearing-word')) return color(node)
    const inside = node.classList.contains('lab-verse-unit') ? node.querySelectorAll('.lab-hearing-word') : []
    return inside.length ? color(inside[inside.length - 1]) : null
  }
  let run: { ink: string; nodes: Node[]; gap: Node[] } | null = null
  const close = () => {
    if (!run) return
    const mark = element('mark', run.ink === 'note' ? 'is-line' : '')
    if (run.ink !== 'note') mark.style.setProperty('--wash', printInk(run.ink).wash)
    parent.insertBefore(mark, run.nodes[0]); mark.append(...run.nodes); run = null
  }
  for (const node of [...parent.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE) { run?.gap.push(node); continue }
    const ink = of(node)
    if (!ink) {
      close()
      if (node instanceof Element && !node.classList.contains('lab-hearing-word') && !node.classList.contains('lab-verse-unit')) washed(node, color)
    } else if (run?.ink === ink) { run.nodes.push(...run.gap, node); run.gap = [] } else { close(); run = { ink, nodes: [node], gap: [] } }
  }
  close()
}

/** The first letter is drawn, so it goes from the text; a verse 1 number goes with it, and a whole word ("I") with its space. */
function openWith(p: HTMLElement, text: string, drawing: string): void {
  const words = [...p.querySelectorAll<HTMLElement>('.lab-hearing-word')]
  const first = words.find(word => /[A-Za-z]/.test(word.textContent ?? ''))
  if (!first) return
  for (const word of words.slice(0, words.indexOf(first))) word.textContent = ''
  const walk = document.createTreeWalker(first, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const at = (node.nodeValue ?? '').search(/[A-Za-z]/)
    if (at < 0) { node.nodeValue = ''; continue }
    node.nodeValue = node.nodeValue!.slice(at + 1)
    break
  }
  if (initialIsWord(text) && first.nextSibling?.nodeType === Node.TEXT_NODE) first.nextSibling.nodeValue = ''
  const initial = element('span', 'pr-initial')
  initial.innerHTML = drawing
  p.prepend(initial)
}

/** One chapter. `only`: just the paragraphs something stands on, each with its neighbours. `release`: holds on its pictures. */
export function chapterPaper(chapter: PrintChapter, choices: PrintChoices, { only = false, release = [] as Array<() => void> } = {}): HTMLElement {
  const { paragraphs, answers } = chapter
  const section = element('section', 'pr-chapter'), { unit, name } = chapterHeadLines(localizedUnit(chapter.title, chapter.language))
  section.lang = chapter.language
  const words = paragraphs.map(tokenizeHearingWords), turns = transcriptTurns(paragraphs)
  const marks = chapter.marks.filter(mark => !isLabChapterNote(mark) && mark.paragraphIndex < paragraphs.length)
  const ink = (p: number, w: number) => {
    for (let index = marks.length - 1; index >= 0; index -= 1) {
      const mark = marks[index]
      if (wordInHighlightRange(mark, p, w)) { if (!isNoteMark(mark)) return mark.color; if (choices.notes) return 'note' }
    }
    return null
  }
  const beside: Array<{ p: number; w: number; node: HTMLElement }> = []
  if (choices.notes) for (const mark of marks) if (hasNote(mark))
    beside.push({ p: mark.paragraphIndex, w: mark.fromWord, node: noteNode({ body: mark.note!, line: isNoteMark(mark) || mark.fromWord === mark.toWord && mark.paragraphIndex === mark.endParagraphIndex ? PRINT_NEUTRAL : printInk(mark.color).line }) })
  if (choices.answers) for (const answer of answers) if (answer.paragraphIndex < paragraphs.length)
    beside.push({ p: answer.paragraphIndex, w: answer.fromWord, node: noteNode({ label: answer.label, body: answerMarkdown(answer.body), line: PRINT_NEUTRAL }) })
  beside.sort((a, b) => a.p - b.p || a.w - b.w)
  // With the chapter's own notes: any whose paragraph this edition no longer has. A note is never left out.
  const ending = choices.notes ? chapter.marks.filter(mark => (isLabChapterNote(mark) || mark.paragraphIndex >= paragraphs.length) && hasNote(mark)) : []

  const runs = proseRuns(paragraphs, paragraphs.map((_, paragraphIndex) => ({ paragraphIndex, from: 0, to: words[paragraphIndex].length })))
  const wanted = runs.map(run => !only || run.some(p => beside.some(item => item.p === p) || marks.some(mark => p >= mark.paragraphIndex && p <= mark.endParagraphIndex && mark.toWord !== mark.fromWord)))
  if (only && ending.length) wanted[wanted.length - 1] = true
  const shown = runs.map((_, index) => wanted[index] || only && (wanted[index - 1] || wanted[index + 1]))

  const header = element('header')
  header.append(element('small', '', unit))
  if (name) header.append(element('b', name.length > ARGUMENT_CHARS ? 'is-long' : '', name))
  section.append(header)
  let last: HTMLElement | null = null
  runs.forEach((run, index) => {
    if (!shown[index]) return
    if (index > 0 && !shown[index - 1]) section.append(element('p', 'pr-gap', '· · ·'))
    const p = element('p', 'pr-p'), poetry = poetryLineKind(paragraphs, run[0]), at = new Map<Element, [number, number]>()
    if (poetry) p.dataset.nrPoetry = poetry
    for (const paragraph of run) {
      const lineation = { text: paragraphs[paragraph], from: 0 }
      if (paragraph === run[0]) labMeasureParagraphInto(p, words[paragraph], lineation, { turn: turns?.get(paragraph) })
      else labMeasureJoinInto(p, words[paragraph], lineation)
      const own = [...p.querySelectorAll('.lab-hearing-word')].filter(word => !at.has(word))
      own.forEach((word, w) => at.set(word, [paragraph, w]))
    }
    if (index === 0) {
      p.classList.add('is-first')
      const letter = chapter.plain || poetry ? null : initialLetter(paragraphs[0])
      const drawing = letter && initialSvg(letter, initialMotif(chapter.bookId, printedChapterNumber(chapter.title, chapter.number)), `print-${chapter.number}`)
      if (drawing) openWith(p, paragraphs[0], drawing)
    }
    washed(p, word => { const place = at.get(word); return place ? ink(...place) : null })
    for (const item of beside) {
      if (!run.includes(item.p)) continue
      let word: Element | undefined
      for (const [node, [q, w]] of at) if (q === item.p && w <= item.w) word = node
      if (word) word.before(item.node); else p.prepend(item.node)
    }
    for (const word of at.keys()) {
      const figure = isFigureToken(words[at.get(word)![0]][at.get(word)![1]]?.text) ? figureFor(words[at.get(word)![0]][at.get(word)![1]].text) : null
      if (figure) {
        const node = element('span', 'pr-figure'), held = holdFigureUrl(figure.src)
        if (held) { const image = element('img'); image.src = held.url; image.alt = figure.alt ?? ''; node.append(image); release.push(held.release) }
        if (figure.caption) node.append(element('i', '', figure.caption))
        word.replaceWith(node)
      } else word.replaceWith(...word.childNodes) // Only the words: a long book is a hundred thousand spans without this.
    }
    p.normalize()
    section.append(p); last = p
  })
  // A note on the whole chapter stands where it ends, as in Scroll.
  for (const note of ending) (last as HTMLElement | null)?.append(noteNode({ body: note.note!, line: PRINT_NEUTRAL }))
  return section
}
