/**
 * The page-turn prototypes' timing in Chrome's engine, on a served build: press to the first moving frame, frame gaps, long tasks,
 * and the words on screen after every turn (they must not depend on the turn).
 *   node scripts/turn-lab-timing.mjs --base <origin> [--turn today,soft] [--slow 4] [--keys RRRRLLLR]   (a small letter: 150 ms after the last)
 * The Safari engine: scripts/safari-turn.swift … timing. Both print through --read <file> the same way.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
const args = process.argv.slice(2), option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const median = list => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN }
export function report(name, rows) {
  const turns = rows.slice(1).filter(r => r.first !== null), gaps = turns.flatMap(r => r.gaps.slice(1))
  console.log(JSON.stringify({ turn: name, turns: turns.length, pressToMoving: +median(turns.map(r => r.first)).toFixed(0), worstPress: +Math.max(...turns.map(r => r.first)).toFixed(0), whole: +median(turns.map(r => r.total)).toFixed(0),
    pressTask: +median(turns.map(r => Math.max(...r.gaps.slice(0, 3)))).toFixed(0), frames: gaps.length, over25: gaps.filter(g => g > 25).length, over50: gaps.filter(g => g > 50).length, longest: Math.max(...gaps), ...(rows[0].long !== undefined ? { longTasks: turns.reduce((n, r) => n + r.long, 0) } : {}) }))
}
if (option('--read')) for (const file of option('--read').split(',')) report(file.split('/').pop(), JSON.parse(fs.readFileSync(file, 'utf8').split('\n').find(l => l.startsWith('['))))
else {
  const base = option('--base', 'http://127.0.0.1:3313'), keys = option('--keys', 'RRRRLLLR'), said = {}
  const clock = fs.readFileSync(new URL('./safari-turn.swift', import.meta.url), 'utf8').match(/let clock = """\n([\s\S]*?)\n"""/)[1]
  const browser = await chromium.launch({ args: ['--mute-audio', ...(args.includes('--gpu') ? ['--use-angle=metal', '--enable-gpu', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] : [])], ...(args.includes('--gpu') ? { channel: 'chromium' } : {}) })
  for (const turn of option('--turn', 'today,soft,peel,upright').split(',')) {
    const page = await browser.newPage({ viewport: { width: 1470, height: 830 }, deviceScaleFactor: 2 })
    page.on('pageerror', error => console.log(turn, 'page error', error.message))
    await page.goto(`${base}/reader?book=the-prince&chapter=3&newReader=1&sharedReader=1&noswitch=1&turn=${turn}${option("--more", "")}`)
    await page.waitForSelector('.lab[data-reader-ready="true"][data-nr-settled="true"]', { timeout: 60000 })
    await page.waitForSelector('[data-nr-plate="ready"]', { timeout: 30000 })
    await page.waitForTimeout(2000)
    if (Number(option('--slow', '1')) > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(option('--slow', '1')) })
    await page.evaluate(clock)
    await page.evaluate(() => { new PerformanceObserver(list => { for (const e of list.getEntries()) for (const row of window.__rows) if (e.startTime + e.duration > row.press && e.startTime < row.press + 900) { row.long++; break } }).observe({ entryTypes: ['longtask'] }) })
    said[turn] = []
    for (const [k, key] of [...keys].entries()) {
      await page.evaluate(k => { __press(); window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true })) }, key.toUpperCase() === 'L' ? 'ArrowLeft' : 'ArrowRight')
      const quick = keys[k + 1] && keys[k + 1] === keys[k + 1].toLowerCase()
      await page.waitForTimeout(quick ? 150 : 1150)
      if (!quick) said[turn].push(await page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]')].filter(w => !w.closest('.nr-leaf-layer, .lab-page-measure') && w.getBoundingClientRect().width).map(w => w.textContent).join(' ')
        + '|' + JSON.stringify(Object.entries(localStorage).filter(([k]) => /place|position/i.test(k)).map(([k, v]) => [k, v.replace(/"[^"]*(?:At|at|time|Time|stamp|id|Id)":("[^"]*"|\d+)/g, '')]).sort())))
    }
    report(turn, await page.evaluate(() => __rows))
    await page.close()
  }
  const first = Object.values(said)[0]
  console.log('words and saved place after every turn the same as', Object.keys(said)[0] + ':', Object.entries(said).map(([k, v]) => `${k} ${v.every((x, i) => x === first[i])}`).join(', '), '| words seen', first.map(x => x.split('|')[0].split(' ').length).join())
  await browser.close()
}
