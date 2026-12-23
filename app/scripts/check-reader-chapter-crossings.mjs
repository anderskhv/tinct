#!/usr/bin/env node
/** Compare every source word in chapter 2, including the preceding chapter's
 * facing preview, against a fresh chapter 2 open. All data is local. */
import assert from 'node:assert/strict'
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
import { zip } from '../../addbooks/web/test/make-epub.mjs'
import { createHash } from 'node:crypto'

// Short opening to exercise a facing preview. Every imported verse line has a unique last word.
const CHAPTERS = [['c1', 'The Lamp'], ['c2', 'The Shade'], ['c3', 'The Room']]
  .map(([id, title], c) => [id, title, Array.from({ length: c === 0 ? 2 : 12 }, (_, stanza) =>
    Array.from({ length: 7 }, (_, line) => `Across the hill the moon is rising ${id}x${stanza}x${line}.`).join('<br/>'))])
const container = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
const xhtml = (title, body) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body>${body}</body></html>`

/** An own EPUB of three chapters, with a contents. */
function chaptersEpub() {
  return zip([
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', container],
    ['OEBPS/content.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">own-primer-qa</dc:identifier><dc:title>Lamplit Conjectures</dc:title><dc:creator>Gale Example</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${CHAPTERS.map(([id]) => `<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${CHAPTERS.map(([id]) => `<itemref idref="${id}"/>`).join('')}</spine></package>`],
    ['OEBPS/nav.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>${CHAPTERS.map(([id, title]) => `<li><a href="${id}.xhtml">${title}</a></li>`).join('')}</ol></nav></body></html>`],
    ...CHAPTERS.map(([id, title, paras]) => [`OEBPS/${id}.xhtml`, xhtml(title, `<h1>${title}</h1>${paras.map(p => `<p class="poem">${p}</p>`).join('')}`), { deflate: true }]),
  ])
}
const bytes = chaptersEpub()
const hex = createHash('sha256').update(bytes).digest('hex').slice(0,24)
async function seed(page, chapter) {
  await page.route('**/qa-seed', route => route.fulfill({ contentType: 'text/html', body: '<title>local fixture</title>' }))
  await page.goto(origin+'/qa-seed')
  await page.evaluate(async ({hex,bytes,chapter})=>{
    const owner='u-qa'
    localStorage.setItem('sb-qa-auth-token',JSON.stringify({access_token:'qa',user:{id:owner}}))
    localStorage.setItem('tinct-addbook:place:'+hex,JSON.stringify({chapterNumber:chapter,paragraphIndex:0,wordIndex:0,updatedAt:Date.now()}))
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('tinct-addbook',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('books',{keyPath:'key'})
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
    })
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('books','readwrite')
      tx.objectStore('books').put({key:'epub:'+hex,kind:'epub',title:'The Lamp',name:'The Lamp.epub',owner,bytes:new Uint8Array(bytes).buffer})
      tx.oncomplete=resolve
      tx.onerror=()=>reject(tx.error)
    })
    db.close()
  },{hex,bytes:[...bytes],chapter})
}

