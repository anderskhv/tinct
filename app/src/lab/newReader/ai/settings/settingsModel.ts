/**
 * AI settings' pure parts (slice S4, part c). No React.
 */
import type { AiInstructionAction } from '../../../../aiSettings'

export type NrAiSettingsTab = 'general' | 'this-book'

/** The tabs in order; This book only with a book open (production: General only from the library's Profile). */
export function nrSettingsTabs(hasBook: boolean): NrAiSettingsTab[] {
  return hasBook ? ['general', 'this-book'] : ['general']
}

/**
 * The per-action instructions the design lists (DESIGN-RULES.md 8.5: no Recap, no Quiz me in a book). Production's
 * stored values for recap and quiz stay as they are and are still sent with those requests.
 */
export const NR_SETTINGS_ACTIONS = ['explain', 'ask', 'primer', 'summary', 'counterpoint'] as const satisfies readonly AiInstructionAction[]

/** "Per action (optional): Explain, …" → its first words, set in medium weight, and the rest (F173 draws "<b>Per action</b> (optional): …"). */
export function nrPerActionParts(line: string): { head: string; rest: string } {
  const at = line.indexOf(' (')
  return at > 0 ? { head: line.slice(0, at), rest: line.slice(at) } : { head: line, rest: '' }
}

/** Production's own name for the old reader's tab "book" (LabAiSettings.tsx AiSettingsTab), for a host that maps it. */
export function nrSettingsTabFromProduction(tab: 'general' | 'book' | null | undefined): NrAiSettingsTab {
  return tab === 'book' ? 'this-book' : 'general'
}
