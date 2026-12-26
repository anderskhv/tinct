/**
 * What the plain pages of tinct.app share (design audit, approved by Anders, 26 Dec 2026; look: public/lab/site/site.css):
 * the top bar, the reader's open book on the topic pages, and the empty lit shelf of every dead end.
 */
const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The shared stylesheet, for the pages that are not built with a hash of it. Raise the number when site.css changes. */
export const SITE_CSS_HREF = '/lab/site/site.css?v=20261226'

export function siteTop(copy: { home: string; library: string; signIn: string } = { home: 'Tinct home', library: 'Library', signIn: 'Sign in or join' }, signInHref = '/sign-in'): string {
  return `<header class="site-top"><a class="site-logo" href="/" aria-label="${esc(copy.home)}">tinct</a><a class="site-wide" href="/">${esc(copy.library)}</a><a href="${esc(signInHref)}" data-site-signin>${esc(copy.signIn)}</a></header>`
}

export interface OpenBookPage {
  title: string
  /** The small italic line under the title: which edition this is. */
  line: string
  /** Its name on the phone's switch. */
  button: string
  /** The text, already escaped. */
  html: string
}

/** Desktop and tablet: both editions, on the two pages of the reader's book. Phone: one page under the book's and the
 *  chapter's name, and a switch that names the edition. */
export function openBook(book: { leather: 'green' | 'brown'; label: string; view: 'original' | 'modern'; original: OpenBookPage; modern: OpenBookPage }): string {
  const order = book.view === 'modern' ? ['modern', 'original'] as const : ['original', 'modern'] as const
  const page = (key: 'original' | 'modern') => `<div class="site-page" data-edition="${key}"><p class="site-page-title">${esc(book[key].title)}</p><span class="site-edition">${esc(book[key].line)}</span>${book[key].html}</div>`
  return `  <section class="site-open" data-open-book data-leather="${book.leather}" data-view="${book.view}" aria-label="${esc(book.label)}">
    <div class="site-switch" role="group" aria-label="Edition">${order.map(key => `<button type="button" data-open-view="${key}" aria-pressed="${key === book.view}">${esc(book[key].button)}</button>`).join('')}</div>
    <p class="site-leaf-title">${esc(book.original.title)}<span>${esc(book.modern.title)}</span></p>
    <div class="site-spread">${page('original')}${page('modern')}</div>
  </section>`
}

export interface DeadEnd {
  title: string
  line: string
  /** Where signing in leads back to. */
  returnTo?: string
  /** The topic pages at the foot: on the not-found page only. */
  more?: boolean
  /** Set where the page around it already has the <main>, and says there when something failed (the profile page). */
  inMain?: boolean
}

export const NOT_FOUND: DeadEnd = { title: 'This page isn’t on the shelf.', line: 'The link may be old, or the address mistyped.', more: true }
export const SHARE_NOT_FOUND: DeadEnd = { title: 'This passage isn’t shared any more.', line: NOT_FOUND.line }
export const PROFILE_NOT_FOUND: DeadEnd = { title: 'No profile here.', line: NOT_FOUND.line }

export function deadEndBody({ title, line, returnTo, more, inMain }: DeadEnd): string {
  const box = inMain ? 'div' : 'main'
  return `<div class="site site-dead">
${siteTop(undefined, returnTo ? `/sign-in?returnTo=${encodeURIComponent(returnTo)}` : undefined)}
<${box} class="site-dead-in"><h1>${esc(title)}</h1><p>${esc(line)}</p><a class="site-pill" href="/">Browse the library</a>${inMain ? '<p role="status" data-status></p>' : ''}</${box}>
${more ? '<nav class="site-more" aria-label="More from Tinct"><a href="/modern-english">Classics in modern English</a><a href="/shakespeare">Shakespeare in modern English</a><a href="/byob">Read your own PDFs and EPUBs</a></nav>\n' : ''}</div>`
}

/** A whole dead-end page. public/404.html is this, for NOT_FOUND (sitePage.test.ts holds them together). */
export function deadEndDocument(end: DeadEnd, title = 'Page not found — Tinct'): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, noarchive">
<meta name="theme-color" content="#0b0e0b">
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/fonts/tinct-fonts.css">
<link rel="stylesheet" href="${SITE_CSS_HREF}">
</head>
<body class="site">
${deadEndBody(end)}
</body>
</html>
`
}
