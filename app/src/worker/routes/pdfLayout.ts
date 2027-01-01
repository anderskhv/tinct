/**
 * The PDF layout labeller (shared rules: `pdfLayout.ts`). Off unless the Worker var PDF_LAYOUT is "1": with it off
 * every route here answers 404 and the device converts as before.
 *
 *   GET  /api/pdf-layout/{hex}?rules=N   → { pages }  the labels kept for this book (file hash) and rules
 *   POST /api/pdf-layout                 { book, rules, layout, pages } → { pages }  one batch labelled (or kept)
 *
 * Signed in, Premium (subscribed, granted or in the trial), the book stored under the caller's own account. The device
 * sends each page's blocks: their text and geometry, never the file. A batch already labelled for this file, rules and
 * layout version is answered from the account's copy (u/{userId}/layout/{hex}/…), so a book is labelled once; at most
 * PDF_LAYOUT_MAX_PAGES pages of one book are ever labelled (the per-book cap). A refusal, a reply cut short or a
 * malformed one is answered with no pages and not kept: the device converts those pages without labels. Ledger rows
 * carry feature `ocr` (the family of own-PDF conversion help) and the marker book id "userbook", never the book.
 * The kept labels hold no text (block ids, labels, page sigs) and go with the book (deleteOwnBookWithLayout) and the account.
 */
import { PDF_LAYOUT_MODEL } from '../../companionModel'
import {
  LAYOUT_VERSION,
  PDF_LAYOUT_BATCH_PAGES,
  PDF_LAYOUT_MAX_BLOCKS,
  PDF_LAYOUT_MAX_PAGES,
  PDF_LAYOUT_MAX_TEXT,
  PDF_LAYOUT_ROUTE,
  buildLayoutRequest,
  isLayoutPageLabels,
  layoutMaxTokens,
  parseLayoutRequest,
  readLayoutAnswer,
  type LayoutPageLabels,
  type LayoutResponse,
} from '../../pdfLayout'
import { aiRestingBody, estimateAiCostMicros, providerRestingCause, type ReserveGuestSpend } from '../lib/aiSpend'
import { createAiMeter, ledgerGuestKey, type LedgerEnv } from '../lib/aiUsage'
import { corsHeaders, jsonResponse } from '../lib/responses'
import { isValidUUID } from '../lib/security'
import type { CheckRateLimit } from '../lib/rateLimit'
import { USER_BOOK_HEX_LENGTH, ownedBookHex, purgePrefix, userBooksPrefix } from './userBooks'

export type PdfLayoutEnv = LedgerEnv & {
  ANTHROPIC_API_KEY?: string
  RATE_LIMIT?: KVNamespace
  USER_BOOKS?: R2Bucket
  /** "1" turns the labeller on (off by default). */
  PDF_LAYOUT?: string
}

export interface PdfLayoutDeps {
  verifyUser: (env: PdfLayoutEnv, request: Request) => Promise<{ id: string } | null>
  checkRateLimit: CheckRateLimit
  /** Subscribed, granted or in the trial; null when unknown (refused). */
  premiumAccess: (userId: string) => Promise<boolean | null>
  /** The shared AI spend ceiling. Absent = refused (fail closed). */
  reserveGuestSpend?: ReserveGuestSpend
  fetchAnthropic?: (payload: Record<string, unknown>, apiKey: string) => Promise<Response>
}

export const pdfLayoutOn = (env: { PDF_LAYOUT?: string }) => env.PDF_LAYOUT === '1'
/** Requests per account per minute: a 600-page book is 75 batches, sent a few at a time, once. */
export const PDF_LAYOUT_RATE_PER_MINUTE = 40
const MAX_BODY_BYTES = PDF_LAYOUT_BATCH_PAGES * (PDF_LAYOUT_MAX_BLOCKS * (PDF_LAYOUT_MAX_TEXT + 160) + 200) + 1_024

/**
 * Where a book's labels are kept: one object per batch, under the rules and layout version they were made for. They hold
 * block ids, labels and page sigs only, never the book's text; they go with the account (purgeUserBooks: all of u/{userId}/).
 */
export const layoutPrefix = (userId: string, bookHex: string) => `${userBooksPrefix(userId)}layout/${bookHex}/`
const batchKey = (userId: string, bookHex: string, rules: number, first: number, last: number) => `${layoutPrefix(userId, bookHex)}v${LAYOUT_VERSION}-r${rules}/p${first}-${last}.json`

