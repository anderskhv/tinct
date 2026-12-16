import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S7, part S7b (tablet, narrow window, accessibility, free mode, failed pages, edge
 * cases): rows of READER_COPY, keys starting `nr.`, English and the Danish production would show (owner ruling,
 * 8 Dec 2026). Only S7b edits this file. S7b reuses S7's rows (`nr.error.*`, `nr.part.length`, `nr.pdf.backToBooks`)
 * and production's (`edition.*`, `card.tryAgain`, `top.edition`, `nr.menuName`).
 */
export const NR_COPY_S7B = {
  // A part's title page (NEW-BEHAVIOUR.md N-60; F342): the one length the package words.
  'nr.part.lengthHour': { en: '{n} chapters · about {h} hour', da: '{n} kapitler · cirka {h} time' },
} as const satisfies Record<string, ReaderCopyRow>
