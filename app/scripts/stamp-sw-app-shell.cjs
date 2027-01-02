#!/usr/bin/env node

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const root = path.resolve(__dirname, '..')
const dist = path.join(root, 'dist')
const appHtmlPath = path.join(dist, 'app.html')
const swPath = path.join(dist, 'sw.js')
const fontCssPath = path.join(dist, 'fonts', 'tinct-fonts.css')

function read(file) {
  return fs.readFileSync(file, 'utf8')
}

function addLocalUrl(urls, raw) {
  if (!raw || !raw.startsWith('/')) return
  if (raw.startsWith('//')) return
  urls.add(raw.split(/[?#]/)[0])
}

if (!fs.existsSync(appHtmlPath)) {
  throw new Error(`Missing ${appHtmlPath}`)
}
if (!fs.existsSync(swPath)) {
  throw new Error(`Missing ${swPath}`)
}

// The reader page itself is the offline shell (see READER_SHELL_URL in sw.js);
// /app.html is redirected by the Worker and is not the reader.
const urls = new Set(['/reader'])
const appHtml = read(appHtmlPath)
for (const match of appHtml.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) {
  addLocalUrl(urls, match[1])
}

if (fs.existsSync(fontCssPath)) {
  addLocalUrl(urls, '/fonts/tinct-fonts.css')
  const fontCss = read(fontCssPath)
  for (const match of fontCss.matchAll(/url\(([^)]+)\)/g)) {
    const cleaned = match[1].trim().replace(/^["']|["']$/g, '')
    if (cleaned.startsWith('/')) {
      addLocalUrl(urls, cleaned)
    } else if (cleaned && !cleaned.includes(':')) {
      addLocalUrl(urls, `/fonts/${cleaned}`)
    }
  }
}

// Bundles the reader imports on demand that it must still have offline,
// installed with the shell (in the background, never with the first page):
// Symposium's coordinate map moves a reader's old places and highlights before
// the first read (src/data/editionContentRevisions.ts); the account cards open
// offline from the device cache (src/cards/openCards.ts, loaded on first open).
const OFFLINE_REQUIRED_BUNDLE = /^(?:symposiumCoordinateMap|openCards|cardsCopy)-[\w-]+\.js$/
const builtAssets = path.join(dist, 'assets')
if (fs.existsSync(builtAssets)) {
  for (const name of fs.readdirSync(builtAssets)) if (OFFLINE_REQUIRED_BUNDLE.test(name)) urls.add(`/assets/${name}`)
}

// The edition-versions map (scripts/edition-versions.ts): offline, the reader
// still asks for book text under the content tags the book was saved under.
if (fs.existsSync(builtAssets)) {
  for (const name of fs.readdirSync(builtAssets)) if (/^edition-versions-[0-9a-f]{10}\.json$/.test(name)) urls.add(`/assets/${name}`)
}

const sortedUrls = [...urls].sort()
// Every other bundle in assets/: imported on demand (the voice call, a PDF,
// collections), cached by sw.js on first use or when a book is made available
// offline, never downloaded at install.
// The 3D book (src/lab/newReader/book3d/) is in neither list: off unless a device asked for it, and 150 KB gzipped that
// the worker's install would download for everyone. Offline it comes from the browser's own cache, or the flat book stays.
const OWN_REQUEST_ONLY = /^(?:attach|stage|prepareBook3d|NrBook3dRows|book3dStart|book3dSettings)-[\w-]+\.(?:js|css)$/
const assetsDir = path.join(dist, 'assets')
const lazyUrls = fs.existsSync(assetsDir)
  ? fs.readdirSync(assetsDir)
    .filter(name => /\.(?:js|css)$/.test(name) && !OWN_REQUEST_ONLY.test(name))
    .map(name => `/assets/${name}`)
    .filter(url => !urls.has(url))
    .sort()
  : []
const digest = crypto
  .createHash('sha256')
  .update(sortedUrls.concat(lazyUrls).join('\n'))
  .digest('hex')
  .slice(0, 12)

let sw = read(swPath)
sw = sw.replace(
  /const APP_SHELL_CACHE_NAME = ['"][^'"]+['"]/,
  `const APP_SHELL_CACHE_NAME = 'tinct-app-shell-${digest}'`,
)
// The library's cache is per deploy too: a new deploy's library replaces the old copy when the new worker activates.
sw = sw.replace(
  /const LIBRARY_CACHE_NAME = ['"][^'"]+['"]/,
  `const LIBRARY_CACHE_NAME = 'tinct-library-${digest}'`,
)
sw = sw.replace(
  /const APP_SHELL_PRECACHE_URLS = \[[\s\S]*?\]/,
  `const APP_SHELL_PRECACHE_URLS = ${JSON.stringify(sortedUrls, null, 2)}`,
)

sw = sw.replace(
  /const APP_SHELL_LAZY_URLS = \[[\s\S]*?\]/,
  `const APP_SHELL_LAZY_URLS = ${JSON.stringify(lazyUrls, null, 2)}`,
)

fs.writeFileSync(swPath, sw)
console.log(`[sw] Stamped app shell cache tinct-app-shell-${digest} with ${sortedUrls.length} URLs and ${lazyUrls.length} on-demand bundles`)
