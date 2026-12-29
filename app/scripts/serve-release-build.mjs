#!/usr/bin/env node
// The site a release will serve, on this machine, at the address the release checks use: https://tinct.app.
//
// The checks deploy.yml runs after a release look at https://tinct.app. So that the same commands can run before a
// merge (scripts/release-checks.mjs), this machine is made to answer for that address: the real Worker over dist/
// (workerd, local bindings only: empty storage, no secrets), behind a certificate this machine alone trusts.
// Nothing here can change production or cost anything: tinct.app, www.tinct.app and the AI services' addresses are this
// machine for as long as the hosts lines stand, and the keys are placeholders. Other addresses (fonts, sign-in) are
// reached as the checks themselves reach them.
//
//   node scripts/serve-release-build.mjs    serves until stopped; prints "ready" once the page of this dist/ answers
//
// It changes /etc/hosts, the trusted certificates and who may use port 443, so it runs only on a CI runner, or with
// TINCT_STAND_IN=1; stopped, it puts them back.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import https from 'node:https'
import os from 'node:os'
import path from 'node:path'
import { convertV4MiniflareOptions, Log, LogLevel, Miniflare } from 'miniflare'
import { unstable_getMiniflareWorkerOptions } from 'wrangler'
import chapterFiles from './lib/chapterFiles.cjs'
import internalTraffic from './lib/internalTraffic.cjs'

const HOST = 'tinct.app'
if (!process.env.GITHUB_ACTIONS && process.env.TINCT_STAND_IN !== '1') {
  console.error('This points tinct.app at this machine. On your own machine, set TINCT_STAND_IN=1 to allow that.')
  process.exit(1)
}
const run = (command, args, env = process.env) => execFileSync(command, args, { env, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' })
const CERTIFICATE = 'tinct-release-checks'
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'tinct-release-build-'))
const at = name => path.join(work, name)

// A certificate for tinct.app: curl, Node (NODE_EXTRA_CA_CERTS), WebKit (the system's list) and Chromium (NSS) trust it here.
run('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-keyout', at('ca.key'), '-out', at('ca.pem'), '-subj', '/CN=Tinct release checks', '-addext', 'basicConstraints=critical,CA:TRUE'])
run('openssl', ['req', '-newkey', 'rsa:2048', '-nodes', '-keyout', at('site.key'), '-out', at('site.csr'), '-subj', '/CN=' + HOST])
fs.writeFileSync(at('names'), 'subjectAltName=DNS:' + HOST + ',DNS:localhost\nextendedKeyUsage=serverAuth\n')
run('openssl', ['x509', '-req', '-in', at('site.csr'), '-CA', at('ca.pem'), '-CAkey', at('ca.key'), '-CAcreateserial', '-days', '2', '-extfile', at('names'), '-out', at('site.pem')])
const CA = '/usr/local/share/ca-certificates/tinct-release-checks.crt'
run('sudo', ['cp', at('ca.pem'), CA])
run('sudo', ['update-ca-certificates'])
const store = path.join(os.homedir(), '.pki/nssdb')
fs.mkdirSync(store, { recursive: true })
if (!fs.existsSync(path.join(store, 'cert9.db'))) run('certutil', ['-d', 'sql:' + store, '-N', '--empty-password'])
run('certutil', ['-d', 'sql:' + store, '-A', '-t', 'C,,', '-n', CERTIFICATE, '-i', at('ca.pem')])

const PORT_RULE = 'net.ipv4.ip_unprivileged_port_start', portBefore = run('sysctl', ['-n', PORT_RULE]).trim()
// Port 443 without root, and the addresses: the site, and the AI services, which are out of reach from here.
run('sudo', ['sysctl', '-q', '-w', PORT_RULE + '=443'])
const known = fs.readFileSync('/etc/hosts', 'utf8').split('\n')
const lines = [HOST, 'www.' + HOST, 'api.anthropic.com', 'api.x.ai', 'api.openai.com'].map(name => '127.0.0.1 ' + name).filter(line => !known.includes(line))
if (lines.length) execFileSync('sudo', ['tee', '-a', '/etc/hosts'], { input: lines.join('\n') + '\n', stdio: ['pipe', 'ignore', 'inherit'] })

// Stopped, it puts everything back. Failed, the address stays this machine's: the checks still running must never
// reach the real site instead.
let stopping = false
const quietly = work => { try { work() } catch (error) { console.error(error.message) } }
const stop = code => {
  if (stopping) return
  stopping = true
  if (code) process.exit(code)
  quietly(() => run('sudo', ['sed', '-i', ...lines.flatMap(line => ['-e', '/^' + line.replaceAll('.', '\\.') + '$/d']), '/etc/hosts']))
  quietly(() => run('sudo', ['sysctl', '-q', '-w', PORT_RULE + '=' + portBefore]))
  quietly(() => run('certutil', ['-d', 'sql:' + store, '-D', '-n', CERTIFICATE]))
  quietly(() => { run('sudo', ['rm', '-f', CA]); run('sudo', ['update-ca-certificates']) })
  process.exit(code)
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(0))
for (const failure of ['uncaughtException', 'unhandledRejection']) process.on(failure, error => { console.error(error); stop(1) })

