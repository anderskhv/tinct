/**
 * A reader's own book as it is read aloud: the footnote numbers a converted file leaves on its words
 * ("in freedom,1 there", "a truce”12") are not spoken (Anders, 27 Dec 2026). Only the player's text
 * changes. The page keeps the book's own, and every paragraph keeps its number of words, so the word
 * being read, the saved place and the highlights stay where they are.
 *
 * The same goes for whatever else is print and not words: raised and bracketed note numbers, note symbols, web
 * addresses (as on a PDF's own pages, pdfNarration.ts rule 10) and characters no reader sees. "(12)" is left: it is
 * as often a number of the text's own.
 */

/** A web address, a DOI, or a domain with a path ("weforum.org/stories/…"). */
export const URL_WORD = /^[(<[“"‘]?(?:https?:\/\/|www\.|doi:|10\.\d{4,}\/|[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|edu|gov|int|io|co|uk|eu|de|dk|fr|info)\/)/iu
const CLOSING = `[.,;:!?)\\]”’"'»…]*`
const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const RAISED_MARK = new RegExp(`^(.*[^${RAISED}])([${RAISED}](?:[${RAISED},–-]*[${RAISED}])?)(${CLOSING})$`, 'u')
const BRACKET = '\\[\\d{1,3}(?:[,–-]\\d{1,3})*\\]'
const BRACKET_MARK = new RegExp(`^(.*(?:\\p{L}{2}|[.,;:!?)”’"'»…]))((?:${BRACKET})+)(${CLOSING})$`, 'u')
const BRACKET_ALONE = new RegExp(`^(?:${BRACKET})+(${CLOSING})$`, 'u')
const SYMBOL_MARK = new RegExp(`^(.*[\\p{L}\\p{N}.,;:!?)\\]”’"'»…])([*†‡§¶]+)(${CLOSING})$`, 'u')
const SYMBOL_LEADS = /^([“"'‘(]*)[*†‡]+(?=.*\p{L})/u
const SYMBOL_ALONE = /^[*†‡]+$/u
/** Soft hyphens, zero-width and control characters, a font's private signs, and the signs for a lost character. */
// eslint-disable-next-line no-control-regex
const UNSEEN = /[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u00AD\u200B\u2060\uE000-\uF8FF\uFFFC\uFFFD]/gu
const LIGATURE = /[\uFB00-\uFB06]/gu
/** What the player keeps as a word and never says (narrationCore isSilentNarrationToken). */
const SILENT = RAISED[1]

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
/** "A.1", "II.3", "Gen.1": a section or a short name as often as a sentence's end. A note only among other notes. */
const NAMED_NUMBER = /^[(["'“‘]*(?:\p{Lu}|[IVXLC]+|\p{Lu}\p{L}{1,3})\.$/u
/** Marks on plain words alone ("phase1 … phaser2") are notes from this many on. */
const PLAIN_RUN = 3
/** Numbering that begins again on every page: at most this many runs in a chapter. */
const MAX_RUNS = 400

interface Mark { paragraph: number; word: number; base: string; after: string; value: number; strong: boolean }

function marksOf(paragraphs: string[][]): Mark[] {
  const found: Mark[] = []
  paragraphs.forEach((words, paragraph) => words.forEach((text, word) => {
    const match = MARKED_YEAR.exec(text) ?? MARKED.exec(text)
    if (!match) return
    const [, base, digits, after] = match
    const value = Number(digits)
    if (value === 0 || digits.startsWith('0') || REFERENCE.test(base)) return
    const strong = !after && AFTER_PUNCTUATION.test(base) && !NAMED_NUMBER.test(base)
    if (!strong && !NAMED_NUMBER.test(base) && !AFTER_WORD.test(base) && !/\p{L}:[”’"']*$/u.test(base) && !/\d{4}[^\d]+$/u.test(base)) return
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

/** Every run of notes in the chapter: numbering often begins again on each page. */
function noteRuns(marks: Mark[]): Set<Mark> {
  const notes = new Set<Mark>()
  let left = marks
  for (let i = 0; i < MAX_RUNS; i++) {
    const run = sequence(left)
    if (run.size === 0) break
    if (run.size >= PLAIN_RUN || [...run].some(mark => mark.strong)) run.forEach(mark => notes.add(mark))
    left = left.filter(mark => !run.has(mark))
  }
  return notes
}

/** "m²", "10¹⁸", "mc²", "(x + y)²": a power, which is read. */
export function isPower(base: string, raised: string): boolean {
  if (/\d$/u.test(base)) return !/(?:^|\D)(?:1[1-9]\d\d|20\d\d)$/u.test(base)
  const letters = /\p{L}+$/u.exec(base)?.[0]
  if (letters) return [...letters].length === 1 || /^[²³]$/u.test(raised) && /^(?:[ckmdnµμ]m|mc|ft|yd|mi|in|sec|kg|ms|Hz|d[txyrs]|log|ln|sin|cos|tan)$/u.test(letters)
  if (/[)\]]$/u.test(base)) return !/\p{L}{2}|\d{4}/u.test(base)
  return !/[.,;:!?”’"'»…_]$/u.test(base)
}

/**
 * A scan's note number as OCR misreads it: signs after a sentence's end or a comma ("power.!®", "humanity.”°", "burned.”6*").
 * Signs that print never sets there; a lone "?" or "!" ("defeat.”?") only after a whole word ("etc.?" is print) and only in a
 * chapter with other such marks.
 */
const SIGN_MARK = /^(.*\p{L}[)\]”’"']?(?:[.,;:][)\]”’"']{0,2}|[!?][)\]”’"']{0,2}(?=.*[®°©§>*^])))(?=[!?”’"'\d]*[®°©§>*^])[®°©§>*^!?”’"'\d]{1,3}$/u
const LONE_MARK = /^(.*\p{Ll}{4}[.,;][”"]?)[!?]{1,2}$/u
const FEWEST_SIGNS = 3

/** One word without the marks stuck to it. */
function bareWord(word: string, scan = false): string {
  let text = word.replace(UNSEEN, '').replace(LIGATURE, sign => sign.normalize('NFKC'))
  if (scan) text = (SIGN_MARK.exec(text) ?? LONE_MARK.exec(text))?.[1] ?? text
  for (let before = ''; before !== text;) {
    before = text
    const raised = RAISED_MARK.exec(text)
    if (raised && /[\p{L}\p{N}]/u.test(raised[1]) && !isPower(raised[1], raised[2])) text = raised[1] + (raised[3].startsWith(raised[1].slice(-1)) ? raised[3].slice(1) : raised[3])
    const bracket = BRACKET_MARK.exec(text)
    if (bracket) text = bracket[1] + bracket[3]
    const symbol = SYMBOL_MARK.exec(text)
    // "A*" is a grade, "C*" an algebra.
    if (symbol && !/^[(“"‘]*\p{Lu}$/u.test(symbol[1])) text = symbol[1] + symbol[3]
  }
  return text.replace(SYMBOL_LEADS, '$1')
}

const ends = (text: string) => /[.,;:!?…][)\]”’"'»]*$/u.test(text)

/** The paragraph's words (and the spaces between them) without the marks that need no other paragraph to be known. */
function withoutPrint(parts: string[], scan = false): string[] {
  if (!parts.some(part => /[\p{L}\p{N}]/u.test(part))) return parts
  const out = [...parts]
  // Words are at the even places (split with its spaces kept); a paragraph that begins with a space has an empty first one.
  const at = parts.flatMap((part, i) => i % 2 === 0 && part ? [i] : [])
  let spoken = -1
  /** Not said, but still a word: its full stop goes to the word before, or two sentences run together. */
  const silence = (i: number, after = '') => {
    out[i] = SILENT
    const stop = /[.,;:!?…]/u.exec(after)?.[0]
    if (stop && spoken >= 0 && !ends(out[spoken])) out[spoken] += stop
  }
  for (let n = 0; n < at.length; n++) {
    const i = at[n], word = parts[i]
    const alone = BRACKET_ALONE.exec(word)
    if (alone) { silence(i, alone[1]); continue }
    if (URL_WORD.test(word)) { silence(i, /[.,;:!?…)\]”’"'»]*$/u.exec(word)?.[0]); continue }
    // "*f": notes lettered instead of numbered.
    if (/^[*†‡]\p{Ll}$/u.test(word)) { silence(i); continue }
    if (SYMBOL_ALONE.test(word)) {
      const sum = [at[n - 1], at[n + 1]].every(j => j !== undefined && /^(?:[\d.,]+|\p{L})$/u.test(parts[j]))
      if (!sum) silence(i)
      continue
    }
    // "[1, 2, 5]": numbers going up, none of them nought (an interval).
    if (/^\[\d{1,3}[,;]$/u.test(word)) {
      let last = n + 1
      while (at[last] !== undefined && /^\d{1,3}[,;]$/u.test(parts[at[last]])) last++
      const close = at[last] !== undefined ? /^\d{1,3}\](.*)$/u.exec(parts[at[last]]) : null
      const values = at.slice(n, last + 1).map(j => Number(/\d+/u.exec(parts[j])?.[0] ?? 0))
      if (close && new RegExp(`^${CLOSING}$`, 'u').test(close[1]) && values.every((value, k) => value > (values[k - 1] ?? 0))) {
        for (; n < last; n++) silence(at[n])
        silence(at[last], close[1])
        continue
      }
    }
    const bare = bareWord(word, scan)
    if (!bare) { silence(i); continue }
    out[i] = bare
    spoken = i
  }
  return out
}

const NOTES_HEADING = /^(?:end|foot)?notes\W*$/i
const OPENS_NOTE = /^\W{0,2}(?:\d{1,3}\b|[*†‡§¶^⁰¹²³⁴⁵⁶⁷⁸⁹])/u

/**
 * Where the notes gathered at a chapter's end begin: where the conversion set them (`UserBookChapter.notes`), or a "Notes"
 * heading with text before it and, after it, paragraphs that mostly open on a note's number or sign, most of them marked in
 * that text: a "Notes" section of numbered paragraphs is the chapter's own. The chapter's length when there are none; a
 * chapter that is all notes is read.
 */
export function notesStart(paragraphs: string[], recorded?: number): number {
  if (recorded && recorded < paragraphs.length) return Math.min(recorded, notesStart(paragraphs.slice(0, recorded)))
  const at = paragraphs.map(text => NOTES_HEADING.test(text.trim())).lastIndexOf(true)
  const notes = paragraphs.slice(at + 1)
  if (at <= 0 || !notes.length || notes.filter(text => OPENS_NOTE.test(text)).length < notes.length * 0.6) return paragraphs.length
  const marked = notesMarked(paragraphs.slice(0, at)), opened = notes.flatMap(text => noteOpened(text) ?? [])
  return opened.filter(sign => marked.has(sign)).length >= opened.length * 0.5 ? at : paragraphs.length
}

const plainDigits = (text: string) => text.replace(new RegExp(`[${RAISED}]`, 'gu'), digit => String(RAISED.indexOf(digit)))

/** The number or sign a note opens on. */
function noteOpened(text: string): string | null {
  const found = /^\W{0,2}?(\d{1,3}\b|[*†‡§¶]+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/u.exec(text)?.[1]
  return found ? plainDigits(found) : null
}

/** Every number and sign the text sends its reader to a note with. */
function notesMarked(paragraphs: string[]): Set<string> {
  const words = paragraphs.map(text => text.split(/(\s+)/)), found = new Set(marksOf(words).map(mark => String(mark.value)))
  const add = (numbers: string) => {
    const parts = plainDigits(numbers).match(/\d+|[–-]/gu) ?? []
    parts.forEach((part, i) => {
      if (/\d/u.test(part)) { found.add(String(Number(part))); return }
      for (let n = Number(parts[i - 1]) + 1; n < Number(parts[i + 1]); n++) found.add(String(n))
    })
  }
  for (const word of words.flat()) {
    const raised = RAISED_MARK.exec(word), symbol = SYMBOL_MARK.exec(word)
    if (raised && !isPower(raised[1], raised[2])) add(raised[2])
    if (symbol) found.add(symbol[2])
    if (SYMBOL_ALONE.test(word)) found.add(word)
    for (const [bracket] of word.matchAll(new RegExp(BRACKET, 'gu'))) add(bracket)
  }
  return found
}

/** The chapter's paragraphs for the player: the same words, without their footnote numbers and other marks of print, and nothing said for the notes at its end. */
export function withoutNoteMarks(paragraphs: string[], recorded?: number): string[] {
  const end = notesStart(paragraphs, recorded)
  if (end < paragraphs.length) return [...withoutNoteMarks(paragraphs.slice(0, end)), ...paragraphs.slice(end).map(text => text.replace(/\S+/g, SILENT))]
  const signs = paragraphs.reduce((sum, text) => sum + text.split(/\s+/).filter(word => SIGN_MARK.test(word)).length, 0)
  const words = paragraphs.map(text => withoutPrint(text.split(/(\s+)/), signs >= FEWEST_SIGNS))
  const marks = marksOf(words)
  const notes = noteRuns(marks)
  for (const mark of marks) if (mark.strong || notes.has(mark)) words[mark.paragraph][mark.word] = mark.base + mark.after
  const out = paragraphs.map((text, index) => strandedMarks(text) ? text.replace(/\d/g, digit => RAISED[Number(digit)]) : words[index].join(''))
  return out.some((text, index) => text !== paragraphs[index]) ? out : paragraphs
}

/** What the player is given of a chapter: every word of it, and where its end notes begin when it has any (read only when asked for there). */
export function readAloudText(paragraphs: string[], recorded?: number): { paragraphs: string[]; quietFrom?: number } {
  const quietFrom = notesStart(paragraphs, recorded)
  if (quietFrom >= paragraphs.length) return { paragraphs: withoutNoteMarks(paragraphs) }
  return { paragraphs: [...withoutNoteMarks(paragraphs.slice(0, quietFrom)), ...withoutNoteMarks(paragraphs.slice(quietFrom))], quietFrom }
}
