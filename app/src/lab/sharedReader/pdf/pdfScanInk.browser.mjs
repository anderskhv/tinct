// A scan's hidden words are narrower than its print (Anders, 28 Dec 2026: a mark stopped inside "pow|er"): the selection,
// new and saved marks, a card's line, the voice's word and a double-click cover the printed word; a PDF whose text is
// really drawn stays exactly as it was. Invented text; the scan is a picture made here.
import assert from 'node:assert/strict'
import { chromium, webkit } from '@playwright/test'
import { createServer } from 'vite'
import { makePdf } from '../../../../../addbooks/web/test/make-pdf.mjs'

const W = 400, H = 400, SIZE = 14, SHORT = 86, SCALE = 4
const LINES = ['The keeper of the lamp was slow in power,', 'while walking along the quiet harbour', 'wall; concerning human understanding']
const vite = await createServer({ server: { host: '127.0.0.1', port: 0, watch: { ignored: ['**/public/**', '**/data/**'] } }, logLevel: 'error' })
await vite.listen()
const origin = vite.resolvedUrls.local[0].replace(/\/$/, '')
const url = `${origin}/src/lab/sharedReader/pdf/pdfOriginal.browser.html?continuous`

/** The page as a picture, and where each printed word stands on it (points). */
async function print(browser) {
  const page = await browser.newPage()
  const made = await page.evaluate(({ W, H, SIZE, SCALE, LINES }) => {
    const canvas = document.createElement('canvas'); canvas.width = W * SCALE; canvas.height = H * SCALE
    const g = canvas.getContext('2d'); g.scale(SCALE, SCALE); g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, W, H); g.fillStyle = '#222'; g.font = `${SIZE}px Helvetica, Arial`
    const words = LINES.flatMap((line, i) => { let x = 45; return line.split(' ').map(text => { const width = g.measureText(text).width, word = { text, x, y: 90 + i * 24, width }; g.fillText(text, x, word.y); x += width + SIZE * .6; return word }) })
    const { data } = g.getImageData(0, 0, canvas.width, canvas.height), grey = []
    for (let i = 0; i < data.length; i += 4) grey.push(data[i + 1])
    return { words, grey }
  }, { W, H, SIZE, SCALE, LINES })
  await page.close()
  return made
}

