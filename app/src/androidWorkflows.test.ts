/**
 * The two Android workflows build the same reader. The review APK (android-apk.yml) once got the new and the
 * shared reader while the signed APK (android-release.yml) silently built without the shared reader, so what was
 * tested was not what would ship (apps plan, 25 Dec 2026, item 4). Settings that only a review build may carry
 * (native sign-in diagnostics) stay out of the release.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const WORKFLOWS = join(__dirname, '..', '..', '.github', 'workflows')
/** Build settings that decide which reader the app bundles. */
const READER_SETTINGS = ['VITE_NEW_READER_DEFAULT', 'VITE_SHARED_READER_DEFAULT', 'VITE_STORE_BUILD']
const REVIEW_ONLY = ['VITE_NATIVE_AUTH_DIAGNOSTICS']

/** The env of the step that runs `npm run build:android`, as name → value. */
export function buildAndroidEnv(yaml: string): Record<string, string> {
  const lines = yaml.split('\n')
  const at = lines.findIndex(line => /run:\s*npm run build:android\s*$/.test(line))
  if (at < 0) throw new Error('no build:android step')
  const step = lines[at].search(/\S/) - 2
  const env: Record<string, string> = {}
  let inEnv = false
  for (let i = at - 3; i < lines.length; i++) {
    if (i < 0) continue
    const line = lines[i]
    const indent = line.search(/\S/)
    if (i > at && indent >= 0 && indent <= step && line.trim().startsWith('- ')) break
    if (/^\s*env:\s*$/.test(line)) { inEnv = true; continue }
    if (!inEnv || indent < 0 || line.trim().startsWith('#')) continue
    const match = line.match(/^\s*([A-Z0-9_]+):\s*'?([^'#]*?)'?\s*(?:#.*)?$/)
    if (match) env[match[1]] = match[2]
    else if (i > at) break
  }
  return env
}

const read = (name: string) => readFileSync(join(WORKFLOWS, name), 'utf8')

describe('Android workflows build the same reader', () => {
  const review = buildAndroidEnv(read('android-apk.yml'))
  const release = buildAndroidEnv(read('android-release.yml'))

  it('reads both build steps', () => {
    expect(review.CI).toBe('true')
    expect(release.CI).toBe('true')
    expect(review.VITE_NATIVE_AUTH_DIAGNOSTICS).toBe('1')
  })

  it('would catch the old mismatch (the release step without the reader settings)', () => {
    const before = read('android-release.yml').replace(/\n\s*# The same reader[^\n]*\n[^\n]*\n\s*VITE_NEW_READER_DEFAULT: '1'\n\s*VITE_SHARED_READER_DEFAULT: '1'/, '')
    expect(buildAndroidEnv(before).VITE_SHARED_READER_DEFAULT).toBeUndefined()
    expect(buildAndroidEnv(before).CI).toBe('true')
  })

  it('gives the review and the signed APK the same reader settings', () => {
    for (const name of READER_SETTINGS) expect(release[name], name).toBe(review[name])
    expect(release.VITE_NEW_READER_DEFAULT).toBe('1')
    expect(release.VITE_SHARED_READER_DEFAULT).toBe('1')
  })

  it('keeps review-only diagnostics out of the signed APK', () => {
    for (const name of REVIEW_ONLY) expect(release[name], name).toBeUndefined()
  })
})
