/**
 * A PDF's Tinct text made in the worker (pdfConvertProtocol.ts, pdfConvertClient.ts) is the one the main thread
 * makes, byte for byte: corpus PDFs converted both ways, the worker's own handler answering over a real
 * MessageChannel (every value crosses a structured clone, as between threads). A worker that cannot start, never
 * says it is ready, or fails part-way leaves the book to the main thread, with the same result.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CORPUS_DIR, corpusEngine } from './pdfFidelityCorpus'
import { convertPdf, type ConvertedPdf, type Engine, type PageDrawer } from './pdfEdition'
import { PDF_CONVERT_TAG, serveConversions, type Port } from './pdfConvertProtocol'
import { convertPdfOffMain, lastPdfConversionPath, type ConvertEnvironment } from './pdfConvertClient'

const SAMPLES = ['ebook-frankenstein.pdf', 'ebook-sherlock-two-column.pdf', 'arxiv-2305.00566.pdf', 'scotus-19-1392.pdf', 'ia-middlemarch-1872-v3.pdf', 'obp-0200-vigilant-audiences.pdf']

const bytesOf = (file: string): ArrayBuffer => { const b = readFileSync(CORPUS_DIR + file); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
const engine = async () => corpusEngine()

type Spawned = NonNullable<ReturnType<ConvertEnvironment['spawn']>>
/** A worker made of a MessageChannel: the protocol's worker side on one port, the client's on the other. */
function channelWorker(load: (tag?: string) => Promise<Engine> = engine): Spawned & { closed: () => boolean } {
  const { port1, port2 } = new MessageChannel()
  let closed = false
  serveConversions(port1 as unknown as Port, load)
  port1.start()
  return {
    postMessage: (message, transfer) => port2.postMessage(message, transfer ?? []),
    addEventListener: (type, listener) => { if (type === 'message') { port2.addEventListener('message', listener as never); port2.start() } },
    terminate: () => { closed = true; port1.close(); port2.close() },
    closed: () => closed,
  }
}
const env = (spawn: ConvertEnvironment['spawn'], readyMs = 5000): ConvertEnvironment => ({ spawn, engine, crops: () => false, tag: () => 'test', readyMs })
const json = (made: ConvertedPdf) => JSON.stringify({ ...made, images: [...(made.images ?? new Map()).keys()] })

describe('a PDF converted in the worker', () => {
  for (const file of SAMPLES) {
    it(`${file}: the same edition, scan, fidelity and phone rule as on the main thread`, async () => {
      const options = { fileName: file, phoneKind: { primer: () => null } }
      const onMain = await convertPdf(bytesOf(file), { ...options, engine, crops: false })
      const progress: string[] = []
      const inWorker = await convertPdfOffMain(bytesOf(file), { ...options, onProgress: p => progress.push(p.stage) }, env(() => channelWorker()))
      expect(lastPdfConversionPath).toBe('worker')
      expect(onMain.edition, `${file}: no Tinct text`).toBeTruthy()
      expect(json(inWorker)).toBe(json(onMain))
      expect(progress[0]).toBe('loading')
      expect(progress).toContain('text')
    }, 120_000)
  }

  it('keeps a stored scan and the rules a book was read under, as the main thread does', async () => {
    const file = 'ebook-frankenstein.pdf'
    const first = await convertPdf(bytesOf(file), { fileName: file, engine, crops: false })
    const options = { fileName: file, rules: 11, stored: first.scan }
    const onMain = await convertPdf(bytesOf(file), { ...options, engine, crops: false })
    const inWorker = await convertPdfOffMain(bytesOf(file), options, env(() => channelWorker()))
    expect(inWorker.fresh).toBe(false)
    expect(json(inWorker)).toBe(json(onMain))
  }, 120_000)

  it('carries the main thread\'s crops and drop-cap pixels to the converter unchanged', async () => {
    const file = 'arxiv-2305.00566.pdf'
    const real = corpusEngine()
    // The converter, reading each page's regions and a drop cap's pixels into its text, so a change on the way shows.
    const asking: Engine = { ...real, text: { ...real.text, convert: async (pdf, options) => {
      const edition = await real.text.convert(pdf, options)
      const page = await (pdf as unknown as { getPage: (n: number) => Promise<unknown> }).getPage(1)
      const regions = await options.regions!(1, page as never, [{ str: 'x', transform: [1, 0, 0, 1, 2, 3], width: 4 }])
      const pixels = await (options.pixels as (n: number, box: unknown) => Promise<unknown>)(1, { x0: 1 })
      return edition && { ...edition, title: JSON.stringify({ regions, pixels: { ...(pixels as object), data: [...(pixels as { data: Uint8Array }).data] } }) }
    } } }
    const region = { kind: 'figure' as const, x: 0.1, y: 0.2, w: 0.5, h: 0.25, caption: 'Figure 1. A caption', id: 'p1-1', css: { width: 320, height: 160 } }
    const draw: PageDrawer = {
      regions: async (n, items) => [{ ...region, id: `p${n}-1`, label: items[0].str }],
      pixels: async () => ({ width: 2, height: 1, data: new Uint8Array([0, 255]) }),
      drawn: async () => true,
    }
    const onMain = await convertPdf(bytesOf(file), { fileName: file, engine: async () => asking, draw })
    // The worker's side, answered as the client answers: the same drawer across the channel.
    const { port1, port2 } = new MessageChannel()
    serveConversions(port1 as unknown as Port, async () => asking)
    port1.start()
    const inWorker = await new Promise<unknown>((resolve, reject) => {
      port2.addEventListener('message', async (event: MessageEvent) => {
        const data = event.data
        if (data?.tinct !== PDF_CONVERT_TAG) return
        if (data.type === 'ready') { const copy = bytesOf(file); port2.postMessage({ tinct: PDF_CONVERT_TAG, type: 'convert', bytes: copy, fileName: file, regions: true, pixels: true, has: { order: true, layout: true } }, [copy]) }
        if (data.type === 'call') {
          const value = data.fn === 'regions' ? await draw.regions!(data.args[0], data.args[1]) : data.fn === 'pixels' ? await draw.pixels!(data.args[0], data.args[1]) : await draw.drawn()
          port2.postMessage({ tinct: PDF_CONVERT_TAG, type: 'reply', id: data.id, ok: true, value })
        }
        if (data.type === 'done') resolve(data.result)
        if (data.type === 'failed') reject(new Error(data.error))
      })
      port2.start()
    })
    port1.close(); port2.close()
    expect((inWorker as ConvertedPdf).edition!.title).toBe(onMain.edition!.title)
    expect(JSON.parse(onMain.edition!.title).regions[0]).toEqual({ ...region, label: 'x' })
    expect(JSON.stringify(inWorker)).toBe(JSON.stringify({ ...onMain, images: undefined }))
  }, 120_000)
})

