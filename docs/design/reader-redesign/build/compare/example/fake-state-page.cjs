#!/usr/bin/env node
/**
 * A stand-in for the state page (../../STATE-PAGE.md), so the app mode of compare.cjs can be tried before the real
 * state page exists. It is NOT the reader: it shows the design image and lays a few real elements over it.
 *
 *   node fake-state-page.cjs 4599 &
 *   node ../compare.cjs --base http://127.0.0.1:4599/reader --only F021,F022 \
 *        --states ./states.json --assertions ./assertions --out /tmp/compare-example
 *
 * Expected: F021 passes (pixels, a reflowed text region, an ignored region, a margin number that moved with its
 * text line, seven assertions, one accepted difference). F022 fails on purpose: wrong copy, a header 3px too low,
 * and a request to another host; with --audit it also shows a cut-off notice, a card cut by the window and two rows
 * of a panel lying on each other.
 */
const fs = require('fs')
const http = require('http')
const path = require('path')

const PKG = path.resolve(__dirname, '..', '..', '..')
const frames = JSON.parse(fs.readFileSync(path.join(PKG, 'frames.json'), 'utf8')).frames
const port = Number(process.argv[2]) || 4599

function page(frame, broken) {
  const title = broken ? 'Moby Dick' : 'Moby-Dick'
  const top = broken ? 23 : 20
  return `<!doctype html><html lang="en" data-new-reader="1"><meta charset="utf-8"><title>fake state page ${frame.id}</title>
<style>
  html, body { margin: 0; overflow: hidden; }
  body { width: ${frame.width}px; height: ${frame.height}px; background: url(/design/${frame.id}.png) 0 0 / ${frame.width}px ${frame.height}px no-repeat; }
  /* A real element over the design: transparent ink so the picture underneath is what is compared. */
  [data-testid="nr-header-title"] { position: absolute; left: 521px; top: ${top}px; width: 80px; height: 20px; font: 600 17px/20px Georgia, serif; color: transparent; }
  /* "Reflowed" book text: the same page of text, drawn one line lower and 9px to the side. */
  [data-compare="flow"] { position: absolute; left: 138px; top: 168px; width: 532px; height: 586px; overflow: hidden; background: url(/design/${frame.id}.png) -147px -197px / ${frame.width}px ${frame.height}px no-repeat; }
  /* A region that never has to match (here: the progress line, painted over). */
  [data-compare="ignore"] { position: absolute; left: 640px; top: 850px; width: 160px; height: 24px; background: #7a1f1f; }
  [data-testid="nr-progress"] { position: absolute; left: 640px; top: 850px; width: 160px; height: 24px; font: 12px/24px sans-serif; color: transparent; white-space: nowrap; }
  /* A part anchored to a text line: the marked words stand one line lower than in the design, and the number went with them. */
  [data-testid="nr-mark"] { position: absolute; left: 100px; top: 120px; width: 80px; height: 20px; }
  [data-testid="nr-margin-number"] { position: absolute; left: 104px; top: 292px; width: 12px; height: 14px; background: #9fb0b6; }
  /* A small real difference, accepted in assertions/F021.json with a reason. */
  .extra-dot { position: absolute; left: 1300px; top: 60px; width: 16px; height: 16px; border-radius: 50%; background: #1f4a5c; }
  /* Three things only real input removes (the steps in ./states.json): a click, a hover, typed text. */
  .needs-click, .needs-hover, .needs-text { position: absolute; top: 120px; width: 24px; height: 24px; background: #b3261e; border: 0; padding: 0; }
  .needs-click { left: 20px; } .needs-hover { left: 20px; top: 160px; } .needs-text { left: 20px; top: 200px; }
  .needs-hover:hover { opacity: 0; }
  .typed { position: absolute; left: 0; top: 0; width: 1px; height: 1px; opacity: 0; border: 0; padding: 0; }
  /* A motion that is only invisible exactly half-way: the fixture freezes it there ("motion": {"id":"M-06","progress":0.5}). */
  @keyframes blink-mid { 0%, 49% { opacity: 1 } 49.5%, 50.5% { opacity: 0 } 51%, 100% { opacity: 1 } }
  .moving { position: absolute; left: 20px; top: 240px; width: 24px; height: 24px; background: #b3261e; animation: blink-mid 8s linear both; }
  ${broken ? '.shifted { position: absolute; left: 0; top: 0; width: 1440px; height: 56px; background: url(/design/' + frame.id + '.png) 0 3px / 1440px 900px no-repeat; }' : ''}
</style>
<body>
${broken ? '<div class="shifted"></div>' : ''}
<div data-testid="nr-header-title">${title}</div>
<div data-testid="nr-header" style="position:absolute;left:0;top:0;width:1440px;height:56px"></div>
${broken ? '<div data-testid="nr-notice" style="position:absolute;left:1300px;top:400px;width:60px;height:14px;overflow:hidden;white-space:nowrap;color:transparent;font:12px/14px sans-serif">A long notice that cannot fit here</div><div data-testid="nr-panel" data-panel="t" style="position:absolute;left:1100px;top:500px;width:300px;height:200px;color:transparent;font:14px/20px sans-serif"><span data-testid="nr-menu-row" data-row="contents" style="position:absolute;left:10px;top:10px">Contents</span><span data-testid="nr-menu-row" data-row="search" style="position:absolute;left:14px;top:18px">Search</span></div><div data-testid="nr-card" data-kind="note" style="position:absolute;left:1350px;top:650px;width:200px;height:100px"></div>' : ''}
<div data-compare="flow"><span data-testid="nr-mark" data-anchor-id="m1"></span></div>
<div data-testid="nr-margin-number" data-number="1" data-compare="anchored" data-anchor="m1"></div>
<div data-compare="ignore"></div>
<div data-testid="nr-progress">page 3 of 17 · 12% of chapter</div>
<div class="extra-dot"></div>
<div data-motion="M-06"><div class="moving"></div></div>
<button class="needs-click" data-testid="needs-click" onclick="this.remove()"></button>
<div class="needs-hover" data-testid="needs-hover"></div>
<div class="needs-text" data-testid="needs-text"></div>
<input class="typed" data-testid="typed" oninput="if (this.value === 'ok') document.querySelector('.needs-text').remove()">
<script>
  window.__tinctStates = { blocked: [] }
  ${broken ? "fetch('https://api.example.invalid/v1/messages', { method: 'POST' }).catch(() => {})" : ''}
  const img = new Image()
  img.onload = () => setTimeout(() => { document.documentElement.dataset.stateReady = 'true' }, 50)
  img.onerror = () => { document.documentElement.dataset.stateError = 'design image did not load' }
  img.src = '/design/${frame.id}.png'
</script>
</body></html>`
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  const design = /^\/design\/(F\d{3})\.png$/.exec(url.pathname)
  if (design) {
    const frame = frames.find(f => f.id === design[1])
    if (!frame) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'content-type': 'image/png' })
    return fs.createReadStream(path.join(PKG, frame.png)).pipe(res)
  }
  if (url.pathname === '/reader') {
    const id = String(url.searchParams.get('state') || '').toUpperCase()
    if (/^O\d{2}$/.test(id)) { // an old-reader baseline state (../old-reader.json): any steady page will do here
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      return res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><body style="margin:0;background:#ece7db;font:20px/1.5 Georgia,serif"><p style="margin:80px">Old reader, state ${id}</p><script>document.documentElement.dataset.stateReady='true'</script></body></html>`)
    }
    const frame = frames.find(f => f.id === id)
    if (!frame) { res.writeHead(404); return res.end('unknown state') }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    return res.end(page(frame, frame.id === 'F022'))
  }
  res.writeHead(404); res.end()
}).listen(port, '127.0.0.1', () => console.log(`fake state page on http://127.0.0.1:${port}/reader?state=F021`))
