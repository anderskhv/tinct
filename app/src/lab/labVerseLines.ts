/**
 * Verse lineation, applied at render time.
 *
 * Shakespeare's plays are stored as one paragraph per speech, with the verse
 * lines run together into prose. The lines are recovered from the Project
 * Gutenberg source and shipped beside the edition as
 * `/data/editions/{bookId}-lines.json` -- per paragraph, the character offsets
 * at which a new verse line begins. The edition text itself is never altered:
 * character cards carry hashes and offsets into the served bytes, audio
 * word-highlight sidecars index words by position, and reading positions are
 * paragraph indices. Unchanged bytes keep all three correct by construction,
 * exactly as `labEmphasis.ts` keeps them correct while turning `_..._` into
 * italics.
 *
 * A break is therefore expressed here as a WORD INDEX, the same coordinate the
 * renderers and paginators already use, so nothing about tokenisation, word
 * counting or word highlighting changes -- a line break only decides which
 * words share a line box.
 *
 * Lineation is looked up by paragraph TEXT rather than threaded through as a
 * prop. The reader paints the primary edition, the compare edition and a
 * standby edition through the same components, and each of the four places
 * that build word markup (two painted, two hidden measurement copies) would
 * otherwise need its own edition-aware prop. Looking up the text answers the
 * only question that matters -- is THIS paragraph lineated verse -- and a
 * prose translation simply is not in the map.
 */

export interface VerseLineSidecar {
  bookId: string
  edition: string
  /** chapter number -> paragraph index -> character offsets of each new line. */
  chapters: Record<string, Record<string, number[]>>
}

/** Paragraph text -> word indexes at which a new verse line begins. */
const lineated = new Map<string, ReadonlySet<number>>()
const speakers = new Map<string, Array<[number, number]>>()
/** Speeches of one verse line: a speaker, then the line. They have no line start of their own. */
const oneLiners = new Set<string>()

const WORD = /\S+/g

/**
 * How many whitespace-delimited words precede `offset`.
 *
 * This is the word index of the word starting AT `offset`, and it is the same
 * index `tokenizeHearingWords` assigns: stripping `_..._` emphasis removes
 * only the two delimiter characters of a matched pair, which never changes
 * token boundaries, count or order (see `labEmphasis.ts`). So an offset
 * measured against the raw served text lands on the right rendered word.
 */
export function wordIndexAtOffset(text: string, offset: number): number {
  WORD.lastIndex = 0
  let count = 0
  let match: RegExpExecArray | null
  while ((match = WORD.exec(text))) {
    if (match.index >= offset) break
    count += 1
  }
  return count
}

/**
 * Record the lineation of one chapter's paragraphs.
 *
 * Offsets that do not survive the round trip -- splitting the paragraph there
 * and rejoining with single spaces must reproduce it exactly -- are dropped
 * rather than painted. The sidecar is generated against a specific edition
 * revision; if it ever drifts from the served text, the reader falls back to
 * today's unlineated paragraph instead of breaking a line mid-word.
 */
export function registerVerseLines(paragraphs: string[], chapter: Record<string, number[]> | undefined): void {
  if (!chapter) return
  for (const [index, offsets] of Object.entries(chapter)) {
    const text = paragraphs[Number(index)]
    if (!text || !offsets.length) continue
    if (!offsetsFit(text, offsets)) continue
    const starts = new Set(offsets.map(offset => wordIndexAtOffset(text, offset)))
    const existing = lineated.get(text)
    // The same text twice with different lineation is a contradiction; leaving
    // both out is the only answer that cannot be wrong on one of them.
    if (existing && !sameStarts(existing, starts)) {
      lineated.set(text, new Set())
      continue
    }
    lineated.set(text, starts)
  }
}

const MAX_VERSE_LINE = 100

/**
 * Record the lineation a verse edition carries in its own text.
 *
 * A verse translation (Pope's Odyssey) is stored one verse paragraph per
 * paragraph with each verse line ended by a newline, so the line starts are
 * read straight from the served bytes: the word after each newline begins a
 * new line. Nothing is altered, so offsets, word indexes and positions stay
 * exactly as for any other paragraph. Only an edition the registry marks as
 * verse and a chapter that reads as verse (`isNewlineVerse`) come here; prose
 * that happens to hold a newline (a letter, a song inside a novel) keeps
 * today's flowing paragraph. A speaker on a line of their own ("CHORUS.")
 * stays a label, as in Shakespeare: the speech's first line is line one.
 */