describe('the layout labeller (pdfLayoutLabels.ts) asked from the main thread', () => {
  // Hand labels in the labeller's own answer format (pdf-corpus/labels): the text they make, the same both ways.
  for (const name of ['arxiv-2305.00566', 'crs-R45153']) {
    it(`${name}: the labelled edition is the same, and the labeller is asked the same pages`, async () => {
      const fixture = JSON.parse(readFileSync(CORPUS_DIR + 'labels/' + name + '.json', 'utf8')) as { file: string; pages: unknown[] }
      const asked: string[] = []
      const labels = async (pages: unknown[]) => { asked.push(JSON.stringify(pages)); return { pages: fixture.pages } as never }
      const plain = await convertPdf(bytesOf(fixture.file), { fileName: fixture.file, engine, crops: false })
      const onMain = await convertPdf(bytesOf(fixture.file), { fileName: fixture.file, engine, crops: false, labels })
      const inWorker = await convertPdfOffMain(bytesOf(fixture.file), { fileName: fixture.file, labels }, env(() => channelWorker()))
      expect(lastPdfConversionPath).toBe('worker')
      expect(json(onMain)).not.toBe(json(plain))
      expect(json(inWorker)).toBe(json(onMain))
      expect(asked).toHaveLength(2)
      expect(asked[1]).toBe(asked[0])
    }, 120_000)
  }
})

describe('when the worker cannot convert', () => {
  const file = 'scotus-19-1392.pdf'
  const options = { fileName: file }
  let onMain: string
  const expected = async () => onMain ??= json(await convertPdf(bytesOf(file), { ...options, engine, crops: false }))

  it('converts on the main thread when no worker can start', async () => {
    const made = await convertPdfOffMain(bytesOf(file), options, env(() => { throw new Error('no module workers') }))
    expect(lastPdfConversionPath).toBe('main')
    expect(json(made)).toBe(await expected())
    const none = await convertPdfOffMain(bytesOf(file), options, env(() => null))
    expect(json(none)).toBe(await expected())
  }, 120_000)

  it('converts on the main thread when the worker never says it is ready', async () => {
    let silent: ReturnType<typeof channelWorker> | null = null
    const made = await convertPdfOffMain(bytesOf(file), options, env(() => {
      const { port2 } = new MessageChannel()
      silent = { postMessage: () => {}, addEventListener: (type, listener) => { if (type === 'message') port2.addEventListener('message', listener as never) }, terminate: () => { port2.close() }, closed: () => false }
      return silent
    }, 50))
    expect(lastPdfConversionPath).toBe('main')
    expect(json(made)).toBe(await expected())
  }, 120_000)

  it('converts on the main thread when the worker throws part-way', async () => {
    const real = corpusEngine()
    const breaking: Engine = { ...real, text: { ...real.text, convert: async () => { throw new Error('out of memory') } } }
    const worker = channelWorker(async () => breaking)
    const stages: string[] = []
    const made = await convertPdfOffMain(bytesOf(file), { ...options, onProgress: p => stages.push(p.stage) }, env(() => worker))
    expect(lastPdfConversionPath).toBe('main')
    expect(worker.closed()).toBe(true)
    expect(json(made)).toBe(await expected())
    // The main thread's own progress follows the worker's.
    expect(stages.filter(stage => stage === 'loading')).toHaveLength(2)
  }, 120_000)

  it('keeps the main thread for an option the worker does not carry (a later converter option)', async () => {
    let spawned = false
    const made = await convertPdfOffMain(bytesOf(file), { ...options, later: { ask: () => null } } as never, env(() => { spawned = true; return channelWorker() }))
    expect(spawned).toBe(false)
    expect(lastPdfConversionPath).toBe('main')
    expect(json(made)).toBe(await expected())
  }, 120_000)
})
