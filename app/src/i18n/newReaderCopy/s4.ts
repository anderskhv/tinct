import type { ReaderCopyRow } from '../readerCopy'
import { NR_COPY_S4A } from './s4a'

/**
 * The new reader's words for slice S4 (AI): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S4
 * edits this file, so slices built side by side never touch the same lines.
 */
export const NR_COPY_S4 = {
  ...NR_COPY_S4A,
} as const satisfies Record<string, ReaderCopyRow>
