// Temporary (release 2 integration): per-file gzip sizes before data-reader-ready, switch on and off, for a dist.
import { chromium } from '@playwright/test'
import zlib from 'node:zlib'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
const { origin, close } = await serveDist(process.argv[2])
const browser = await chromium.launch()
const sizesOf = async on => {
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', 1, 0) } })
  const page = await context.newPage()
  const sizes = {}; let ready = false
  page.on('response', async response => {
    const url = response.url()
    if (ready || !/\.(js|css)(\?|$)/.test(url)) return
    const body = await response.body().catch(() => Buffer.alloc(0))
    sizes[url.replace(origin, '').replace(/\?.*/, '')] = zlib.gzipSync(body).length
  })
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=${on ? 1 : 0}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page); ready = true
  await page.waitForTimeout(200)
  await context.close()
  return sizes
}
const off = await sizesOf(false), on = await sizesOf(true)
console.log(JSON.stringify({ on, off }))
await browser.close(); close()
