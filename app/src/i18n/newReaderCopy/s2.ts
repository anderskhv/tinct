import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S2 (panels): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S2
 * edits this file, so slices built side by side never touch the same lines.
 *
 * Stored in sentence case as the screen shows them where it can; capitals and small caps are CSS (TESTS.md § 5).
 * Rows S2 reuses from production instead of adding: menu.*, sheet.*, top.*, foot.chapterPercent.
 */
export const NR_COPY_S2 = {
  // Contents: the two tabs and the icons of its top row (DESIGN-RULES.md 10.2; F111).
  'nr.contents.tabContents': { en: 'Contents', da: 'Indhold' },
  'nr.contents.tabNotes': { en: 'Notes & highlights', da: 'Noter og fremhævninger' },
  'nr.contents.search': { en: 'Search', da: 'Søg' },
  'nr.contents.close': { en: 'Close', da: 'Luk' },
  'nr.contents.titlePage': { en: 'Title page', da: 'Titelblad' },
  'nr.contents.introduction': { en: 'Introduction', da: 'Indledning' },
  // Search (DESIGN-RULES.md 10.3; NEW-BEHAVIOUR.md N-16; F128–F131, F313, F314).
  'nr.search.scopeAll': { en: 'All', da: 'Alle' },
  'nr.search.scopeBook': { en: 'Book', da: 'Bog' },
  'nr.search.scopeChats': { en: 'Chats', da: 'Samtaler' },
  'nr.search.titles': { en: 'Chapter titles', da: 'Kapiteltitler' },
  'nr.search.text': { en: 'In the text', da: 'I teksten' },
  'nr.search.moreChapters': { en: '{n} more chapters', da: '{n} kapitler mere' },
  'nr.search.passages': { en: '{n} passages', da: '{n} steder' },
  'nr.search.chats': { en: 'In chats and notes', da: 'I samtaler og noter' },
  'nr.search.showMore': { en: 'show more · {n} remaining', da: 'vis flere · {n} tilbage' },
  'nr.search.noMatchesFor': { en: 'No matches for “{query}”.', da: 'Ingen resultater for “{query}”.' },
  'nr.search.suggest': { en: 'search for {word}', da: 'søg efter {word}' },
  'nr.search.retry': { en: 'Retry', da: 'Prøv igen' },
  // Notes & highlights (N-18; F311, F312).
  'nr.notes.filterAi': { en: 'AI', da: 'AI' },
  'nr.notes.filterHighlights': { en: 'Highlights', da: 'Fremhævninger' },
  'nr.notes.filterNotes': { en: 'Notes', da: 'Noter' },
  'nr.notes.filterAll': { en: 'All', da: 'Alle' },
  'nr.notes.copyAll': { en: 'Copy all', da: 'Kopiér alt' },
  'nr.notes.download': { en: 'Download', da: 'Hent' },
  'nr.notes.readwise': { en: 'Readwise CSV', da: 'Fil til Readwise' },
  'nr.notes.emptyAll': { en: 'Nothing saved in this book yet.', da: 'Intet gemt i denne bog endnu.' },
  'nr.notes.emptyHighlights': { en: 'No highlights saved for this edition.', da: 'Ingen fremhævninger gemt i denne udgave.' },
  'nr.notes.emptyNotes': { en: 'No notes saved for this edition.', da: 'Ingen noter gemt i denne udgave.' },
  'nr.notes.emptyAi': { en: 'No saved conversations.', da: 'Ingen gemte samtaler.' },
  'nr.notes.emptyHint': { en: 'select a passage to highlight it, or click the margin to write a note', da: 'markér et tekststykke for at fremhæve det, eller klik i margenen for at skrive en note' },
  'nr.notes.showMore': { en: 'show more · {n} remaining', da: 'vis flere · {n} tilbage' },
  'nr.notes.page': { en: 'p. {page}', da: 's. {page}' },
  // What each notes & highlights entry is, in sentence case (owner ruling 10 Dec 2026, option A); the contents row's
  // counts of the reader's marks (same ruling, revised: in place of the ochre dash).
  'nr.notes.type.note': { en: 'Note', da: 'Note' },
  'nr.notes.type.highlight': { en: 'Highlight', da: 'Fremhævning' },
  'nr.notes.type.summary': { en: 'Summary', da: 'Resumé' },
  'nr.notes.type.primer': { en: 'Primer', da: 'Introduktion' },
  'nr.notes.type.catchup': { en: 'Catch me up', da: 'Bring mig ajour' },
  'nr.notes.type.explain': { en: 'Explain', da: 'Forklar' },
  'nr.notes.type.simplify': { en: 'Simplify', da: 'Forenkl' },
  'nr.notes.type.define': { en: 'Define', da: 'Definér' },
  'nr.notes.type.evaluate': { en: 'Evaluate', da: 'Vurdér' },
  'nr.notes.type.counterpoint': { en: 'Counterpoint', da: 'Modargument' },
  'nr.notes.type.quiz': { en: 'Quiz', da: 'Quiz' },
  'nr.notes.type.ask': { en: 'Ask', da: 'Spørg' },
  'nr.notes.type.related': { en: 'Related', da: 'Relateret' },
  'nr.notes.type.chat': { en: 'Chat', da: 'Chat' },
  'nr.contents.highlightCount': { en: '{n} highlights', da: '{n} fremhævninger' },
  'nr.contents.noteCount': { en: '{n} notes', da: '{n} noter' },
  'nr.contents.highlightOne': { en: '1 highlight', da: '1 fremhævning' },
  'nr.contents.noteOne': { en: '1 note', da: '1 note' },
  'nr.notes.aiCount': { en: '{n} AI cards', da: '{n} AI-kort' },
  'nr.notes.aiOne': { en: '1 AI card', da: '1 AI-kort' },
  // Reading now (R-063; N-19; F141–F145).
  'nr.reading.label': { en: 'Reading now', da: 'Læser nu' },
  'nr.reading.yourPdf': { en: '(your PDF)', da: '(din PDF)' },
  'nr.reading.pdf': { en: 'PDF', da: 'PDF' },
  // The t menu (R-075; N-20; F155–F160).
  'nr.menu.followRequest': { en: '{n} follow request', da: '{n} venneanmodning' },
  // The AI use row: "62% ›", a button to Profile › AI credits (owner ruling 9 Dec 2026, owner round 1, item 9).
  'nr.menu.aiUsePercent': { en: '{percent}%', da: '{percent} %' },
  'nr.menu.aiUseOpen': { en: 'AI use: {percent}% used. Open AI credits in Profile', da: 'AI-forbrug: {percent} % brugt. Åbn AI-saldoen i Profil' },
  // Book settings and Main version (rules 9.7, 15.6, 15.6b; N-21; F161–F167).
  'nr.sheet.offline': { en: 'Available offline', da: 'Tilgængelig offline' },
  'nr.sheet.theme': { en: 'Theme', da: 'Tema' },
  'nr.sheet.remove': { en: 'Remove', da: 'Fjern' },
  'nr.edition.difficulty': { en: 'Difficulty', da: 'Sværhedsgrad' },
  'nr.edition.select': { en: 'Select your version', da: 'Vælg din udgave' },
  'nr.edition.bibleLanguages': { en: 'All in English, from Hebrew, Aramaic and Greek.', da: 'Alle på engelsk, fra hebraisk, aramæisk og græsk.' },
  'nr.panel.back': { en: 'Back', da: 'Tilbage' },
} as const satisfies Record<string, ReaderCopyRow>
