/**
 * A letter's address and date (STATES.md F345 changes 1 and 2): in a chapter titled "Letter …", the leading paragraphs
 * shorter than 60 characters that end in a full stop are its address and date lines, at most two (designer default).
 * They are set first, in italic, flush left; the engraved initial opens the letter's body, the paragraph after them.
 */
const MAX_LINES = 2
const MAX_CHARS = 60

/** Markup the edition keeps around emphasis ("_To Mrs. Saville, England._"). */
function plain(paragraph: string): string {
  return paragraph.replace(/[_*]/g, '').trim()
}

export function letterAddressLines(title: string | undefined, paragraphs: readonly string[] | null | undefined): number {
  if (!title || !/^\s*letter\b/i.test(title) || !paragraphs?.length) return 0
  let lines = 0
  while (lines < MAX_LINES && lines < paragraphs.length - 1) {
    const text = plain(paragraphs[lines])
    if (!text || text.length >= MAX_CHARS || !/\.$/.test(text)) break
    lines += 1
  }
  return lines
}
