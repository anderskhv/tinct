import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S6 (title page, opening, returning, the end): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S6
 * edits this file, so slices built side by side never touch the same lines.
 *
 * Stored in sentence case; the screen's small capitals, spaced capitals and lower case are CSS (TESTS.md § 5).
 * A quiet line is a statement and an action: the action is its own row, so the link is one element (rule 12.2).
 * Rows S6 reuses from production instead of adding: top.backToLibrary (the quiet ←), start.wholeBook, card.primer,
 * card.summary (the whole-book line), foot.bookPercent ("100% of book").
 */
export const NR_COPY_S6 = {
  // The title page (DESIGN-RULES.md 15.3–15.5; F002, F004–F016).
  'nr.title.difficulty': { en: 'Difficulty', da: 'Sværhedsgrad' },
  'nr.title.difficultyAria': { en: 'Difficulty: {n} of 5', da: 'Sværhedsgrad: {n} af 5' },
  'nr.title.theAuthor': { en: 'The author', da: 'Forfatteren' },
  'nr.title.introduction': { en: 'Introduction', da: 'Indledning' },
  'nr.title.structure': { en: 'Structure', da: 'Opbygning' },
  'nr.title.peopleIdeas': { en: 'People & ideas', da: 'Personer og idéer' },
  'nr.title.cover': { en: 'The cover of {title}', da: 'Omslaget til {title}' },
  'nr.title.portrait': { en: 'Portrait of {name}', da: 'Portræt af {name}' },
  // Quiet lines on the title page (NEW-BEHAVIOUR.md N-50; F014–F016, F271).
  'nr.title.accountLine': { en: 'An account keeps your place on every device', da: 'En konto husker dit sted på alle dine enheder' },
  'nr.title.createOne': { en: 'Create one', da: 'Opret en' },
  'nr.title.offline': { en: 'Offline · this book opens when you’re connected', da: 'Offline · bogen åbner, når du er på nettet' },
  'nr.title.downloadedBooks': { en: 'Your downloaded books', da: 'Dine hentede bøger' },
  // Returning and the way back (DESIGN-RULES.md 15.7, 15.8; INTERACTION.md R-146–R-154; F037–F053).
  'nr.place.finding': { en: 'Finding your place…', da: 'Finder dit sted…' },
  'nr.place.moved': { en: 'Moved to your latest place', da: 'Flyttet til dit seneste sted' },
  'nr.place.continueFrom': { en: 'Continue from {place}', da: 'Fortsæt fra {place}' },
  'nr.place.chapter': { en: 'chapter {n}', da: 'kapitel {n}' },
  'nr.place.further': { en: 'Further on this device', da: 'Længere fremme på denne enhed' },
  'nr.place.lastPosition': { en: 'Continue from last position', da: 'Fortsæt fra seneste sted' },
  'nr.place.backToReading': { en: 'Back to reading', da: 'Tilbage til læsningen' },
  'nr.place.welcomeBack': { en: 'Welcome back', da: 'Velkommen tilbage' },
  'nr.place.whereYouLeft': { en: 'You’re where you left off on this device', da: 'Du er, hvor du slap, på denne enhed' },
  'nr.place.createAccount': { en: 'Create a free account', da: 'Opret en gratis konto' },
  // The End (DESIGN-RULES.md 15.10; build/DATA.md § 5; F301–F303).
  'nr.end.theEnd': { en: 'The end', da: 'Slut' },
  'nr.end.begun': { en: 'Begun {date}', da: 'Begyndt {date}' },
  'nr.end.finished': { en: 'Finished {date}', da: 'Færdig {date}' },
  'nr.end.readOn': { en: 'Read on {date}', da: 'Læst {date}' },
  'nr.end.chapters': { en: '{n} chapters', da: '{n} kapitler' },
  'nr.end.chapter': { en: '1 chapter', da: '1 kapitel' },
  'nr.end.highlights': { en: '{n} highlights', da: '{n} fremhævninger' },
  'nr.end.highlight': { en: '1 highlight', da: '1 fremhævning' },
  'nr.end.notes': { en: '{n} notes', da: '{n} noter' },
  'nr.end.note': { en: '1 note', da: '1 note' },
  'nr.end.hours': { en: '{n} hours listened', da: '{n} timers lytning' },
  'nr.end.hour': { en: '1 hour listened', da: '1 times lytning' },
  'nr.end.summary': { en: 'Summary of the book', da: 'Resumé af bogen' },
  'nr.end.share': { en: 'Share: finished {title}', da: 'Del: har læst {title}' },
  'nr.end.backToLibrary': { en: 'Back to the library', da: 'Tilbage til biblioteket' },
} as const satisfies Record<string, ReaderCopyRow>