/**
 * A book's deletion (DELETE /api/user-books/{fileId}, userBooks.ts remove) with its layout labels: the file's hash is read
 * before the route deletes it, and once it has, the labels kept for that hash go too. userBooks.ts is left as it is
 * (its source is pinned by the rollback-floor check). Whether or not the labeller is on.
 */
export async function deleteOwnBookWithLayout(
  request: Request,
  bucket: R2Bucket | undefined,
  verifyUser: (request: Request) => Promise<{ id: string } | null>,
  remove: () => Promise<Response>,
): Promise<Response> {
  const fileId = new URL(request.url).pathname.slice('/api/user-books/'.length)
  if (request.method !== 'DELETE' || !bucket || !/^[0-9a-f]{32}$/.test(fileId)) return remove()
  const user = await verifyUser(request).catch(() => null)
  const sha256 = user && isValidUUID(user.id) ? (await bucket.head(`${userBooksPrefix(user.id)}${fileId}`).catch(() => null))?.customMetadata?.sha256 ?? '' : ''
  const response = await remove()
  if (response.ok && user && /^[0-9a-f]{64}$/.test(sha256)) await purgePrefix(bucket, layoutPrefix(user.id, sha256.slice(0, USER_BOOK_HEX_LENGTH))).catch(() => 0)
  return response
}

async function defaultFetchAnthropic(payload: Record<string, unknown>, apiKey: string): Promise<Response> {
  return fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(payload),
  })
}

