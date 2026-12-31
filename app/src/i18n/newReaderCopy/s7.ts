import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S7 (Bible, Compare, editions, free mode, PDFs, tablet, edge cases): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S7
 * edits this file, so slices built side by side never touch the same lines.
 *
 * Stored in sentence case or lower case as the screen shows them; small caps and capitals are CSS (TESTS.md § 5).
 * Book data stays data: biblical book names, translation names and edition labels come from the registry
 * (QUESTIONS.md Q-S7-02). Rows S7 reuses from production instead of adding: edition.original, edition.modern,
 * edition.both, quiz.*, end.quiz, card.summary, card.primer, card.tryAgain, sheet.compareNoParagraphs.
 */
export const NR_COPY_S7 = {
  // A part's title page (NEW-BEHAVIOUR.md N-60; F342).
  'nr.part.length': { en: '{n} chapters', da: '{n} kapitler' },
  // The edition panel (DESIGN-RULES.md 15.9; NEW-BEHAVIOUR.md N-55, N-56; F295–F297).
  // The owner's rulings of 9 Dec 2026 (owner round 1, items 10 and 11): the edition picker and Compare's picker.
  'nr.edition.modernTitle': { en: 'Modern English', da: 'Moderne engelsk' },
  'nr.edition.sideBySide': { en: 'Read both side by side', da: 'Læs begge side om side' },
  // Three or more editions (the Bible): "both" would be wrong; the chooser that follows picks the second (Anders, 16 Dec 2026).
  'nr.edition.sideBySideTwo': { en: 'Read two side by side', da: 'Læs to side om side' },
  // The owner's ruling of 10 Dec 2026 (compare flow, item 3): in Compare the same line leaves it for the left page alone.
  'nr.edition.readOne': { en: 'Read one edition', da: 'Læs én udgave' },
  'nr.compare.title': { en: 'Compare', da: 'Sammenlign' },
  'nr.compare.leftPage': { en: 'Left page', da: 'Venstre side' },
  'nr.compare.rightPage': { en: 'Right page', da: 'Højre side' },
  'nr.compare.yourEdition': { en: 'your edition', da: 'din udgave' },
  'nr.compare.leftOut': { en: 'Editions whose paragraphs don’t line up with yours are not offered.', da: 'Udgaver, hvis afsnit ikke passer med din, tilbydes ikke.' },
  'nr.compare.cancel': { en: 'Cancel', da: 'Annuller' },
  'nr.compare.go': { en: 'Compare', da: 'Sammenlign' },
  'nr.edition.stay': { en: 'You stay on this paragraph.', da: 'Du bliver på dette afsnit.' },
  // A page that failed (DESIGN-RULES.md 12.2; NEW-BEHAVIOUR.md N-64; F273, F274).
  'nr.error.edition': { en: 'This edition is temporarily unavailable.', da: 'Udgaven er midlertidigt utilgængelig.' },
  'nr.error.editionKept': { en: 'Your place and your notes are kept.', da: 'Dit sted og dine noter er gemt.' },
  'nr.error.chooseEdition': { en: 'Choose another edition', da: 'Vælg en anden udgave' },
  'nr.error.library': { en: 'Return to the library', da: 'Tilbage til biblioteket' },
  'nr.error.chapter': { en: 'That chapter is temporarily unavailable.', da: 'Kapitlet er midlertidigt utilgængeligt.' },
  'nr.error.chapterKept': { en: 'Your current reading place has been preserved.', da: 'Dit læsested er bevaret.' },
  'nr.error.backToChapter': { en: 'Back to chapter {n}', da: 'Tilbage til kapitel {n}' },
  // Modern English being written (NEW-BEHAVIOUR.md N-53; F298–F300).
  'nr.modern.writing': { en: 'Writing this page. About {n} minutes.', da: 'Skriver siden. Cirka {n} minutter.' },
  'nr.modern.progress': { en: '{done} of {total} paragraphs in this chapter written', da: '{done} af {total} afsnit i kapitlet er skrevet' },
  'nr.modern.readOriginal': { en: 'Read the original meanwhile', da: 'Læs originalen imens' },
  'nr.modern.readOriginalNow': { en: 'Read the original', da: 'Læs originalen' },
  'nr.modern.notice': { en: 'You’ll see a note when Modern English is ready here.', da: 'Du får besked her, når den moderne engelske udgave er klar.' },
  'nr.modern.ready': { en: 'Modern English is ready', da: 'Moderne engelsk er klar' },
  'nr.modern.switch': { en: 'Switch', da: 'Skift' },
  // Free mode's switch (DESIGN-RULES.md 16.2a; NEW-BEHAVIOUR.md N-66; F327–F329).
  'nr.free.switch': { en: 'Edition', da: 'Udgave' },
  // A reader's own PDF (DESIGN-RULES.md 4.8; NEW-BEHAVIOUR.md N-63; F330–F334).
  'nr.pdf.preparing': { en: 'Preparing', da: 'Forbereder' },
  'nr.pdf.originalPages': { en: 'Original PDF', da: 'Original PDF' },
  'nr.pdf.head': { en: 'your PDF · {n} pages', da: 'din PDF · {n} sider' },
  'nr.pdf.leave': { en: 'You can leave this page; the book appears on your shelf when it is ready.', da: 'Du kan godt forlade siden; bogen kommer på din hylde, når den er klar.' },
  'nr.pdf.openPages': { en: 'Open the original PDF', da: 'Åbn den originale PDF' },
  'nr.pdf.backToBooks': { en: 'Back to your books', da: 'Tilbage til dine bøger' },
  'nr.pdf.source': { en: 'From your PDF', da: 'Fra din PDF' },
  'nr.pdf.rotate': { en: 'Turn your phone sideways to read the original PDF.', da: 'Vend telefonen på siden for at læse den originale PDF.' },
  'nr.pdf.rotateOr': { en: 'Or turn your phone sideways to read the original PDF.', da: 'Eller vend telefonen på siden for at læse den originale PDF.' },
  'nr.pdf.convertNote': { en: 'It can take a while, and some details may be lost.', da: 'Det kan tage lidt tid, og nogle detaljer kan gå tabt.' },
  // A note shown in another edition (rule 15.9; F296).
  'nr.card.madeIn': { en: 'made in the {title}', da: 'skrevet i {title}' },
  // Advanced: a play's layout (F177).
  'nr.sheet.plays': { en: 'Plays', da: 'Skuespil' },
  // A biblical book's half-title (NEW-BEHAVIOUR.md N-58; F290).
  'nr.halfTitle.chapters': { en: '{n} chapters', da: '{n} kapitler' },
  // The Bible's contents and its reference search (DESIGN-RULES.md 10.1, 10.3, 10.5; F117–F127, F132, F133).
  'nr.bible.yourPlace': { en: 'your place', da: 'din plads' },
  'nr.bible.books': { en: '{n} books', da: '{n} bøger' },
  'nr.bible.chapters': { en: '{n} chapters', da: '{n} kapitler' },
  'nr.bible.read': { en: 'read', da: 'læst' },
  'nr.bible.chaptersRead': { en: '{n} chapters · {m} read', da: '{n} kapitler · {m} læst' },
  'nr.bible.someRead': { en: '{n} of {total} read', da: '{n} af {total} læst' },
  'nr.bible.chaptersOfRead': { en: '{n} of {total} chapters read', da: '{n} af {total} kapitler læst' },
  'nr.bible.otherBooks': { en: 'other books ∨', da: 'andre bøger ∨' },
  'nr.bible.goTo': { en: 'Go to', da: 'Gå til' },
  'nr.bible.versesIn': { en: 'Verses in {title}', da: 'Vers i {title}' },
  'nr.bible.verses': { en: '{n} verses', da: '{n} vers' },
  // Quiz me (DESIGN-RULES.md 8.5, 11.10; F335–F337).
  'nr.end.quiz': { en: 'Quiz me', da: 'Quiz mig' },
  'nr.quiz.score': { en: '{n} of {total} · {right} of {answered} right', da: '{n} af {total} · {right} af {answered} rigtige' },
} as const satisfies Record<string, ReaderCopyRow>
