/**
 * Slice S4 (AI) of the new reader: what LabApp hands its AI parts. Every engine stays in LabApp (build/FLAG.md § 5):
 * the requests, the stores and the stream are production's (labChapterNotes.ts, useLabAsk.ts); these types only name
 * the read-out of their state and the handlers LabApp already has.
 *
 * Folders: `cards/` (part a: Explain, Evaluate, Counterpoint, Define, Ask, Primer, Summary), `chat/` (part b: chat in
 * the t menu, Talk, dictation), `settings/` (part c: AI settings, waiting and failure lines, limits, catch me up).
 */
import type { NrLayout } from '../core/seam'

/** The kinds of card (STATE-PAGE.md § 6, `nr-card` `data-kind`). */
export type NrCardKind = 'ask' | 'explain' | 'simplify' | 'evaluate' | 'counterpoint' | 'define' | 'primer' | 'summary' | 'catch-up' | 'note' | 'quiz' | 'character'

/** Where a card stands (INTERACTION.md R-101–R-104): under or over its line on a page, in the notes column, a bottom card. */
export type NrCardPlacement = 'page' | 'scroll-page' | 'column' | 'sheet' | 'panel'

export function nrCardPlacement(layout: NrLayout, centredScroll = false): NrCardPlacement {
  if (layout === 'phone') return 'sheet'
  if (layout === 'margin' && centredScroll) return 'scroll-page'
  // A phone held sideways reads the margin reader too: over the text a card had room for one line (Anders, 24 Dec 2026).
  if (layout === 'margin' || layout === 'sideways') return 'column'
  return 'page'
}

/** The follow-up field's handlers (production's PhoneFollowField: LabApp's draft, dictation and Talk). */
export interface NrAskFieldProps {
  value: string
  onChange: (value: string) => void
  onSend: (value: string) => void
  onMic?: () => void
  micOn?: boolean
  onTalk?: () => void
  placeholder?: string
  label?: string
  disabled?: boolean
  /** Put the caret in the field when the card opens (an Ask card: the reader types the question). */
  autoFocus?: boolean
}

export type NrAiModule = typeof import('./index')