export function registerNewlineVerseLines(paragraphs: string[]): void {
  for (const text of paragraphs) {
    if (!text || !text.includes('\n') || lineated.has(text)) continue
    // A prose paragraph in a verse edition (Pope's prose argument before each
    // book) may hold a newline too; its lines run to hundreds of characters,
    // where a verse line never passes a hundred, so it keeps flowing as prose.
    if (text.split('\n').some(line => line.length > MAX_VERSE_LINE)) continue
    const starts = new Set<number>()
    const label = shakespeareSpeakerWords(text)
    WORD.lastIndex = 0
    let count = 0
    let match: RegExpExecArray | null
    let previousEnd = 0
    while ((match = WORD.exec(text))) {
      if (count > 0 && count !== label && text.slice(previousEnd, match.index).includes('\n')) starts.add(count)
      previousEnd = match.index + match[0].length
      count += 1
    }
    if (starts.size) lineated.set(text, starts)
    else if (label && count > label) oneLiners.add(text)
  }
}

/** Fewer breaks than this say nothing about how a chapter is set. */
const MIN_VERSE_BREAKS = 4

/**
 * Whether a chapter's own newlines are verse lines, told from its text alone.
 *
 * A newline in a stored paragraph is one of two things: the end of a verse
 * line, or the place where the source file wrapped its prose (Butler's
 * Odyssey, Ulysses, Alice). A wrap falls only where the next word no longer
 * fitted the file's width, so the test is whether that word would have
 * fitted. Over every chapter of the library it would have at most 36 % of the
 * breaks in wrapped prose and at least 64 % of those in verse.
 *
 * The chapter must also be mostly verse: more words set in lines than in
 * prose paragraphs (a line over a hundred characters). A song or an epigraph
 * inside a novel leaves the chapter prose. Short unbroken paragraphs (a
 * play's one-line speeches and directions) count for neither side.
 */
export function isNewlineVerse(paragraphs: readonly string[]): boolean {
  const verse: string[][] = []
  let verseWords = 0
  let proseWords = 0
  let allWords = 0
  for (const text of paragraphs) {
    if (!text) continue
    const words = text.match(WORD)?.length ?? 0
    const lines = text.split('\n').map(line => line.trim()).filter(Boolean)
    allWords += words
    if (lines.some(line => line.length > MAX_VERSE_LINE)) proseWords += words
    else if (lines.length > 1) { verse.push(lines); verseWords += words }
  }
  if (verseWords <= proseWords || verseWords < allWords * 0.3) return false
  const width = verse.reduce((widest, lines) => lines.reduce((most, line) => Math.max(most, line.length), widest), 0)
  let breaks = 0
  let chosen = 0
  for (const lines of verse) {
    for (let index = 1; index < lines.length; index += 1) {
      breaks += 1
      if (lines[index - 1].length + 1 + lines[index].split(/\s/, 1)[0].length <= width) chosen += 1
    }
  }
  return breaks >= MIN_VERSE_BREAKS && chosen >= breaks / 2
}

function offsetsFit(text: string, offsets: number[]): boolean {
  let previous = 0
  for (const offset of offsets) {
    if (!(offset > previous + 1) || offset >= text.length) return false
    if (text[offset - 1] !== ' ' || text[offset] === ' ') return false
    previous = offset
  }
  return true
}

function sameStarts(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  return a.size === b.size && [...a].every(value => b.has(value))
}

/** Whether a paragraph is set as verse: it has line starts, or it is a speech of one verse line. */
export const isVerseSet = (text: string | undefined): boolean => !!text && (!!verseLineStarts(text) || oneLiners.has(text))

/** Word indexes at which a new verse line begins, or undefined for prose. */
export function verseLineStarts(text: string | undefined): ReadonlySet<number> | undefined {
  if (!text) return undefined
  const starts = lineated.get(text)
  return starts && starts.size > 0 ? starts : undefined
}

