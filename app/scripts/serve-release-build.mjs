#!/usr/bin/env node
// The site a release will serve, on this machine, at the address the release checks use: https://tinct.app.
//
// The checks deploy.yml runs after a release look at https://tinct.app. So that the same commands can run before a
// merge (scripts/release-checks.mjs), this machine is made to answer for that address: the real Worker over dist/
// (wrangler dev, local bindings only: empty storage, no secrets), behind a certificate this machine alone trusts.
// Nothing here can change production or cost anything: tinct.app, www.tinct.app and the AI services' addresses are this
// machine for as long as the hosts lines stand, and the keys are placeholders. Other addresses (fonts, sign-in) are
// reached as the checks themselves reach them.
//
//   node scripts/serve-release-build.mjs    serves until stopped; prints "ready" once the page of this dist/ answers
//
// It changes /etc/hosts, the trusted certificates and who may use port 443, so it runs only on a CI runner, or with
// TINCT_STAND_IN=1; stopped, it puts them back.
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import https from 'node:https'
import os from 'node:os'
import path from 'node:path'
import internalTraffic from './lib/internalTraffic.cjs'

const HOST = 'tinct.app', WORKER_PORT = 8787
if (!process.env.GITHUB_ACTIONS && process.env.TINCT_STAND_IN !== '1') {
  console.error('This points tinct.app at this machine. On your own machine, set TINCT_STAND_IN=1 to allow that.')
  process.exit(1)
}
const run = (command, args) => execFileSync(command, args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' })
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

// The one recording the smoke test asks the Worker for. The real ones are in Cloudflare's storage: whether they are
// there, only a release can show; here it is the Worker's way to them that is tested.
const wrangler = 'node_modules/wrangler/bin/wrangler.js'
fs.writeFileSync(at('manifest.json'), '{"paragraphs":[]}')
fs.writeFileSync(at('p0.mp3'), 'ID3')
for (const name of ['manifest.json', 'p0.mp3']) run(process.execPath, [wrangler, 'r2', 'object', 'put', 'tinct-audio/odyssey/original-en/ch1/' + name, '--file', at(name), '--local', '--persist-to', at('state')])

// wrangler dev stopped by itself once in 17 minutes of checks, without a reason: it is started again, and a request
// for a page or file that meets the gap waits for it below. Anything else fails, and the stop is a warning on the run:
// were it the build's own doing, it would show.
let worker, stopping = false
function start() {
  worker = spawn(process.execPath, [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', String(WORKER_PORT), '--local-protocol', 'https',
    '--host', HOST, '--persist-to', at('state'), '--var', 'XAI_API_KEY:release-build-check', '--var', 'ANTHROPIC_API_KEY:release-build-check',
    '--show-interactive-dev-session=false', '--log-level', 'warn'],
  { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, CLOUDFLARE_API_TOKEN: '', WRANGLER_SEND_METRICS: 'false' } })
  worker.on('exit', code => {
    if (stopping) return
    console.error('::warning::' + new Date().toISOString() + ' the local Worker stopped (' + code + '); starting it again')
    setTimeout(start, 500)
  })
}
start()
const quietly = work => { try { work() } catch (error) { console.error(error.message) } }
const stop = code => {
  if (stopping) return
  stopping = true
  worker.kill()
  quietly(() => run('sudo', ['sed', '-i', ...lines.flatMap(line => ['-e', '/^' + line.replaceAll('.', '\\.') + '$/d']), '/etc/hosts']))
  quietly(() => run('sudo', ['sysctl', '-q', '-w', PORT_RULE + '=' + portBefore]))
  quietly(() => run('certutil', ['-d', 'sql:' + store, '-D', '-n', CERTIFICATE]))
  quietly(() => { run('sudo', ['rm', '-f', CA]); run('sudo', ['update-ca-certificates']) })
  process.exit(code)
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(0))

const agent = new https.Agent({ keepAlive: true, rejectUnauthorized: false })
const front = https.createServer({ key: fs.readFileSync(at('site.key')), cert: fs.readFileSync(at('site.pem')) }, async (request, response) => {
  const parts = []
  for await (const part of request) parts.push(part)
  const deadline = Date.now() + 40000
  let upstream
  response.once('close', () => { if (!response.writableFinished) upstream?.destroy() })
  const ask = () => {
    upstream = https.request({ agent, host: '127.0.0.1', port: WORKER_PORT, method: request.method, path: request.url, headers: request.headers }, answer => {
      response.writeHead(answer.statusCode, answer.rawHeaders)
      answer.on('error', () => response.destroy())
      answer.pipe(response)
    })
    upstream.on('error', error => {
      if (response.destroyed) return
      if (!response.headersSent && ['GET', 'HEAD'].includes(request.method) && Date.now() < deadline) { setTimeout(ask, 250); return }
      console.error(request.method + ' ' + request.url + ': ' + error.message)
      if (!response.headersSent) response.writeHead(502)
      response.end()
    })
    upstream.end(Buffer.concat(parts))
  }
  ask()
})
await new Promise((resolve, reject) => { front.once('error', reject); front.listen(443, '127.0.0.1', resolve) })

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