// The Worker as the release bundles it (a dry run: nothing is uploaded), run by workerd with this repository's bindings.
// Not wrangler dev: its own proxy in front of the Worker gives up when it loses one connection, and 28 Dec 2026 it
// stopped twice in one group of checks on GitHub.
const config = 'wrangler.jsonc'
run(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--dry-run', '--outdir', at('worker')], { ...process.env, CLOUDFLARE_API_TOKEN: '', WRANGLER_SEND_METRICS: 'false' })
const { workerOptions, externalWorkers } = unstable_getMiniflareWorkerOptions(config, undefined, { envFiles: [] })
const { modulesRules: _, ...options } = workerOptions
const site = new Miniflare(convertV4MiniflareOptions({
  host: '127.0.0.1', port: 443, httpsKey: fs.readFileSync(at('site.key'), 'utf8'), httpsCert: fs.readFileSync(at('site.pem'), 'utf8'),
  log: new Log(LogLevel.WARN),
  workers: [{
    ...options, modulesRoot: at('worker'),
    modules: [{ type: 'ESModule', path: at('worker/workerEntry.js') }, ...fs.readdirSync(at('worker')).filter(file => file.endsWith('.wasm')).map(file => ({ type: 'CompiledWasm', path: at('worker/' + file) }))],
    bindings: { ...options.bindings, XAI_API_KEY: 'release-build-check', ANTHROPIC_API_KEY: 'release-build-check' },
  }, ...externalWorkers],
}))
await site.ready

// The recordings the checks ask the Worker for: the smoke test's first one, and the chapter check-reader-panels.mjs plays.
// The real ones are in Cloudflare's storage: whether they are there, only a release can show; here a minute of silence
// stands for each, and it is the Worker's way to them that is tested. Without the chapter the reader says at once that
// the audio could not start, and the player was gone before the check had seen it (29 Dec 2026, on GitHub).
const recordings = await site.getR2Bucket('AUDIO_BUCKET')
const silence = Buffer.alloc(44 + 60 * 8000, 128)
silence.write('RIFF', 0); silence.writeUInt32LE(silence.length - 8, 4); silence.write('WAVEfmt ', 8)
silence.writeUInt32LE(16, 16); silence.writeUInt16LE(1, 20); silence.writeUInt16LE(1, 22); silence.writeUInt32LE(8000, 24)
silence.writeUInt32LE(8000, 28); silence.writeUInt16LE(1, 32); silence.writeUInt16LE(8, 34); silence.write('data', 36); silence.writeUInt32LE(silence.length - 44, 40)
for (const [edition, chapter] of [['odyssey/original-en', 1], ['antigone/modern-en', 8]]) {
  const name = edition.replace('/', '-'), whole = `dist/data/editions/${name}.json`
  const text = chapterFiles.readChapter('dist', name, chapter) || JSON.parse(fs.readFileSync(whole, 'utf8')).chapters.find(({ number }) => number === chapter)
  const at = `${edition}/ch${chapter}/`
  if (!text) throw new Error('No chapter ' + chapter + ' of ' + edition + ' in dist')
  const paragraphs = text.paragraphs.map((_, paragraph) => ({ paragraph, duration: 60, file: `p${paragraph}.mp3` }))
  await recordings.put(at + 'manifest.json', JSON.stringify({ chapter, title: text.title, paragraphs }))
  for (const { file } of paragraphs) await recordings.put(at + file, silence)
}

const bundle = /\/assets\/index-[\w-]+\.js/.exec(fs.readFileSync('dist/app.html', 'utf8'))[0]
const page = () => new Promise(resolve => https.get({ host: '127.0.0.1', port: 443, path: '/reader', servername: HOST, headers: internalTraffic.checkHeaders({ Host: HOST }), ca: fs.readFileSync(at('ca.pem')) }, response => {
  let text = ''
  response.on('data', part => { text += part })
  response.on('end', () => resolve(text))
}).on('error', () => resolve('')))
for (let attempt = 0; !(await page()).includes(bundle); attempt++) {
  if (attempt === 120) { console.error('The local Worker never served this build'); stop(1) }
  await new Promise(resolve => setTimeout(resolve, 500))
}
if (process.env.GITHUB_ENV) fs.appendFileSync(process.env.GITHUB_ENV, 'NODE_EXTRA_CA_CERTS=' + CA + '\nBUNDLE=' + bundle + '\n')
console.log('ready: https://' + HOST + ' is this build (' + bundle + ')')