const ok = (data: LayoutResponse, request: Request) => Response.json(data, { status: 200, headers: { ...corsHeaders(request), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })

/** Every kept batch of a book under one rules version: its pages, and how many pages of the book have been labelled in all. */
async function keptLabels(bucket: R2Bucket, userId: string, bookHex: string, rules: number | null): Promise<{ pages: LayoutPageLabels[]; labelled: number }> {
  const prefix = layoutPrefix(userId, bookHex)
  const want = rules === null ? null : `${prefix}v${LAYOUT_VERSION}-r${rules}/`
  const pages: LayoutPageLabels[] = []
  let labelled = 0
  let cursor: string | undefined
  do {
    const list = await bucket.list({ prefix, cursor, limit: 1000, include: ['customMetadata'] })
    for (const object of list.objects) {
      labelled += Number(object.customMetadata?.pages) || 0
      if (!want || !object.key.startsWith(want)) continue
      const body = await bucket.get(object.key)
      const kept = body ? await body.json().catch(() => null) as { pages?: unknown } | null : null
      for (const page of Array.isArray(kept?.pages) ? kept.pages : []) if (isLayoutPageLabels(page)) pages.push(page)
    }
    cursor = list.truncated ? list.cursor : undefined
  } while (cursor)
  return { pages: pages.sort((a, b) => a.page - b.page), labelled }
}

export async function handlePdfLayout(request: Request, env: PdfLayoutEnv, ctx: ExecutionContext, deps: PdfLayoutDeps): Promise<Response> {
  // Dark: nothing here exists until the switch is on.
  if (!pdfLayoutOn(env)) return jsonResponse({ error: 'Not found' }, 404, request)
  const url = new URL(request.url)
  const rest = url.pathname.slice(PDF_LAYOUT_ROUTE.length)
  const get = request.method === 'GET' && /^\/[0-9a-f]{24,64}$/.test(rest)
  if (!get && !(request.method === 'POST' && rest === '')) return jsonResponse({ error: rest === '' || get ? 'Method not allowed' : 'Not found' }, rest === '' ? 405 : 404, request)
  const bucket = env.USER_BOOKS
  const apiKey = env.ANTHROPIC_API_KEY
  if (!bucket || !apiKey) return jsonResponse({ error: 'Service unavailable' }, 503, request)
  const user = await deps.verifyUser(env, request)
  if (!user || !isValidUUID(user.id)) return jsonResponse({ error: 'Authentication required' }, 401, request)
  if (!await deps.checkRateLimit(`pdf-layout:${user.id}`, env.RATE_LIMIT, PDF_LAYOUT_RATE_PER_MINUTE)) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again in a minute.' }, 429, request)
  }
  // Premium only: without it the device is told before it sends any text.
  if (await deps.premiumAccess(user.id).catch(() => null) !== true) return jsonResponse({ error: 'premium_required' }, 403, request)

  if (get) {
    const rules = Number(url.searchParams.get('rules'))
    if (!Number.isInteger(rules) || rules < 1 || rules > 999) return jsonResponse({ error: 'Invalid rules' }, 400, request)
    const hex = await ownedBookHex(bucket, user.id, rest.slice(1))
    if (!hex) return jsonResponse({ error: 'Not found' }, 404, request)
    return ok({ pages: (await keptLabels(bucket, user.id, hex, rules)).pages }, request)
  }

  const declared = Number(request.headers.get('content-length') || '0')
  if (declared > MAX_BODY_BYTES) return jsonResponse({ error: 'Request too large' }, 413, request)
  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) return jsonResponse({ error: 'Request too large' }, 413, request)
  let parsed: ReturnType<typeof parseLayoutRequest>
  try { parsed = parseLayoutRequest(JSON.parse(raw)) } catch { return jsonResponse({ error: 'Invalid JSON' }, 400, request) }
  if (!parsed) return jsonResponse({ error: 'Invalid layout request' }, 400, request)
  // Owner only: the book must be a file stored under the caller's own prefix.
  const hex = await ownedBookHex(bucket, user.id, parsed.book)
  if (!hex) return jsonResponse({ error: 'Not found' }, 404, request)

  // Labelled once: this batch kept for this file, rules and layout version (and the same blocks) is answered as kept.
  const first = parsed.pages[0].n, last = parsed.pages.at(-1)!.n
  const key = batchKey(user.id, hex, parsed.rules, first, last)
  const stored = await bucket.get(key)
  if (stored) {
    const kept = await stored.json().catch(() => null) as { pages?: unknown } | null
    const pages = (Array.isArray(kept?.pages) ? kept.pages : []).filter(isLayoutPageLabels)
    const sigs = new Map(parsed.pages.map(page => [page.n, page.sig]))
    if (pages.length && pages.every(page => sigs.get(page.page) === page.sig)) return ok({ pages }, request)
  }
  // The per-book cap: pages labelled so far, under any rules, and this batch.
  const { labelled } = await keptLabels(bucket, user.id, hex, null)
  if (labelled + parsed.pages.length > PDF_LAYOUT_MAX_PAGES) return jsonResponse({ error: 'book_cap' }, 429, request)

  const payload = buildLayoutRequest(parsed.pages, PDF_LAYOUT_MODEL)
  const estimate = estimateAiCostMicros({ inputChars: String(JSON.stringify(payload)).length, maxTokens: layoutMaxTokens(parsed.pages) })
  if (!deps.reserveGuestSpend || !await deps.reserveGuestSpend(estimate)) return jsonResponse(aiRestingBody(deps.reserveGuestSpend ? 'guest_ceiling' : 'ceiling_unavailable'), 503, request)
  const meter = createAiMeter(env, ctx, { userId: user.id, guest: ledgerGuestKey(request) }, { feature: 'ocr', bookId: 'userbook', model: PDF_LAYOUT_MODEL })
  try {
    const response = await (deps.fetchAnthropic ?? defaultFetchAnthropic)(payload, apiKey)
    if (!response.ok) {
      if (response.status === 402 || response.status === 429) return jsonResponse(aiRestingBody(providerRestingCause(response.status)), 503, request)
      return jsonResponse({ error: 'Layout unavailable' }, 502, request)
    }
    const message = await response.json() as { usage?: Record<string, number>; stop_reason?: string }
    meter.anthropic(message.usage)
    const answer = readLayoutAnswer(message, parsed.pages)
    console.log(JSON.stringify({ event: 'pdf_layout_usage', pages: parsed.pages.length, stop: message.stop_reason ?? null, answered: answer.ok ? answer.pages.length : 0, reason: answer.ok ? null : answer.reason, input_tokens: message.usage?.input_tokens ?? 0, cache_read_tokens: message.usage?.cache_read_input_tokens ?? 0, output_tokens: message.usage?.output_tokens ?? 0 }))
    // A refusal, a reply cut at max_tokens or one that does not parse: no labels, nothing kept.
    if (!answer.ok || !answer.pages.length) return ok({ pages: [] }, request)
    await bucket.put(key, JSON.stringify({ v: LAYOUT_VERSION, rules: parsed.rules, model: PDF_LAYOUT_MODEL, pages: answer.pages }), {
      httpMetadata: { contentType: 'application/json' },
      customMetadata: { pages: String(parsed.pages.length) },
    }).catch(() => null)
    return ok({ pages: answer.pages }, request)
  } catch {
    return jsonResponse({ error: 'Layout unavailable' }, 502, request)
  }
}
