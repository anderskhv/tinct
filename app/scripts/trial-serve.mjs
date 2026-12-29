// TRIAL ONLY (29 Dec 2026, claude/pdf-trial-dec29): drop this file before the branch is released.
//
// A private trial of a branch's build on your own computer, with a stand-in account. Nothing you add leaves the
// computer: every account and API call is answered here, in memory, and forgotten when the server stops. No AI,
// voice, page reading from images (needs Tinct's server) or real sign-in.
//
//   cd app
//   VITE_SUPABASE_URL=http://localhost:4390 VITE_SUPABASE_ANON_KEY=trial VITE_AUDIO_BASE_URL=/api/audio-file npm run build
//   node scripts/trial-serve.mjs            # then open http://localhost:4390/trial-start in a private window
//
// (The build above is for this trial only; it fails verify-bundle on purpose and must never be deployed.)
import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

const dist = path.resolve(process.env.DIST || 'dist')
const port = Number(process.env.PORT || 4390)
const owner = '00000000-0000-4000-8000-00000000a11a'
const user = { id: owner, email: 'trial@example.test', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }
const PAGES = { '/': '/lab/library_2/index.html', '/library': '/lab/library_2/index.html', '/library/': '/lab/library_2/index.html', '/reader': '/app.html', '/read': '/app.html' }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' }
const books = new Map(), files = new Map(), places = {}, sets = {}
let next = 1
const START = `<!doctype html><meta charset="utf-8"><title>Tinct trial</title><body style="font:16px system-ui;padding:2em">Signing in with the stand-in account…<script>
localStorage.setItem('sb-localhost-auth-token', JSON.stringify({ access_token: 'trial', refresh_token: 'trial', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000,
  token_type: 'bearer', user: ${JSON.stringify(user)} }));
localStorage.setItem('tinct:new-reader', '1');
location.replace('/library');
</script>`

const body = req => new Promise(resolve => { const parts = []; req.on('data', d => parts.push(d)); req.on('end', () => resolve(Buffer.concat(parts))) })
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'), p = url.pathname
  const json = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); res.end(JSON.stringify(value)) }
  if (req.method === 'OPTIONS') return json(204, {})
  if (p === '/trial-start') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(START); return }
  // The stand-in Supabase (the trial build's VITE_SUPABASE_URL points here).
  if (p.startsWith('/auth/v1/')) return json(200, p === '/auth/v1/user' ? user : { access_token: 'trial', refresh_token: 'trial', expires_in: 360000, token_type: 'bearer', user })
  if (p.startsWith('/rest/v1/') || p.startsWith('/storage/v1/')) return json(200, [])
  if (p.startsWith('/realtime/') || p.startsWith('/functions/')) return json(404, {})
  if (p.startsWith('/api/')) {
    const data = req.method === 'GET' ? Buffer.alloc(0) : await body(req)
    console.log(`${new Date().toISOString().slice(11, 19)} ${req.method} ${p}${data.length ? ` (${data.length} bytes, kept in memory only)` : ''}`)
    if (p === '/api/user-books' && req.method === 'POST') {
      const id = String(next++).padStart(32, '0'), name = decodeURIComponent(req.headers['x-book-name'] || 'file.pdf')
      const book = { id, type: /epub/i.test(req.headers['content-type'] || '') ? 'epub' : 'pdf', sha256: createHash('sha256').update(data).digest('hex'), name,
        title: decodeURIComponent(req.headers['x-book-title'] || ''), author: decodeURIComponent(req.headers['x-book-author'] || ''), size: data.length, createdAt: new Date().toISOString() }
      books.set(id, book); files.set(id, data); return json(201, { book })
    }
    if (p === '/api/user-books') return json(200, { books: [...books.values()] })
    if (p === '/api/user-books/places') return json(200, { places })
    let m
    if ((m = /^\/api\/user-books\/places\/([^/]+)$/.exec(p))) {
      if (req.method === 'PUT') { const sent = JSON.parse(data || '{}'); places[m[1]] = { ...sent.place, rev: (sent.rev ?? 0) + 1 }; return json(200, { place: places[m[1]] }) }
      return json(200, { place: places[m[1]] ?? null })
    }
    if ((m = /^\/api\/user-books\/((?:text-)?(?:marks|cards))\/([^/]+)$/.exec(p))) {
      const kind = m[1].replace('text-', ''), key = m[1] + ':' + m[2], set = sets[key] ??= { list: [], rev: 0 }
      const fileId = [...books.values()].find(b => b.sha256?.startsWith(m[2]))?.id ?? null
      if (req.method === 'GET') return json(200, { [kind]: set.list, rev: set.rev, fileId })
      const sent = JSON.parse(data || '{}'); if ((sent.rev ?? 0) !== set.rev) return json(409, { [kind]: set.list, rev: set.rev, fileId })
      set.list = sent[kind] ?? []; set.rev++; return json(200, { rev: set.rev, fileId })
    }
    if ((m = /^\/api\/user-books\/([0-9a-f]{32})$/.exec(p)) && files.has(m[1])) {
      if (req.method === 'DELETE') { books.delete(m[1]); files.delete(m[1]); return json(200, { ok: true }) }
      res.writeHead(200, { 'Content-Type': books.get(m[1]).type === 'epub' ? 'application/epub+zip' : 'application/pdf' }); res.end(files.get(m[1])); return
    }
    if (/^\/api\/user-books\/(covers|primers)\//.test(p)) return json(200, { cover: null, primer: null })
    if (p === '/api/public-books') return json(200, { books: [] })
    if (p === '/api/subscription-info') return json(200, { tier: 'premium', status: 'trialing' })
    return json(404, { error: 'Not part of the trial' })
  }
  let file = path.join(dist, PAGES[p] ?? decodeURIComponent(p))
  if (!file.startsWith(dist)) { res.writeHead(403); res.end(); return }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
  if (!path.extname(file) && fs.existsSync(file + '.html')) file += '.html'
  if (!fs.existsSync(file)) { res.writeHead(404); res.end('Not found'); return }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' })
  fs.createReadStream(file).pipe(res)
}).listen(port, '127.0.0.1', () => console.log(`Tinct trial: open http://localhost:${port}/trial-start in a private window. Ctrl+C stops it and forgets everything.`))