/**
 * Split the word range `[from, to)` of a paragraph into its verse lines.
 *
 * Returns null for prose, so every caller keeps its existing markup untouched
 * for every other book. A page boundary can fall inside a verse line; the
 * opening run then simply starts mid-line, which is what the printed page
 * does too.
 */
export function verseLineRanges(text: string | undefined, from: number, to: number): Array<[number, number]> | null {
  const starts = verseLineStarts(text)
  if (!starts || to <= from) return null
  const ranges: Array<[number, number]> = []
  let start = from
  for (let index = from + 1; index < to; index += 1) {
    if (starts.has(index)) {
      ranges.push([start, index])
      start = index
    }
  }
  ranges.push([start, to])
  return ranges
}

/** A longer piece may be wider than a narrow page in large text, so it keeps the browser's break. */
const MAX_DASH_TAIL = 14

/**
 * Where the last piece of a verse line's word begins when the word closes on a dash ("tale—"): a browser may end a
 * row before that dash and leave it alone on the next one, so the piece is drawn unbroken. Undefined for prose.
 */
export function verseDashTail(word: string, paragraph: string | undefined): number | undefined {
  const tail = /[^-\u2010\u2013\u2014]+[\u2013\u2014]+[^\p{L}\p{N}]*$/u.exec(word)
  return tail && tail[0].length <= MAX_DASH_TAIL && isVerseSet(paragraph) ? tail.index : undefined
}

/** Test seam: forget every registered lineation. */
export function resetVerseLines(): void {
  lineated.clear()
  speakers.clear()
  oneLiners.clear()
}

export async function loadVerseLines(bookId: string, version: string): Promise<VerseLineSidecar | null> {
  try {
    const response = await fetch(`/data/editions/${bookId}-lines.json?v=${encodeURIComponent(version)}`)
    if (!response.ok) return null
    const data = (await response.json()) as VerseLineSidecar
    return data && typeof data === 'object' && data.chapters ? data : null
  } catch {
    return null
  }
}

/** Speaker typography is independent of verse metadata. Only paragraphs from
 * a registry-confirmed Shakespeare book are registered here. Existing labels,
 * including joint speakers and italic abbreviations, remain source words. */
export function shakespeareSpeakerWords(text: string): number {
  // Verified labels missing their period in the shipped original editions.
  const unpunctuated = text.match(/^(VAUGHAN|RATCLIFFE|ALL PEOPLE|LORDS|CLEOMENES|BALTHASAR)(?=\s)/)
  if (unpunctuated) return unpunctuated[1].split(/\s+/).length
  const italic = text.match(/^_([^_]{1,100}\.)_(?:[.}])?(?=\s|$)/u)
  const plain = text.match(/^([^.[\]_:]{1,100}[.:])(?=\s|$)/u)
  const label = italic?.[1] ?? plain?.[1]
  if (!label) return 0
  const words = label.replace(/[.,:]/g, '').trim().split(/\s+/)
  if (/^(?:I|O|ENTER|RE-ENTER|EXIT|EXEUNT|SCENE|ACT|FLOURISH|ALARUM|MUSIC|SONG|DURING|SINGS|EPILOGUE)$/i.test(words[0])) return 0
  const connector = /^(?:and|of|the|&|&c|etc)$/
  const name = italic ? /^[\p{Lu}][\p{L}\p{N}’'-]*$/u : /^[\p{Lu}][\p{Lu}\p{N}’'-]*$/u
  if (!words.every(word => connector.test(word) || name.test(word))) return 0
  return (italic?.[0] ?? plain![0]).split(/\s+/).length
}

/** Labels that open a paragraph in prose, never a speaker: a proof's, a figure's, a numbered part's. */
const NOT_A_SPEAKER = /^(?:act|scene|curtain|end|finis|chapter|chap|part|book|section|letter|vol|volume|no|enter|exit|exeunt|preface|contents|notes?|introduction|epilogue|prologue|dedication|appendix|index|proof|corollary|scholium|lemma|prop|proposition|definition|axiom|postulate|explanation|remark|obs|observ|fig|figure|schem|plate|example|answer|question|ans|q|a|ibid|id|cf|see|vide|viz|n\s*b|p\s*s|postscript|ps|song|tableau)$/i