assert(!process.env.TINCT_ORIGIN, 'Only use a local dist')
const legacy = process.argv.includes('--default')
const engine = process.argv.includes('--webkit') ? webkit : chromium
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const browser = await markInternal(await engine.launch({ headless: true, args: engine === chromium ? ['--mute-audio'] : [] }))
const viewport = { width: 1470, height: 785 }
// The unflagged regression is scoped to the two known failing chapter transitions.
const transitions = [
  ['paradise-lost', 72, 76, 7000],
  ['julius-caesar', 21, 0, 2500],
]
const samples = legacy ? transitions : [...transitions,
  ['phaedrus', 34, 0, 1300],
  ['frankenstein', 12, 0, 1200],
  ['bible', 6, 0, 600],
  ['import', 0, 0, 672],
]
async function collect([book, paragraph, word, minimum], start) {
  const title = book + ':' + start
  const prefs = { view: 'two-page', theme: 'white', shakespeareLayout: 'flowing' }
  const context = await readerContext(browser, origin, { viewport, reducedMotion: 'reduce', init: {
    handoff: book === 'import' ? null : handoffAt(book, start, start === 1 ? paragraph : 0, start === 1 ? word : 0, book === 'bible' ? 'web-en' : 'original-en'),
    local: { 'tinct-lab-prefs': JSON.stringify(prefs) },
  } })
  try {
    await context.route('**/api/**', route => route.fulfill({ status: 404, json: {} }))
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    if (book === 'import') await seed(page, start)
    const flags = legacy ? '' : '&newReader=1&sharedReader=1'
    await page.goto(origin + '/reader?layout=desktop&view=two-page' + flags + (book === 'import' ? '&userBook=' + hex : ''))
    await readerReady(page)
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await page.waitForTimeout(1700)
    const words = []
    let landing
    for (let turn = 0; turn < 45; turn++) {
      const shot = await page.evaluate(() => {
        const root = document.querySelector('[data-testid=lab-root]')
        const chapter = Number(root.dataset.chapter)
        const columns = [...document.querySelectorAll('.lab-page-wrap > .lab-passage .lab-book-col')]
          .filter(c => c.offsetWidth && !c.closest('[aria-hidden=true]'))
        const rows = [], clipped = []
        for (const column of columns) {
          const box = column.getBoundingClientRect()
          for (const node of column.querySelectorAll('.lab-hearing-line :is([data-testid=lab-word],[data-testid=lab-opening-word])')) {
            const line = node.closest('.lab-hearing-line')
            const ch = Number(line.dataset.chapter ?? (node.dataset.testid === 'lab-opening-word' ? chapter + 1 : chapter))
            const r = node.getBoundingClientRect()
            if (ch !== 2 || !r.width) continue
            const id = [node.dataset.paragraphIndex, node.dataset.wordIndex, node.textContent].join(':')
            rows.push(id)
            if (r.bottom > box.bottom + 1 || r.top < box.top - 1 || r.bottom > innerHeight + 1) clipped.push(id)
          }
        }
        return { rows, clipped, chapter, enabled: root.dataset.newReader === '1', place: root.dataset.place }
      })
      if (process.env.PROOF && turn < 3) {
        await page.screenshot({ path: `${process.env.PROOF}/${book}-${start}-${turn}.png` })
      }
      assert.equal(shot.enabled, !legacy, title + ' unexpected reader')
      if (!turn) assert.equal(shot.chapter, start, title + ' wrong opening')
      if (shot.chapter === 3) break
      assert.deepEqual(shot.clipped.slice(0, 3), [], title + ' cut line')
      if (shot.chapter === 2) {
        assert(shot.rows.length, title + ' blank spread')
        if (!landing && start === 1) {
          const [p, w] = shot.rows[0].split(':').map(Number)
          const key = book === 'bible' ? 'genesis' : book
          const saved = await page.evaluate(({ key, hex }) => key === 'import'
            ? JSON.parse(localStorage.getItem('tinct-addbook:place:' + hex))
            : JSON.parse(localStorage.getItem('tinct-lab-position'))?.books?.[key], { key, hex })
          const persisted = [saved?.chapterNumber, saved?.paragraphIndex, saved?.wordIndex]
          console.log(title, 'facing', words.length, 'first', p, w, 'saved', persisted.join(':'), 'live', shot.place)
          assert.deepEqual(persisted, [2, p, w], title + ' saved place differs from visible text')
          if (transitions.some(t => t[0] === book)) {
            assert(words.length > 0, title + ' test must exercise a facing preview')
            assert.equal(shot.place, p + ':' + w, title + ' wrong live place')
          }
        }
        landing ??= { offset: words.length, first: shot.rows[0] }
      }
      words.push(...shot.rows)
      await page.keyboard.press('ArrowRight')
      // Let the destination paginate and the position writer settle on a chapter change.
      await page.waitForTimeout(shot.chapter === 1 ? 1800 : 360)
      await readerReady(page)
      if (turn === 44) assert.fail(title + ' never reached chapter 3')
    }
    assert.deepEqual(errors, [], title)
    assert(landing && words.length >= minimum, title + ' incomplete target')
    assert.equal(new Set(words).size, words.length, title + ' repeated source words')
    return { words, landing }
  } finally { await context.close() }
}
try {
  for (const sample of samples) {
    const { words: crossed, landing } = await collect(sample, 1)
    const { words: direct } = await collect(sample, 2)
    assert.equal(landing.first, direct[landing.offset], sample[0] + ' did not land on the first unseen word')
    assert.equal(crossed.length, direct.length, sample[0] + ' chapter length')
    assert.equal(crossed.findIndex((v, i) => v !== direct[i]), -1, sample[0] + ' first different word')
    console.log('ok', sample[0], direct.length, 'words matched, none clipped')
  }
} finally { await browser.close(); close() }
