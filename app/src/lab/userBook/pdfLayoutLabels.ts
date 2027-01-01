/**
 * The layout labeller as the converter asks it (pdf-text.js convert `labels`; rules: `pdfLayout.ts`).
 *
 * First the labels the account keeps for this file (GET): a route that is off, a reader signed out or without
 * Premium, or no network answers no labels, and then no text is sent at all. Else the pages not kept yet (their
 * blocks' text and geometry, never the file) are sent a batch at a time, a few at once, until the deadline; each
 * answer is checked again on the device (js/pdf-layout.js annotate). Whatever is missing converts without labels.
 */
import {
  LAYOUT_VERSION,
  PDF_LAYOUT_BATCH_PAGES,
  PDF_LAYOUT_MAX_BLOCKS,
  PDF_LAYOUT_MAX_PAGES,
  PDF_LAYOUT_ROUTE,
  isLayoutPageLabels,
  type LayoutPage,
  type LayoutPageLabels,
} from '../../pdfLayout'

/** The longest the labeller may hold a conversion back. */
export const PDF_LAYOUT_DEADLINE_MS = 30_000
const PARALLEL = 3

export type LayoutLabeller = (pages: LayoutPage[]) => Promise<{ pages: LayoutPageLabels[] } | null>

export function layoutLabeller(options: { book: string; rules: number; token: string | null; fetchImpl?: typeof fetch; deadlineMs?: number }): LayoutLabeller {
  return async pages => {
    if (!options.token || !/^[0-9a-f]{24,64}$/.test(options.book)) return null
    const fetchImpl = options.fetchImpl ?? fetch
    const deadline = Date.now() + (options.deadlineMs ?? PDF_LAYOUT_DEADLINE_MS)
    const headers = { Authorization: `Bearer ${options.token}` }
    const call = async (init: RequestInit & { url: string }): Promise<Response | null> => {
      const left = deadline - Date.now()
      if (left <= 0) return null
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), left)
      try { return await fetchImpl(init.url, { ...init, cache: 'no-store', credentials: 'same-origin', signal: controller.signal }) } catch { return null } finally { clearTimeout(timer) }
    }
    const answered = new Map<number, LayoutPageLabels>()
    const take = async (response: Response | null): Promise<boolean> => {
      if (!response?.ok) return false
      const data = await response.json().catch(() => null) as { pages?: unknown } | null
      for (const page of Array.isArray(data?.pages) ? data.pages : []) if (isLayoutPageLabels(page)) answered.set(page.page, page)
      return true
    }
    // What the account keeps: refused (off, signed out, no Premium, not its book) means no labels and nothing sent.
    if (!await take(await call({ url: `${PDF_LAYOUT_ROUTE}/${options.book}?rules=${options.rules}`, method: 'GET', headers }))) return null
    const sigs = new Map(pages.map(page => [page.n, page.sig]))
    for (const [n, page] of answered) if (sigs.get(n) !== page.sig) answered.delete(n)
    const missing = pages.filter(page => !answered.has(page.n) && page.n <= PDF_LAYOUT_MAX_PAGES && page.blocks.length <= PDF_LAYOUT_MAX_BLOCKS)
    const batches: LayoutPage[][] = []
    for (let i = 0; i < missing.length; i += PDF_LAYOUT_BATCH_PAGES) batches.push(missing.slice(i, i + PDF_LAYOUT_BATCH_PAGES))
    let next = 0, stop = false
    await Promise.all(Array.from({ length: Math.min(PARALLEL, batches.length) }, async () => {
      while (!stop && next < batches.length && Date.now() < deadline) {
        const batch = batches[next++]
        const response = await call({
          url: PDF_LAYOUT_ROUTE, method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ book: options.book, rules: options.rules, layout: LAYOUT_VERSION, pages: batch }),
        })
        // Refused for the account or the book (signed out, the cap, the AI resting): no further batches.
        if (response && !response.ok && [401, 403, 404, 429, 503].includes(response.status)) stop = true
        else await take(response)
      }
    }))
    return answered.size ? { pages: [...answered.values()].sort((a, b) => a.page - b.page) } : null
  }
}
