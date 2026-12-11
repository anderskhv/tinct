import { LIBRARY_ENTRY_PATH } from './libraryTwoRelease'
import { TEMPORARY_EDITION_HOLDS, editionHold, isBookTemporarilyHeld, TEMPORARY_HOLD_NOTICE } from '../../data/editionAvailability'
import { GENERATED_BOOK_META, HOME_BOOK_LINKS, HOME_SHELF_LINKS, type BookMetaEntry } from '../../data/bookMetaGenerated'
import { isLabPath, legacyLabPageRedirect } from '../../lab/labRoute'
import { htmlEscape } from '../lib/html'
import { jsonLd } from '../../seo/structuredData'
import { isPublicBookId } from '../../../public/lab/public-books.js'
import { composeBookLibraryPage, prefillLibraryHero, readGeneratedBookPage, type GeneratedBookPage } from '../lib/bookLibraryPage'
import { withStaticCache } from '../lib/staticCache'
import { PLAY_BOOK_PAGE_PREFIX, isFirstScene, isScenePage, playBookPagePath, scenePageForChapter } from '../lib/scenePages'
import { DANISH_UNIT_RE, NUDANSK_LINK_PREFIX, nudanskBookForSlug } from '../../seo/nudanskLinks'
import { DANISH_PACK_PREFIX, danishBookPagePath, danishPageEntry } from '../lib/danishPages'
import { DANISH_AUTHOR_NAMES, danishTitlesFor } from '../../data/danishTitles'
import { CHAPTER_PACK_PREFIX, bookPageEntry, chapterPageEntry, chapterPageFromPack, hasChapterPages, shelfHubIndexable } from '../lib/chapterPages'
import { legacyChapterBody, legacyChapterRequest } from '../lib/legacyChapterFile'

export type SeoEnv = {
  INDEXNOW_KEY?: string
  ASSETS: { fetch: (request: Request) => Promise<Response> }
}

const INDEXNOW_KEY_RE = /^[A-Za-z0-9-]{8,128}$/

// ===== Security Headers =====

// X-Frame-Options is SAMEORIGIN (was DENY) so the landing page can embed the
// SPA in an iframe for the live product demo. Same-origin only — third-party
// sites still can't frame us. CSP `frame-src` and `frame-ancestors` are
// also relaxed to 'self' for the same reason.
// `img-src blob:` draws the figures of a reader's own book from this device
// (object URLs, app/src/lab/labFigures.ts); nothing is fetched for them.
// Omarchy exposes only its read-only palette at this exact loopback port/path.
// Keep browser local-network permission and the bridge's Host/Origin checks.
export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self' http://127.0.0.1:47653/theme https://yazjyiqsxjystvpkyouk.supabase.co wss://yazjyiqsxjystvpkyouk.supabase.co https://api.stripe.com wss://api.x.ai wss://tinct.app; img-src 'self' data: blob:; media-src 'self' blob: mediastream:; frame-src 'self' https://js.stripe.com; frame-ancestors 'self'",
}

// ===== Bot UA Blocklist (KV-free first line of defence) =====

// Returns 403 to known training/scraper bots BEFORE any KV touch. Many of
// these ignore robots.txt; they were the dominant source of overnight KV
// writes (Anders hit 50% of free-tier daily quota at night with zero real
// users). Per-IP rate-limiting amplified the cost since rotating-IP bots
// each minted a fresh KV entry. A simple UA reject costs zero KV ops.
const BLOCKED_BOT_UA_FRAGMENTS = [
  'CCBot', 'Omgilibot', 'FacebookBot', 'meta-externalagent',
  'Bytespider', 'Amazonbot', 'DataForSeoBot', 'AhrefsBot', 'SemrushBot',
  'MJ12bot', 'DotBot', 'PetalBot', 'YandexBot', 'Applebot-Extended',
  'cohere-ai', 'Diffbot', 'ImagesiftBot', 'TurnitinBot', 'magpie-crawler',
]
export function isBlockedBot(request: Request): boolean {
  const ua = request.headers.get('user-agent') || ''
  if (!ua) return false
  for (const fragment of BLOCKED_BOT_UA_FRAGMENTS) {
    if (ua.includes(fragment)) return true
  }
  return false
}

// Hand-written per-book meta, which wins over the generated entry (bookMetaGenerated.ts). Empty since
// 16 Nov 2026: the Odyssey's stale entry ("…Modern Translation, AI Companion, Audiobook | Tinct") was
// removed, so it is titled like every other book.
const BOOK_META: Record<string, BookMetaEntry & { image?: string }> = {}

// The home page (/): its title and its one h1 (SEO audit, 1 Dec 2026). Since 10 Dec 2026 (SEO Week 1, Anders) the
// title is "Tinct: classics in modern English beside the original" and the h1 shows above the featured book.
export const HOME_TITLE = 'Tinct: classics in modern English beside the original'
export const HOME_H1 = 'Read classic books in modern English'
/** Tinct's own profiles (Anders's brand channels, confirmed 10 Dec 2026), as the Organization's sameAs. */
export const HOME_SAME_AS = ['https://www.instagram.com/tinctapp/', 'https://www.tiktok.com/@tinct.app', 'https://www.youtube.com/@Tinct']
/**
 * Who runs Tinct and the site itself, as schema.org data on the home page. Every fact is on the site already: the
 * operator, Copenhagen, Denmark and contact@tinct.app in terms.html §1; the logo is the brand's touch icon; sameAs,
 * Tinct's own confirmed profiles.
 */
export const HOME_JSON_LD = jsonLd({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization', '@id': 'https://tinct.app/#organization', name: 'Tinct', url: 'https://tinct.app',
      logo: 'https://tinct.app/brand/20260921/apple-touch-icon.png', email: 'contact@tinct.app',
      legalName: 'Tinct ApS',
      founder: { '@type': 'Person', name: 'Anders K. Hvelplund' },
      address: { '@type': 'PostalAddress', addressLocality: 'Copenhagen', addressCountry: 'DK' },
      sameAs: HOME_SAME_AS,
    },
    {
      '@type': 'WebSite', '@id': 'https://tinct.app/#website', name: 'Tinct', url: 'https://tinct.app/', inLanguage: 'en',
      publisher: { '@id': 'https://tinct.app/#organization' },
    },
  ],
})

/**
 * Plain links on the home page (SEO Week 1, 10 Dec 2026): its covers are drawn by the library's script, so a crawler
 * reading the HTML finds no book there. The footer lists the indexable shelf hubs and, folded, every book's page
 * (bookMetaGenerated.ts, from scripts/generate-sitemap.cjs).
 */
export const HOME_LINKS_HTML = `<nav aria-label="Shelves"><ul>${HOME_SHELF_LINKS.map(([id, title]) => `<li><a href="/read/shelf/${id}">${htmlEscape(title)}</a></li>`).join('')}</ul></nav>`
  + `<nav class="site-footer-books" aria-label="All books"><details><summary>All books</summary><ul>${HOME_BOOK_LINKS.map(([id, title]) => `<li><a href="/read/${id}">${htmlEscape(title)}</a></li>`).join('')}</ul></details></nav>`

