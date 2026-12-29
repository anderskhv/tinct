/**
 * Footnote numbers in a converted PDF's text, set raised as print sets them. A converted file leaves them on
 * their words as plain figures ("in freedom,1 there", "a truce”12"), where they read as part of the text
 * (Anders, 27 Dec 2026). Only the figures' form changes: every paragraph keeps its words, so places,
 * highlights and page breaks stay where they are.
 */

/** A word, its marks, and any punctuation after them: "truce" "12" ",". */
const MARKED = /^(\S*?[^\d\s])(\d{1,3})([.,;:!?)\]”’"']*)$/u
/** The same after a year: "1494" "." "12". */
const MARKED_YEAR = /^(\S*?\d{4}[.,;:!?”’"')\]]+)(\d{1,3})()$/u
const AFTER_PUNCTUATION = /\p{L}[.,;!?”’"')\]…]+$/u
const AFTER_WORD = /\p{Ll}{3}$/u
/** Dots that stand for words left out: "the case …?81". */
const AFTER_DOTS = /^(?:…|\.{3})[.?!]*[”’"')\]]*$/u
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
    if (!strong && !AFTER_WORD.test(base) && !AFTER_DOTS.test(base) && !/\p{L}:[”’"']*$/u.test(base) && !/\d{4}[^\d]+$/u.test(base)) return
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

const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const raise = (digits: string) => digits.replace(/\d/g, digit => RAISED[Number(digit)])

/** The chapter's paragraphs with their footnote numbers raised; the same list when there are none. */
export function withRaisedNoteNumbers(paragraphs: string[]): string[] {
  const words = paragraphs.map(text => text.split(/(\s+)/))
  const marks = marksOf(words)
  const run = sequence(marks)
  let changed = false
  for (const mark of marks) {
    if (!mark.strong && !run.has(mark)) continue
    words[mark.paragraph][mark.word] = mark.base + raise(String(mark.value)) + mark.after
    changed = true
  }
  return changed ? words.map(parts => parts.join('')) : paragraphs
}
