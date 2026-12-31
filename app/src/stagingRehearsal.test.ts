// The staging rehearsal (Anders, 30 Dec 2026): every acceptance group runs on a copy of Tinct (tinct-staging) before
// production is touched, and production then deploys exactly the build staging accepted.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: plain ES module without types
import { compareStaged, hashTree } from '../scripts/staged-dist.mjs'
import { isStaging, stagingAccount } from './worker/lib/staging'

const jsonc = (text: string) => JSON.parse(text.replace(/^\s*\/\/.*$/gm, ''))
const wrangler = jsonc(readFileSync('wrangler.jsonc', 'utf8'))
const staging = wrangler.env.staging
const workflow = readFileSync('../.github/workflows/deploy.yml', 'utf8')
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const releaseSh = readFileSync('scripts/release.sh', 'utf8')

/** The only ways staging's vars may differ from production's, and why. */
const STAGING_VAR_DIFFERENCES: Record<string, string> = {
  TINCT_STAGING: 'marks the rehearsal: test accounts only, events internal (lib/staging.ts)',
  NARRATION_DAILY_BYTES: 'spend ceiling: only checks use staging, and they play recordings that exist',
  NARRATION_MONTHLY_BYTES: 'spend ceiling',
  GUEST_AI_DAILY_CENTS: 'spend ceiling for signed-out AI on staging',
  TRY_AI_DAILY_CENTS: 'spend ceiling',
  MODERN_EDITION_MONTHLY_USD: 'spend ceiling (no checkout exists on staging)',
  OWN_PDF_OCR_GLOBAL_MONTHLY_USD: 'spend ceiling',
  OWN_BOOK_NARRATION_GLOBAL_MONTHLY_USD: 'spend ceiling',
  LIFECYCLE_OWNER_TEST: 'no campaign test email from staging',
}

describe('wrangler env.staging', () => {
  it('is its own Worker on workers.dev with no route and no cron', () => {
    expect(staging.name).toBe('tinct-staging')
    expect(staging.workers_dev).toBe(true)
    expect(staging.routes).toBeUndefined()
    expect(wrangler.routes).toBeUndefined() // an inherited route would put staging on tinct.app
    expect(staging.triggers).toEqual({ crons: [] }) // no lifecycle email, retention run or campaign from staging
  })

  it('has production\'s config except the named differences', () => {
    const differing = Object.keys({ ...wrangler.vars, ...staging.vars }).filter(key => wrangler.vars[key] !== staging.vars[key]).sort()
    expect(differing).toEqual(Object.keys(STAGING_VAR_DIFFERENCES).sort())
    expect(staging.vars.LIFECYCLE_EMAILS).toBe('0')
    expect(staging.vars.LIFECYCLE_ALLOWED_TEMPLATES).toBe('')
    expect(staging.vars.LIFECYCLE_ANNOUNCE).toBe('')
    // Spend ceilings only ever lower.
    for (const key of ['NARRATION_DAILY_BYTES', 'NARRATION_MONTHLY_BYTES', 'GUEST_AI_DAILY_CENTS', 'TRY_AI_DAILY_CENTS', 'MODERN_EDITION_MONTHLY_USD', 'OWN_PDF_OCR_GLOBAL_MONTHLY_USD']) {
      expect(Number(staging.vars[key]), key).toBeLessThan(Number(wrangler.vars[key]))
    }
    expect(staging.version_metadata).toEqual(wrangler.version_metadata)
  })

  it('has its own Durable Objects, rate-limit KV and private-file bucket, and shares only the public recordings', () => {
    expect(staging.durable_objects).toEqual(wrangler.durable_objects) // same classes; Durable Objects are per Worker
    expect(staging.kv_namespaces).toEqual([{ binding: 'RATE_LIMIT' }]) // provisioned for staging, never production's id
    const buckets = Object.fromEntries(staging.r2_buckets.map((b: { binding: string; bucket_name: string }) => [b.binding, b.bucket_name]))
    const production = Object.fromEntries(wrangler.r2_buckets.map((b: { binding: string; bucket_name: string }) => [b.binding, b.bucket_name]))
    expect(Object.keys(buckets).sort()).toEqual(Object.keys(production).sort())
    expect(buckets.AUDIO_BUCKET).toBe(production.AUDIO_BUCKET)
    expect(buckets.USER_BOOKS).not.toBe(production.USER_BOOKS) // readers' own files never reach staging
  })
})