// The shared link preview for every page that is not a book (option 6, Anders 25 Nov 2026); made by scripts/seo/generate-og-image.cjs.
const BRAND_IMAGE = 'https://tinct.app/brand/20261125/share-tinct-1200x630.jpg'
const BRAND_INSTALL = "  <link rel=\"icon\" href=\"/brand/20260921/favicon.svg\" type=\"image/svg+xml\">\n  <link rel=\"icon\" href=\"/brand/20260921/favicon.ico\" sizes=\"any\">\n  <link rel=\"apple-touch-icon\" href=\"/brand/20260921/apple-touch-icon.png\" sizes=\"180x180\">\n  <link rel=\"manifest\" href=\"/brand/manifest.webmanifest\">\n"
/** Filter navigation cards only; the preserved reading text is never rewritten. */
export function filterHeldDiscoveryCards(html: string): string {
  return html.replace(/<a\b[^>]*class=["'][^"']*\bguide-card\b[^"']*["'][^>]*>[\s\S]*?<\/a>/gi, card => {
    const bookId = card.match(/href=["']\/read\/([a-z0-9-]+)(?:[/?#"'])/i)?.[1]
    if (bookId && isBookTemporarilyHeld(bookId)) return ''
    return bookId === 'faust-part-1'
      ? card.replace(/href=["'][^"']*["']/i, 'href="/read/faust-part-1"')
      : card
  })
}
/** Public metadata uses only the catalogue, never saved passages or chat. */
function brandedHtml(html: string, bookId?: string, bookPage = false, share?: { image: string; alt: string }): string {
  const meta = !share && bookId && PUBLIC_BOOK_IDS.has(bookId) ? BOOK_META[bookId] || GENERATED_BOOK_META[bookId] : undefined
  // A book's link preview card (1200×630, its cover beside its title; scripts/generate-brand-cards.mjs). A new folder
  // when the covers change (20261201: the approved covers), so link-preview caches fetch the new card.
  const image = share ? share.image : meta ? `https://tinct.app/brand/20261201/books/${bookId}.jpg` : BRAND_IMAGE
  const alt = share ? share.alt : meta ? `${meta.bookName} by ${meta.author} — read with Tinct` : 'Tinct — No text is beyond you.'
  let next = filterHeldDiscoveryCards(html).replace(/<link\b[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon|manifest)["'][^>]*>\s*/gi, '')
    .replace(/<meta\b[^>]*(?:property|name)=["'](?:og:image(?::[^"']*)?|twitter:image(?::[^"']*)?|twitter:card)["'][^>]*>\s*/gi, '')
  const tags = `<meta property="og:image" content="${image}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${htmlEscape(alt)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${image}"><meta name="twitter:image:alt" content="${htmlEscape(alt)}">`
  if (meta && bookPage) next = next.replace(/<title>[^<]*<\/title>/, `<title>${htmlEscape(meta.title)}</title><meta property="og:title" content="${htmlEscape(meta.bookName)}"><meta property="og:description" content="${htmlEscape(meta.description)}">`)
  return next.replace('</head>', BRAND_INSTALL + tags + '</head>')
}

/**
 * The fetchers that build a link's preview card in a post or a chat (X, Facebook and Instagram, LinkedIn, Slack,
 * Discord, Telegram, WhatsApp, iMessage, Reddit, Pinterest, Skype, Mastodon, Bluesky, Signal-style unfurlers).
 * Some do not follow a redirect for the card. Search engines are not here: they follow redirects, and the book's
 * page for them is /read/{bookId}.
 */
const LINK_PREVIEW_FETCHERS = /twitterbot|facebookexternalhit|facebot|meta-externalagent|linkedinbot|slackbot|slack-imgproxy|discordbot|telegrambot|whatsapp|applebot|redditbot|pinterest|skypeuripreview|mastodon|bluesky|cardyb|embedly|iframely|vkshare|snapchat|bitlybot|tumblr/i

export function isLinkPreviewFetcher(request: Request): boolean {
  return LINK_PREVIEW_FETCHERS.test(request.headers.get('User-Agent') || '')
}

/**
 * A bare book link's page for a link-preview fetcher: the book's card (title, description, image), its canonical
 * book page, and a refresh to the library for anyone who opens it.
 */
function bookLinkPreviewPage(requestMethod: string, bookId: string, destination: string): Response {
  const meta = BOOK_META[bookId] || GENERATED_BOOK_META[bookId]
  const html = brandedHtml('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tinct</title>'
    + `<link rel="canonical" href="https://tinct.app/read/${encodeURIComponent(bookId)}">`
    + `<meta name="description" content="${htmlEscape(meta?.description || '')}">`
    + `<meta property="og:url" content="https://tinct.app/read/${encodeURIComponent(bookId)}"><meta property="og:type" content="book"><meta property="og:site_name" content="Tinct">`
    + `<meta http-equiv="refresh" content="0; url=${htmlEscape(destination)}"></head>`
    + `<body><a href="${htmlEscape(destination)}">${htmlEscape(meta?.bookName || 'Tinct')}</a></body></html>`, bookId, true)
  return new Response(requestMethod === 'HEAD' ? null : html, {
    status: 200,
    headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'User-Agent' },
  })
}

const PUBLIC_BOOK_IDS = new Set([...Object.keys(GENERATED_BOOK_META), ...Object.keys(BOOK_META)])
// Discovery metadata intentionally omits whole-book holds. Retained JSON must
// still pass the asset allowlist so existing readers can recover their data.
const CONTENT_BOOK_IDS = new Set([...PUBLIC_BOOK_IDS, ...Object.keys(TEMPORARY_EDITION_HOLDS).map(identity => identity.split('/')[0])])

/** Static public pages (book pages, the hub, About, Credits, Privacy, Terms): short public cache. Per-user pages stay no-store. */
const PUBLIC_PAGE_CACHE = 'public, max-age=300, stale-while-revalidate=86400'
const PUBLIC_STATIC_PAGES = new Set(['/about', '/about/', '/credits', '/credits/', '/story', '/story/', '/privacy', '/privacy/', '/terms', '/terms/', '/byob', '/byob/', '/copyright', '/copyright/'])

async function serveStaticHtml(
  requestMethod: string,
  request: Request,
  url: URL,
  pathname: string,
  env: SeoEnv,
): Promise<Response | null> {
  const assetUrl = new URL(url.toString())
  assetUrl.pathname = pathname
  assetUrl.search = ''
  const assetResp = await env.ASSETS.fetch(new Request(assetUrl.toString(), request))
  if (assetResp.status !== 200) return null

  const bookId = pathname.match(/^\/read\/([a-z0-9-]+)\//)?.[1]
  const newResp = new Response(requestMethod === 'HEAD' ? null : brandedHtml(await assetResp.text(), bookId), assetResp)
  for (const header of ['Content-Length','Content-Encoding','ETag']) newResp.headers.delete(header)
  newResp.headers.set('Cache-Control', PUBLIC_PAGE_CACHE)
  newResp.headers.set('Vary', 'Cookie')
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    newResp.headers.set(key, value)
  }
  return newResp
}

// Branded 404. An unknown URL used to fall through to the React SPA shell
// with a 200, so a mistyped address or an old share link silently landed the
// visitor in the legacy reader app. Serve the committed /404.html instead,
// with a real 404 status, and keep a minimal inline copy as the last resort
// in case the asset is missing from a build.
const INLINE_NOT_FOUND_HTML = `<!doctype html><html lang="en"><head><meta charset="UTF-8">`
  + `<meta name="viewport" content="width=device-width, initial-scale=1">`
  + `<meta name="robots" content="noindex, noarchive"><title>Page not found \u2014 Tinct</title>`
  + `<link rel="stylesheet" href="/fonts/tinct-fonts.css">`
  + `<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#071723;`
  + `color:#f4eddf;font-family:'EB Garamond',Georgia,serif;text-align:center;padding:24px}`
  + `h1{font-family:'Playfair Display',Georgia,serif;font-weight:500;font-size:clamp(30px,6vw,46px);margin:0 0 16px}`
  + `a{color:#f4eddf}</style></head><body><main><p>Tinct.</p>`
  + `<h1>This page isn\u2019t on the shelf.</h1>`
  + `<p><a href="/read/">Browse the library</a></p></main></body></html>`

/** A request for a missing file (image, script, manifest) stays a plain 404. */
function missingFileResponse(requestMethod: string): Response {
  return new Response(requestMethod === 'HEAD' ? null : 'Not found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, noarchive',
    },
  })
}

/**
 * The address of a redirect with the request's own query carried over (11 Dec 2026): campaign tags (utm_*,
 * gclid and the other click ids) and share parameters (`ref`) must reach the page the visitor lands on, or the
 * landing loses its attribution. The target's own parameters win (the book named by the path); `skip` names
 * request parameters with an in-app meaning that the target already replaces.
 */
export function withRequestQuery(target: URL, from: URL, skip: readonly string[] = []): string {
  for (const [key, value] of from.searchParams) {
    if (!skip.includes(key) && !target.searchParams.has(key)) target.searchParams.append(key, value)
  }
  return target.pathname + target.search
}

/** The parameters of older in-app /read/{book} links; their redirects set their own meaning for them. */
const LEGACY_BOOK_LINK_PARAMS = ['chapter', 'edition', 'from', 'view', 'compare', 'split'] as const

async function serveNotFound(
  requestMethod: string,
  url: URL,
  env: SeoEnv,
  status = 404,
): Promise<Response> {
  let html = INLINE_NOT_FOUND_HTML
  try {
    const assetResp = await env.ASSETS.fetch(new Request(`${url.origin}/404.html`))
    if (assetResp.ok) {
      const body = await assetResp.text()
      if (body.trim()) html = body
    }
  } catch {
    // fall back to the inline page
  }
  const resp = new Response(requestMethod === 'HEAD' ? null : html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
  resp.headers.set('Cache-Control', 'no-store')
  resp.headers.set('X-Robots-Tag', 'noindex, noarchive')
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    resp.headers.set(key, value)
  }
  return resp
}

export const serveNotFoundForTest = serveNotFound

function isLabPathname(pathname: string): boolean {
  return isLabPath(pathname)
}

// Public page URL -> the static asset page that answers it. The address bar
// keeps the public URL; the asset folder is never a navigation target.
const LAB_PRE_READER_PATHS = new Map([
  ['/library', LIBRARY_ENTRY_PATH],
  ['/library/', LIBRARY_ENTRY_PATH],
  ['/sign-in', '/lab/sign-in/'],
  ['/sign-in/', '/lab/sign-in/'],
])

/**
 * An HTML page under /lab (the design-system reference, a demo) answers with X-Robots-Tag: noindex. Its
 * scripts and styles do not: robots.txt allows /lab/*.js and /lab/*.css so a crawler can render the book pages.
 */
function labPageNoindex(url: URL, response: Response): Response {
  const html = /\.html?$/i.test(url.pathname) || (response.headers.get('Content-Type') || '').includes('text/html')
  if (!html) return response
  const result = new Response(response.body, response)
  result.headers.set('X-Robots-Tag', 'noindex, noarchive')
  return result
}

function isLabStaticAssetPath(pathname: string): boolean {
  return /^\/lab\/[^/]+\.[a-z0-9]+$/i.test(pathname)
    || /^\/lab\/prefaces\/[a-z0-9-]+\.json$/.test(pathname)
}

/**
 * The Conjecture Institute link (approved mockup, 26 Nov 2026): /conjecture is the library page with the
 * Conjecture hero (public/lab/library_2/conjecture-hero.js reads the address), its own title, description and
 * share image. The address bar keeps /conjecture; signed-in readers get the same library, never the landing page.
 * `/library?collection=conjecture` is the same page and carries the same preview.
 */
export const CONJECTURE_PATH = '/conjecture'
export const CONJECTURE_SHARE = {
  title: 'Conjecture Institute on Tinct',
  description: 'The Sovereign Child, Lords of the Cosmos, Bold Conjectures I and II, The Farthest Reaches.',
  image: 'https://tinct.app/brand/20261126/share-conjecture-1200x630.jpg',
  alt: 'Conjecture Institute on Tinct: five books on the reading table',
}
export function isConjectureRequest(url: URL): boolean {
  return /^\/conjecture\/?$/.test(url.pathname) || (/^\/library\/?$/.test(url.pathname) && url.searchParams.get('collection') === 'conjecture')
}
async function serveConjecturePage(requestMethod: string, url: URL, env: SeoEnv): Promise<Response | null> {
  const assetUrl = new URL(url.toString())
  assetUrl.pathname = LIBRARY_ENTRY_PATH
  assetUrl.search = ''
  const labResp = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: requestMethod }))
  if (!labResp.ok) return null
  const { title, description, image, alt } = CONJECTURE_SHARE
  const tags = `<meta name="description" content="${htmlEscape(description)}"><link rel="canonical" href="https://tinct.app${CONJECTURE_PATH}">`
    + `<meta property="og:title" content="${htmlEscape(title)}"><meta property="og:description" content="${htmlEscape(description)}"><meta property="og:url" content="https://tinct.app${CONJECTURE_PATH}"><meta property="og:type" content="website"><meta property="og:site_name" content="Tinct">`
    + `<meta name="twitter:title" content="${htmlEscape(title)}"><meta name="twitter:description" content="${htmlEscape(description)}">`
  const html = requestMethod === 'HEAD' ? null : brandedHtml((await labResp.text())
    .replace(/<title>[^<]*<\/title>/i, `<title>${htmlEscape(title)}</title>`)
    .replace('</head>', tags + '</head>'), undefined, true, { image, alt })
  const newResp = new Response(html, labResp)
  for (const header of ['Content-Length','Content-Encoding','ETag']) newResp.headers.delete(header)
  newResp.headers.set('Content-Type', 'text/html; charset=utf-8')
  newResp.headers.set('Cache-Control', 'no-store')
  newResp.headers.set('X-Robots-Tag', 'noindex, noarchive')
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) newResp.headers.set(key, value)
  return newResp
}
export const serveConjecturePageForTest = serveConjecturePage

