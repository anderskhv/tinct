/** What a reader chooses about the 3D book: kept on this device, changed in Aa. */
import { useSyncExternalStore } from 'react'

export const BOOK_TABLES = [
  { id: 'linen', name: 'Linen', swatch: '#d3ccbf' }, { id: 'oak', name: 'Oak', swatch: '#c9a878' }, { id: 'walnut', name: 'Walnut', swatch: '#5b3621' },
  { id: 'marble', name: 'Marble', swatch: '#dedcd8' }, { id: 'slate', name: 'Slate', swatch: '#3f444a' },
] as const
export const BOOK_LIGHTS = [{ id: 'window', name: 'Window' }, { id: 'lamp', name: 'Evening lamp' }] as const
export type BookTable = typeof BOOK_TABLES[number]['id']
export type BookLight = typeof BOOK_LIGHTS[number]['id']
/** tilt: degrees, below 0 leaning away; turn: below 0 seen from the left. side: −1…1, where the light stands from its usual place. */
/** darkTable: the table under the dark theme, so that both go dark together; chosen on its own. */
export interface Book3dSettings { table: BookTable; darkTable: BookTable; light: BookLight; side: number; tilt: number; turn: number }
export const BOOK3D_DEFAULTS: Book3dSettings = { table: 'oak', darkTable: 'slate', light: 'window', side: 0, tilt: 3, turn: 0 }

const KEY = 'tinct:book3d'
const read = (): Book3dSettings => {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<Book3dSettings>
    return {
      table: BOOK_TABLES.some(t => t.id === kept.table) ? kept.table! : BOOK3D_DEFAULTS.table, darkTable: BOOK_TABLES.some(t => t.id === kept.darkTable) ? kept.darkTable! : BOOK3D_DEFAULTS.darkTable, light: BOOK_LIGHTS.some(l => l.id === kept.light) ? kept.light! : BOOK3D_DEFAULTS.light,
      side: Number.isFinite(kept.side) ? kept.side! : BOOK3D_DEFAULTS.side, tilt: Number.isFinite(kept.tilt) ? kept.tilt! : BOOK3D_DEFAULTS.tilt, turn: Number.isFinite(kept.turn) ? kept.turn! : BOOK3D_DEFAULTS.turn,
    }
  } catch { return BOOK3D_DEFAULTS }
}
let now: Book3dSettings | null = null, saving = 0
const told = new Set<() => void>()
export const book3dSettings = (): Book3dSettings => now ??= read()
export function setBook3d(change: Partial<Book3dSettings>) {
  now = { ...book3dSettings(), ...change }
  for (const tell of told) tell()
  window.clearTimeout(saving)
  saving = window.setTimeout(() => { try { window.localStorage.setItem(KEY, JSON.stringify(now)) } catch { /* this page only */ } }, 250)
}
let dark = false
/** Told by the book when the theme changes (attach.ts), and by Aa as it is drawn. */
export function book3dDark(is: boolean) { if (is !== dark) { dark = is; now = { ...book3dSettings() }; for (const tell of told) tell() } }
/** The table that is out: each of light and dark keeps its own. */
/** Dark is dark everywhere (Anders, 2 Jan 2027): under the dark theme only a dark table is offered, and a light one kept from before is Slate. */
export const NIGHT_TABLES: readonly BookTable[] = ['walnut', 'slate']
export const tablesOffered = (night = dark) => night ? BOOK_TABLES.filter(t => NIGHT_TABLES.includes(t.id)) : BOOK_TABLES
export const tableOf = (s: Book3dSettings, night = dark): BookTable => night ? (NIGHT_TABLES.includes(s.darkTable) ? s.darkTable : 'slate') : s.table
export const chooseTable = (table: BookTable) => setBook3d(dark ? { darkTable: table } : { table })
export const onBook3d = (tell: () => void) => { told.add(tell); return () => { told.delete(tell) } }
export const useBook3d = () => useSyncExternalStore(onBook3d, book3dSettings)
