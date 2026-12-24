/**
 * The new reader's three themes (owner feedback 18 Dec 2026: "We reduce themes to 'White', 'Paper', and 'Dark'").
 *
 * Nothing stored is rewritten: the reader's preference keeps whatever theme it held (production's Light, White, Book,
 * Dark, or Match system), and the old reader shows it as before. The new reader reads it as the nearest of the three,
 * here for the picker and in tokens.css for the look (its Light block and its White block hold the same values).
 * E-ink is not a theme: it is the device's display profile, offered beside the three where it was offered before.
 */
import type { LabTheme } from '../../labPrefs'

export type NrTheme = 'white' | 'book' | 'dark'

/** The picker's order and names (copy keys of readerCopy.ts). */
export const NR_THEMES: ReadonlyArray<{ theme: NrTheme; name: 'sheet.themeWhite' | 'sheet.themePaper' | 'sheet.themeDark' }> = [
  { theme: 'white', name: 'sheet.themeWhite' },
  { theme: 'book', name: 'sheet.themePaper' },
  { theme: 'dark', name: 'sheet.themeDark' },
]

/** A stored theme read as one of the three: Light and White are White, Book is Paper, Dark is Dark, Match system is
 *  Dark on a dark system and White otherwise. */
export function nrThemeOf(stored: LabTheme, systemDark: boolean): NrTheme {
  if (stored === 'dark') return 'dark'
  if (stored === 'book') return 'book'
  if (stored === 'system') return systemDark ? 'dark' : 'white'
  return 'white'
}
