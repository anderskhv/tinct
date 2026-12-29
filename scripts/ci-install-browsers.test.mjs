import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./ci-install-browsers.sh', import.meta.url))

/** Runs the script with stand-ins for npx, sudo and apt-get. `slow`: mirrors whose downloads never finish. */
function run({ slow = [], failOnce = false, packages = 'libfoo libbar' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-install-'))
  const file = name => path.join(dir, name)
  const bin = (name, body) => fs.writeFileSync(file(name), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 })
  bin('sudo', 'exec "$@"')
  bin('npx', `if [ "$2" = install-deps ]; then echo '${packages ? `sudo -- sh -c "apt-get update&& apt-get install -y --no-install-recommends ${packages}"` : 'nothing to do'}'; exit 0; fi
echo "INSTALL $*"; if [ -f '${file('fail')}' ]; then rm '${file('fail')}'; exit 1; fi`)
  bin('apt-get', `echo "APT $*"; case "$*" in *download-only*) for m in ${slow.join(' ')}; do grep -q "$m" '${file('mirrors')}' && sleep 60; done;; esac; exit 0`)
  fs.writeFileSync(file('mirrors'), 'http://azure.archive.ubuntu.com/ubuntu/\n')
  if (failOnce) fs.writeFileSync(file('fail'), '')
  const result = spawnSync('bash', [script, 'chromium', 'webkit'], { encoding: 'utf8', timeout: 30_000,
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, CI_APT_DOWNLOAD_LIMIT: '1', CI_APT_MIRRORS_FILE: file('mirrors'), CI_RETRY_WAIT: '0' } })
  const mirror = fs.readFileSync(file('mirrors'), 'utf8').trim()
  fs.rmSync(dir, { recursive: true })
  return { code: result.status, out: result.stdout, mirror, installs: result.stdout.split('\n').filter(line => line.startsWith('INSTALL')) }
}

test('the packages are downloaded first, then installed', () => {
  const { code, out, mirror, installs } = run()
  assert.equal(code, 0)
  assert.match(out, /APT install .*--download-only libfoo libbar\nINSTALL playwright install --with-deps chromium webkit/)
  assert.equal(installs.length, 1)
  assert.match(mirror, /azure/)
})

test('a mirror that crawls is stopped, and Ubuntu’s own is used', () => {
  const { code, out, mirror } = run({ slow: ['azure'] })
  assert.equal(code, 0)
  assert.equal(out.match(/--download-only/g).length, 2)
  assert.equal(mirror, 'http://archive.ubuntu.com/ubuntu/')
})

test('both slow: the install still runs and fetches the rest', () => {
  const { code, installs } = run({ slow: ['azure', 'archive.ubuntu.com'] })
  assert.equal(code, 0)
  assert.equal(installs.length, 1)
})

test('a failed install is tried once more, and an unreadable package list does not stop it', () => {
  assert.equal(run({ failOnce: true }).installs.length, 2)
  const { code, out } = run({ packages: '' })
  assert.equal(code, 0)
  assert.match(out, /named no system packages/)
})