try {
  for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await engine.launch({ headless: true, args: name === 'chromium' ? ['--mute-audio', '--no-sandbox'] : [] })
    try {
      const { words, grey } = await print(browser)
      const image = { x: 0, y: 0, w: W, h: H, pw: W * SCALE, ph: H * SCALE, data: grey }
      const text = (mode, stretch) => words.map(word => `BT ${mode} Tr ${stretch} Tz /F1 ${SIZE} Tf ${word.x} ${H - word.y} Td (${word.text}) Tj ET`).join('\n')
      const pdfs = {
        scan: makePdf({ pages: [{ size: [W, H], images: [image], draw: text(3, SHORT) }] }),
        drawn: makePdf({ pages: [{ size: [W, H], images: [image], draw: text(0, SHORT) }] }),
      }
      const box = (word, stretch = 1) => [word.x / W, (word.y - SIZE * .8) / H, word.width * stretch / W, SIZE / H]
      const lamp = words.findIndex(word => word.text === 'lamp'), power = words.findIndex(word => word.text === 'power,'), human = words.findIndex(word => word.text === 'human')
      const open = async (kind, width, props = {}) => {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, serviceWorkers: 'block' })
        await page.addInitScript(({ pdf, props }) => { window.__pdfFixture = pdf; window.__pdfProps = props }, { pdf: pdfs[kind].toString('base64'), props })
        await page.route('**/*', async route => {
          if (new URL(route.request().url()).origin !== origin) return route.abort()
          if (!route.request().url().startsWith(url)) return route.continue()
          const response = await route.fetch()
          return route.fulfill({ response, body: (await response.text()).replace('</style>', `#app{width:${width}px;height:1000px}</style>`) })
        })
        await page.goto(url, { waitUntil: 'domcontentloaded' })
        await page.locator('.pdf-original__page[data-ready="true"]').waitFor()
        return page
      }
      const ends = (page, selector) => page.evaluate(({ selector, W }) => [...document.querySelectorAll(selector)].map(el => {
        const box = el.getBoundingClientRect(), sheet = el.closest('.pdf-original__page').getBoundingClientRect()
        return { text: el.textContent, left: (box.left - sheet.left) / sheet.width * W, right: (box.right - sheet.left) / sheet.width * W, x: box.left, y: box.top + box.height / 2, unit: sheet.width / W }
      }).filter(el => !el.text || el.text.trim()), { selector, W })
      const covers = (what, got, from, to = from) => {
        assert.ok(Math.abs(got.left - from.x) < 1, `${name} ${what}: begins at ${got.left}, printed ${from.x}`)
        assert.ok(Math.abs(got.right - to.x - to.width) < 2.5, `${name} ${what}: ends at ${got.right}, printed ${to.x + to.width}`)
      }
      const first = await open('scan', 820), heard = await first.evaluate(() => window.__pdfText)
      await first.close()
      for (const [width, zoom] of [[390, 1], [820, 1], [1440, 1], [1440, 1.6], [820, 2]]) {
        const at = `${width}px ×${zoom}`
        const saved = [words[lamp].x / W, box(words[lamp])[1], (words[power].x + words[power].width * SHORT / 100 - words[lamp].x) / W, SIZE / H]
        const page = await open('scan', width, { initialZoom: zoom, phone: width < 500,
          highlights: [{ id: 'old', page: 1, color: 'gold', rects: [saved] }, { id: 'new', page: 1, color: 'sky', rects: [box(words[human])] }],
          cards: [{ id: 'card', page: 1, kind: 'explain', rects: [[1, ...box(words[human], SHORT / 100)]] }],
          follow: { page: 1, wordIndex: power, text: heard } })
        const spans = await ends(page, '.pdf-original__text span')
        assert.equal(spans.length, words.length)
        spans.forEach((span, i) => covers(`${at} "${words[i].text}"`, span, words[i]))
        const marks = await ends(page, '.pdf-original__highlight')
        covers(`${at} mark saved from the narrow words`, marks[0], words[lamp], words[power])
        covers(`${at} mark saved from the printed words`, marks[1], words[human])
        covers(`${at} card's line`, (await ends(page, '.pdf-original__card-lines span'))[0], words[human])
        covers(`${at} voice's word`, (await ends(page, '.pdf-original__follow'))[0], words[power])
        // From inside "lamp" to inside "power,": whole words, spaces kept.
        const from = spans[lamp], to = spans[power], point = (span, word, part) => [span.x + word.width * part * span.unit, span.y]
        await page.mouse.move(...point(from, words[lamp], .5)); await page.mouse.down(); await page.mouse.move(...point(to, words[power], .5), { steps: 12 }); await page.mouse.up()
        await page.waitForFunction(() => window.__selectedPdf.length > 0)
        const picked = await page.evaluate(() => window.__selectedPdf.at(-1))
        assert.equal(picked.text, 'lamp was slow in power')
        const bar = picked.rects[0]
        assert.equal(picked.rects.length, 1)
        assert.ok(Math.abs((bar[1] + bar[3]) * W - words[power].x - words[power].width) < 6, `${name} ${at}: the selection ends on the printed word`)
        // The last letter of a word, where the recognised box had already ended.
        for (const [i, wanted] of [[lamp, 'lamp'], [human, 'human']]) {
          await page.evaluate(() => { window.getSelection().removeAllRanges(); window.__selectedPdf = [] })
          await page.mouse.dblclick(...point(spans[i], words[i], .95))
          assert.equal(await page.evaluate(() => window.__selectedPdf.at(-1)?.text), wanted, `${name} ${at}: a double-click on the last letter of "${wanted}"`)
        }
        await page.close()
      }
      const page = await open('drawn', 820)
      const touched = await page.evaluate(() => [...document.querySelectorAll('.pdf-original__text span')].filter(span => span.style.zIndex || (span.style.transform.match(/scaleX/g) ?? []).length > 1).map(span => span.textContent))
      assert.deepEqual(touched, [], `${name}: drawn text is left as it is`)
      await page.close()
      process.stdout.write(`${name}: a scan's words, marks, card lines, voice and double-clicks cover the print at 5 sizes; drawn text is unchanged\n`)
    } finally { await browser.close() }
  }
} finally { await vite.close() }
