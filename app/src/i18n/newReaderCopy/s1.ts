import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S1 (core reading): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S1
 * edits this file, so slices built side by side never touch the same lines.
 *
 * Stored in sentence case or lower case as the screen shows them; small caps and capitals are CSS (TESTS.md § 5).
 * Rows S1 reuses from production instead of adding: start.firstHintDesktop, card.primer, card.summary, end.next,
 * foot.chapterPercent, foot.bookPercent, top.*.
 */
export const NR_COPY_S1 = {
  // The edition part of the header for Tinct's Modern English (DESIGN-RULES.md 15.6).
  'nr.editionModern': { en: 'Modern English · AI', da: 'Moderne engelsk · AI' },
  // The header's edition part in sentence case, beside the icons (owner ruling 9 Dec 2026, owner round 1).
  'nr.header.editionModern': { en: 'Modern English', da: 'Moderne engelsk' },
  // The t's accessible name (DESIGN-RULES.md 17.2).
  'nr.menuName': { en: 'Tinct menu: chat, talk, settings', da: 'Tinct-menu: chat, tal, indstillinger' },
  // The phone's first-visit hint under the primer line (DESIGN-RULES.md 7.8; F024).
  'nr.hintPhone': { en: 'hold any passage to highlight or ask', da: 'hold på et tekststykke for at markere eller spørge' },
  // The quiet account line under a chapter end for a signed-out reader (DESIGN-RULES.md 8.3; F019, F058, F061).
  // One line with its link last (rule 8.3): the words after the last " · " are the link.
  'nr.keepPlace': { en: 'keep your place on every device · create a free account', da: 'behold dit sted på alle enheder · opret en gratis konto' },
  'nr.turn.previous': { en: 'Previous', da: 'Forrige side' },
  'nr.turn.next': { en: 'Next', da: 'Næste side' },
  'nr.showBookProgress': { en: 'Show book progress', da: 'Vis fremdrift i bogen' },
  'nr.showChapterProgress': { en: 'Show chapter progress', da: 'Vis fremdrift i kapitlet' },
  // The phone's foot (DESIGN-RULES.md 7.3; NEW-BEHAVIOUR.md N-10).
  'nr.footChapter': { en: 'page {page} of {total} · {percent}% of chapter', da: 'side {page} af {total} · {percent} % af kapitlet' },
  'nr.footScene': { en: 'page {page} of {total} · {percent}% of scene', da: 'side {page} af {total} · {percent} % af scenen' },
  'nr.footAct': { en: 'page {page} of {total} · {percent}% of act', da: 'side {page} af {total} · {percent} % af akten' },
  'nr.footLetter': { en: 'page {page} of {total} · {percent}% of letter', da: 'side {page} af {total} · {percent} % af brevet' },
  'nr.footBook': { en: 'page {page} of {total} · {percent}% of book', da: 'side {page} af {total} · {percent} % af bogen' },
  // The full-screen key hint, once per session (NEW-BEHAVIOUR.md N-12; F036).
  'nr.fullScreenKeys': { en: 'j · k turn the page · f leaves full screen · ? all keys', da: 'j · k blader · f forlader fuld skærm · ? alle taster' },
} as const satisfies Record<string, ReaderCopyRow>
