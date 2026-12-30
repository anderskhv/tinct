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
  'nr.title.theAuthor': { en: 'The author', da: 'Forfatteren' },
  'nr.title.introduction': { en: 'Introduction', da: 'Indledning' },
  'nr.title.structure': { en: 'Structure', da: 'Opbygning' },
  'nr.title.peopleIdeas': { en: 'People & ideas', da: 'Personer og idéer' },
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
  // An own book read on another device after this one's place (lab/phoneOwnStart.ts, 30 Dec 2026): offered, never followed.
  'nr.place.ownElsewhere': { en: 'Newer on another device', da: 'Nyere på en anden enhed' },
  'nr.place.continueOwn': { en: 'Continue your book', da: 'Fortsæt din bog' },
  'nr.place.lastPosition': { en: 'Continue from last position', da: 'Fortsæt fra seneste sted' },
  'nr.place.backToReading': { en: 'Back to reading', da: 'Tilbage til læsningen' },
  'nr.place.welcomeBack': { en: 'Welcome back', da: 'Velkommen tilbage' },
  'nr.place.whereYouLeft': { en: 'You’re where you left off on this device', da: 'Du er, hvor du slap, på denne enhed' },
  'nr.place.createAccount': { en: 'Create a free account', da: 'Opret en gratis konto' },
  // The End (DESIGN-RULES.md 15.10; build/DATA.md § 5; F301–F303).
  'nr.end.recap': { en: 'Revisit my reading', da: 'Gense min læsning' },
  'nr.end.recapTitle': { en: 'Your reading', da: 'Din læsning' },
  'nr.end.questionCount': { en: '{n} questions', da: '{n} spørgsmål' },
  'nr.end.oneQuestion': { en: '1 question', da: '1 spørgsmål' },
  'nr.end.cardCount': { en: '{n} saved cards', da: '{n} gemte kort' },
  'nr.end.oneCard': { en: '1 saved card', da: '1 gemt kort' },
  'nr.end.question': { en: 'You asked', da: 'Du spurgte' },
  'nr.end.annotation': { en: 'Your note', da: 'Din note' },
  'nr.end.passage': { en: 'You marked', da: 'Du markerede' },
  'nr.end.cardPassage': { en: 'You explored', da: 'Du undersøgte' },
  'nr.end.notebook': { en: 'Open my notebook', da: 'Åbn min notesbog' },
  'nr.end.oneMark': { en: 'highlight', da: 'markering' },
  'nr.end.oneNote': { en: 'note', da: 'note' },
  'nr.end.closeBook': { en: 'Close book', da: 'Luk bogen' },
  'nr.end.closeScroll': { en: 'Close scroll', da: 'Rul sammen' },
  'nr.end.review': { en: 'Revisit my notes and highlights', da: 'Gense mine noter og markeringer' },
  'nr.end.noteFinal': { en: 'Write a final note', da: 'Skriv en sidste note' },
  'nr.end.next': { en: 'What should I read next?', da: 'Hvad skal jeg læse nu?' },
  'nr.end.read': { en: 'Read', da: 'Læs' },
  'nr.end.back': { en: 'Back to library', da: 'Tilbage til biblioteket' },
  'nr.end.reading': { en: 'reading', da: 'læsning' },
  'nr.end.days': { en: 'days of reading', da: 'læsedage' },
  'nr.end.marked': { en: 'highlights', da: 'markeringer' },
  'nr.end.noted': { en: 'notes', da: 'noter' },
  'nr.end.asked': { en: 'questions', da: 'spørgsmål' },
  'nr.end.oneAsked': { en: 'question', da: 'spørgsmål' },
  'nr.end.savedCards': { en: 'saved cards', da: 'gemte kort' },
  'nr.end.oneSavedCard': { en: 'saved card', da: 'gemt kort' },
  'nr.end.return': { en: 'Return to the last page', da: 'Tilbage til sidste side' },
  'nr.end.reload': { en: 'Reload and try again', da: 'Genindlæs og prøv igen' },
  'nr.end.closeFailed': { en: 'The cover could not be loaded.', da: 'Forsiden kunne ikke indlæses.' },
  'nr.end.toFinis': { en: 'Back to Finis', da: 'Tilbage til Finis' },
  'nr.end.failed': { en: 'This book could not be opened.', da: 'Bogen kunne ikke åbnes.' },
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
