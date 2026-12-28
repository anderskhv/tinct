#!/usr/bin/env node
/**
 * A note on blank paper in a reader's own book, on the two-page spread (28 Dec 2026: the note, and every highlight and
 * note made after it, were gone at the next reload). Signed in, for an own EPUB and a converted PDF: click blank paper,
 * write, highlight words after it, reload; then the same book on a second device of the account. Built dist, the
 * account made up here, headless and muted.
 *
 *   node scripts/check-own-book-paper-note.mjs [--engines chromium,webkit] [--dist dist] [--out dir]
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { serveDist } from './lib/newReaderDist.mjs'
import { zip } from '../../addbooks/web/test/make-epub.mjs'

const option = (name, fallback) => { const at = process.argv.indexOf('--' + name); return at < 0 ? fallback : process.argv[at + 1] }
const dist = path.resolve(option('dist', 'dist')), OUT = option('out', '')
if (OUT) await fs.mkdir(OUT, { recursive: true })
const { origin, close } = await serveDist(dist)
const keys = new Set()
for (const name of await fs.readdir(path.join(dist, 'assets'))) if (/^supabase-.*\.js$/.test(name)) for (const [, ref] of (await fs.readFile(path.join(dist, 'assets', name), 'utf8')).matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) keys.add(`sb-${ref}-auth-token`)
const USER = '00000000-0000-4000-8000-0000000000c7', NOTE = 'Written on the blank paper'
const vocabulary = 'the lamp stood beside a window and threw its light across every quiet table while rain fell on slate roofs below'.split(' ')
const paragraph = (c, p) => Array.from({ length: 64 }, (_, i) => vocabulary[(i * 7 + p * 5 + c) % vocabulary.length]).join(' ') + '.'
const CHAPTERS = ['The Lamp', 'The Shade'].map((title, c) => ({ title, paragraphs: Array.from({ length: 16 }, (_, p) => paragraph(c, p)) }))
const epub = zip([
  ['mimetype', 'application/epub+zip'],
  ['META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
  ['OEBPS/content.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">paper-note-qa</dc:identifier><dc:title>Lamplit Notes</dc:title><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${CHAPTERS.map((_, i) => `<item id="c${i}" href="c${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${CHAPTERS.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>`],
  ['OEBPS/nav.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>${CHAPTERS.map(({ title }, i) => `<li><a href="c${i}.xhtml">${title}</a></li>`).join('')}</ol></nav></body></html>`],
  ...CHAPTERS.map(({ title, paragraphs }, i) => [`OEBPS/c${i}.xhtml`, `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h1>${title}</h1>${paragraphs.map(p => `<p>${p}</p>`).join('')}</body></html>`]),
])
const sha = createHash('sha256').update(epub).digest('hex')
const BOOKS = {
  'own EPUB': { kind: 'epub', hex: sha.slice(0, 24), fileId: sha.slice(32, 64), title: 'Lamplit Notes', bytes: [...epub] },
  'converted PDF': { kind: 'pdf', hex: '5e7e0000a1b2c3d4e5f600c7', fileId: '5ea7e0000000000000000000000000c7', title: 'Lamplit Pages',
    edition: { format: 'tinct-user-edition-v1', source: 'pdf', converter: 10, title: 'Lamplit Pages', author: '', language: 'en', droppedImages: 0,
      chapters: CHAPTERS.map(({ title, paragraphs }, i) => ({ number: i + 1, title, paragraphs, kinds: [], links: [], figures: [], pages: paragraphs.map((_, p) => 1 + i * 6 + (p >> 2)) })) } },
}
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${pass ? '' : ' ' + JSON.stringify(detail).slice(0, 700)}`) }

async function device(browser, book, account) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' })
  await context.route('**/*', async route => {
    const request = route.request(), u = new URL(request.url()), put = request.method() === 'PUT'
    const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': request.headers()['access-control-request-headers'] || '*' }
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers, body: JSON.stringify(body) })
    if (u.hostname.endsWith('.supabase.co')) return request.method() === 'OPTIONS' ? route.fulfill({ status: 204, headers }) : u.pathname === '/auth/v1/user' ? json(200, { id: USER, aud: 'authenticated', email: 'qa-paper-note@test.tinct.app', user_metadata: {} }) : json(200, [])
    if (u.origin !== origin) return route.fulfill({ status: 404, body: '' })
    if (u.pathname === '/qa-seed') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
    if (!u.pathname.startsWith('/api/')) return route.continue()
    const set = /^\/api\/user-books\/(?:text-)?(marks|cards)\//.exec(u.pathname)?.[1]
    if (set) {
      const kept = account[set]
      if (!put) return json(200, { [set]: kept.items, rev: kept.rev, fileId: book.fileId })
      const body = request.postDataJSON()
      if (body.rev !== kept.rev) return json(409, { error: 'conflict', [set]: kept.items, rev: kept.rev, fileId: book.fileId })
      kept.items = body[set]; kept.rev++
      return json(200, { rev: kept.rev, fileId: book.fileId })
    }
    if (u.pathname === '/api/user-books') return json(200, { books: [{ id: book.fileId, type: book.kind, sha256: book.hex + '0'.repeat(40), name: `${book.title}.${book.kind}`, title: book.title, author: '', size: 1000, createdAt: '2026-12-28T00:00:00.000Z' }] })
    if (u.pathname === '/api/user-books/places') return json(200, { places: {} })
    return json(404, {})
  })
  await context.addInitScript(({ keys, user }) => {
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    if (localStorage.getItem('qa-seeded')) return
    localStorage.setItem('qa-seeded', '1')
    localStorage.setItem('tinct:wipe-v1-done', '1'); localStorage.setItem('tinct:new-reader', '1'); localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'book', seenOnce: { 'intro:device': true, [`intro:account:${user}`]: true } }))
    for (const key of keys) localStorage.setItem(key, JSON.stringify({ access_token: 'qa', refresh_token: 'qa', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: { id: user, email: 'qa-paper-note@test.tinct.app', aud: 'authenticated', user_metadata: {} } }))
  }, { keys: [...keys], user: USER })
  const page = await context.newPage(); page.setDefaultTimeout(20000)
  await page.goto(`${origin}/qa-seed`)
  await page.evaluate(async ({ book, user }) => {
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open('tinct-addbook', 1); r.onupgradeneeded = () => r.result.createObjectStore('books', { keyPath: 'key' }); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    if (book.kind === 'pdf') localStorage.setItem(`tinct-addbook:edition:${book.hex}`, JSON.stringify('text'))
    const record = { key: `${book.kind}:${book.hex}`, kind: book.kind, owner: user, name: `${book.title}.${book.kind}`, title: book.title, cloudId: book.fileId,
      ...(book.kind === 'pdf' ? { pages: 12, edition: book.edition, layout: { default: 'text' }, scan: { v: 1, pages: 12, textPages: 12, layout: { default: 'text' } } } : { bytes: new Uint8Array(book.bytes).buffer }) }
    await new Promise((resolve, reject) => { const tx = db.transaction('books', 'readwrite'); tx.objectStore('books').put(record); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
    db.close()
  }, { book, user: USER })
  const open = async () => {
    await page.goto(`${origin}/reader?userBook=${book.hex}&sharedReader=1&newReader=1&layout=desktop&view=two-page`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 60000 })
    await page.waitForTimeout(2500)
  }
  await open()
  return { page, context, open }
}
const kept = page => page.evaluate(() => { const key = Object.keys(localStorage).find(name => name.startsWith('tinct-addbook:text-marks-canonical:')); return key ? JSON.parse(localStorage.getItem(key)).marks.map(mark => ({ words: mark.text ?? '', note: mark.note ?? '' })) : null })
const shown = page => page.evaluate(() => ({ numbers: document.querySelectorAll('[data-testid="nr-margin-number"], [data-testid="nr-margin-note"], [data-testid="nr-paper-note"]').length, inked: [...document.querySelectorAll('[data-testid="lab-word"][data-highlight-id], [data-highlight-id] [data-testid="lab-word"], [data-testid="lab-word"][class*="is-hl-"]')].length }))
const whole = marks => !!marks && marks.some(mark => mark.note === NOTE) && marks.filter(mark => mark.words && !mark.note).length === 2

