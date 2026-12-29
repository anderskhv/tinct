// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PdfOriginalReaderShell } from './PdfOriginalReaderShell'
import { loadNewReaderCore } from '../../newReaderSeam'

type Place = { page: number; frac: number }
const surface = vi.hoisted(() => ({ opened: [] as unknown[], requested: null as unknown, see: null as null | ((place: { page: number; frac: number }) => void), host: null as null | ((host: HTMLElement | null) => void) }))
vi.mock('../../newReader/core', async original => ({ ...await original<object>(), prepareNewReaderCore: async () => {}, NrHeader: ({ onChapter, onBack }: { onChapter: () => void; onBack: () => void }) => <><button onClick={onChapter}>Contents</button><button onClick={onBack}>Back</button></>, NrPdfRotate: ({ convert, resting }: { convert?: ReactNode; resting?: boolean }) => <>{convert && <div data-testid="choice" data-resting={String(resting)}>{convert}</div>}<p>Turn your phone</p></> }))
vi.mock('../../newReader/opening', () => ({}))
vi.mock('../../newReader/panels', () => ({ NrContents: ({ chaptersReady, highlights, onOpenHighlight, onPrint }: { chaptersReady: boolean; highlights: Array<{ id: string }>; onOpenHighlight: (mark: { id: string }) => void; onPrint?: () => void }) =>
  <div data-testid="contents" data-ready={String(chaptersReady)} data-print={String(!!onPrint)}>{highlights.map(mark => <button key={mark.id} onClick={() => onOpenHighlight(mark)}>Open {mark.id}</button>)}</div> }))
vi.mock('./PdfOriginalSurface', async original => ({ ...await original<object>(), openExistingPdf: async () => ({ numPages: 9, destroy: async () => {} }) }))
vi.mock('./PdfContinuousSurface', async () => {
  const { useEffect } = await import('react')
  return { PdfContinuousSurface: ({ initialPlace, requestedPlace, onVisiblePlace, onDocument, onScrollHost }: { onScrollHost?: (host: HTMLElement | null) => void; initialPlace?: Place; requestedPlace?: Place | null; onVisiblePlace?: (place: Place) => void; onDocument?: (pages: number) => void }) => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { surface.opened.push(initialPlace); onDocument?.(9) }, [])
    surface.requested = requestedPlace
    surface.see = onVisiblePlace ?? null
    surface.host = onScrollHost ?? null
    return <div data-testid="original-page" />
  } }
})

