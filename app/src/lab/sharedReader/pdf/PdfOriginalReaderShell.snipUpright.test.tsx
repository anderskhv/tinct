// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PdfOriginalReaderShell } from './PdfOriginalReaderShell'
import { loadNewReaderCore, onNewReaderPanels, requestNewReaderPanels } from '../../newReaderSeam'

vi.mock('../../newReader/core', async original => ({ ...await original<object>(), prepareNewReaderCore: async () => {},
  NrHeader: ({ t }: { t: { onToggle: () => void } }) => <button onClick={t.onToggle}>t</button>, NrPdfRotate: () => <p>Turn your phone</p> }))
vi.mock('../../newReader/opening', () => ({}))
vi.mock('../../newReader/panels', () => ({ NrTMenu: ({ pdfActions, onSelect }: { pdfActions: { figure: boolean }; onSelect: (id: string) => void }) =>
  <div data-testid="menu">{pdfActions.figure && <button onClick={() => onSelect('snip')}>Explain a figure</button>}</div> }))
vi.mock('./PdfSnipLayer', () => ({ PdfSnipLayer: () => <p>Drag a box</p> }))
vi.mock('./PdfContinuousSurface', () => ({ PdfContinuousSurface: () => <div data-testid="original-page" /> }))

const turn = (width: number, height: number) => act(async () => {
  Object.defineProperties(window, { innerWidth: { configurable: true, value: width }, innerHeight: { configurable: true, value: height } })
  window.dispatchEvent(new Event('resize'))
  await new Promise(resolve => setTimeout(resolve, 50))
})
const services = { marks: [], cards: [], captureRegion: async () => null } as unknown as NonNullable<Parameters<typeof PdfOriginalReaderShell>[0]['services']>
const open = () => render(<PdfOriginalReaderShell newReader title="Paper" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={vi.fn()} services={services} />)

beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15')
  await loadNewReaderCore()
  const panels = new Promise<void>(resolve => onNewReaderPanels(resolve))
  requestNewReaderPanels()
  await Promise.race([panels, new Promise(resolve => setTimeout(resolve, 500))])
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('a phone held upright shows no pages, so its menu has no Explain a figure', async () => {
  await turn(390, 844)
  open()
  fireEvent.click(screen.getByText('t'))
  expect(screen.getByTestId('menu')).toBeTruthy()
  expect(screen.queryByText('Explain a figure')).toBeNull()
  await turn(844, 390)
  expect(screen.getByText('Explain a figure')).toBeTruthy()
})

it('turning the phone upright closes the figure tool, and turning it back does not bring it up again', async () => {
  await turn(844, 390)
  open()
  fireEvent.click(screen.getByText('t'))
  fireEvent.click(screen.getByText('Explain a figure'))
  expect(screen.getByText('Drag a box')).toBeTruthy()
  await turn(390, 844)
  expect(screen.queryByText('Drag a box')).toBeNull()
  await turn(844, 390)
  expect(screen.queryByText('Drag a box')).toBeNull()
})
