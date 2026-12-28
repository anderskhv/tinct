import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isFullPageImage, isImageScan, pageReadingState, recogniseScan, samplePages, startPageReading, waitForPageText, type PdfOps, type ScanOcrApi } from './scanRecognition'
import type { UserBookEdition } from './userEdition'

/**
 * Scans are read from their page images whatever text layer they carry (Anders, 3 Nov 2026:
 * "The Case for Christ" read "pOltrayed", "Andthis", "1 think" from its scanner's layer).
 */
const OPS: PdfOps = { save: 1, restore: 2, transform: 3, paintImageXObject: 4, paintInlineImageXObject: 5, paintImageMaskXObject: 6 }
const VIEW = [0, 0, 600, 800]
const scanPage = { fnArray: [1, 3, 4, 2], argsArray: [[], [600, 0, 0, 800, 0, 0], ['img'], []] }
const textPage = { fnArray: [1, 3, 4, 2], argsArray: [[], [200, 0, 0, 150, 50, 50], ['figure'], []] }

describe('telling a scan from a PDF with text of its own', () => {
  it('samples the first page, the eighth and the middle', () => {
    expect(samplePages(0)).toEqual([])
    expect(samplePages(1)).toEqual([1])
    expect(samplePages(5)).toEqual([1, 3, 5])
    expect(samplePages(400)).toEqual([1, 8, 200])
  })

  it('a page drawn as one image over most of it is a scanned page; a figure on a text page is not', () => {
    expect(isFullPageImage(scanPage.fnArray, scanPage.argsArray, VIEW, OPS)).toBe(true)
    expect(isFullPageImage(textPage.fnArray, textPage.argsArray, VIEW, OPS)).toBe(false)
    // The image's own transform after a scale of the page (nested matrices multiply).
    expect(isFullPageImage([1, 3, 3, 4, 2], [[], [2, 0, 0, 2, 0, 0], [300, 0, 0, 400, 0, 0], ['img'], []], VIEW, OPS)).toBe(true)
    // Restored before the image: the scale no longer applies.
    expect(isFullPageImage([1, 3, 2, 4], [[], [600, 0, 0, 800, 0, 0], [], ['img']], VIEW, OPS)).toBe(false)
  })

  it('is a scan only when every sampled page is a full-page image', async () => {
    const pdf = (pages: Record<number, typeof scanPage>) => ({
      numPages: 12,
      getPage: vi.fn(async (n: number) => ({ view: VIEW, getOperatorList: async () => pages[n] ?? scanPage, cleanup: vi.fn() })),
    })
    expect(await isImageScan(pdf({}), OPS)).toBe(true)
    const mixed = pdf({ 6: textPage })
    expect(await isImageScan(mixed, OPS)).toBe(false)
    expect(mixed.getPage.mock.calls.map(([n]) => n)).toEqual([1, 6])
  })
})

describe('recognising a scan, once its kind is known', () => {
  const recognised = { source: 'ocr', converter: 2, chapters: [] } as unknown as UserBookEdition
  const deps = (status: Awaited<ReturnType<ScanOcrApi['status']>>, edition: UserBookEdition | null = recognised) => {
    const keep = vi.fn(async () => {})
    const run = vi.fn(async () => edition)
    return { keep, run, api: { status: vi.fn(async () => status), edition: vi.fn(async () => edition) } }
  }

  it('starts by itself for Premium and the trial and keeps the text when it is ready', async () => {
    for (const tier of ['premium', 'trial']) {
      const d = deps({ state: 'none', tier, stored: true })
      expect(await recogniseScan('ab', d)).toBe('kept')
      expect(d.run).toHaveBeenCalledOnce()
      expect(d.keep).toHaveBeenCalledWith(recognised)
    }
    const going = deps({ state: 'running', tier: 'premium' }, null)
    expect(await recogniseScan('ab', going)).toBe('started')
    expect(going.keep).not.toHaveBeenCalled()
  })

  it('keeps text recognised on another device without sending anything', async () => {
    const d = deps({ state: 'done', tier: 'none' })
    expect(await recogniseScan('ab', d)).toBe('kept')
    expect(d.run).not.toHaveBeenCalled()
    expect(d.keep).toHaveBeenCalledWith(recognised)
  })

  it('starts nothing for a free account, with the switch off, offline, before the account copy is in, or past a month\'s ceiling', async () => {
    const cases: Array<[Awaited<ReturnType<ScanOcrApi['status']>>, string]> = [
      [{ state: 'none', tier: 'none', stored: true }, 'free'],
      [null, 'off'],
      [undefined, 'unavailable'],
      [{ state: 'none', tier: 'premium', stored: false }, 'not-stored'],
      [{ state: 'paused', tier: 'premium', reason: 'account_pages' }, 'paused'],
    ]
    for (const [status, outcome] of cases) {
      const d = deps(status)
      expect(await recogniseScan('ab', d)).toBe(outcome)
      expect(d.run).not.toHaveBeenCalled()
      expect(d.keep).not.toHaveBeenCalled()
    }
    // Premium back after it had lapsed: the paused job goes on.
    const back = deps({ state: 'paused', tier: 'premium', reason: 'premium_required' })
    expect(await recogniseScan('ab', back)).toBe('kept')
  })

  it('goes on with a book the account holds no text of: every page was taken for blank, and is drawn again', async () => {
    const d = deps({ state: 'failed', tier: 'premium', reason: 'no_text' })
    expect(await recogniseScan('ab', d)).toBe('kept')
    expect(d.run).toHaveBeenCalledTimes(1)
  })
})

