/**
 * The first line of a biblical chapter, the title of its row in the Bible's contents (STATES.md F117–F127 "Data":
 * "the first line of the chapter's first verse (Psalms: after the superscription), cut to fit"). Pure: used by
 * `scripts/build-bible-first-lines.mjs`, which writes one small table per translation so the contents never waits for
 * the whole text, and by the unit tests.
 */

/** Verse numbers as the editions print them: superscript figures. */
const MARK = /[⁰¹²³⁴⁵⁶⁷⁸⁹]+\s*/
const LEADING_MARK = new RegExp('^\\s*' + MARK.source)
const NEXT_MARK = new RegExp('\\s' + MARK.source.replace('\\s*', ''))

/** A psalm's superscription, which stands before its first line ("A Psalm of David.", "For the choirmaster. …"). */
const SUPERSCRIPTION = /^(?:For the (?:choirmaster|director|leader)|To the (?:choirmaster|chief Musician)|A (?:Psalm|psalm|Song|song|Prayer|prayer|Maskil|Miktam|Michtam|Shiggaion)|An? (?:Psalm|psalm|Song|song)|Of (?:David|Asaph|Solomon|Moses|the sons of Korah|Heman|Ethan)|A Psalm)\b/

/** The first line of the chapter's first verse; null when the chapter has no text. */
export function bibleFirstLine(paragraphs: readonly string[], psalm: boolean): string | null {
  // Lines before the first verse number are a heading the edition set apart (WEB Catholic's superscriptions).
  let at = paragraphs.findIndex(paragraph => MARK.test(paragraph))
  if (at < 0) at = 0
  const verseText = (index: number): string => {
    const paragraph = (paragraphs[index] ?? '').replace(LEADING_MARK, '')
    const next = paragraph.search(NEXT_MARK)
    return (next >= 0 ? paragraph.slice(0, next) : paragraph).replace(/^<<[^>]*>>\s*/, '').trim()
  }
  let line = verseText(at)
  // A psalm's superscription is a line of its own in verse 1: the title is the line after it.
  if (psalm && SUPERSCRIPTION.test(line) && /[.!:]["”’]?$/.test(line) && paragraphs[at + 1] && !LEADING_MARK.test(paragraphs[at + 1])) line = verseText(at + 1)
  else if (psalm && SUPERSCRIPTION.test(line)) {
    // A superscription run into the verse (one paragraph per verse): the title starts after its last full stop.
    const end = line.search(/[.!]\s+(?=[A-Z‘“"])/)
    if (end >= 0) line = line.slice(end + 1).trim()
  }
  if (!line) return null
  // Cut at the first clause or sentence end: ";" and ":" go, ".", "!" and "?" stay; a trailing comma goes.
  const cut = line.search(/[;:](?=\s|$)|[.!?](?=\s|$)/)
  if (cut >= 0) line = /[;:]/.test(line[cut]) ? line.slice(0, cut) : line.slice(0, cut + 1)
  line = line.replace(/[,;:—–-]+$/, '').trim()
  // A row shows about fifty characters before its "…": the table keeps a word-whole start of a long line.
  if (line.length > MAX_CHARS) line = line.slice(0, line.lastIndexOf(' ', MAX_CHARS)).replace(/[,;:—–-]+$/, '').trim() + '…'
  return line || null
}

const MAX_CHARS = 72
