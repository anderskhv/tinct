/** Underscore-emphasis parsing shared by the reader and the Worker (no React). */

/**
 * Project Gutenberg's `_..._` emphasis markup. An underscore counts as a
 * delimiter only at a token edge — `\b` immediately before/after `_` relies
 * on `_` itself being a `\w` character, so a transition from a letter/digit
 * lands *inside* a run (snake_case) and is excluded, and a lone/unmatched
 * underscore never matches at all. `[^_\n]+` keeps a run from swallowing a
 * later, unrelated pair.
 */
const UNDERSCORE_EMPHASIS_RE = /\b_([^_\n]+)_\b/g
/** The same over the line ends inside a paragraph (Ulysses keeps its source's lines); only where every mark has its partner. */
const ACROSS_LINES_RE = /\b_(?=\S)([^_]*[^_\s])_\b/g

/**
 * Strip matched underscore-emphasis delimiters from `text`, returning the
 * cleaned text plus the character ranges (offsets into the CLEANED text)
 * that were emphasized.
 *
 * Only the two delimiter characters of each matched pair are ever removed —
 * nothing else about the string changes — so whitespace-delimited token
 * boundaries are identical to the raw text's, and tokenizing the result
 * yields the same word count and order as tokenizing `text` directly. This
 * is what keeps audio word-highlight sidecars (which index words by
 * position) valid after the fix.
 */
export function stripUnderscoreEmphasis(text: string, { acrossLines = false } = {}): { text: string; ranges: Array<[number, number]> } {
  if (!text.includes('_')) return { text, ranges: [] }
  // Only for the page: recordings are found by the words sent to be spoken, which stay as they were.
  const marks = acrossLines && text.includes('\n') && (text.match(/_/g)!.length % 2 === 0) ? ACROSS_LINES_RE : UNDERSCORE_EMPHASIS_RE
  const ranges: Array<[number, number]> = []
  let result = ''
  let lastIndex = 0
  marks.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = marks.exec(text))) {
    const content = match[1]
    result += text.slice(lastIndex, match.index)
    const start = result.length
    result += content
    ranges.push([start, result.length])
    lastIndex = match.index + match[0].length
  }
  if (ranges.length === 0) return { text, ranges }
  result += text.slice(lastIndex)
  return { text: result, ranges }
}