for (const engine of option('engines', 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] }))
  for (const [name, book] of Object.entries(BOOKS)) {
    const label = `${engine}, ${name}:`, account = { marks: { items: [], rev: 0 }, cards: { items: [], rev: 0 } }
    const first = await device(browser, book, account), { page } = first
    const layout = () => page.evaluate(() => {
      const right = document.querySelector('[data-testid="nr-page-right"]')?.getBoundingClientRect()
      const words = [...document.querySelectorAll('[data-testid="lab-word"]')].map(word => word.getBoundingClientRect()).filter(box => right && box.width > 8 && box.left > right.left && box.right < right.right && box.top > 160 && box.bottom < 760)
      return right && words.length > 40 ? { blank: { x: (Math.max(...words.map(box => box.right)) + right.right) / 2, y: words[Math.floor(words.length / 2)].top + 8 }, words: words.map(box => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 })) } : null
    })
    const spots = await layout()
    if (!spots) { ok(`${label} opens on two pages`, false, await page.evaluate(() => document.body.innerText.slice(0, 200))); await first.context.close(); continue }
    const highlight = async (from, to) => {
      const { words } = await layout()
      await page.mouse.move(words[from].x, words[from].y); await page.mouse.down(); await page.mouse.move(words[to].x, words[to].y, { steps: 12 }); await page.mouse.up()
      await page.locator('[data-testid="nr-selection-highlight"]').first().click(); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(500)
    }
    await page.mouse.click(spots.blank.x, spots.blank.y); await page.waitForTimeout(700)
    await page.locator('[data-testid="nr-card-input"]').first().click(); await page.keyboard.type(NOTE); await page.waitForTimeout(500)
    await page.locator('[data-testid="nr-card-close"]').first().click(); await page.waitForTimeout(700)
    await highlight(4, 8); await highlight(20, 25)
    await page.waitForTimeout(3500)
    if (OUT) await page.screenshot({ path: path.join(OUT, `${engine}-${book.kind}-written.png`) })
    ok(`${label} the account has the note and both highlights`, account.marks.items.length === 3 && account.marks.items.some(item => item.note === NOTE), account.marks)
    await first.open()
    const again = { kept: await kept(page), shown: await shown(page) }
    ok(`${label} after a reload the note and both highlights are there`, whole(again.kept) && again.shown.numbers > 0 && again.shown.inked > 0, again)
    if (OUT) await page.screenshot({ path: path.join(OUT, `${engine}-${book.kind}-reloaded.png`) })
    ok(`${label} the record holds nothing an older version refuses`, !(await page.evaluate(() => JSON.stringify(localStorage))).includes('spreadPoint'))
    const second = await device(browser, book, account)
    await second.page.waitForTimeout(1500)
    const there = { kept: await kept(second.page), shown: await shown(second.page) }
    ok(`${label} and on a second device`, whole(there.kept) && there.shown.numbers > 0 && there.shown.inked > 0, there)
    await first.context.close(); await second.context.close()
  }
  await browser.close()
}
close()
process.exit(failed ? 1 : 0)
