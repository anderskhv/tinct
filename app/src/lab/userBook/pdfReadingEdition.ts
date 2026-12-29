import { withRaisedNoteNumbers } from './noteNumbers'
import type { UserBookEdition } from './userEdition'

/**
 * Present a signed verse quotation separately from the article's affiliation.
 * Derived on open for earlier conversions too. The stored edition and its chapter,
 * paragraph, page and word indexes stay untouched.
 */
export function pdfReadingEdition(edition: UserBookEdition): UserBookEdition {
  return withNoteNumbers(withOpeningVerse(withAffiliation(edition)))
}

/** The author's post under the name ("President, Example College"), which converters before 9 left as the first
 * sentence of the text: a post and where it is held, or a place of work, between the name and an opening quotation. */
const AFFILIATION = /^\p{Lu}[^.!?;:“”"]*, (?:the )?\p{Lu}[^.!?;:“”"]*[\p{L})]$|\b(?:University|College|Institute|Academy|Department|Laboratory|Faculty|Foundation)\b/u
function withAffiliation(edition: UserBookEdition): UserBookEdition {
  const opening = edition.chapters[0]
  const first = opening?.paragraphs[0]
  if (edition.source !== 'pdf' || edition.converter >= 9 || !edition.author || !first || !opening.kinds || opening.kinds[0] || opening.kinds[1] !== 'line'
    || !AFFILIATION.test(first) || /[.!?;:,]$/.test(first) || first.split(/\s+/).length > 10) return edition
  return { ...edition, chapters: [{ ...opening, kinds: ['byline', ...opening.kinds.slice(1)] }, ...edition.chapters.slice(1)] }
}

const RAISED = /[⁰¹²³⁴⁵⁶⁷⁸⁹]/

/** Footnote numbers raised, in every conversion so far (from converter 11 on only when the page gave none) and in the text read from page images, which has them as plain figures ("power.16"): the chapter's own notes, where they are listed, keep theirs. */
function withNoteNumbers(edition: UserBookEdition): UserBookEdition {
  if (edition.source !== 'pdf' && edition.source !== 'ocr') return edition
  if (edition.source === 'pdf' && (edition.converter ?? 0) >= 11 && edition.chapters.some(chapter => chapter.paragraphs.some(text => RAISED.test(text)))) return edition
  let changed = false
  const chapters = edition.chapters.map(chapter => {
    const paragraphs = withRaisedNoteNumbers(chapter.paragraphs)
    if (paragraphs === chapter.paragraphs) return chapter
    changed = true
    return { ...chapter, paragraphs }
  })
  return changed ? { ...edition, chapters } : edition
}

function withOpeningVerse(edition: UserBookEdition): UserBookEdition {
  const opening = edition.chapters[0]
  if (edition.source !== 'pdf' || !opening) return edition
  const { paragraphs, kinds } = opening
  // Some converters leave an opening couplet as prose. Require a single
  // quotation across both short lines, followed by a signed author AND work.
  // Consecutive lines of dialogue, a speech tag or a bare name are not a credit.
  if (paragraphs.length >= 3 && !kinds?.slice(0, 3).some(Boolean) &&
      /^[“"][^“”"\n]{1,100}$/u.test(paragraphs[0]) &&
      /^[^“”"\n]{1,100}[”"]$/u.test(paragraphs[1]) &&
      /^—\s*\p{Lu}[\p{L}’'.-]+(?: +\p{Lu}[\p{L}’'.-]+){1,4}, +\p{Lu}[^,;.!?\n]{1,70}$/u.test(paragraphs[2])) {
    const lines: NonNullable<typeof kinds> = kinds?.slice() ?? paragraphs.map(() => null)
    lines[0] = lines[1] = 'line'
    lines[2] = 'byline'
    return { ...edition, chapters: [{ ...opening, kinds: lines }, ...edition.chapters.slice(1)] }
  }
  if (!kinds) return edition
  const signature = paragraphs.findIndex((text, i) =>
    kinds[i] === 'line' && kinds[i - 1] === 'line' && kinds[i - 2] === 'line' && kinds[i + 1] !== 'line' &&
    /^[—–]\s*\p{Lu}/u.test(text) && /[,“”"]/.test(text))
  if (signature < 0) return edition

  const formatted = { ...opening, kinds: kinds.slice() }
  formatted.kinds[signature] = 'byline'
  // Verified against the scan. Correct only this signed passage and retain
  // its original number of words, including when opening an older conversion.
  if (/Tennyson.+Locksley Hall/.test(paragraphs[signature])) {
    formatted.paragraphs = paragraphs.map((text, i) => i < signature && kinds[i] === 'line'
      ? text.replace('there rain‘ a ghastly dew', 'there rain’d a ghastly dew')
        .replace('Till the war-drum throbbd no longer', 'Till the war-drum throbb’d no longer')
      : text)
  }
  return { ...edition, chapters: [formatted, ...edition.chapters.slice(1)] }
}
