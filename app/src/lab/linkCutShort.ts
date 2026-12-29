import { READER_HANDOFF_KEY } from '../utils/publicBooks'
import { readLabPositionLocal } from './labPositionStore'

/** A deep link as this history entry keeps it: when it was opened, and the places that then carried a later time (another device's fast clock). */
interface OpenedLink { query: string; at: number; ahead: Record<string, string> }

const places = () => Object.entries(readLabPositionLocal()?.books ?? {})
const version = (place: { updatedAt: number; rev: number }) => `${place.updatedAt}:${place.rev}`

/**
 * The deep link this page was opened from, when the page is loaded again before a place was saved in it: its parameters have
 * left the address, and the book read before it opened instead (28 Dec 2026). Any place saved since, here or on another
 * device, is newer than the link and wins. A device with no place at all opens as before.
 */
export function linkCutShort(): URLSearchParams | null {
  try {
    const link = window.history.state?.tinctLink as Partial<OpenedLink> | undefined
    if (typeof link?.query !== 'string' || typeof link.at !== 'number' || sessionStorage.getItem(READER_HANDOFF_KEY)) return null
    const now = new URLSearchParams(window.location.search), saved = places(), { at, ahead } = link
    if (['book', 'chapter', 'heldBook', 'modern', 'userBook'].some(key => now.has(key))) return null
    return saved.length > 0 && saved.every(([id, place]) => place.updatedAt < at || version(place) === ahead?.[id]) ? new URLSearchParams(link.query) : null
  } catch { return null }
}

/** Keeps the link this page opened from, or none when it opened from something else. A link opened again keeps its first time. */
export function rememberLink(params: URLSearchParams | null): void {
  try {
    const { tinctLink, ...state } = window.history.state ?? {}
    if (!params && !tinctLink) return
    const at = Date.now()
    const link: OpenedLink | null = params && { query: params.toString(), at, ahead: Object.fromEntries(places().filter(([, place]) => place.updatedAt >= at).map(([id, place]) => [id, version(place)])) }
    window.history.replaceState(link ? { ...state, tinctLink: link } : state, '')
  } catch { /* A reload before the first save then opens the book read before. */ }
}