/** The canonical of /library?book={id}: the book's page where it has one, else the library's (/read/). */
export function libraryCanonical(bookId: string | undefined): string {
  const id = bookId?.toLowerCase()
  return id && PUBLIC_BOOK_IDS.has(id) && !isBookTemporarilyHeld(id) ? `https://tinct.app/read/${id}` : 'https://tinct.app/read/'
}

async function serveLabPreReader(
  requestMethod: string,
  url: URL,
  env: SeoEnv,
  assetPath: string,
): Promise<Response | null> {
  // Cloudflare Assets applies html_handling to binding fetches. Requesting
  // /lab/index.html is therefore canonicalized to /lab/ with a 307, which is
  // not an `ok` response and previously caused this route to fall through to
  // the React reader shell. Fetch the canonical directory URL directly.
  const assetUrl = new URL(url.toString())
  assetUrl.pathname = assetPath
  const labResp = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: requestMethod }))
  if (!labResp.ok) return null

  // A book link puts that book in the library's hero from the first paint.
  const bookId = url.searchParams.get('book') || undefined
  let html = requestMethod === 'HEAD' ? '' : await labResp.text()
  const linked = assetPath === LIBRARY_ENTRY_PATH && bookId && requestMethod !== 'HEAD' ? await loadGeneratedBookPage(url, env, bookId) : null
  if (linked) html = prefillLibraryHero(html, linked.hero)
  // /library?book={id} is a share and app address, never indexed: it names the book's public page as its canonical,
  // and the bare /library names the library's (SEO Week 1, 10 Dec 2026).
  if (/^\/library\/?$/.test(url.pathname) && html) {
    html = html.replace(/<link rel="canonical"[^>]*>/i, '').replace('</head>', `<link rel="canonical" href="${libraryCanonical(bookId)}"></head>`)
  }
  const newResp = new Response(requestMethod === 'HEAD' ? null : brandedHtml(html, bookId, true), labResp)
  for (const header of ['Content-Length','Content-Encoding','ETag']) newResp.headers.delete(header)
  newResp.headers.set('Cache-Control', 'no-store')
  newResp.headers.set('X-Robots-Tag', 'noindex, noarchive')
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    newResp.headers.set(key, value)
  }
  return newResp
}

export function serveNotFoundPage(request: Request, env: SeoEnv): Promise<Response> {
  return serveNotFound(request.method, new URL(request.url), env)
}

/** The generated book page's hero, search tags and text, when the book has one. */
async function loadGeneratedBookPage(url: URL, env: SeoEnv, bookId: string): Promise<GeneratedBookPage | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(bookId) || !PUBLIC_BOOK_IDS.has(bookId)) return null
  try {
    const resp = await env.ASSETS.fetch(new Request(`${url.origin}/read/${bookId}/book`))
    if (resp.status !== 200) return null
    return readGeneratedBookPage(await resp.text(), bookId)
  } catch {
    return null
  }
}

/**
 * `/read/<id>`, the URL that is shared: the library with this book in the hero,
 * as `/library?book=<id>` shows it, carrying the book page's title,
 * description, canonical, preview tags and crawlable text. Null when either
 * page is missing, so the static book page still answers.
 */
