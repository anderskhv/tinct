/**
 * A reader's own book as it is read aloud: the footnote numbers a converted file leaves on its words
 * ("in freedom,1 there", "a truce”12") are not spoken (Anders, 27 Dec 2026). Only the player's text
 * changes. The page keeps the book's own, and every paragraph keeps its number of words, so the word
 * being read, the saved place and the highlights stay where they are.
 */

/** A word, its marks, and any punctuation after them: "truce" "12" ",". */
const MARKED = /^(\S*?[^\d\s])(\d{1,3})([.,;:!?)\]”’"']*)$/u
/** The same after a year: "1494" "." "12". */
const MARKED_YEAR = /^(\S*?\d{4}[.,;:!?”’"')\]]+)(\d{1,3})()$/u
const AFTER_PUNCTUATION = /\p{L}[.,;!?”’"')\]…]+$/u
const AFTER_WORD = /\p{Ll}{3}$/u
/** "p.12", "vol.2", "No.5": the number belongs to the word. */
const REFERENCE = /(?:^|[(["'“‘])(?:pp?|vv?|ll?|nn?|nos?|vols?|chs?|chap|figs?|secs?|sect|arts?|pts?|bks?|cols?|eqs?|pars?|paras?|tabs?|cf|ver|ed|app|op)\.$/iu
/** How many numbers may be missing between two marks that follow each other. */
const MAX_GAP = 3
const LOOK_BACK = 40

interface Mark { paragraph: number; word: number; base: string; after: string; value: number; strong: boolean }

function marksOf(paragraphs: string[][]): Mark[] {
  const found: Mark[] = []
  paragraphs.forEach((words, paragraph) => words.forEach((text, word) => {
    const match = MARKED_YEAR.exec(text) ?? MARKED.exec(text)
    if (!match) return
    const [, base, digits, after] = match
    const value = Number(digits)
    if (value === 0 || digits.startsWith('0') || REFERENCE.test(base)) return
    const strong = !after && AFTER_PUNCTUATION.test(base)
    if (!strong && !AFTER_WORD.test(base) && !/\p{L}:[”’"']*$/u.test(base) && !/\d{4}[^\d]+$/u.test(base)) return
    found.push({ paragraph, word, base, after, value, strong })
  }))
  return found
}

/** The longest run of candidates counting upwards: the chapter's notes in order. */
function sequence(marks: Mark[]): Set<Mark> {
  const length = marks.map(() => 1), from = marks.map(() => -1)
  let best = -1
  marks.forEach((mark, i) => {
    for (let j = i - 1; j >= Math.max(0, i - LOOK_BACK); j--) {
      const step = mark.value - marks[j].value
      // "step1 step2 step3" counts its own name, not notes.
      if (step >= 1 && step <= MAX_GAP && marks[j].base !== mark.base && length[j] + 1 > length[i]) { length[i] = length[j] + 1; from[i] = j }
    }
    if (best < 0 || length[i] > length[best]) best = i
  })
  const run = new Set<Mark>()
  if (best >= 0 && length[best] > 1) for (let i = best; i >= 0; i = from[i]) run.add(marks[i])
  return run
}

/** Note numbers left behind on a line of their own: "25 26". */
function strandedMarks(text: string): boolean {
  const numbers = /^\s*\d{1,3}(?:\s+\d{1,3})+\s*$/.test(text) ? text.trim().split(/\s+/).map(Number) : []
  return numbers.length > 1 && numbers.every((value, i) => i === 0 || value === numbers[i - 1] + 1)
}

const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** The chapter's paragraphs for the player: the same words, without their footnote numbers. */
export function withoutNoteMarks(paragraphs: string[]): string[] {
  const words = paragraphs.map(text => text.split(/(\s+)/))
  const marks = marksOf(words)
  const run = sequence(marks)
  let changed = false
  for (const mark of marks) {
    if (!mark.strong && !run.has(mark)) continue
    words[mark.paragraph][mark.word] = mark.base + mark.after
    changed = true
  }
  const out = paragraphs.map((text, index) => {
    // Raised digits are the player's own mark for printed, never spoken (narrationCore isSilentNarrationToken).
    if (strandedMarks(text)) { changed = true; return text.replace(/\d/g, digit => RAISED[Number(digit)]) }
    return words[index].join('')
  })
  return changed ? out : paragraphs
}