/**
 * A play set the way Tinct's own plays are: its speeches open on their speaker
 * ("NORA. Hide the Christmas Tree…"). Twenty speeches or more, one paragraph in
 * ten at least, by three speakers or more who speak three times or more each.
 * Labels that open prose ("PROOF.", "_Fig._ 2.") and numerals ("VI.") are not speakers.
 */
export function isPlayText(paragraphs: Iterable<string>): boolean {
  let all = 0
  let speeches = 0
  const speakers = new Map<string, number>()
  for (const text of paragraphs) {
    all += 1
    const count = shakespeareSpeakerWords(text)
    const words = text.split(/\s+/).filter(Boolean)
    if (!count || words.length <= count) continue
    const label = words.slice(0, count).join(' ').replace(/[_.,:]/g, '').trim()
    if (!label || NOT_A_SPEAKER.test(label) || /^[IVXLCDM]+$/.test(label)) continue
    speeches += 1
    speakers.set(label, (speakers.get(label) ?? 0) + 1)
  }
  return speeches >= 20 && speeches / Math.max(1, all) >= 0.1 && [...speakers.values()].filter(count => count >= 3).length >= 3
}

/** Books found to be plays as a whole (every chapter of them sets speakers, a short scene included). */
const playBooks = new Set<string>()
const playScan = new WeakMap<object, boolean>()
export function isPlayBook(bookId: string): boolean { return playBooks.has(bookId) }
/** Scan an edition once: when it reads as a play, its book sets every chapter's speakers (Faust, a play added by a reader). */
export function notePlayBook(bookId: string, edition: { chapters: ReadonlyArray<{ paragraphs: string[] }> }): boolean {
  let play = playScan.get(edition)
  if (play === undefined) { play = isPlayText(edition.chapters.flatMap(chapter => chapter.paragraphs)); playScan.set(edition, play) }
  if (play) playBooks.add(bookId)
  return play
}

export function registerShakespeareSpeakers(paragraphs: string[]): void {
  for (const text of paragraphs) {
    const words = [...text.matchAll(/\S+/g)]
    const labels: Array<[number, number]> = []
    for (let index = 0; index < words.length; index += 1) {
      const start = words[index].index!
      if (index && !/[.!?;:\]_]$/.test(text.slice(0, start).trimEnd())) continue
      if (!/^[_\p{Lu}]/u.test(words[index][0])) continue
      const count = shakespeareSpeakerWords(text.slice(start))
      if (!count) continue
      labels.push([index, index + count])
      index += count - 1
    }
    if (labels.length) speakers.set(text, labels)
  }
}

function speakerRanges(text: string | undefined): Array<[number, number]> {
  if (!text) return []
  const registered = speakers.get(text)
  if (registered) return registered
  const count = isVerseSet(text) ? shakespeareSpeakerWords(text) : 0
  return count ? [[0, count]] : []
}

/** A page break inside or immediately after a speaker's label strands the
 * name without its speech. Labels may have several words or occur mid-paragraph. */
export function speakerAtBreak(text: string | undefined, at: number): number | undefined {
  return speakerRanges(text).find(([start, end]) => start < at && at <= end)?.[0]
}

export function verseSpeakerWords(text: string | undefined): number {
  return speakerRanges(text).find(([from]) => from === 0)?.[1] ?? 0
}

export function verseSpeakerEnd(text: string | undefined, at: number): number {
  return speakerRanges(text).find(([from, to]) => at >= from && at < to)?.[1] ?? 0
}

export function isInternalVerseBreak(text: string | undefined, at: number): boolean {
  return !!verseLineStarts(text)?.has(at) && !speakerRanges(text).some(([from]) => from === at)
}

/** Speaker boundaries are presentation runs, not invented verse breaks. */
export function presentationLineRanges(text: string | undefined, from: number, to: number): Array<[number, number]> | null {
  if (to <= from) return null
  const verse = verseLineRanges(text, from, to)
  const labels = speakerRanges(text)
  if (!verse && !labels.length) return null
  const boundaries = new Set([from, to])
  for (const [start] of verse ?? []) boundaries.add(start)
  for (const [start] of labels) if (start > from && start < to) boundaries.add(start)
  const sorted = [...boundaries].sort((a, b) => a - b)
  return sorted.slice(0, -1).map((start, index) => [start, sorted[index + 1]])
}
