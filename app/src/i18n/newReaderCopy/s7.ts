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
  // The Bible (DESIGN-RULES.md 16.2; NEW-BEHAVIOUR.md N-57, N-58).
  'nr.bible.chapter': { en: 'Chapter {n}', da: 'Kapitel {n}' },
  'nr.bible.psalm': { en: 'Psalm {n}', da: 'Salme {n}' },
  'nr.bible.halfChapters': { en: '{n} chapters', da: '{n} kapitler' },
  // A chapter whose name is a long argument (DESIGN-RULES.md 16.3): the accessible names of its two states.
  'nr.argument.more': { en: 'Show the whole argument', da: 'Vis hele indholdsangivelsen' },
  'nr.argument.less': { en: 'Show less of the argument', da: 'Vis mindre af indholdsangivelsen' },
  // A part's title page (NEW-BEHAVIOUR.md N-60; F342).
  'nr.part.length': { en: '{n} chapters', da: '{n} kapitler' },
  // The edition panel (DESIGN-RULES.md 15.9; NEW-BEHAVIOUR.md N-55, N-56; F295–F297).
  'nr.edition.stay': { en: 'You stay on this paragraph.', da: 'Du bliver på dette afsnit.' },
  'nr.edition.difficulty': { en: 'Difficulty: {level}', da: 'Sværhedsgrad: {level}' },
  'nr.edition.madeIn': { en: 'made in the {edition}', da: 'lavet i {edition}' },
  // A page that failed (DESIGN-RULES.md 12.2; NEW-BEHAVIOUR.md N-64; F273, F274).
  'nr.error.edition': { en: 'This edition is temporarily unavailable.', da: 'Udgaven er midlertidigt utilgængelig.' },
  'nr.error.editionKept': { en: 'Your place and your notes are kept.', da: 'Dit sted og dine noter er gemt.' },
  'nr.error.chooseEdition': { en: 'choose another edition', da: 'vælg en anden udgave' },
  'nr.error.library': { en: 'return to the library', da: 'tilbage til biblioteket' },
  'nr.error.chapter': { en: 'That chapter is temporarily unavailable.', da: 'Kapitlet er midlertidigt utilgængeligt.' },
  'nr.error.chapterKept': { en: 'Your current reading place has been preserved.', da: 'Dit læsested er bevaret.' },
  'nr.error.backToChapter': { en: 'back to chapter {n}', da: 'tilbage til kapitel {n}' },
  // Modern English being written (NEW-BEHAVIOUR.md N-53; F298–F300).
  'nr.modern.confirming': { en: 'Confirming your purchase.', da: 'Bekræfter dit køb.' },
  'nr.modern.writing': { en: 'Writing this page.', da: 'Skriver siden.' },
  'nr.modern.unavailable': { en: 'Modern English for this chapter could not be written yet.', da: 'Den moderne engelske udgave af kapitlet kunne ikke skrives endnu.' },
  'nr.modern.written': { en: 'Chapter written', da: 'Kapitel skrevet' },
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
  'nr.pdf.originalPages': { en: 'Original pages', da: 'Originale sider' },
  'nr.pdf.page': { en: 'Page {n}', da: 'Side {n}' },
  'nr.pdf.head': { en: 'your PDF · {n} pages', da: 'din PDF · {n} sider' },
  'nr.pdf.leave': { en: 'You can leave this page; the book appears on your shelf when it is ready.', da: 'Du kan godt forlade siden; bogen kommer på din hylde, når den er klar.' },
  'nr.pdf.scan': { en: 'This PDF needs recognised text before it can become a Tinct book. You can keep reading its original pages.', da: 'PDF’en skal have genkendt tekst, før den kan blive en Tinct-bog. Du kan blive ved med at læse de originale sider.' },
  'nr.pdf.openPages': { en: 'open its pages', da: 'åbn siderne' },
  'nr.pdf.backToBooks': { en: 'back to your books', da: 'tilbage til dine bøger' },
  'nr.pdf.source': { en: 'from your pdf · {source}', da: 'fra din pdf · {source}' },
  'nr.pdf.backToTinct': { en: 'back to the Tinct book', da: 'tilbage til Tinct-bogen' },
  'nr.pdf.rotate': { en: 'Turn your phone sideways to read the original pages.', da: 'Vend telefonen på tværs for at læse de originale sider.' },
  // Quiz me (DESIGN-RULES.md 8.5, 11.10; F335–F337).
  'nr.quiz.score': { en: '{n} of {total} · {right} of {answered} right', da: '{n} af {total} · {right} af {answered} rigtige' },
} as const satisfies Record<string, ReaderCopyRow>
