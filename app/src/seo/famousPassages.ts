/**
 * The most-searched famous passages, by the public page they are on (Anders, 2 Dec 2026): a search for "to be or not
 * to be" should find Hamlet, Act 3, Scene 1. A chapter or scene page whose chapter is listed names its passage in its
 * <title> (where it fits MAX_TITLE_CHARS), in its meta description (where it fits 155 characters) and in one short line
 * under the author ("Includes: “To be, or not to be”"). A passage in a book's first chapter is on the book page, which
 * keeps its own title and names the passage in the line and, where it fits, the description.
 *
 * `chapter` is the chapter's number in the editions (its page address: /read/{book}/chapter-N, or the play's scene).
 * `quote` is words of the passage exactly as the book's original edition (original-en) has them; famousPassages.test.ts
 * checks each against that chapter's text, and that the chapter has a public page. A quoted `name` is the edition's own
 * words; a name that is not a quote ("the Allegory of the Cave") names the passage the quote is from.
 *
 * Only books with public pages: the five plays with scene pages and the books with chapter pages. Checked and left
 * out (no public page, or not in our edition's words): As You Like It ("All the world's a stage": no scene pages),
 * "The lady doth protest too much" (the edition reads "The lady protests too much"), Art of War ("know the enemy and
 * know yourself": not in Calthrop's wording), Nicomachean Ethics ("one swallow does not make a spring"),
 * Alice ("We're all mad here": no title with the book's long name fits).
 */

export interface FamousPassage {
  bookId: string
  /** The chapter's number in the editions. */
  chapter: number
  /** As the page shows it: a quotation in curly quotes, or the passage's name. */
  name: string
  /** Words of the passage as original-en has them (compared with whitespace, quote marks and case folded). */
  quote: string
  /** A shorter quotation for the title, where the whole one does not fit (its words, from the start). */
  short?: string
}

const curly = (quote: string) => `“${quote.replace(/'/g, '’')}”`
const q = (bookId: string, chapter: number, quote: string, short?: string): FamousPassage => ({ bookId, chapter, name: curly(quote), quote, ...(short ? { short: curly(short) } : {}) })

export const FAMOUS_PASSAGES: readonly FamousPassage[] = [
  // Shakespeare's scene pages.
  q('hamlet', 2, 'Frailty, thy name is woman'),
  q('hamlet', 3, 'To thine own self be true'),
  q('hamlet', 4, 'Something is rotten in the state of Denmark', 'Something is rotten'),
  q('hamlet', 5, 'There are more things in heaven and earth'),
  q('hamlet', 7, 'What a piece of work is man'),
  q('hamlet', 8, 'To be, or not to be'),
  q('hamlet', 19, 'Alas, poor Yorick'),
  q('macbeth', 1, 'Fair is foul, and foul is fair'),
  q('macbeth', 8, 'Is this a dagger which I see before me'),
  q('macbeth', 18, 'Double, double, toil and trouble'),
  q('macbeth', 21, 'Out, damned spot'),
  q('macbeth', 25, 'Tomorrow, and tomorrow, and tomorrow'),
  q('julius-caesar', 2, 'Beware the ides of March'),
  q('julius-caesar', 8, 'Et tu, Brute?'),
  q('julius-caesar', 9, 'Friends, Romans, countrymen'),
  q('romeo-and-juliet', 8, 'Wherefore art thou Romeo?'),
  q('romeo-and-juliet', 13, "A plague o' both your houses"),
  q('othello', 9, "The green-ey'd monster"),
  // Chapter pages.
  q('moby-dick', 1, 'Call me Ishmael'),
  q('pride-and-prejudice', 1, 'It is a truth universally acknowledged'),
  q('pride-and-prejudice', 34, 'In vain have I struggled'),
  q('jane-eyre', 23, 'I am no bird'),
  q('jane-eyre', 38, 'Reader, I married him'),
  q('anna-karenina', 1, 'Happy families are all alike'),
  { bookId: 'brothers-karamazov', chapter: 36, name: 'the Grand Inquisitor', quote: 'The Grand Inquisitor' },
  q('wuthering-heights', 9, 'I am Heathcliff'),
  q('heart-of-darkness', 3, 'The horror! The horror!'),
  q('the-prince', 18, 'Safer to be feared than loved'),
  { bookId: 'the-republic', chapter: 7, name: 'the Allegory of the Cave', quote: 'Behold! human beings living in a underground den' },
  q('divine-comedy', 3, 'All hope abandon, ye who enter in!', 'All hope abandon'),
  q('federalist-papers', 51, 'If men were angels'),
  q('leviathan', 14, 'Nasty, brutish, and short'),
  q('apology', 2, 'The unexamined life is not worth living'),
  q('descartes-meditations', 5, 'I am, I exist'),
]

const byPage = new Map(FAMOUS_PASSAGES.map(passage => [`${passage.bookId}/${passage.chapter}`, passage]))

/** The famous passage on a book's chapter, or null. */
export function famousPassage(bookId: string, chapter: number): FamousPassage | null {
  return byPage.get(`${bookId}/${chapter}`) ?? null
}

/**
 * The passage a page names: a chapter or scene page's own, or the book page's (its first chapter's). The first
 * chapter's own page points search engines at the book page, so it names none.
 */
export function pagePassage(bookId: string, chapter: number, firstChapter: number, bookPage: boolean): FamousPassage | null {
  return chapter === firstChapter && !bookPage ? null : famousPassage(bookId, chapter)
}

/** The names a title may use, whole first: "The Allegory of the Cave" (capitalised); quotations are unchanged. */
export const passageTitleNames = (passage: FamousPassage) => [passage.name, ...(passage.short ? [passage.short] : [])]
  .map(name => name.charAt(0).toUpperCase() + name.slice(1))

/** The line under the author: "Includes: “To be, or not to be”". */
export const passageLine = (passage: FamousPassage) => `Includes: ${passage.name}`

/** Folds what an edition and a quotation may differ in: whitespace, quote marks, emphasis marks and case. */
export function foldPassageText(text: string): string {
  return text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/_/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
}
