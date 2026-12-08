import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S2 (panels): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S2
 * edits this file, so slices built side by side never touch the same lines.
 */
export const NR_COPY_S2 = {
} as const satisfies Record<string, ReaderCopyRow>
