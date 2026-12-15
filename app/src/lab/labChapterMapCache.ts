import type { ChapterHearingPage } from './labHearing'

/**
 * Chapter maps shared by every paginator on the page, by layout and by the chapter's text (not its array): the new
 * reader measures the next chapter while the reader is idle near a chapter's end (LabApp), and the paginator that lays
 * it out after the crossing takes that map instead of measuring again (speed pass, 10 Dec 2026). The layout names
 * everything the map depends on, the heading and end as drawn in the measuring copy included, so a map is reused only
 * for the very same measurement.
 */
const SHARED_LAYOUTS = 6
const sharedMaps = new Map<string, { paragraphs: string[]; pages: ChapterHearingPage[]; extra?: unknown }>()
const sameText = (a: string[], b: string[]) => a === b || (a.length === b.length && a.every((text, index) => text === b[index]))
export function sharedChapterMap(layout: string, paragraphs: string[]): ChapterHearingPage[] | null {
  return sharedChapterEntry(layout, paragraphs)?.pages ?? null
}
export function sharedChapterEntry(layout: string, paragraphs: string[]): { pages: ChapterHearingPage[]; extra?: unknown } | null {
  const entry = sharedMaps.get(layout)
  const hit = entry && sameText(entry.paragraphs, paragraphs) ? entry : null
  // For the browser checks (scripts/check-new-reader-chapter-ahead.mjs): a map taken, not measured.
  if (hit) try { performance.mark('tinct:chapter-map-reused') } catch { /* user timing is optional */ }
  return hit
}
export { sameText as sameChapterText }
export function rememberChapterMap(layout: string, paragraphs: string[], pages: ChapterHearingPage[], extra?: unknown): void {
  sharedMaps.delete(layout)
  sharedMaps.set(layout, { paragraphs, pages, extra })
  while (sharedMaps.size > SHARED_LAYOUTS) sharedMaps.delete(sharedMaps.keys().next().value!)
}
/**
 * The heading and end as the measuring copy draws them: part of what a map depends on. Their hidden state and the
 * per-instance ids a drawing carries (an initial's clip path) are set aside: they do not move a line.
 */
export function measuredChrome(...elements: Array<Element | null>): string {
  return elements.map(element => element
    ? element.outerHTML.replace(/ hidden=""/g, '').replace(/ id="[^"]*"/g, '').replace(/url\(#[^)]*\)/g, 'url()')
    : '').join('|')
}

/** How many font files have loaded: any that arrives can change a measured line. */
export function loadedFontFaces(): number {
  let loaded = 0
  document.fonts?.forEach?.(face => { if (face.status === 'loaded') loaded += 1 })
  return loaded
}

