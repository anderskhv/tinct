#!/usr/bin/env node
/**
 * Tinct with a stand-in for sign-in, for being a new reader as often as wanted (Anders, 26 Dec 2026). No real account is
 * made and nothing leaves this machine: Supabase's calls are answered here, the code is always 123456, and the
 * profile and Google routes are the Worker's own, over a store in memory. An address signs in to the same account until
 * the server stops; a new address is a new reader. "old@…" is a reader from before 24 November 2026.
 *
 * Every Google sign-in is a new reader.
 *
 *   npm run build && node scripts/new-user/serve.mjs [--dist <dir>] [--port 3280] [--host 127.0.0.1]
 */
import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const dist = path.resolve(option('--dist', path.join(appDir, 'dist')))
const port = Number(option('--port', '3280')), host = option('--host', '127.0.0.1')

const bundles = await fs.mkdtemp(path.join(os.tmpdir(), 'tinct-new-user-'))
async function route(name) {
  const outfile = path.join(bundles, `${name}.mjs`)
  await build({ entryPoints: [path.join(appDir, `src/worker/routes/${name}.ts`)], bundle: true, format: 'esm', platform: 'neutral', outfile, logLevel: 'silent', mainFields: ['module', 'main'] })
  return import(pathToFileURL(outfile).href)
}
const [{ handleGoogleAuth, isGoogleAuthPath }, { handleProfiles, isProfileApiPath }, { withSocialMarkers }] = await Promise.all(['googleAuth', 'profiles', 'socialPages'].map(route))