async function serveBookLibraryPage(requestMethod: string, url: URL, env: SeoEnv, bookId: string): Promise<Response | null> {
  const book = await loadGeneratedBookPage(url, env, bookId)
  if (!book) return null
  const libraryUrl = new URL(url.toString())
  libraryUrl.pathname = LIBRARY_ENTRY_PATH
  libraryUrl.search = ''
  const library = await env.ASSETS.fetch(new Request(libraryUrl.toString()))
  if (!library.ok) return null
  const html = brandedHtml(composeBookLibraryPage(await library.text(), book), bookId)
  // Public page: a short cache. Signed-in readers are redirected instead (the
  // tinct_auth cookie), so the cached copy varies by cookie.
  const resp = new Response(requestMethod === 'HEAD' ? null : html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': PUBLIC_PAGE_CACHE, Vary: 'Cookie' },
  })
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) resp.headers.set(key, value)
  return resp
}

/**
 * `/read/<id>` for a book with chapter pages (page 0 of its first pack) or scene pages (the play's book page):
 * the first chapter or scene under the book's header. Null when the book has neither, so the library page answers.
 */
async function serveReadingBookPage(requestMethod: string, url: URL, env: SeoEnv, bookId: string): Promise<Response | null> {
  const entry = bookPageEntry(bookId)
  let page: string | null = null
  if (entry) {
    const packResp = await env.ASSETS.fetch(new Request(`${url.origin}${entry.pack}`))
    page = packResp.ok ? chapterPageFromPack(await packResp.text(), 0) : null
  } else {
    const path = playBookPagePath(bookId)
    const playResp = path ? await env.ASSETS.fetch(new Request(`${url.origin}${path}`)) : null
    page = playResp?.status === 200 ? await playResp.text() : null
  }
  if (!page) return null
  const resp = new Response(requestMethod === 'HEAD' ? null : brandedHtml(page, bookId), {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': PUBLIC_PAGE_CACHE, Vary: 'Cookie' },
  })
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) resp.headers.set(key, value)
  return resp
}

