import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

/**
 * Which reader the browser checks test (scripts/lib/readerMode.cjs; SWITCH-OVER-PLAN-2026-12-16.md § 2): the deploy's
 * checks run against the old reader while release/new-reader-rollout.json is "dark", against the new one once it is
 * "released", and NEW_READER_CHECKS=1|0 forces either for a dry run.
 */
const require = createRequire(import.meta.url)
const mode = require('../scripts/lib/readerMode.cjs')
const { markInternal } = require('../scripts/lib/internalTraffic.cjs')
const rollout = JSON.parse(readFileSync(resolve(__dirname, '../release/new-reader-rollout.json'), 'utf8'))

describe('reader mode for the checks', () => {
  it('follows the rollout file when nothing is forced', () => {
    expect(mode.rolloutPhase()).toBe(rollout.phase)
    expect(mode.newReaderChecks({})).toBe(rollout.phase === 'released')
    expect(mode.forcedReaderValue({})).toBeNull()
    expect(mode.forcedReaderValue({ NEW_READER_CHECKS: '' })).toBeNull()
  })

  it('NEW_READER_CHECKS=1|0 forces the new or the old reader', () => {
    expect(mode.newReaderChecks({ NEW_READER_CHECKS: '1' })).toBe(true)
    expect(mode.newReaderChecks({ NEW_READER_CHECKS: '0' })).toBe(false)
    expect(mode.forcedReaderValue({ NEW_READER_CHECKS: 'yes' })).toBeNull()
  })

  it('adds the switch to a reader address only when forced, and never twice', () => {
    expect(mode.readerUrl('/reader?book=x', {})).toBe('/reader?book=x')
    expect(mode.readerUrl('/reader?book=x', { NEW_READER_CHECKS: '1' })).toBe('/reader?book=x&newReader=1')
    expect(mode.readerUrl('https://tinct.app/reader#p', { NEW_READER_CHECKS: '0' })).toBe('https://tinct.app/reader?newReader=0#p')
    expect(mode.readerUrl('/reader?newReader=0', { NEW_READER_CHECKS: '1' })).toBe('/reader?newReader=0')
  })

  it('routes a context through markInternal only when forced, keeping a value already stored', async () => {
    const original = process.env.NEW_READER_CHECKS
    try {
      for (const forced of [undefined, '1', '0']) {
        if (forced === undefined) delete process.env.NEW_READER_CHECKS
        else process.env.NEW_READER_CHECKS = forced
        const scripts: Array<{ fn: (value?: string) => void; arg?: string }> = []
        const context = { addInitScript: vi.fn(async (fn: (value?: string) => void, arg?: string) => { scripts.push({ fn, arg }) }) }
        await markInternal(context)
        const store = new Map<string, string>()
        vi.stubGlobal('localStorage', {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => { store.set(key, value) },
        })
        vi.stubGlobal('window', undefined)
        for (const { fn, arg } of scripts) fn(arg)
        expect(store.get('tinct:new-reader') ?? null).toBe(forced ?? null)
        // A check that turned the switch itself keeps its own value.
        store.set('tinct:new-reader', 'mine')
        for (const { fn, arg } of scripts) fn(arg)
        expect(store.get('tinct:new-reader')).toBe('mine')
        vi.unstubAllGlobals()
      }
    } finally {
      if (original === undefined) delete process.env.NEW_READER_CHECKS
      else process.env.NEW_READER_CHECKS = original
    }
  })
})
