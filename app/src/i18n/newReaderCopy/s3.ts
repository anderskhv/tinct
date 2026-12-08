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
  'nr.more.defineOneWord': { en: 'One word at a time', da: 'Ét ord ad gangen' },
  'nr.more.pageHint': { en: 'Where this sits in the printed book', da: 'Hvor det står i den trykte bog' },
  // The note card (DESIGN-RULES.md 11.6; F077, F084).
  'nr.note.label': { en: 'your note', da: 'din note' },
  'nr.note.minimise': { en: 'Minimise', da: 'Minimér' },
  'nr.note.ask': { en: 'Ask', da: 'Spørg' },
  // The quiet undo line (INTERACTION.md R-111; F085–F087, F137).
  'nr.undo.noteRemoved': { en: 'note removed', da: 'noten er fjernet' },
  'nr.undo.highlightRemoved': { en: 'highlight removed', da: 'fremhævningen er fjernet' },
  'nr.undo.removed': { en: 'removed', da: 'fjernet' },
  'nr.undo.action': { en: 'undo', da: 'fortryd' },
  // Notes & highlights with many entries (NEW-BEHAVIOUR.md N-18; F137, F138).
  'nr.notes.count': { en: '{entries} entries · {chapters} chapters', da: '{entries} noter · {chapters} kapitler' },
  'nr.notes.moreInChapter': { en: '{n} more in this chapter', da: '{n} til i kapitlet' },
  // Marks made in the other edition (DATA.md § 6; F139, F140).
  'nr.notes.otherEdition.both': { en: '{h} highlights and {n} notes were made in {edition}', da: '{h} fremhævninger og {n} noter blev lavet i {edition}' },
  'nr.notes.otherEdition.highlights': { en: '{h} highlights were made in {edition}', da: '{h} fremhævninger blev lavet i {edition}' },
  'nr.notes.otherEdition.highlight': { en: '1 highlight was made in {edition}', da: '1 fremhævning blev lavet i {edition}' },
  'nr.notes.otherEdition.notes': { en: '{n} notes were made in {edition}', da: '{n} noter blev lavet i {edition}' },
  'nr.notes.otherEdition.note': { en: '1 note was made in {edition}', da: '1 note blev lavet i {edition}' },
  'nr.notes.showThem': { en: 'show them', da: 'vis dem' },
  'nr.notes.madeIn': { en: 'made in {edition}', da: 'lavet i {edition}' },
  // The share sheet (DESIGN-RULES.md 11.11; F097, F099).
  'nr.share.title': { en: 'Share as image', da: 'Del som billede' },
  'nr.share.surrounding': { en: 'Surrounding text', da: 'Omgivende tekst' },
  'nr.share.highlightColour': { en: 'Highlight colour', da: 'Fremhævningsfarve' },
  'nr.share.tagline': { en: 'Read free at tinct.app', da: 'Læs gratis på tinct.app' },
  'nr.share.share': { en: 'Share', da: 'Del' },
  'nr.share.copyImage': { en: 'Copy image', da: 'Kopiér billede' },
  'nr.share.download': { en: 'Download', da: 'Hent' },
} as const satisfies Record<string, ReaderCopyRow>