describe('staging holds no reader\'s data', () => {
  const env = { TINCT_STAGING: '1' }
  it('signs in only test accounts there; production is unchanged', () => {
    const reader = { id: 'r', email: 'reader@gmail.com' }
    const qa = { id: 'q', email: 'qa-panels-1@test.tinct.app' }
    expect(isStaging(env)).toBe(true)
    expect(stagingAccount(env, reader)).toBeNull()
    expect(stagingAccount(env, qa)).toBe(qa)
    expect(stagingAccount(env, { id: 'f', email: 'fixture@example.com' })).toEqual({ id: 'f', email: 'fixture@example.com' })
    expect(stagingAccount({}, reader)).toBe(reader)
    expect(stagingAccount({ TINCT_STAGING: '0' }, reader)).toBe(reader)
    expect(stagingAccount(env, null)).toBeNull()
  })

  it('the Worker routes every sign-in check through it, and staging events are internal', () => {
    const worker = readFileSync('src/worker.ts', 'utf8')
    expect(worker).toContain('return stagingAccount(env, await verifyAccount(env, request))')
    expect(worker).toContain('return stagingAccount(env, await verifyAccountRemote(env, request))')
    expect(readFileSync('src/worker/routes/events.ts', 'utf8')).toContain('const internal = isCheckRequest(request) || isStaging(env)')
  })
})

describe('production deploys the build staging accepted', () => {
  it('records and verifies every file and the commit', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tinct-staged-'))
    try {
      mkdirSync(join(dir, 'assets'))
      writeFileSync(join(dir, 'app.html'), '<script src="/assets/index-a.js">')
      writeFileSync(join(dir, 'assets', 'index-a.js'), 'one')
      const commit = 'a'.repeat(40)
      const manifest = { commit, files: hashTree(dir) }
      expect(Object.keys(manifest.files)).toEqual(['app.html', 'assets/index-a.js'])
      expect(compareStaged(manifest, { commit, files: hashTree(dir) })).toEqual([])
      writeFileSync(join(dir, 'assets', 'index-a.js'), 'two') // a rebuild stamps a new version
      writeFileSync(join(dir, 'extra.txt'), 'x')
      expect(compareStaged(manifest, { commit: 'b'.repeat(40), files: hashTree(dir) })).toEqual([
        `staged from ${'a'.repeat(12)}, deploying ${'b'.repeat(12)}`, 'changed assets/index-a.js', 'added extra.txt'])
      rmSync(join(dir, 'app.html'))
      expect(compareStaged(manifest, { commit, files: hashTree(dir) })).toContain('missing app.html')
      expect(compareStaged({}, { commit, files: {} })).toEqual(['the staged manifest is unreadable'])
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })

  it('npm run deploy and release:upload never rebuild a staged release', () => {
    expect(pkg.scripts.deploy).toMatch(/assert-release-command && node scripts\/staged-dist\.mjs build && npm run verify-bundle/)
    expect(pkg.scripts.deploy).not.toMatch(/npm run build/)
    expect(releaseSh).toMatch(/upload\)[\s\S]*node scripts\/staged-dist\.mjs build[\s\S]*wrangler versions upload/)
    expect(pkg.scripts['deploy:staging']).toBe('bash scripts/release.sh staging')
    // The staging command deploys only the staging environment, and builds nothing.
    const stagingCase = releaseSh.slice(releaseSh.indexOf('  staging)'), releaseSh.indexOf('  rollback)')).split('\n').filter(line => !line.trim().startsWith('#')).join('\n')
    expect(stagingCase).toContain('args=(--env staging)')
    expect(stagingCase).toContain('npx wrangler deploy "${args[@]}"')
    expect(stagingCase).not.toMatch(/^\s*npm run build|versions deploy|wrangler rollback/m)
  })

  it('refuses a dist/ that differs from the staged manifest, and builds when nothing was staged', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tinct-staged-cli-'))
    try {
      const manifest = join(dir, 'm.json')
      writeFileSync(manifest, JSON.stringify({ commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), files: { 'app.html': '0'.repeat(64) } }))
      const result = spawnSync('node', ['scripts/staged-dist.mjs', 'build'], { encoding: 'utf8', env: { ...process.env, TINCT_STAGED_DIST: manifest } })
      expect(result.status).toBe(1)
      expect(result.stderr).toContain('Deployment blocked: dist/ is not the build staging accepted')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})