beforeEach(async () => {
  surface.opened = []
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15')
  await loadNewReaderCore()
  await turn(844, 390)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

const turn = (width: number, height: number) => act(async () => {
  Object.defineProperties(window, { innerWidth: { configurable: true, value: width }, innerHeight: { configurable: true, value: height } })
  window.dispatchEvent(new Event('resize'))
  await new Promise(resolve => setTimeout(resolve, 50))
})

it('a phone turned upright and back opens the original pages where the reader was, not where the book was opened', async () => {
  render(<PdfOriginalReaderShell newReader title="Paper" bytes={async () => new ArrayBuffer(4)} initialPlace={{ page: 1, frac: 0 }} onVisiblePlace={vi.fn()} />)
  expect(surface.opened).toEqual([{ page: 1, frac: 0 }])
  act(() => surface.see!({ page: 7, frac: .4 }))
  await turn(390, 844)
  expect(screen.getByText('Turn your phone')).toBeTruthy()
  expect(screen.queryByTestId('original-page')).toBeNull()
  await turn(844, 390)
  expect(surface.opened).toEqual([{ page: 1, frac: 0 }, { page: 7, frac: .4 }])
})

it('nor where the reader last jumped to', async () => {
  render(<PdfOriginalReaderShell newReader title="Paper" bytes={async () => new ArrayBuffer(4)} initialZoom={3} initialPlace={{ page: 1, frac: 0 }} onVisiblePlace={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Next PDF page' }))
  expect(surface.requested).toEqual({ page: 2, frac: 0 })
  act(() => surface.see!({ page: 5, frac: .6 }))
  await turn(390, 844)
  await turn(844, 390)
  expect(surface.opened.at(-1)).toEqual({ page: 5, frac: .6 })
  expect(surface.requested).toBeNull()
})

it.each([[744, 1133], [834, 1194], [1032, 1376]])('an iPad held upright (%i × %i) shows the pages, and keeps the place when it is turned', async (width, height) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15')
  vi.stubGlobal('navigator', new Proxy(navigator, { get: (target, key) => key === 'maxTouchPoints' ? 5 : Reflect.get(target, key, target) }))
  await turn(width, height)
  render(<PdfOriginalReaderShell newReader title="Paper" bytes={async () => new ArrayBuffer(4)} initialPlace={{ page: 3, frac: .2 }} onVisiblePlace={vi.fn()} />)
  expect(screen.queryByText('Turn your phone')).toBeNull()
  expect(screen.getByTestId('original-page')).toBeTruthy()
  await turn(height, width)
  await turn(width, height)
  expect(screen.getByTestId('original-page')).toBeTruthy()
  expect(surface.opened).toEqual([{ page: 3, frac: .2 }])
})

const heardServices = (heardPage: number, playing = true) => ({ marks: [], cards: [], heardPage,
  audio: { speed: 1, setSpeed: () => {}, playing, pause: () => {}, available: true } }) as unknown as NonNullable<Parameters<typeof PdfOriginalReaderShell>[0]['services']>

it('held upright, every page heard is kept as the reader\'s place, opened upright or turned to it', async () => {
  const kept = vi.fn(), left = vi.fn()
  const shell = (page: number) => <PdfOriginalReaderShell newReader title="Paper" owner="o" bytes={async () => new ArrayBuffer(4)} initialPlace={{ page: 2, frac: .5 }} onVisiblePlace={kept} onBeforeLeave={left} services={heardServices(page)} />
  await turn(390, 844)
  const { rerender, unmount } = render(shell(2))
  // The page Play began on keeps the reader's line in it.
  expect(kept).not.toHaveBeenCalled()
  rerender(shell(3)); rerender(shell(4))
  expect(kept.mock.calls.map(([place]) => place)).toEqual([{ page: 3, frac: 0 }, { page: 4, frac: 0 }])
  await turn(844, 390)
  expect(surface.opened).toEqual([{ page: 4, frac: 0 }])
  await turn(390, 844)
  kept.mockClear()
  rerender(shell(5))
  expect(kept.mock.calls).toEqual([[{ page: 5, frac: 0 }]])
  unmount()
})

it('a Play pressed before the services are up counts as the reader\'s tap', async () => {
  const press = vi.fn()
  await turn(844, 390)
  render(<PdfOriginalReaderShell title="Paper" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={vi.fn()} onPlayPress={press} serviceStatus="Preparing highlights and AI…" />)
  fireEvent.click(screen.getAllByRole('button', { name: 'Listen' })[0])
  expect(press).toHaveBeenCalledTimes(1)
})

it('held upright, a reader who left the voice keeps their page until Listen, or until the voice reaches it', async () => {
  const kept = vi.fn(), left = vi.fn(), listen = vi.fn(), resume = vi.fn(() => true), listenAt = vi.fn(async () => true)
  const shell = (page: number, audio: object = {}) => <PdfOriginalReaderShell newReader title="Paper" owner="o" bytes={async () => new ArrayBuffer(4)} initialPlace={{ page: 3, frac: 0 }} onVisiblePlace={kept} onBeforeLeave={left}
    services={{ ...heardServices(page), listen, listenAt, audio: { speed: 1, setSpeed: () => {}, playing: true, paused: false, page, pause: () => {}, resume, available: true, ...audio }, ...('playing' in audio ? { heardPage: null } : {}) } as never} />
  const { rerender } = render(shell(3))
  const host = document.createElement('div')
  host.className = 'pdf-original__scroll'
  const slots = (first: number) => { host.querySelectorAll('.pdf-original__slot').forEach(slot => slot.remove()); for (let n = 1; n <= 12; n++) { const slot = host.appendChild(document.createElement('div')); slot.className = 'pdf-original__slot'; slot.dataset.page = String(n); slot.getBoundingClientRect = () => ({ top: (n - first) * 500, bottom: (n - first) * 500 + 480, height: 480, left: 0, right: 700, width: 700 }) as DOMRect } }
  host.getBoundingClientRect = () => ({ top: 0, bottom: 390, height: 390, left: 0, right: 844, width: 844 }) as DOMRect
  const scrollTo = (page: number) => act(() => { slots(page); fireEvent.touchMove(host); surface.see!({ page, frac: .2 }); fireEvent.scroll(host) })
  act(() => surface.host!(host))
  scrollTo(8)
  await turn(390, 844)
  kept.mockClear()
  rerender(shell(4)); rerender(shell(5))
  expect(kept).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Back'))
  expect(left).toHaveBeenLastCalledWith({ page: 8, frac: .2 })
  // Sideways again they are where they were, and upright again still.
  await turn(844, 390)
  expect(surface.opened[surface.opened.length - 1]).toEqual({ page: 8, frac: .2 })
  await turn(390, 844)
  rerender(shell(6))
  // Paused, and started again from the lock screen: nobody pressed Listen.
  rerender(shell(6, { playing: false, paused: true })); rerender(shell(6)); rerender(shell(7))
  expect(kept).not.toHaveBeenCalled()
  // The voice comes to their page: from there they go on together.
  rerender(shell(8)); rerender(shell(9))
  expect(kept.mock.calls).toEqual([[{ page: 9, frac: 0 }]])
})

it('opened upright, the file itself says how many pages there are, and a highlight opened there keeps its page', async () => {
  await turn(390, 844)
  const kept = vi.fn(), counted = vi.fn(), leaving = vi.fn(), left: Array<(source: ArrayBuffer) => void> = []
  const services = { ...heardServices(0, false), marks: [{ id: 'm', page: 6, text: 'kept words', color: 'gold', rects: [[.1, .25, .4, .03]] }] } as never
  const { unmount } = render(<PdfOriginalReaderShell newReader title="Paper" owner="o" bytes={() => new Promise<ArrayBuffer>(done => { left.push(done) })} initialPlace={{ page: 4, frac: 0 }} onVisiblePlace={kept} onDocument={counted} onBeforeLeave={leaving} services={services} />)
  // Before the count is known nothing is cut to it, nor saved.
  fireEvent.click(screen.getByText('Contents'))
  expect(screen.getByTestId('contents').dataset).toMatchObject({ ready: 'false', print: 'false' })
  expect(kept).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Open m'))
  expect(kept.mock.calls).toEqual([[{ page: 6, frac: .25 }]])
  fireEvent.click(screen.getByText('Back'))
  expect(leaving).toHaveBeenLastCalledWith({ page: 6, frac: .25 })
  await act(async () => { left[0](new ArrayBuffer(4)); await new Promise(resolve => setTimeout(resolve, 20)) })
  expect(counted.mock.calls).toEqual([[9]])
  fireEvent.click(screen.getByText('Contents'))
  expect(screen.getByTestId('contents').dataset.print).toBe('true')
  await turn(844, 390)
  expect(surface.opened).toEqual([{ page: 6, frac: .25 }])
  expect(surface.requested).toBeNull()
  unmount()
})

it('held upright, a PDF not converted yet offers it there: the button, then its progress, then another try', async () => {
  await turn(390, 844)
  const openText = vi.fn()
  const shell = (props: object = {}) => <PdfOriginalReaderShell newReader title="Paper" bytes={async () => new ArrayBuffer(4)} initialPlace={{ page: 4, frac: 0 }} onVisiblePlace={vi.fn()} onOpenText={openText} {...props} />
  const { rerender } = render(shell())
  fireEvent.click(screen.getByRole('button', { name: 'Convert to Tinct typeset' }))
  expect(openText).toHaveBeenCalledWith({ page: 4, frac: 0 })
  expect(screen.getByTestId('choice').dataset.resting).toBe('true')
  rerender(shell({ textBusy: true, textProgress: { stage: 'text', done: 3, total: 9 } }))
  expect(screen.getByTestId('nr-pdf-converting').textContent).toBe('Converting page 3 of 9')
  expect(screen.queryByRole('button', { name: 'Convert to Tinct typeset' })).toBeNull()
  const share = () => Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'))
  expect(share()).toBe(33)
  // A scan's pages are read first; a stage that begins again never takes the bar back.
  rerender(shell({ textBusy: true, textProgress: { stage: 'reading', done: 0, total: 9 } }))
  expect(screen.getByTestId('nr-pdf-converting').textContent).toBe('Reading page 1 of 9')
  expect(share()).toBe(33)
  rerender(shell({ textBusy: true, textProgress: { stage: 'reading', done: 9, total: 9 } }))
  expect(share()).toBe(90)
  rerender(shell({ textError: 'This PDF could not be converted.', textRetry: true }))
  expect(screen.getAllByText('This PDF could not be converted.')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(openText).toHaveBeenCalledTimes(2)
  // Converted already: the choice is in Appearance, and the screen only asks for the phone on its side.
  rerender(shell({ textAvailable: true }))
  expect(screen.queryByTestId('choice')).toBeNull()
  expect(screen.getByText('Turn your phone')).toBeTruthy()
})