describe('a reading that others wait for', () => {
  const text = { source: 'ocr', converter: 2, chapters: [] } as unknown as UserBookEdition
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  type Attempt = Parameters<typeof startPageReading>[0]['attempt']
  const never = () => new Promise<never>(() => {})
  const wait = async (attempt: Attempt, seconds: number, visible = () => true) => {
    const reading = startPageReading({ delay: 4000, attempt }), seen: string[] = []
    let answer: UserBookEdition | null | undefined
    reading.hurry()
    void waitForPageText(reading, { visible, onProgress: s => seen.push(`${s.phase} ${s.done}/${s.total}`) }).then(value => { answer = value })
    await vi.advanceTimersByTimeAsync(seconds * 1000)
    return { reading, seen, answer: () => answer }
  }

  it('gives Convert the page-read text, with its progress', async () => {
    const w = await wait(async report => {
      for (let done = 0; done <= 30; done += 10) { report({ phase: 'reading', done, total: 30 }); await new Promise(r => setTimeout(r, 5000)) }
      return { outcome: 'kept', edition: text }
    }, 25)
    expect(w.answer()).toBe(text)
    expect(w.seen).toEqual(['reading 0/30', 'reading 10/30', 'reading 20/30', 'reading 30/30'])
  })
  it('goes on at once without the plan, with the switch off, past the month, and offline', async () => {
    for (const outcome of ['free', 'off', 'paused', 'unavailable'] as const) expect((await wait(async () => ({ outcome, edition: null }), 2)).answer()).toBeNull()
    expect((await wait(async () => { throw new Error('offline') }, 2)).answer()).toBeNull()
  })
  it('never waits without an end: no answer, no account copy, a stand-still, too slow', async () => {
    const silent = await wait(never, 11)
    expect(silent.answer()).toBeUndefined()
    await vi.advanceTimersByTimeAsync(3000)
    expect(silent.answer()).toBeNull()
    expect((await wait(async () => ({ outcome: 'not-stored', edition: null }), 22)).answer()).toBeNull()
    expect((await wait(async report => { report({ phase: 'reading', done: 3, total: 30 }); return never() }, 47)).answer()).toBeNull()
    const slow = await wait(async report => { for (let done = 0; done < 600; done++) { report({ phase: 'reading', done, total: 600 }); await new Promise(r => setTimeout(r, 1000)) } return never() }, 25)
    expect(slow.answer()).toBeNull()
  })
  it('stops the clock while the page is behind another', async () => {
    let front = false
    const w = await wait(async report => { report({ phase: 'reading', done: 3, total: 30 }); return never() }, 600, () => front)
    expect(w.answer()).toBeUndefined()
    front = true
    await vi.advanceTimersByTimeAsync(47_000)
    expect(w.answer()).toBeNull()
  })
  it('tries again by itself once the account has the book, and at once when Convert asks', async () => {
    let stored = false
    const attempt = vi.fn(async () => stored ? { outcome: 'kept' as const, edition: text } : { outcome: 'not-stored' as const, edition: null })
    const reading = startPageReading({ delay: 4000, attempt })
    await vi.advanceTimersByTimeAsync(4000)
    expect([attempt.mock.calls.length, reading.state.phase]).toEqual([1, 'storing'])
    stored = true
    reading.hurry()
    await vi.advanceTimersByTimeAsync(0)
    expect(await reading.text).toBe(text)
    const alone = startPageReading({ delay: 0, attempt: vi.fn().mockResolvedValueOnce({ outcome: 'unavailable', edition: null }).mockResolvedValue({ outcome: 'kept', edition: text }) })
    await vi.advanceTimersByTimeAsync(5001)
    expect(await alone.text).toBe(text)
  })
  it('reads the job’s status as pages sent, then pages read', () => {
    expect(pageReadingState({ pages: 30, missing: [9] }, { prepared: 8 })).toEqual({ phase: 'preparing', done: 8, total: 30 })
    expect(pageReadingState({ pages: 30, uploaded: 29, blank: 1, done: 11 }, { prepared: 30 })).toEqual({ phase: 'reading', done: 12, total: 30 })
  })
  it('a plan that could not be read is asked again, not taken for the free plan', async () => {
    expect(await recogniseScan('ab', { api: { status: async () => ({ state: 'none', tier: null }), edition: async () => null }, run: async () => null, keep: async () => {} })).toBe('unavailable')
  })
})
