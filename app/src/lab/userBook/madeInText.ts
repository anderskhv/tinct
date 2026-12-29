/**
 * Which text the numbers of a mark or card kept only on this device belong to (a note too long for the account). Its
 * record has no field for it, and an earlier version of the app refuses a record with one, so it stands beside the
 * record: the converter with the numbers it was written for. A note that is missing here, or whose numbers have
 * changed since, is of a text that is not known, never of the open one.
 */
export const MADE_IN_PREFIX = 'tinct-addbook:made-in-text:'
type Numbers = { chapterNumber: number; paragraphIndex?: number; fromWord?: number; endParagraphIndex?: number; toWord?: number }
const numbers = (at: Numbers) => [at.chapterNumber, at.paragraphIndex ?? '', at.fromWord ?? '', at.endParagraphIndex ?? '', at.toWord ?? ''].join(':')

export function readMadeIn(key: string): Map<string, string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(MADE_IN_PREFIX + key) || '{}')
    return new Map(raw && typeof raw === 'object' ? Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === 'string') : [])
  } catch { return new Map() }
}
export function madeIn(known: ReadonlyMap<string, string>, id: string, at: Numbers): number | null {
  const [converter, of] = (known.get(id) ?? '').split('|')
  return of === numbers(at) && Number.isInteger(Number(converter)) && Number(converter) > 0 ? Number(converter) : null
}
/** `now`: every one kept only here, with the text it was made in, or null for one that is not known. */
export function noteMadeIn(key: string, now: ReadonlyArray<{ id: string; at: Numbers; converter: number | null }>): void {
  const next = Object.fromEntries(now.flatMap(item => item.converter ? [[item.id, `${item.converter}|${numbers(item.at)}`]] : []))
  const value = JSON.stringify(next)
  try {
    if ((localStorage.getItem(MADE_IN_PREFIX + key) ?? '{}') === value) return
    if (value === '{}') localStorage.removeItem(MADE_IN_PREFIX + key)
    else localStorage.setItem(MADE_IN_PREFIX + key, value)
  } catch {
    // Not known then: found by its words, or listed with the notes. What stood there may name another text for the same numbers.
    try { localStorage.removeItem(MADE_IN_PREFIX + key) } catch { /* no storage */ }
  }
}
