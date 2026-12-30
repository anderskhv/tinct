/**
 * The language each library book was first written in (Anders, 26 Dec 2026: the version list says what language a
 * version is in, "Dante original is Italian, Kierkegaard original is Danish"). Only books not first written in English
 * are listed; any other curated book is an English original.
 */
import { getBook } from './bookRegistry'

const NAMES: Record<string, { en: string; da: string }> = {
  en: { en: 'English', da: 'Engelsk' }, da: { en: 'Danish', da: 'Dansk' }, it: { en: 'Italian', da: 'Italiensk' },
  de: { en: 'German', da: 'Tysk' }, fr: { en: 'French', da: 'Fransk' }, ru: { en: 'Russian', da: 'Russisk' },
  es: { en: 'Spanish', da: 'Spansk' }, sv: { en: 'Swedish', da: 'Svensk' }, la: { en: 'Latin', da: 'Latin' },
  grc: { en: 'Ancient Greek', da: 'Oldgræsk' }, ang: { en: 'Old English', da: 'Oldengelsk' },
  akk: { en: 'Akkadian', da: 'Akkadisk' }, lzh: { en: 'Classical Chinese', da: 'Klassisk kinesisk' },
}

const FIRST_WRITTEN_IN: Record<string, readonly string[]> = {
  grc: ['odyssey', 'iliad', 'the-republic', 'meditations', 'the-manual', 'apology', 'symposium', 'phaedo', 'crito', 'phaedrus', 'poetics',
    'the-histories', 'nicomachean-ethics', 'oedipus-rex', 'oedipus-at-colonus', 'antigone', 'peloponnesian-war', 'aristotle-politics', 'oresteia', 'bacchae', 'medea'],
  la: ['the-aeneid', 'imitation-of-christ', 'descartes-meditations', 'confessions', 'magna-carta'],
  it: ['divine-comedy', 'the-prince', 'pinocchio'],
  ru: ['war-and-peace', 'crime-and-punishment', 'brothers-karamazov', 'notes-from-underground', 'anna-karenina', 'ivan-ilyich', 'master-and-margarita', 'dead-souls'],
  de: ['beyond-good-and-evil', 'kant-groundwork', 'genealogy-of-morals', 'communist-manifesto', 'werther', 'faust-part-1', 'grimms-fairy-tales'],
  fr: ['candide', 'democracy-in-america', 'social-contract', 'around-the-world-80-days', 'discourse-on-inequality', 'essays-montaigne'],
  da: ['niels-lyhne', 'fear-and-trembling'],
  es: ['don-quixote'], sv: ['jerusalem'], ang: ['beowulf'], akk: ['gilgamesh'], lzh: ['the-art-of-war'],
}
const BY_BOOK = new Map(Object.entries(FIRST_WRITTEN_IN).flatMap(([language, books]) => books.map(book => [book, language] as const)))
/** No one language to name: the Bible (its list says so once), and Lang's Arabian Nights, retold from a French translation of Arabic tales. */
const NOT_ONE = new Set(['bible', 'arabian-nights'])

/** The language's code, or null where it is not known or not one. */
export function originalLanguage(bookId: string): string | null {
  if (NOT_ONE.has(bookId)) return null
  return BY_BOOK.get(bookId) ?? (getBook(bookId) ? 'en' : null)
}

/** A version's name above its language: without the language its label carries, and a translation is not called an original. */
export function editionNameAboveLanguage(name: string, lang: string): string {
  return name === 'Original · English' ? (lang === 'da' ? 'Oversættelse' : 'Translation') : name.replace(/ · Dansk$/, '')
}

/**
 * What stands under a version's name: "Italian, the original"; a translator's version "English, from Italian"; Tinct's
 * own its language only, and nothing when its name already says it ("Modern English").
 */
export function editionLanguageLine(bookId: string, edition: { key: string; style?: string; language?: string }, reader: string): string | null {
  const lang = reader === 'da' ? 'da' : 'en'
  const code = edition.language || edition.key.split('-').pop() || ''
  const name = NAMES[code]?.[lang]
  if (!name || edition.key === 'modern-en') return null
  if (edition.style === 'modern' || edition.key.startsWith('modern')) return name
  const first = originalLanguage(bookId)
  if (!first) return name
  if (first === code) return lang === 'da' ? `${name}, originalen` : `${name}, the original`
  const from = NAMES[first][lang]
  return lang === 'da' ? `${name}, fra ${from.toLowerCase()}` : `${name}, from ${from}`
}