async function serveLabDemo(
  requestMethod: string,
  url: URL,
  env: SeoEnv,
): Promise<Response | null> {
  const appResp = await env.ASSETS.fetch(new Request(`${url.origin}/app.html`))
  if (!appResp.ok) return null

  const html = await appResp.text()
  const withRobots = withTryDemo(url, html.includes('name="robots"')
    ? html
    : html.replace(/<head([^>]*)>/i, '<head$1>\n  <meta name="robots" content="noindex, noarchive">'))
  const newResp = new Response(requestMethod === 'HEAD' ? null : brandedHtml(withRobots, url.searchParams.get('book') || undefined, true), {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
  newResp.headers.set('Cache-Control', 'no-store')
  newResp.headers.set('X-Robots-Tag', 'noindex, noarchive')
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    newResp.headers.set(key, value)
  }
  return newResp
}

export const serveLabDemoForTest = serveLabDemo

/**
 * The /try page's reader (`/reader?demo=try`, docs/try-page/BRIEF.md): its demo-mode script runs first in the head,
 * before the reader's boot script and bundle, so storage and writes are contained from the first line
 * (public/lab/try/reader-demo.js; it does nothing unless /try frames it). Any other reader address is unchanged.
 */
export const TRY_DEMO_SCRIPT = '/lab/try/reader-demo.js'
export function withTryDemo(url: URL, html: string): string {
  if (url.searchParams.get('demo') !== 'try') return html
  return html.replace(/<head([^>]*)>/i, `<head$1>\n  <script src="${TRY_DEMO_SCRIPT}"></script>`)
}

/**
 * The Try page became the About page (Anders, 19 Nov 2026): public/about.html, served at /about like the other static
 * public pages (indexable, in the sitemap, no signed-in redirect). /try, /try.html and /try/ answer with a permanent
 * redirect to /about that keeps the query string, so ad and launch links (`?ref=…`) still land and count.
 */
function redirectTryToAbout(url: URL): Response {
  return new Response(null, { status: 301, headers: { Location: '/about' + url.search, 'Cache-Control': 'public, max-age=3600' } })
}

/**
 * The modern-English page (docs/modern-english/BUILD-BRIEF.md; built from the registry into public/modern-english.html
 * by scripts/seo/build-modern-english.mjs). Listed since 23 Nov 2026 (Anders): indexable, in the sitemap,
 * linked from the shelf pages and llms.txt. Signed-in readers may see it.
 */
const MODERN_ENGLISH_PAGE_PATH = '/modern-english'
/** Its Danish sibling (public/nudansk.html, same generator), listed since 26 Nov 2026 (Anders), served the same way. */
const NUDANSK_PAGE_PATH = '/nudansk'
/**
 * The Shakespeare page (public/shakespeare.html, built by scripts/seo/build-shakespeare.mjs from src/seo/shakespearePage.ts;
 * mockup approved by Anders, 27 Nov 2026), served the same way: indexable, in the sitemap, and signed-in readers may see it.
 */
const SHAKESPEARE_PAGE_PATH = '/shakespeare'
async function serveModernEnglishPage(request: Request, url: URL, env: SeoEnv, pagePath: string = MODERN_ENGLISH_PAGE_PATH): Promise<Response> {
  if (url.pathname !== pagePath) {
    return new Response(null, { status: 301, headers: { Location: pagePath + url.search, 'Cache-Control': 'public, max-age=3600' } })
  }
  const page = await serveStaticHtml(request.method, request, url, pagePath, env)
  if (!page) return serveNotFound(request.method, url, env)
  return page
}
/**
 * `/nudansk/<a book's Danish title>` (seo/nudanskLinks.ts). Since 1 Dec 2026 (Anders: "google and bing need access to
 * danish books too") it is the book's Danish page (seo/danishPages.ts: its first chapter or scene under the book's
 * head, built in packs like the chapter pages), and `/nudansk/<title>/kapitel-N` (or a play's `akt-A-scene-S`) a
 * chapter or scene; the same page for everyone, signed in or not. Every other name of the book (another Danish
 * title, the English title, the id), a capital, `.html` or a trailing slash answers one permanent redirect to that
 * address. A book the build wrote no Danish page for still opens in free mode in Danish (302, as before); a name
 * that is no book goes to /nudansk.
 */
async function serveNudanskBook(request: Request, url: URL, env: SeoEnv): Promise<Response> {
  const rest = url.pathname.slice(NUDANSK_LINK_PREFIX.length)
  const [rawName = '', rawUnit = '', ...extra] = rest.replace(/(?:\.html)?\/*$/, '').split('/')
  const bookId = rawName ? nudanskBookForSlug(rawName) : null
  const bookPath = bookId ? danishBookPagePath(bookId) : null
  if (!bookId || extra.length) return new Response(null, { status: 302, headers: { Location: NUDANSK_PAGE_PATH, 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' } })
  if (!bookPath) {
    if (rawUnit) return serveNotFound(request.method, url, env)
    return new Response(null, { status: 302, headers: { Location: `/reader?book=${encodeURIComponent(bookId)}&mode=free&ref=nudansk`, 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' } })
  }
  const unit = rawUnit.toLowerCase()
  if (unit && !DANISH_UNIT_RE.test(unit)) return serveNotFound(request.method, url, env)
  const entry = danishPageEntry(bookId, unit)
  if (!entry) return serveNotFound(request.method, url, env)
  // The first chapter or scene is the book page (its canonical): one permanent redirect there (2 Dec 2026).
  const clean = unit && !entry.first ? `${bookPath}/${unit}` : bookPath
  if (url.pathname !== clean) {
    return new Response(null, { status: 301, headers: { Location: clean + url.search, 'Cache-Control': 'public, max-age=86400' } })
  }
  const packResp = await env.ASSETS.fetch(new Request(`${url.origin}${entry.pack}`))
  const page = packResp.ok ? chapterPageFromPack(await packResp.text(), entry.chapter, 'da') : null
  if (!page) return serveNotFound(request.method, url, env)
  // The book's link-preview card, described in Danish (brandedHtml's own alt is English).
  const title = danishTitlesFor(bookId)[0] ?? GENERATED_BOOK_META[bookId]?.bookName ?? BOOK_META[bookId]?.bookName ?? 'Tinct'
  const author = GENERATED_BOOK_META[bookId]?.author ?? BOOK_META[bookId]?.author ?? ''
  const share = { image: `https://tinct.app/brand/20261201/books/${bookId}.jpg`, alt: author ? `${title}, ${DANISH_AUTHOR_NAMES[author.trim()]?.[0] ?? author.replace(/ and /g, ' og ')}` : title }
  const resp = new Response(request.method === 'HEAD' ? null : brandedHtml(page, bookId, false, share), {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': PUBLIC_PAGE_CACHE },
  })
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) resp.headers.set(key, value)
  if (!entry.indexable) resp.headers.set('X-Robots-Tag', 'noindex, follow')
  return resp
}
export const isLabPathnameForTest = isLabPathname

function editionBookIdFromPath(pathname: string): string | null {
  const filename = pathname.split('/').pop() || ''
  if (!filename.endsWith('.json')) return null
  const stem = filename.slice(0, -'.json'.length)
  const matches = [...CONTENT_BOOK_IDS]
    .filter(bookId => stem.startsWith(`${bookId}-`))
    .sort((a, b) => b.length - a.length)
  return matches[0] || null
}


export function handleIndexNowVerification(request: Request, env: SeoEnv): Response | null {
  const url = new URL(request.url)
  if ((request.method === 'GET' || request.method === 'HEAD') && env.INDEXNOW_KEY && INDEXNOW_KEY_RE.test(env.INDEXNOW_KEY)) {
    const keyPath = `/${env.INDEXNOW_KEY}.txt`
    if (url.pathname === keyPath) {
      return new Response(request.method === 'HEAD' ? null : env.INDEXNOW_KEY, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          ...SECURITY_HEADERS,
        },
      })
    }
  }
  return null
}

export async function handleSeoAndStaticRequest(request: Request, env: SeoEnv, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)

  // A temporary availability page preserves old links and content assets.
  // Run before static/cached SEO pages; raw data stays available for recovery.
  const publicBook = url.pathname.match(/^\/(?:read\/)?([a-z0-9-]+)(?:\/.*)?$/)?.[1]
  const queryBook = ['/', '/library', '/app', '/read', '/reader'].includes(url.pathname) ? url.searchParams.get('book') : null
  const holdBook = queryBook || publicBook
  const germanBookLanding = /^\/(?:read\/)?faust-part-1\/?$/.test(url.pathname) && !url.search
  const holdKey = url.searchParams.get('edition') || (queryBook === 'faust-part-1' || germanBookLanding ? 'original-de' : 'original-en')
  if ((request.method === 'GET' || request.method === 'HEAD') && holdBook
      && (isBookTemporarilyHeld(holdBook) || editionHold(holdBook, holdKey))) {
    const recovery = new URL('/reader', url.origin)
    recovery.searchParams.set('heldBook', holdBook)
    recovery.searchParams.set('heldEdition', holdKey)
    for (const key of ['chapter', 'paragraph', 'word']) {
      const value = url.searchParams.get(key)
      if (value && /^\d+$/.test(value)) recovery.searchParams.set(key, value)
    }
    const chapter = url.pathname.match(/\/chapter-(\d+)/)?.[1]
    if (chapter && !recovery.searchParams.has('chapter')) recovery.searchParams.set('chapter', chapter)
    const explicitStart = /^(\d+)\.(\d+)$/.exec(url.searchParams.get('start') || '')
    if (explicitStart && Number(explicitStart[1]) > 0 && Number(explicitStart[2]) > 0) {
      recovery.searchParams.set('chapter', explicitStart[1])
      recovery.searchParams.set('paragraph', String(Number(explicitStart[2]) - 1))
    }
    const reason = editionHold(holdBook, holdKey)?.reason || 'No complete edition is currently available.'
    const title = GENERATED_BOOK_META[holdBook]?.bookName || ({ macbeth: 'Macbeth', 'as-you-like-it': 'As You Like It' } as Record<string, string>)[holdBook] || holdBook
    const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,noarchive"><title>Temporarily unavailable · Tinct</title></head><body><main style="max-width:680px;margin:8vh auto;padding:24px;line-height:1.6"><h1>' + htmlEscape(title) + '</h1><h2>Temporarily unavailable</h2><p>' + htmlEscape(reason) + '</p><p>' + htmlEscape(TEMPORARY_HOLD_NOTICE) + '</p><p><a href="' + htmlEscape(recovery.pathname + recovery.search) + '">Open recovery and saved annotations</a></p><p><a href="/library">Return to the library</a></p></main></body></html>'
    return new Response(request.method === 'HEAD' ? null : html, { status: 200, headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, noarchive' } })
  }
  // These pre-existing English SEO excerpts cannot represent the retained German edition.
  // Preserve the explicit German choice and route it to the current reader entry.
  if ((request.method === 'GET' || request.method === 'HEAD') && holdBook === 'faust-part-1'
      && holdKey === 'original-de' && /^\/read\/faust-part-1\/.+/.test(url.pathname)) {
    const target = new URL('/library', url.origin)
    target.searchParams.set('book', holdBook)
    target.searchParams.set('edition', holdKey)
    target.searchParams.set('view', 'book-detail')
    return new Response(null, { status: 302, headers: { Location: target.pathname + target.search, 'Cache-Control': 'no-store' } })
  }
    // Static JSON content (editions, onboarding, threads) — serve via the
    // Cloudflare Cache API so repeat hits don't re-execute the worker.
    //
    // Do not send wildcard CORS here. The app reads this data same-origin, so
    // CORS is unnecessary; allowing every origin only makes it easier for
    // third-party sites to build directly against Tinct's JSON endpoints.
    // This is not DRM (curl can still fetch public app assets), but it removes
    // the casual browser-embed path while preserving the reader and SEO build.
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname.startsWith('/data/') && url.pathname.endsWith('.json')) {
      const secFetchSite = request.headers.get('sec-fetch-site')
      if (secFetchSite === 'cross-site') {
        return new Response('Forbidden', {
          status: 403,
          headers: {
            'Cache-Control': 'no-store',
            'Content-Type': 'text/plain; charset=utf-8',
            'X-Robots-Tag': 'noindex, noarchive',
          },
        })
      }

      if (url.pathname.startsWith('/data/editions/') && !editionBookIdFromPath(url.pathname)) {
        return new Response(request.method === 'HEAD' ? null : 'Not found', {
          status: 404,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, noarchive',
          },
        })
      }

      // Onboarding JSONs do change as we iterate on book content. Edition
      // JSONs are stable once published. Differentiate the cache TTL so
      // onboarding updates land within minutes instead of being stuck behind
      // a 30-day immutable header (Anders, 2026-04-29 — old content was
      // served for hours after a deploy).
      const isOnboarding = url.pathname.startsWith('/data/onboarding/')
      // No Cache API copy: its key never changed between deploys, so an edited
      // edition (Apology's modern text, #703, 2 Nov 2026) was served stale for up
      // to 30 days and failed the release's publication check. Static assets are
      // already served from Cloudflare's own asset cache, which a deploy replaces.
      let assetResp = await env.ASSETS.fetch(request)
      // A per-chapter file from before chapter packs (lib/legacyChapterFile.ts).
      const legacyChapter = assetResp.status === 404 ? legacyChapterRequest(url.pathname) : null
      if (legacyChapter) {
        const body = await legacyChapterBody(env.ASSETS, url.origin, legacyChapter.edition, legacyChapter.chapterNumber)
        if (body) assetResp = new Response(request.method === 'HEAD' ? null : body, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } })
      }
      const contentType = assetResp.headers.get('content-type') || ''
      if (assetResp.ok && contentType.includes('application/json')) {
        const cacheable = new Response(assetResp.body, assetResp)
        if (isOnboarding) {
          // 5 minutes at the edge; revalidate after that. Onboarding content
          // can be tweaked frequently and we want updates visible quickly.
          cacheable.headers.set('Cache-Control', 'public, max-age=300, must-revalidate')
        } else {
          // 30 days for editions/threads — these almost never change after
          // publish. SW + content-hashing handle invalidation on the client.
          cacheable.headers.set('Cache-Control', 'public, max-age=2592000, immutable')
        }
        cacheable.headers.delete('Access-Control-Allow-Origin')
        cacheable.headers.set('X-Robots-Tag', 'noindex, noarchive')
        return cacheable
      }
      return new Response(request.method === 'HEAD' ? null : 'Not found', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, noarchive',
        },
      })
    }

    if ((request.method === 'GET' || request.method === 'HEAD') && isConjectureRequest(url)) {
      const page = await serveConjecturePage(request.method, url, env)
      if (page) return page
    }

    if (/^\/try(?:\.html|\/)?$/.test(url.pathname)) {
      return redirectTryToAbout(url)
    }

    if ((request.method === 'GET' || request.method === 'HEAD') && /^\/modern-english(?:\.html|\/)?$/.test(url.pathname)) {
      return serveModernEnglishPage(request, url, env)
    }
    if ((request.method === 'GET' || request.method === 'HEAD') && /^\/nudansk(?:\.html|\/)?$/.test(url.pathname)) {
      return serveModernEnglishPage(request, url, env, NUDANSK_PAGE_PATH)
    }
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname.startsWith(NUDANSK_LINK_PREFIX)) {
      return serveNudanskBook(request, url, env)
    }
    if ((request.method === 'GET' || request.method === 'HEAD') && /^\/shakespeare(?:\.html|\/)?$/.test(url.pathname)) {
      return serveModernEnglishPage(request, url, env, SHAKESPEARE_PAGE_PATH)
    }

    // The privacy policy is one page at /privacy (public/privacy.html, served by
    // the assets binding's html_handling). The older /privacy-policy URL, which
    // store listings and old links may still use, redirects there permanently.
    if (/^\/privacy-policy(?:\.html|\/)?$/.test(url.pathname)) {
      return new Response(null, {
        status: 301,
        headers: { Location: `${url.origin}/privacy`, 'Cache-Control': 'public, max-age=3600' },
      })
    }

    // /index.html is the home page under a second address: one permanent redirect to /, so it never reaches the
    // assets binding's dist/index.html (the old landing page).
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/index.html') {
      return new Response(null, { status: 301, headers: { Location: `/${url.search}`, 'Cache-Control': 'public, max-age=3600' } })
    }

    // Promote the proven catalogue/reader flow at the public entry. The
    // boot script handles anonymous, returning and recently-reading users.
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/') {
      const home = await serveLabPreReader(request.method, url, env, LIBRARY_ENTRY_PATH)
      if (home) {
        const homeTitle = HOME_TITLE
        const homeDescription = "Read, listen and talk with great books, or your own PDFs and articles: the original beside a modern edition, narration, and a companion to ask anything."
        const html = request.method === 'HEAD' ? null : (await home.text())
          .replace(/<meta\s+name="robots"[^>]*>/i, '')
          .replace(/<title>[^<]*<\/title>/i, `<title>${homeTitle}</title>`)
          // One <h1>, about Tinct, shown above the featured book (10 Dec 2026). The book's title is a section heading.
          .replace(/<h1 id="hero-title">([^<]*)<\/h1>/, '<h2 id="hero-title">$1</h2>')
          .replace('<div class="hero-copy">', `<div class="hero-copy"><h1 class="home-h1">${HOME_H1}</h1>`)
          // Plain links to the shelf hubs and every book's page, at the end of the footer.
          .replace('</footer></main>', `${HOME_LINKS_HTML}</footer></main>`)
          .replace('</head>', `<script type="application/ld+json">${HOME_JSON_LD}</script><meta name="description" content="${homeDescription}"><link rel="canonical" href="https://tinct.app/"><meta property="og:title" content="${homeTitle}"><meta property="og:description" content="${homeDescription}"><meta property="og:url" content="https://tinct.app/"><meta property="og:type" content="website"><meta property="og:site_name" content="Tinct"><meta property="og:image" content="https://tinct.app/brand/20261125/share-tinct-1200x630.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${homeTitle}"><meta name="twitter:description" content="${homeDescription}"><meta name="twitter:image" content="https://tinct.app/brand/20261125/share-tinct-1200x630.jpg"></head>`)
        const response = new Response(html == null ? null : brandedHtml(html, url.searchParams.get('book') || undefined, true), home)
        response.headers.delete('X-Robots-Tag')
        response.headers.delete('Content-Length')
        response.headers.delete('ETag')
        return response
      }
      return new Response('Temporarily unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } })
    }

    if (request.method === 'GET' || request.method === 'HEAD') {
      // Old /lab page URLs: permanent redirects to the canonical page. Only
      // exact page URLs match, so asset files under /lab/ are still served.
      const legacyTarget = legacyLabPageRedirect(url.pathname, url.search)
      if (legacyTarget) {
        return new Response(null, { status: 308, headers: { Location: legacyTarget, 'Cache-Control': 'public, max-age=3600' } })
      }
      const destination = new URL(url.toString())
      if (url.pathname === '/app') {
        if (url.searchParams.has('signin')) {
          destination.pathname = '/sign-in'
          destination.searchParams.delete('signin')
        } else {
          destination.pathname = '/library'
          if (url.searchParams.has('book')) destination.searchParams.set('view', 'book-detail')
        }
      }
      if (destination.pathname === '/reader' || destination.pathname === '/library') {
        destination.searchParams.delete('chrome')
        if (destination.searchParams.get('voiceTrial') === 'full') destination.searchParams.delete('voiceTrial')
      }
      if (destination.pathname + destination.search !== url.pathname + url.search) {
        return new Response(null, { status: 302, headers: { Location: destination.pathname + destination.search, 'Cache-Control': 'no-store' } })
      }
    }

    // The library's own files (scripts, styles, covers); isolate them from the reader SPA.
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname.startsWith('/lab/library_2/')) {
      const response = await env.ASSETS.fetch(request)
      const result = new Response(response.body, response)
      result.headers.set('X-Robots-Tag', 'noindex, noarchive')
      if ((response.headers.get('Content-Type') || '').includes('text/html')) {
        result.headers.set('Cache-Control', 'no-store')
      }
      // Tagged scripts, styles and the paintings are kept by the browser (lib/staticCache.ts).
      return withStaticCache(url, result)
    }

    // The catalogue-backed library and sign-in pages are
    // static assets answered at their public URL. The reader SPA is /reader.
    if ((request.method === 'GET' || request.method === 'HEAD') && LAB_PRE_READER_PATHS.has(url.pathname)) {
      const entryPath = LAB_PRE_READER_PATHS.get(url.pathname)!
      const labResp = await serveLabPreReader(request.method, url, env, entryPath)
      if (labResp) return labResp
    }

    // run_worker_first sends even matching static assets through this Worker.
    // Let the standalone Lab's catalogue and runtime files reach ASSETS rather
    // than being mistaken for nested React reader routes.
    if ((request.method === 'GET' || request.method === 'HEAD') && isLabStaticAssetPath(url.pathname)) {
      // Return the binding response as-is, including conditional 304s. Treating
      // a 304 as a miss makes a warm browser fall through to the Lab reader SPA,
      // caching HTML under a JavaScript URL and breaking every later navigation.
      // A 200 for a tagged file gets the browser cache policy (lib/staticCache.ts); a 304 passes untouched.
      // robots.txt lets crawlers fetch /lab scripts and styles (the book pages need them to render);
      // a /lab HTML page itself stays out of the index.
      return labPageNoindex(url, withStaticCache(url, await env.ASSETS.fetch(request)))
    }

    // Private reading-chrome demo. Always noindex, including /lab/*.
    if ((request.method === 'GET' || request.method === 'HEAD') && isLabPathname(url.pathname)) {
      const labResp = await serveLabDemo(request.method, url, env)
      if (labResp) return labResp
    }

    // Private admin SPA routes. The UI still enforces access through
    // Supabase RLS, but the route itself must not be indexable.
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/admin/metrics') {
      const appResp = await env.ASSETS.fetch(new Request(`${url.origin}/app.html`))
      if (appResp.ok) {
        const newResp = new Response(request.method === 'HEAD' ? null : appResp.body, appResp)
        newResp.headers.set('Cache-Control', 'no-store')
        newResp.headers.set('X-Robots-Tag', 'noindex, noarchive')
        for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
          newResp.headers.set(key, value)
        }
        return newResp
      }
    }

    // Back-compat for old app entry links. The public SEO hub is /read/; query-bearing /read URLs are app
    // intents such as ?signin=1 or ?view=library, and signed-in humans expect /read to open the app. Crawlers and
    // signed-out visitors get one permanent redirect to the hub's own address, never cached (no-store), so a later
    // signed-in visit is not sent to the hub from the browser's cache.
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/read') {
      const cookie = request.headers.get('Cookie') || request.headers.get('cookie') || ''
      const hasAuthCookie = /(?:^|;\s*)tinct_auth=1(?:;|$)/.test(cookie)
      if (url.search || hasAuthCookie) {
        const appUrl = new URL(url.toString())
        appUrl.pathname = '/app'
        return new Response(null, {
          status: 302,
          headers: { Location: `${appUrl.pathname}${appUrl.search}`, 'Cache-Control': 'no-store' },
        })
      }
      return new Response(null, { status: 301, headers: { Location: '/read/', 'Cache-Control': 'no-store' } })
    }

    // The chapter packs are read by the chapter route below, never fetched by a visitor.
    if (url.pathname.startsWith(CHAPTER_PACK_PREFIX) || url.pathname.startsWith(DANISH_PACK_PREFIX) || url.pathname.startsWith(PLAY_BOOK_PAGE_PREFIX)) return missingFileResponse(request.method)

    // Chapter pages (16 Nov 2026): /read/{bookId}/chapter-N, the whole chapter in
    // Modern English beside its original (scripts/seo/build-chapter-pages.mjs),
    // for every book with one. The same page for everyone; a chapter the book
    // does not have is a 404. Only allowlisted books are indexable
    // (src/data/seoIndexAllowlist.ts); the others answer `noindex, follow`.
    const chapterMatch = url.pathname.match(/^\/read\/([a-z0-9-]+)\/chapter-(\d{1,5})(\.html|\/)?$/i)
    if ((request.method === 'GET' || request.method === 'HEAD') && chapterMatch && hasChapterPages(chapterMatch[1].toLowerCase())) {
      const bookId = chapterMatch[1].toLowerCase()
      const chapter = Number(chapterMatch[2])
      const entry = chapterPageEntry(bookId, chapter)
      if (!entry) return serveNotFound(request.method, url, env)
      // Chapter 1 is the book page (/read/{bookId} shows it under the book's head, and was its canonical): one
      // permanent redirect there, keeping the query (2 Dec 2026; it answered noindex with a canonical elsewhere).
      if (chapter === 1 && bookPageEntry(bookId)) {
        return new Response(null, { status: 301, headers: { Location: `/read/${bookId}${url.search}`, 'Cache-Control': 'public, max-age=86400' } })
      }
      const clean = `/read/${bookId}/chapter-${chapter}`
      if (url.pathname !== clean) {
        return new Response(null, { status: 301, headers: { Location: clean + url.search, 'Cache-Control': 'public, max-age=86400' } })
      }
      const packResp = await env.ASSETS.fetch(new Request(`${url.origin}${entry.pack}`))
      const page = packResp.ok ? chapterPageFromPack(await packResp.text(), chapter) : null
      if (!page) return serveNotFound(request.method, url, env)
      const resp = new Response(request.method === 'HEAD' ? null : brandedHtml(page, bookId), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': PUBLIC_PAGE_CACHE, Vary: 'Cookie' },
      })
      for (const [key, value] of Object.entries(SECURITY_HEADERS)) resp.headers.set(key, value)
      if (!entry.indexable) resp.headers.set('X-Robots-Tag', 'noindex, follow')
      return resp
    }

    // Shelf hubs: /read/shelf/{shelf}, a library shelf's books (titles, covers,
    // links). Indexable only when the shelf lists an allowlisted book.
    const hubMatch = url.pathname.match(/^\/read\/shelf\/([a-z0-9-]+?)(\.html|\/)?$/i)
    if ((request.method === 'GET' || request.method === 'HEAD') && hubMatch) {
      const shelfId = hubMatch[1].toLowerCase()
      const indexable = shelfHubIndexable(shelfId)
      if (indexable === null) return serveNotFound(request.method, url, env)
      const clean = `/read/shelf/${shelfId}`
      if (url.pathname !== clean) {
        return new Response(null, { status: 301, headers: { Location: clean + url.search, 'Cache-Control': 'public, max-age=86400' } })
      }
      const hubResp = await serveStaticHtml(request.method, request, url, clean, env)
      if (!hubResp) return serveNotFound(request.method, url, env)
      if (!indexable) hubResp.headers.set('X-Robots-Tag', 'noindex, follow')
      return hubResp
    }

    // Retired page types. The AI-written summary, themes, cast, chapters and
    // chapter-N pages under /read/{bookId}/ were removed (2026-10-05); every
    // such URL, with or without .html, answers with one permanent redirect to
    // the book page. The bible-{book} summary folders point at the Bible.
    // Since 13 Nov 2026 a play with scene pages sends its old chapter-N to the
    // scene page of that chapter (the same scene, now its own text) instead.
    // Since 16 Nov 2026 a book with chapter pages answers chapter-N above; the
    // redirect remains for books without them (the other plays, the Bible).
    // Since 10 Dec 2026 (SEO Week 1) themes and cast are gone: 410 with the
    // not-found page, so search engines drop them rather than fold them into
    // the book page. Summary and chapters keep their redirect.
    const goneMatch = url.pathname.match(/^\/read\/([a-z0-9-]+)\/(?:cast|themes)(?:\.html|\/)?$/i)
    if ((request.method === 'GET' || request.method === 'HEAD') && goneMatch) {
      return serveNotFound(request.method, url, env, 410)
    }
    const retiredMatch = url.pathname.match(/^\/read\/([a-z0-9-]+)\/(?:summary|chapters|cast|themes|chapter-(\d{1,5}))(?:\.html|\/)?$/i)
    if ((request.method === 'GET' || request.method === 'HEAD') && retiredMatch) {
      const retiredBook = retiredMatch[1].toLowerCase()
      const bookId = /^bible-[a-z0-9-]+$/.test(retiredBook) ? 'bible' : retiredBook
      if (BOOK_META[bookId] || GENERATED_BOOK_META[bookId]) {
        // The play's first scene is its book page (below), so its chapter-1 goes straight there.
        const scene = retiredMatch[2] ? scenePageForChapter(bookId, Number(retiredMatch[2])) : null
        const target = scene && !isFirstScene(bookId, scene.slice(scene.lastIndexOf('/') + 1)) ? scene : `/read/${bookId}`
        return new Response(null, { status: 301, headers: { Location: withRequestQuery(new URL(target, url.origin), url), 'Cache-Control': 'public, max-age=86400' } })
      }
      return serveNotFound(request.method, url, env)
    }

    // Scene pages (five plays, 13 Nov 2026): /read/{bookId}/{scene}, the
    // static page of one scene in modern English (scripts/seo/build-scene-pages.mjs).
    // The same page for everyone, signed in or not: it is static, reads no
    // reading position and hands over to the reader only when asked. Its .html
    // and trailing-slash forms, and capitals, redirect to the one address.
    const sceneMatch = url.pathname.match(/^\/read\/([a-z0-9-]+)\/([a-z0-9-]+?)(\.html|\/)?$/i)
    if ((request.method === 'GET' || request.method === 'HEAD') && sceneMatch && isScenePage(sceneMatch[1].toLowerCase(), sceneMatch[2].toLowerCase())) {
      const bookId = sceneMatch[1].toLowerCase()
      const slug = sceneMatch[2].toLowerCase()
      // The first scene is the play's book page (/read/{bookId}, its canonical): one permanent redirect there,
      // keeping the query (2 Dec 2026).
      if (isFirstScene(bookId, slug)) {
        return new Response(null, { status: 301, headers: { Location: `/read/${bookId}${url.search}`, 'Cache-Control': 'public, max-age=86400' } })
      }
      const clean = `/read/${bookId}/${slug}`
      if (url.pathname !== clean) {
        return new Response(null, { status: 301, headers: { Location: clean + url.search, 'Cache-Control': 'public, max-age=86400' } })
      }
      const sceneResp = await serveStaticHtml(request.method, request, url, clean, env)
      if (sceneResp) return sceneResp
      return serveNotFound(request.method, url, env)
    }

    // Library route is in the sitemap, so serve the committed crawlable hub
    // rather than the SPA shell. Fetch the canonical directory URL: with
    // auto-trailing-slash HTML handling, /read/index.html redirects to /read/.
    // (Plain /read redirects here, above.)
    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname === '/read/') {
      const hubResp = await serveStaticHtml(request.method, request, url, '/read/', env)
      if (hubResp) return hubResp
    }

    // /read/{bookId}: the static SEO book page for crawlers and signed-out
    // visitors (unique title, description and canonical URL per book).
    const bookMatch = url.pathname.match(/^\/read\/([a-z0-9-]+)\/?$/i)
    if ((request.method === 'GET' || request.method === 'HEAD') && bookMatch) {
      const bookId = bookMatch[1].toLowerCase()
      const cookie = request.headers.get('Cookie') || request.headers.get('cookie') || ''
      const hasAuthCookie = /(?:^|;\s*)tinct_auth=1(?:;|$)/.test(cookie)
      const publicBook = !!(BOOK_META[bookId] || GENERATED_BOOK_META[bookId])
      // A book readers added (pd-…) has no static page: its link opens it in the library
      // (or the reader, with a chapter) like any book, never the 404 (QA 2026-10-09).
      const addedBook = !publicBook && isPublicBookId(bookId)
      // `/read/{bookId}` is the shared book link: the library with that book in
      // the hero, nothing opened by itself, plus the book's search metadata and
      // text. Share and campaign parameters (fbclid, utm_*) keep that page; the
      // app's own parameters below keep their in-app meaning.
      const inApp = ['chapter', 'edition', 'from', 'view'].some(key => url.searchParams.has(key))
      if (!inApp) {
        // Signed-in readers land on their library with this book in focus, the link's campaign tags kept.
        if (hasAuthCookie && (publicBook || addedBook)) {
          const library = new URL('/library', url.origin)
          library.searchParams.set('book', bookId)
          return new Response(null, { status: 302, headers: { Location: withRequestQuery(library, url), 'Cache-Control': 'no-store' } })
        }
        if (!hasAuthCookie && !addedBook) {
          // Since 19 Nov 2026 (docs/seo-brief-2026-11-19.md §1) a book with chapter or scene pages opens straight
          // into its first chapter or scene, under a slim header, with the chapter list below.
          const readingPage = await serveReadingBookPage(request.method, url, env, bookId)
          if (readingPage) return readingPage
          const bookPage = await serveBookLibraryPage(request.method, url, env, bookId)
          if (bookPage) return bookPage
          const staticBookResp = await serveStaticHtml(request.method, request, url, `/read/${bookId}/book`, env)
          if (staticBookResp) return staticBookResp
        }
      }
      // In-app opens go to the book in the library, as does a book without a
      // static SEO page.
      if (publicBook || addedBook) {
        // Older pages linked /read/{book}?chapter=N&edition=E. Open the live
        // reader on that chapter and edition instead of the library detail.
        const chapter = url.searchParams.get('chapter')
        if (chapter && /^\d{1,5}$/.test(chapter) && Number(chapter) > 0) {
          const reader = new URL('/reader', url.origin)
          reader.searchParams.set('book', bookId)
          const edition = url.searchParams.get('edition')
          if (edition && /^[a-z0-9-]{1,40}$/.test(edition)) reader.searchParams.set('edition', edition)
          reader.searchParams.set('chapter', String(Number(chapter)))
          return new Response(null, { status: 302, headers: { Location: withRequestQuery(reader, url, LEGACY_BOOK_LINK_PARAMS), 'Cache-Control': 'no-store' } })
        }
        const target = new URL('/library', url.origin)
        target.searchParams.set('book', bookId)
        if (inApp) target.searchParams.set('view', 'book-detail')
        return new Response(null, { status: 302, headers: { Location: withRequestQuery(target, url, LEGACY_BOOK_LINK_PARAMS), 'Cache-Control': 'no-store' } })
      }
      return serveNotFound(request.method, url, env)
    }

    // Short share link for the normal Notes from Underground cover. Its
    // explicit start anchor is consumed only when the reader chooses Start;
    // ordinary book links and saved positions remain unchanged.
    if ((request.method === 'GET' || request.method === 'HEAD') && /^\/notes\/?$/i.test(url.pathname)) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: withRequestQuery(new URL('/library?book=notes-from-underground&start=1.2&edition=modern-en&compare=original-en&direct=reader', url.origin), url),
          'Cache-Control': 'no-store',
        },
      })
    }

    // Bare /{bookId} URLs are legacy/shareable share links. They used to serve
    // the legacy React SPA shell, so an old link dropped the visitor into a
    // different product than the one /read/{bookId} and /library?book=... open.
    // Send them to the same book in the current library instead, in the hero
    // like any book link; the canonical crawlable surface stays /read/{bookId},
    // which is what the sitemap lists.
    const bareBookMatch = url.pathname.match(/^\/([a-z0-9-]+)\/?$/i)
    if ((request.method === 'GET' || request.method === 'HEAD') && bareBookMatch) {
      const bookId = bareBookMatch[1].toLowerCase()
      if (BOOK_META[bookId] || GENERATED_BOOK_META[bookId]) {
        const target = new URL('/library', url.origin)
        target.searchParams.set('book', bookId)
        const location = withRequestQuery(target, url)
        // Link previews (30 Nov 2026): X's card fetcher does not follow this redirect, so tinct.app/bible posted on X
        // showed no card. A link-preview fetcher gets the book's card at this address; people get the redirect.
        if (isLinkPreviewFetcher(request)) return bookLinkPreviewPage(request.method, bookId, location)
        return new Response(null, {
          status: 302,
          headers: { Location: location, 'Cache-Control': 'no-store' },
        })
      }
    }

    // Fall through to static assets
    const response = await env.ASSETS.fetch(request)

    // Unknown-path handling. This used to be an SPA fallback that answered any
    // unmatched URL with the React shell and a 200, which meant a typo or an
    // old link served a different product and told crawlers the page existed.
    // Every public entry (/, /library, /reader, /sign-in, /read, /read/{bookId},
    // /admin/metrics, static pages) is matched above, so anything reaching here
    // really is missing: answer with the branded 404 page and a 404 status.
    // CRITICAL: /assets/* must 404 cleanly, not fall through to HTML.
    // After a deploy, Cloudflare deletes the old content-hashed bundle from
    // the assets binding. Without this exclusion, requests for the old URL
    // (e.g. index-kNGlBG-i.js) returned the SPA fallback HTML (200, ~920
    // bytes), Cloudflare's edge HIT-cached it, and any browser holding a
    // tab pointing to that old hash kept loading "valid" responses forever
    // — masking the deploy. With /assets/* now 404'ing, the browser sees
    // the failure and a fresh HTML reload picks up the new content-hashed
    // URL on next navigation.
    if (response.status === 404 && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/assets/')) {
      // A request for a missing file (image, script, manifest) should stay a
      // plain 404; only navigations get the HTML page.
      const looksLikeFile = /\.[a-z0-9]{1,8}$/i.test(url.pathname)
      if (looksLikeFile) return missingFileResponse(request.method)
      return serveNotFound(request.method, url, env)
    }

    const contentType = response.headers.get('content-type') || ''
    if (contentType.includes('text/html')) {
      const newResponse = new Response(request.method === 'HEAD' ? null : brandedHtml(await response.text(), url.searchParams.get('book') || undefined, true), response)
  for (const header of ['Content-Length','Content-Encoding','ETag']) newResponse.headers.delete(header)
      // Static public pages get a short public cache; other HTML is never
      // edge-cached — see the SPA fallback comment above.
      newResponse.headers.set('Cache-Control', PUBLIC_STATIC_PAGES.has(url.pathname) ? PUBLIC_PAGE_CACHE : 'no-store')
      for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
        newResponse.headers.set(key, value)
      }
      // /lab demo pages (Add a book, the design system reference): served, never indexed.
      if (url.pathname === '/lab' || url.pathname.startsWith('/lab/')) newResponse.headers.set('X-Robots-Tag', 'noindex, noarchive')
      return newResponse
    }
    // Content-hashed bundles and cover images are kept by the browser (lib/staticCache.ts).
    return withStaticCache(url, response)

}

