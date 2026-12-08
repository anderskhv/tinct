/**
 * Catch me up's words (NEW-BEHAVIOUR.md N-33): pure, no React.
 */
import type { ReaderText } from '../../../../i18n/readerCopy'
import { headerChapterLabel } from '../../core/text'

/**
 * An entry's label: production's unit title with each em dash as the timeline's middle dot, "Chapter 1 — Loomings" →
 * "Chapter 1 · Loomings" (drawn lower case in small caps: "chapter 1 · loomings"). A part or range title is kept.
 */
export function nrCatchUpEntryLabel(title: string): string {
  return title.replace(/\s+—\s+/g, ' · ').trim()
}

/**
 * The place under "you are here": the chapter as the top bar labels it, then the foot line's percentage, "Chapter 4 —
 * The Counterpane, 34% in"; at 0%, "Chapter 1 — Loomings, at the start" (ERRATA F186, F192: one figure for one
 * measure, the foot's).
 */
export function nrCatchUpPlace(t: ReaderText, chapterTitle: string, chapterPercent: number): string {
  const chapter = headerChapterLabel(chapterTitle)
  const percent = Math.max(0, Math.min(100, Math.round(chapterPercent)))
  return percent === 0 ? t('ai.catchUpStart', { chapter }) : t('ai.catchUpPlace', { chapter, percent })
}