const PHOTO = 'https://lh3.googleusercontent.com/a/stand-in=s96-c'
const users = new Map(), byEmail = new Map(), objects = new Map(), events = [], writes = []
function userFor(email, google = false) {
  const known = byEmail.get(email)
  if (known) { known.last_sign_in_at = new Date().toISOString(); return known }
  const now = new Date().toISOString(), created = email.startsWith('old@') ? '2026-08-01T10:00:00.000Z' : now
  const user = { id: randomUUID(), email, aud: 'authenticated', role: 'authenticated', created_at: created, last_sign_in_at: now, email_confirmed_at: created,
    app_metadata: { provider: google ? 'google' : 'email' }, user_metadata: google ? { full_name: 'Nora Fixture', name: 'Nora Fixture', avatar_url: PHOTO, picture: PHOTO } : {}, identities: [{ provider: google ? 'google' : 'email' }] }
  users.set(user.id, user); byEmail.set(email, user)
  store.accounts.set(user.id, { email, email_opt_in: false, email_confirmed_at: created, email_consent_version: null })
  return user
}
let googleReaders = 0
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url')
function session(user) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  return { access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, exp, role: 'authenticated' })}.stand-in`, refresh_token: user.id, token_type: 'bearer', expires_in: 3600, expires_at: exp, user }
}
const bearer = header => { try { return users.get(JSON.parse(Buffer.from(String(header).split('.')[1], 'base64url')).sub) ?? null } catch { return null } }

const store = {
  profiles: new Map(), accounts: new Map(),
  async getOwn(id) { return this.profiles.get(id) ?? null },
  async getAccount(id) { return this.accounts.get(id) ?? null },
  async takenHandles(names) { return new Set([...this.profiles.values()].map(row => row.handle).filter(handle => names.includes(handle))) },
  async create(row) { if (this.profiles.has(row.id)) return 'taken'; this.profiles.set(row.id, { ...row }); return 'ok' },
  async update(id, patch) { writes.push(patch); this.profiles.set(id, { ...this.profiles.get(id), ...patch }); return 'ok' },
  async updateAccount(id, patch) { this.accounts.set(id, { ...this.accounts.get(id), ...patch }) },
  async getCardByHandle() { return null },
  async getCardById() { return null },
  async relation() { return { viewerFollowsOwner: false, ownerFollowsViewer: false, blocked: false } },
}
const env = {
  SOCIAL_PROFILES: '1', SOCIAL_PHOTO_UPLOADS: '1', GOOGLE_OAUTH_CLIENT_ID: 'stand-in.apps.googleusercontent.com', GOOGLE_OAUTH_CLIENT_SECRET: 'stand-in',
  USER_BOOKS: {
    put: async (key, value, init) => { objects.set(key, { body: value, httpMetadata: init?.httpMetadata }) },
    get: async key => objects.get(key) ?? null, delete: async keys => { for (const key of [keys].flat()) objects.delete(key) },
    list: async ({ prefix }) => ({ objects: [...objects.keys()].filter(key => key.startsWith(prefix)).map(key => ({ key, size: 1, uploaded: new Date() })), truncated: false }),
  },
}
/** The Google photo a profile route fetches: a picture from the library. */
const photo = await fs.readFile(path.join(dist, 'lab/library_2/assets/frankenstein.jpg'))
const realFetch = globalThis.fetch
globalThis.fetch = (input, init) => String(input?.url ?? input).includes('googleusercontent.com') ? Promise.resolve(new Response(photo, { headers: { 'content-type': 'image/jpeg' } })) : realFetch(input, init)

/** In each page: Supabase's address is this server, and randomUUID exists on a plain Wi-Fi address (a phone). The build itself is served unchanged. */
const SHIM = `<script>(()=>{crypto.randomUUID??=()=>'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));const f=window.fetch;const to=u=>String(u).replace(/^https:\\/\\/[a-z0-9]+\\.supabase\\.co/,location.origin+'/stand-in');window.fetch=(i,o)=>/^https:\\/\\/[a-z0-9]+\\.supabase\\.co/.test(String(i&&i.url||i))?(i instanceof Request?f(new Request(to(i.url),i),o):f(to(i),o)):f(i,o)})()</script>`
const PAGES = { '/': 'lab/library_2/index.html', '/library': 'lab/library_2/index.html', '/sign-in': 'lab/sign-in/index.html', '/reader': 'app.html' }
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', woff2: 'font/woff2', woff: 'font/woff', mp3: 'audio/mpeg', wasm: 'application/wasm', txt: 'text/plain', webmanifest: 'application/manifest+json' }
const json = (value, status = 200) => Response.json(value, { status })

async function supabase(request, url) {
  const at = url.pathname.slice('/stand-in'.length)
  const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {}
  if (at === '/auth/v1/otp') return json({})
  if (at === '/auth/v1/verify') return body.token === '123456' ? json(session(userFor(String(body.email).toLowerCase()))) : json({ code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }, 403)
  if (at === '/auth/v1/token') {
    if (url.searchParams.get('grant_type') === 'id_token') return json(session(userFor(`google-${++googleReaders}@example.com`, true)))
    const user = users.get(body.refresh_token)
    return user ? json(session(user)) : json({ error: 'invalid_grant' }, 400)
  }
  if (at === '/auth/v1/user') { const user = bearer(request.headers.get('authorization')); return user ? json(user) : json({ msg: 'no session' }, 401) }
  if (at.startsWith('/auth/v1/')) return new Response(null, { status: 204 })
  return at.includes('/rpc/') ? json(null) : json([])
}

async function answer(request, url) {
  if (url.pathname.startsWith('/stand-in/')) return supabase(request, url)
  if (url.pathname === '/new-user/state') return json({ profiles: [...store.profiles.values()], events, writes })
  if (isGoogleAuthPath(url.pathname)) return handleGoogleAuth(request, env, { checkRateLimit: async () => true, fetcher: async (_, init) => json({ access_token: 'stand-in', id_token: 'stand-in.id.token', expires_in: 3599, token_type: 'Bearer', code: new URLSearchParams(String(init.body)).get('code') }) })
  const user = bearer(request.headers.get('authorization'))
  if (isProfileApiPath(url.pathname)) return handleProfiles(request, env, { store, verifyUser: async () => user, sendConfirmLink: null })
  if (url.pathname === '/api/events') { events.push(...(JSON.parse(await request.text() || '{}').events ?? [])); return new Response(null, { status: 204 }) }
  if (url.pathname === '/api/subscription-info' && user) {
    const until = new Date(Date.parse(user.created_at) + 30 * 86_400_000).toISOString()
    return json({ available: true, premium: Date.parse(until) > Date.now(), first_month_free_until: until, intervals: ['month', 'year'] })
  }
  if (url.pathname.startsWith('/api/')) return json({}, 404)
  const page = PAGES[url.pathname.replace(/(.)\/$/, '$1')] ?? null
  const file = path.resolve(dist, page ?? `.${decodeURIComponent(url.pathname)}`)
  if (!file.startsWith(dist + path.sep)) return new Response('', { status: 404 })
  const bytes = await fs.readFile(file).catch(() => null)
  if (!bytes) return new Response('', { status: 404 })
  const type = TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream'
  if (!type.startsWith('text/html')) return new Response(bytes, { headers: { 'content-type': type, 'cache-control': 'no-cache' } })
  const marked = await withSocialMarkers(new Response(bytes, { headers: { 'content-type': type } }), request)
  return new Response((await marked.text()).replace(/<head[^>]*>/, head => head + SHIM), { headers: { 'content-type': type, 'cache-control': 'no-store' } })
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`)
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const response = await answer(new Request(url, { method: req.method, headers: req.headers, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) }), url)
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (error) { console.error(req.url, error); res.writeHead(500); res.end() }
}).listen(port, host, () => console.log(`New readers: http://${host}:${port}/library?newReader=1 (code 123456)`))
