/**
 * Define's pressed occurrence (Anders, 18 Dec 2026, Colossians 3: "wrath" pressed in verse 8 was answered as verse 6's
 * "wrath of God"). The request carried only the word, so nothing said which use of it the reader meant. This builds
 * the sentence around the pressed word with that one use marked, `… anger, [[wrath]], malice …`, from the word's own
 * place on the page (its paragraph and word index, as the painted word carries them), never from a search of the text.
 */

/** The longest sentence sent; a longer one is cut to the words around the pressed one. The Worker caps it again. */
export const DEFINE_SENTENCE_CHARS = 400
/** A sentence shorter than this many words says too little: the words around it in the paragraph are sent instead. */
const SHORT_SENTENCE_WORDS = 5

const clean = (text: string) => text.replace(/\[\[|\]\]/g, '').replace(/\s+/g, ' ')

/**
 * The sentence holding word `wordIndex` (whitespace tokens, as the reader paints them) of `paragraph`, with `word`
 * marked inside that token. Undefined when the place does not hold the word: the request then goes without it.
 */
export function markedOccurrence(paragraph: string | undefined, wordIndex: number, word: string | undefined): string | undefined {
  const target = (word ?? '').trim()
  if (!paragraph || !target || /\s/.test(target) || !Number.isInteger(wordIndex) || wordIndex < 0) return undefined
  let token: RegExpExecArray | null = null
  const tokens = /\S+/g
  for (let index = 0; index <= wordIndex; index += 1) { token = tokens.exec(paragraph); if (!token) return undefined }
  const within = token![0].indexOf(target)
  if (within < 0) return undefined
  const start = token!.index + within
  const end = start + target.length
  // The sentence: from the end of the one before (a stop, any closing quotes, a space) to this one's own stop.
  let from = 0
  for (const stop of paragraph.slice(0, start).matchAll(/[.!?]["”’')\]]*\s+/g)) from = stop.index! + stop[0].length
  const stop = /[.!?]["”’')\]]*(?=\s|$)/.exec(paragraph.slice(end))
  let to = stop ? end + stop.index + stop[0].length : paragraph.length
  let lead = '', tail = ''
  const short = paragraph.slice(from, to).trim().split(/\s+/).length < SHORT_SENTENCE_WORDS
  if (short) { from = 0; to = paragraph.length }
  // Too long (or the paragraph around a short sentence): the words on each side of the pressed one, cut at a space.
  const room = Math.max(0, DEFINE_SENTENCE_CHARS - target.length - 6)
  if (to - from > DEFINE_SENTENCE_CHARS) {
    const half = Math.floor(room / 2)
    if (start - from > half) { from = start - half; from += paragraph.slice(from, start).search(/\s/) + 1; lead = '… ' }
    if (to - end > half) { const cut = paragraph.slice(end, end + half); const space = cut.lastIndexOf(' '); to = end + (space > 0 ? space : 0); tail = ' …' }
  }
  const marked = `${lead}${clean(paragraph.slice(from, start))}[[${target}]]${clean(paragraph.slice(end, to))}${tail}`.trim()
  return marked.replace(/_/g, '')
}
