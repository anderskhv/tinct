import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S3 (selecting, highlights, notes, cards, share): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S3
 * edits this file, so slices built side by side never touch the same lines.
 *
 * Rows S3 reuses from production instead of adding: bar.ask, bar.explain, bar.simplify, bar.more, bar.addNote,
 * bar.editNote, bar.removeHighlight, bar.highlightIn, more.factcheck, more.counterpoint, more.copy, more.share,
 * more.define, more.page, more.factcheckHint, more.counterpointHint, more.copyHint, more.defineHint, color.rose,
 * color.sage, color.sky, color.lavender, sheet.close, card.deleteNote, card.followPlaceholder.
 */
export const NR_COPY_S3 = {
  // "Remove" on a saved highlight's bar (DESIGN-RULES.md 11.5); production's bar.removeHighlight is its tooltip and name.
  'nr.sel.remove': { en: 'Remove', da: 'Fjern' },
  // The stored colour `gold` is drawn and named soft ochre (DESIGN-RULES.md 11.4).
  'nr.color.gold': { en: 'Soft ochre', da: 'Blød okker' },
  // More's hint lines the design words anew (F064, F066, F068).
  'nr.more.shareHint': { en: 'A card with the passage and the book', da: 'Et kort med tekststykket og bogen' },
  // Owner ruling 11 Dec 2026: the new reader's "Evaluate" reads "Fact check" (the selection's More, the card, the notes).
  'nr.more.factcheck': { en: 'Fact check', da: 'Faktatjek' },
  'nr.more.defineOneWord': { en: 'One word at a time', da: 'Ét ord ad gangen' },
  'nr.more.listenHint': { en: 'Read aloud from this passage', da: 'Læs højt fra dette sted' },
  'nr.more.pageHint': { en: 'Where this sits in the printed book', da: 'Hvor det står i den trykte bog' },
  // The note card (DESIGN-RULES.md 11.6; F077, F084).
  'nr.note.label': { en: 'Note', da: 'Note' },
  // A long note opened as a page (Anders, 1 Jan 2027; marking/NrNotePage.tsx).
  'nr.note.openPage': { en: 'Open as a page', da: 'Åbn som side' },
  'nr.note.closePage': { en: 'Close note', da: 'Luk noten' },
  'nr.note.yours': { en: 'Your note', da: 'Din note' },
  'nr.note.askAbout': { en: 'Ask about this note', da: 'Spørg om denne note' },
  // The quiet undo line (INTERACTION.md R-111; F085–F087, F137).
  'nr.undo.noteRemoved': { en: 'note removed', da: 'noten er fjernet' },
  'nr.undo.highlightRemoved': { en: 'highlight removed', da: 'fremhævningen er fjernet' },
  'nr.undo.removed': { en: 'removed', da: 'fjernet' },
  'nr.undo.action': { en: 'Undo', da: 'Fortryd' },
  // Notes & highlights with many entries (NEW-BEHAVIOUR.md N-18; F137, F138).
  'nr.notes.moreInChapter': { en: '{n} more in this chapter', da: '{n} til i kapitlet' },
  'nr.notes.showThem': { en: 'Show them', da: 'Vis dem' },
  // Marks made in another edition (DATA.md § 6; F139, F140): the package's sentence, and the edition named with its
  // article where English gives it one ("the original · 1851").
  'nr.notes.otherBoth': { en: '{h} highlights and {n} notes were made in {title}', da: '{h} fremhævninger og {n} noter blev lavet i {title}' },
  'nr.notes.theEdition': { en: 'the {title}', da: '{title}' },
  // The share sheet (F097, F099): its options and actions, the words production shows as tooltips.
  'nr.share.surrounding': { en: 'Surrounding text', da: 'Omgivende tekst' },
  'nr.share.highlightColour': { en: 'Highlight colour', da: 'Fremhævningsfarve' },
  'nr.share.tagline': { en: 'Read free at tinct.app', da: 'Læs gratis på tinct.app' },
  'nr.share.share': { en: 'Share', da: 'Del' },
  'nr.share.copyImage': { en: 'Copy image', da: 'Kopiér billede' },
  'nr.share.download': { en: 'Download', da: 'Hent' },
  'nr.share.downloadImage': { en: 'Download image', da: 'Hent billede' },
  // The chooser over a stack of numbers (DESIGN-RULES.md 5.5a; F082).
  'nr.chooser.label': { en: '{n} notes on this line', da: '{n} noter på denne linje' },
} as const satisfies Record<string, ReaderCopyRow>