describe('deploy.yml: staging first, production only after it', () => {
  const job = (name: string) => {
    const start = workflow.indexOf(`\n  ${name}:\n`)
    const next = workflow.slice(start + 1).search(/\n {2}[a-z-]+:\n/)
    return workflow.slice(start, next < 0 ? undefined : start + 1 + next)
  }

  it('builds once in `stage`, deploys that to staging, and hands it on', () => {
    const stage = job('stage')
    const commands = stage.split('\n').filter(line => !line.trim().startsWith('#')).join('\n')
    expect(stage.indexOf('npm run build')).toBeLessThan(stage.indexOf('npm run deploy:staging'))
    expect(stage).toContain('node scripts/staged-dist.mjs record "$RUNNER_TEMP/staged-dist.json"')
    expect(stage).toContain('node scripts/release-tools.cjs parse-staging')
    expect(commands).not.toMatch(/npm run deploy\b(?!:staging)|npm run rollback|release:promote|release:upload/)
    expect(stage).toContain('name: staged-dist')
  })

  it('runs every acceptance group on staging with the same steps as on production', () => {
    expect(job('stage')).toContain(`groups: '["reader-panels","page-layout","layout-and-source","publication","audio-smoke","library","production"]'`)
    expect(job('staging-checks')).toContain('steps: &acceptance-steps')
    expect(job('staging-checks')).toContain('TINCT_ORIGIN: ${{ needs.stage.outputs.origin }}')
    expect(job('checks')).toContain('steps: *acceptance-steps')
    expect(job('checks')).toContain('TINCT_ORIGIN: ${{ needs.deploy.outputs.origin }}')
    // The shared steps name no target of their own.
    expect(job('staging-checks')).not.toContain('needs.deploy')
    expect(job('staging-checks')).not.toMatch(/smoke-test\.sh https:\/\/tinct\.app/)
  })

  it('production deploys only after every staging group passed, from the staged files', () => {
    const deploy = job('deploy')
    expect(deploy).toContain("inputs.mode != 'staging-only'")
    expect(deploy).toContain("needs.staging-checks.result == 'success'")
    expect(deploy).toContain('TINCT_STAGED_DIST="$RUNNER_TEMP/staged/staged-dist.json" node scripts/staged-dist.mjs build')
    expect(deploy.indexOf('Unpack the build staging accepted')).toBeLessThan(deploy.indexOf('npm run deploy || status=$?'))
  })

  it('a staging-only dry run cannot reach production', () => {
    expect(workflow).toContain('          - staging-only\n')
    // Every job that writes production waits for `deploy`, which a staging-only run skips.
    for (const name of ['checks', 'promote', 'confirm-promote', 'production-checks', 'rollback', 'indexnow', 'record-accepted']) {
      expect(job(name), name).toMatch(/needs: (deploy|\[deploy)/)
    }
    expect(job('rollback')).toContain("needs.deploy.outputs.live == 'true'")
  })
})

describe('release-tools parse-staging', () => {
  const parse = (entries: unknown[]) => {
    const dir = mkdtempSync(join(tmpdir(), 'tinct-staging-out-'))
    try {
      const file = join(dir, 'out.ndjson')
      writeFileSync(file, entries.map(entry => JSON.stringify(entry)).join('\n') + '\n')
      return spawnSync('node', ['scripts/release-tools.cjs', 'parse-staging', file], { encoding: 'utf8' })
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
  const version = '0f0e0d0c-0b0a-4909-8807-060504030201'

  it('takes the staging Worker\'s own workers.dev URL', () => {
    const result = parse([{ type: 'deploy', version: 1, worker_name: 'tinct-staging', version_id: version, targets: ['https://tinct-staging.example-sub.workers.dev'] }])
    expect(result.stdout.trim()).toBe('origin=https://tinct-staging.example-sub.workers.dev')
  })

  it('never takes production or a guess', () => {
    expect(parse([{ type: 'deploy', version: 1, worker_name: 'tinct', version_id: version, targets: ['https://tinct.example-sub.workers.dev'] }]).status).toBe(1)
    expect(parse([{ type: 'deploy', version: 1, worker_name: 'tinct-staging', version_id: version, targets: ['https://tinct.app'] }]).status).toBe(1)
    expect(parse([{ type: 'deploy', version: 1, worker_name: 'tinct-staging', version_id: version, targets: [] }]).status).toBe(1)
  })
})
