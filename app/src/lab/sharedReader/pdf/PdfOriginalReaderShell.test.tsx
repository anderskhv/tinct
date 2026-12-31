// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useEffect } from 'react'
import { createRequire } from 'node:module'
import { PdfOriginalReaderShell, pdfSelectionAnchor, contentsPages, contentsUnitIndexes, type PdfOriginalReaderServices } from './PdfOriginalReaderShell'
import { readLabPrefs, writeLabPrefs } from '../../labPrefs'
import type { PdfOriginalUnitRules } from './pdfOriginalUnits'

const readingTimer = vi.hoisted(() => vi.fn())
/** Every place the shell asked the surface to show, in order. */
const requestedPages = vi.hoisted(() => [] as number[])
vi.mock('../../useLabReadingYear', () => ({ useLabReadingYear: readingTimer }))

const require = createRequire(import.meta.url)
require('../../../../public/lab/addbook/js/margin.js')
const margin = (globalThis as typeof globalThis & { TinctMargin: PdfOriginalUnitRules }).TinctMargin

vi.mock('./PdfContinuousSurface', () => ({
  PdfContinuousSurface: ({ onSourceActivate, onDocument, onOutline, onPageText, onVisiblePlace, onPageEnd, onSelection, requestedPlace, onScrollHost, headingActions }: {
    onDocument: (count: number) => void; onPageText: (page: number, text: string) => void
    onOutline?: (outline: Array<{ title: string; page: number; items: [] }>) => void
    onVisiblePlace: (place: { page: number; frac: number }) => void
    onPageEnd?: (page: number, atEnd: boolean) => void
    onSelection: (selection: { page: number; text: string; rects: [number, number, number, number, number][] }) => void
    onSourceActivate?: (source: { kind: 'mark' | 'card'; id: string }) => void; onScrollHost?: (host: HTMLElement | null) => void; headingActions?: Array<{ key: string; title: string; page: number; actions: Array<{ id: 'primer' | 'catchup' | 'recap' | 'quiz' | 'note'; label: string }>; onAction: (id: 'primer' | 'catchup' | 'recap' | 'quiz' | 'note', source: { page: number; text: string; rects: [number, number, number, number, number][] }) => void }>
    requestedPlace?: { page: number; frac: number }
  }) => {
    useEffect(() => { onScrollHost?.(document.querySelector('.pdf-original__scroll')); onDocument(3); onPageText(1, 'A page with usable text.'); onVisiblePlace({ page: 1, frac: .3 }) }, [])
    useEffect(() => { if (requestedPlace) requestedPages.push(requestedPlace.page) }, [requestedPlace])
    const openFinal = () => { onDocument(60); onOutline?.([{ title: 'Introduction', page: 1, items: [] }, { title: 'Chapter One', page: 11, items: [] }, { title: 'Chapter Two', page: 31, items: [] }]); onPageText(30, 'Last text on unit page 30.'); onVisiblePlace({ page: 30, frac: 0 }); onPageEnd?.(30, false) }
    const pageBounds = (node: HTMLElement | null) => { if (node) node.getBoundingClientRect = () => ({ left: 50, right: 950, top: 100, bottom: 1300, width: 900, height: 1200 } as DOMRect) }
    return <div className="pdf-original__scroll" ref={node => { if (node) node.getBoundingClientRect = () => ({ left: 40, right: 970, top: 90, bottom: 800, width: 930, height: 710 } as DOMRect) }}>{[1, 2, 14, 30].map(page => <div key={page} className="pdf-original__page" data-page={page} ref={pageBounds} />)}<button onClick={() => onSourceActivate?.({ kind: 'mark', id: 'm1' })}>Click PDF mark</button><button onClick={() => onSelection({ page: 1, text: 'Selected PDF sentence.', rects: [[1, .1, .2, .3, .04]] })}>Select PDF text</button><button onClick={() => onVisiblePlace({ page: 2, frac: 0 })}>Move to PDF page 2</button><button onClick={() => { onDocument(60); onOutline?.([{ title: 'Introduction', page: 1, items: [] }, { title: 'Chapter One', page: 11, items: [] }, { title: 'Chapter Two', page: 31, items: [] }]); onPageText(14, 'Real extracted text on page 14.'); onVisiblePlace({ page: 14, frac: 0 }); onPageEnd?.(14, false) }}>Open outlined page 14</button><button onClick={() => { onDocument(12); onOutline?.([{ title: '1 Introduction', page: 2, items: [] }, { title: '2 Method', page: 4, items: [] }]); onPageText(1, 'Title and abstract of the paper.'); onVisiblePlace({ page: 1, frac: 0 }) }}>Open research paper</button><button onClick={openFinal}>Open final page top</button><button onClick={() => { openFinal(); onPageEnd?.(30, true) }}>Finish outlined unit</button>{headingActions?.map(heading => <div key={heading.key} data-testid="mock-heading-actions" aria-label={`${heading.title} actions`}>{heading.actions.map(action => <button key={action.id} onClick={() => heading.onAction(action.id, { page: heading.page, text: heading.title, rects: [[heading.page, .1, .1, .3, .03]] })}>{action.label} for {heading.title}</button>)}</div>)}<output data-testid="requested-pdf-place">{requestedPlace?.page || 0}</output><output data-testid="requested-pdf-frac">{requestedPlace?.frac ?? 0}</output></div>
  },
}))
vi.mock('../../../components/reader/SelectionDeskBar', () => ({
  SelectionDeskBar: ({ onAsk, onAskQuestion, onExplain, onSwatch, onNote, onMore, onHighlight, onListen, onRemove, state, color }: { onRemove?: () => void; onHighlight: () => void; state: string; color: string; onAsk: () => void; onAskQuestion: (s: string) => void; onExplain: () => void; onSwatch: (c: 'sage') => void; onNote: () => void; onMore: (id: 'quiz' | 'define') => void; onListen?: () => void }) => <div role="toolbar">
    {onListen && <button onClick={onListen}>Listen from the selection</button>}
    <button onClick={onHighlight}>Apply PDF {color}</button>{state === 'colors' && <span>PDF palette</span>}{state === 'existing' && <button onClick={onRemove}>Remove PDF highlight</button>}<button onClick={onAsk}>Compose PDF question</button><button onClick={() => onAskQuestion('Why?')}>Ask this PDF</button><button onClick={onExplain}>Explain this PDF</button>
    <button onClick={() => onSwatch('sage')}>Highlight sage</button><button onClick={onNote}>Note PDF</button><button onClick={() => onMore('quiz')}>Quiz this PDF</button><button onClick={() => onMore('define')}>Define this PDF</button>
  </div>,
}))
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

const openNotebook = () => { fireEvent.click(screen.getByTestId('lab-header-notebook')) }

it('bounds a long PDF Contents list while retaining the current page and direct page jump', () => {
  const list = contentsPages(5000, 2450)
  expect(list).toContain(1)
  expect(list).toContain(2450)
  expect(list).toContain(5000)
  expect(list.length).toBeLessThan(35)
  expect(contentsUnitIndexes(400, 210)).toEqual(expect.arrayContaining([0, 210, 399]))
  expect(contentsUnitIndexes(400, 210).length).toBeLessThan(30)
})

it('keeps page/rect source context in selection actions, saves a completed card once, and reopens it from Notebook', async () => {
  const cards: PdfOriginalReaderServices['cards'] = []
  const ask = vi.fn(async (_selection: Parameters<PdfOriginalReaderServices['ask']>[0], _intent: string, _question?: string) => 'An answer grounded in the selected sentence.')
  const saveCard = vi.fn((selection: Parameters<PdfOriginalReaderServices['saveCard']>[0], kind: string, answer: string, _options?: Parameters<PdfOriginalReaderServices['saveCard']>[3]) => { cards.push({ id: 'saved-1', page: selection.page, text: selection.text, kind,
    turns: [{ role: 'user', content: 'Why?' }, { role: 'assistant', content: answer }], at: 12 }); return true })
  const services: PdfOriginalReaderServices = { marks: [], cards, saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask, saveCard }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Ask this PDF'))
  await screen.findByText('An answer grounded in the selected sentence.')
  expect(ask).toHaveBeenCalledTimes(1)
  expect(ask.mock.calls[0][0]).toEqual({ page: 1, text: 'Selected PDF sentence.', rects: [[1, .1, .2, .3, .04]] })
  expect(saveCard).toHaveBeenCalledTimes(1)
  expect(saveCard.mock.calls[0][3]).toEqual({ question: 'Why?' })
  fireEvent.keyDown(window, { key: 'Escape' })
  openNotebook()
  expect(screen.getByRole('dialog', { name: 'Notebook' }).querySelector('.pdf-original-reader__notebook')?.firstChild?.nodeType).toBe(Node.ELEMENT_NODE)
  expect(screen.getByText('Original PDF page 1 · ask')).toBeTruthy()
  fireEvent.click(screen.getByText('Original PDF page 1 · ask'))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('1')
  expect(screen.getByText('An answer grounded in the selected sentence.')).toBeTruthy()
})

it('renders structured contextual Define in the card and Notebook while retaining the exact raw answer in export', async () => {
  const raw = JSON.stringify({ kind: 'place', name: 'The crossing', description: 'A river crossing mentioned on this original page.' })
  const cards: PdfOriginalReaderServices['cards'] = []
  const services: PdfOriginalReaderServices = {
    marks: [], cards, saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    ask: vi.fn(async () => raw), saveCard: vi.fn(() => false),
    saveCardWithId: vi.fn((selection, kind, answer) => {
      cards.push({ id: 'define-1', page: selection.page, text: selection.text, kind,
        turns: [{ role: 'user', content: selection.text }, { role: 'assistant', content: answer }], at: 17 })
      return 'define-1'
    }),
  }
  const writeText = vi.fn(async (_text: string) => {})
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Define this PDF'))
  expect(await screen.findByText('A river crossing mentioned on this original page.')).toBeTruthy()
  expect(screen.getByText('Place')).toBeTruthy()
  expect(screen.queryByText(raw)).toBeNull()
  expect(services.saveCardWithId).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }), 'define', raw, undefined)
  fireEvent.keyDown(window, { key: 'Escape' })
  openNotebook()
  expect(document.querySelector('.pdf-original-reader__notebook')?.textContent).toContain('A river crossing mentioned on this original page.')
  fireEvent.click(screen.getByText('Copy all'))
  await waitFor(() => expect(writeText).toHaveBeenCalled())
  expect(writeText.mock.calls[0][0]).toContain(raw)
  fireEvent.click(screen.getByText('Original PDF page 1 · define'))
  expect(screen.getByTestId('popup-contextual-place').textContent).toContain('A river crossing mentioned on this original page.')
})

it('keeps a malformed saved structured primer available without showing JSON as default reading text', () => {
  const raw = '{"gist":"unfinished", "claims": ['
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [{ id: 'old-primer', page: 1, text: 'Opening pages', kind: 'primer', turns: [{ role: 'user', content: 'Prepare me.' }, { role: 'assistant', content: raw }], at: 5 }],
    saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  openNotebook()
  fireEvent.click(screen.getByText('Original PDF page 1 · primer'))
  expect(screen.getByText('This primer could not be formatted.')).toBeTruthy()
  const details = screen.getAllByText('Show original answer')[0].closest('details')!
  expect(details.open).toBe(false)
  expect(details.textContent).toContain(raw)
  fireEvent.click(details.querySelector('summary')!)
  expect(details.open).toBe(true)
})

it('uses the existing interactive quiz body and saves only after a completed source-page quiz', async () => {
  const quiz = JSON.stringify({ questions: [{ q: 'What was selected?', answer: 'A sentence.' }] })
  const ask = vi.fn(async () => quiz)
  const check = vi.fn(async (_source: Parameters<NonNullable<PdfOriginalReaderServices['askQuizCheck']>>[0], _quiz: Parameters<NonNullable<PdfOriginalReaderServices['askQuizCheck']>>[1]) => JSON.stringify({ verdict: 'right', feedback: 'Exactly.' }))
  const saveCard = vi.fn((_source: Parameters<PdfOriginalReaderServices['saveCard']>[0], _kind: string, _answer: string, _options?: Parameters<PdfOriginalReaderServices['saveCard']>[3]) => true)
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask, askQuizCheck: check, saveCard,
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Quiz this PDF'))
  expect(await screen.findByText('What was selected?')).toBeTruthy()
  expect(saveCard).not.toHaveBeenCalled()
  fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), { target: { value: 'A sentence.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  await screen.findByText('Exactly.')
  expect(check).toHaveBeenCalledWith({ page: 1, text: 'Selected PDF sentence.', rects: [[1, .1, .2, .3, .04]] },
    { question: 'What was selected?', expected: 'A sentence.', why: undefined, answer: 'A sentence.' })
  // The last question marked: saved at once, its score and Try another quiz under it (no "See your score", 13 Nov 2026).
  await waitFor(() => expect(saveCard).toHaveBeenCalledOnce())
  expect(screen.getByTestId('lab-phone-quiz-score').textContent).toBe('1 of 1')
  expect(screen.getByTestId('lab-phone-quiz-again')).toBeTruthy()
  expect(screen.queryByText(/See your score/)).toBeNull()
  expect(saveCard.mock.calls[0][1]).toBe('quiz')
  expect(saveCard.mock.calls[0][2]).toContain('What was selected?')
  expect(saveCard.mock.calls[0][3]).toEqual({ data: { generatedQuiz: quiz } })
})

it('does not save a quiz when its answer check finishes after the card was dismissed', async () => {
  let finishCheck!: (text: string) => void
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    ask: vi.fn(async () => JSON.stringify({ questions: [{ q: 'One question?', answer: 'One answer.' }] })),
    askQuizCheck: vi.fn(() => new Promise<string>(resolve => { finishCheck = resolve })), saveCard: vi.fn(() => true),
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Quiz this PDF'))
  await screen.findByText('One question?')
  fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), { target: { value: 'One answer.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  expect(services.askQuizCheck).toHaveBeenCalledOnce()
  fireEvent.keyDown(window, { key: 'Escape' })
  finishCheck(JSON.stringify({ verdict: 'right', feedback: 'Yes.' }))
  await waitFor(() => expect(screen.queryByText('One question?')).toBeNull())
  expect(services.saveCard).not.toHaveBeenCalled()
})

it('keeps an answer request alive when its desktop margin entry is minimised', async () => {
  let answer!: (value: string) => void
  const ask = vi.fn((_source: Parameters<PdfOriginalReaderServices['ask']>[0], _kind: string, _question?: string, signal?: AbortSignal) =>
    new Promise<string>(resolve => { answer = resolve; signal?.addEventListener('abort', () => resolve('A late answer.')) }))
  const saveCard = vi.fn(() => true)
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask, saveCard,
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Explain this PDF'))
  expect(ask).toHaveBeenCalledOnce()
  fireEvent.keyDown(window, { key: 'Escape' })
  answer('A late answer.')
  await waitFor(() => expect(screen.queryByText('A late answer.')).toBeNull())
  expect(ask.mock.calls[0][3]?.aborted).toBe(false)
  await waitFor(() => expect(saveCard).toHaveBeenCalledOnce())
})

it('shows live private Talk only with usable page text and tears it down on page change', () => {
  const unmount = vi.fn()
  const TalkCard = ({ page, text }: { page: number; text: string; onClose: () => void }) => {
    useEffect(() => () => unmount(), [])
    return <p>Talking about page {page}: {text}</p>
  }
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false), TalkCard,
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByTestId('lab-super'))
  fireEvent.click(screen.getByText('Talk'))
  expect(screen.getByText('Talking about page 1: A page with usable text.')).toBeTruthy()
  fireEvent.click(screen.getByText('Move to PDF page 2'))
  expect(screen.queryByText('Talking about page 1: A page with usable text.')).toBeNull()
  expect(unmount).toHaveBeenCalledOnce()
})

it('offers page navigation and theme selection, but page actions only when pdf.js supplies usable text', async () => {
  writeLabPrefs({ ...readLabPrefs('desktop'), theme: 'dark' }, 'desktop')
  render(<PdfOriginalReaderShell title="Scan" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} />)
  expect(screen.getByTestId('lab-root').getAttribute('data-theme')).toBe('dark')
  fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
  fireEvent.change(screen.getByLabelText('Go to page'), { target: { value: '3' } })
  fireEvent.click(screen.getByRole('button', { name: 'Go', exact: true }))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('3')
  fireEvent.click(screen.getByLabelText('Appearance'))
  fireEvent.click(screen.getByTestId('lab-v2-theme-book'))
  expect(screen.getByTestId('lab-root').getAttribute('data-theme')).toBe('book')
  expect(readLabPrefs('desktop').theme).toBe('book')
  expect(localStorage.getItem('tinct-pdf-original-theme')).toBeNull()
  fireEvent.click(screen.getByLabelText('Close panel'))
  fireEvent.click(screen.getByTestId('lab-super'))
  await waitFor(() => expect(screen.queryByText('Summarize this page')).toBeNull())
})

it('keeps the original page place when changing to Tinct text and offers the established page-size control under Aa', () => {
  const onOpenText = vi.fn(), onZoom = vi.fn()
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}}
    onOpenText={onOpenText} initialZoom={.75} onZoom={onZoom} />)
  fireEvent.click(screen.getByRole('button', { name: 'Appearance' }))
  expect((screen.getByRole('slider', { name: 'Page size' }) as HTMLInputElement).value).toBe('0.75')
  fireEvent.change(screen.getByRole('slider', { name: 'Page size' }), { target: { value: '0.85' } })
  expect(onZoom).toHaveBeenCalledWith(.85)
  fireEvent.click(screen.getByRole('button', { name: 'Fit' }))
  expect(onZoom).toHaveBeenCalledWith(1)
  fireEvent.click(screen.getByRole('button', { name: 'Convert to EPUB' }))
  expect(onOpenText).toHaveBeenCalledWith({ page: 1, frac: .3 })
})

it('Copy all exports every PDF mark and ordered card Q/A even when the Notebook is filtered', async () => {
  const writeText = vi.fn(async (_text: string) => {})
  const restore = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const services: PdfOriginalReaderServices = {
    marks: [{ id: 'mark-one', page: 1, rects: [[.1, .45, .2, .03]], text: 'A marked line.', note: 'My note.', color: 'sage', at: 10 }],
    cards: [{ id: 'card-one', page: 2, text: 'A passage on page 2.', kind: 'quiz', at: 11, rects: [[2, .1, .62, .3, .04]],
      turns: [{ role: 'user', content: 'Why?' }, { role: 'assistant', content: 'Because.' }, { role: 'user', content: 'And then?' }, { role: 'assistant', content: 'It follows.' }] }],
    saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => restore),
    saveCard: vi.fn(() => true), ask: vi.fn(async () => null),
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  openNotebook()
  // AI · Highlights · Notes · All (Anders, 6 Nov 2026; was All · My notes · AI): a highlight with a note is a Note only.
  expect(Array.from(document.querySelectorAll('.pdf-original-reader__filters button')).map(b => b.textContent)).toEqual(['AI', 'Highlights', 'Notes', 'All'])
  fireEvent.click(screen.getByRole('button', { name: 'Notes', exact: true }))
  expect(screen.queryByText('Original PDF page 2 · quiz')).toBeNull()
  expect(screen.getByText('Original PDF page 1 · Note')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Highlights', exact: true }))
  expect(screen.queryByText('Original PDF page 1 · Note')).toBeNull()
  expect(screen.getByText('No highlights saved for this book.')).toBeTruthy()
  fireEvent.click(screen.getByText('Copy all'))
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce())
  const markdown = writeText.mock.calls[0][0]
  expect(markdown).toContain('2 entries')
  expect(markdown).toContain('> A marked line.')
  expect(markdown).toContain('My note.')
  expect(markdown).toMatch(/\*\*Q\.\*\* Why\?[\s\S]*\*\*A\.\*\* Because\.[\s\S]*\*\*Q\.\*\* And then\?[\s\S]*\*\*A\.\*\* It follows\./)
  fireEvent.click(screen.getByText('AI'))
  fireEvent.click(screen.getByRole('button', { name: 'Delete quiz on page 2' }))
  expect(screen.queryByText('Original PDF page 2 · quiz')).toBeNull()
  fireEvent.click(screen.getByText('Copy all'))
  await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2))
  expect(writeText.mock.calls[1][0]).not.toContain('It follows.')
  fireEvent.click(screen.getByText('Undo'))
  expect(screen.getByText('Could not restore entry.')).toBeTruthy()
  expect(screen.queryByText('Original PDF page 2 · quiz')).toBeNull()
  fireEvent.click(screen.getByText('Undo'))
  expect(restore).toHaveBeenCalledTimes(2)
  fireEvent.click(screen.getByText('Original PDF page 2 · quiz'))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('2')
  expect(screen.getByTestId('requested-pdf-frac').textContent).toBe('0.62')
})

it('includes device-only Talk turns in PDF Notebook export without offering deletion', async () => {
  const writeText = vi.fn(async (_text: string) => {})
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], talkConversations: [{ id: 'talk-1', page: 1, at: 10, localOnly: true,
      turns: [{ role: 'user', content: 'What does this say?' }, { role: 'assistant', content: 'It describes a page.' }] }],
    saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  openNotebook()
  expect(screen.getByText('Original PDF page 1 · Talk · Saved on this device')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Delete Talk/ })).toBeNull()
  fireEvent.click(screen.getByText('Copy all'))
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce())
  expect(writeText.mock.calls[0][0]).toMatch(/Saved on this device[\s\S]*\*\*Q\.\*\* What does this say\?[\s\S]*\*\*A\.\*\* It describes a page\./)
  fireEvent.click(screen.getByText('Original PDF page 1 · Talk · Saved on this device'))
  // No You/Tinct labels (30 Oct 2026): the reader's question reads as the card's quote.
  expect(screen.getAllByText('What does this say?').some(node => node.closest('.lab-pcard-you'))).toBe(true)
  expect(screen.queryByText(/^(You|Tinct)$/)).toBeNull()
})

it('requires an explicit owner claim before older unassigned Talk turns appear', () => {
  const adoptRecoverableTalk = vi.fn(() => true)
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], talkConversations: [], recoverableTalkCount: 1, adoptRecoverableTalk,
    saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  openNotebook()
  expect(screen.getByText(/older Talk conversation has no account label/)).toBeTruthy()
  expect(adoptRecoverableTalk).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Attach older Talk conversations'))
  expect(adoptRecoverableTalk).toHaveBeenCalledOnce()
})

it('serves a saved Primer for the unit only when the current prompt made it (v5, 11 Nov 2026); an older one is made again', async () => {
  const unit = { key: 'outline-1', title: 'Chapter One', from: 11, to: 30 }
  const legacy = JSON.stringify({ gist: 'Old gist.', claims: ['A.', 'B.', 'C.'], keepInMind: ['D.'], map: [{ title: 'x', pages: 'p. 11' }, { title: 'y', pages: 'p. 12' }, { title: 'z', pages: 'p. 13' }] })
  const current = JSON.stringify({ kind: 'paper', role: 'In Outlined PDF', gist: 'Saved role.', sections: [{ title: "How it's built", items: ['One.', 'Two.'] }, { title: 'Watch for', items: ['Three.'] }] })
  for (const [saved, made] of [[legacy, true], [current, false]] as const) {
    const askUnit = vi.fn(async () => current)
    const services: PdfOriginalReaderServices = {
      marks: [], cards: [{ id: 'saved-primer', page: 11, text: 'Chapter One', kind: 'primer', at: 1, turns: [{ role: 'user', content: 'Prepare me to read Chapter One.' }, { role: 'assistant', content: saved }], data: { action: 'primer', unit } }],
      saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
      getPageText: vi.fn(async page => `Real extracted text on page ${page}.`), askUnit, saveUnitCard: vi.fn(() => true),
    }
    const view = render(<PdfOriginalReaderShell title="Outlined PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} unitRules={margin} />)
    fireEvent.click(screen.getByText('Open outlined page 14'))
    fireEvent.click(screen.getByRole('button', { name: 'Primer for Chapter One' }))
    if (made) await waitFor(() => expect(askUnit).toHaveBeenCalledOnce())
    else { expect(await screen.findByText('Saved role.')).toBeTruthy(); expect(askUnit).not.toHaveBeenCalled() }
    view.unmount()
  }
})

it('grounds Primer and Catch me up in real contiguous unit pages and saves exact page ranges once', async () => {
  // Prompt v5 (11 Nov 2026): the unit's role in the PDF, How it's built, Watch for.
  const structuredPrimer = JSON.stringify({ kind: 'paper', role: 'In Outlined PDF', gist: 'These pages introduce the central argument.', sections: [{ title: "How it's built", items: [{ text: 'Opening: the question.', cite: '{p. 11}' }, { text: 'Close: the claim.', cite: '{p. 30}' }] }, { title: 'Watch for', items: [{ text: 'Watch the distinction.', cite: '{p. 12}' }] }] })
  const askUnit = vi.fn(async (_source: Parameters<NonNullable<PdfOriginalReaderServices['askUnit']>>[0], action: string) => action === 'primer' ? structuredPrimer : `${action} from original pages.`)
  const saveUnitCard = vi.fn(() => true)
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [{id:'stale-primer',page:11,text:'Old chart caption',kind:'primer',at:1,turns:[{role:'assistant',content:'Old answer'}],data:{action:'primer',unit:{key:'outline-1',title:'Old chart caption',from:11,to:12}}}], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
    getPageText: vi.fn(async page => `Real extracted text on page ${page}.`), askUnit, saveUnitCard,
  }
  render(<PdfOriginalReaderShell title="Outlined PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} unitRules={margin} />)
  fireEvent.click(screen.getByText('Open outlined page 14'))
  fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
  expect(screen.getByRole('navigation', { name: 'Chapters' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Chapter Two, unread' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Back to book' }))
  fireEvent.click(screen.getByRole('button', { name: 'Primer for Chapter One' }))
  expect(await screen.findByText('These pages introduce the central argument.')).toBeTruthy()
  expect(screen.getByText('In Outlined PDF')).toBeTruthy()
  expect(screen.getByText("How it's built")).toBeTruthy()
  expect(screen.getByText('Watch for')).toBeTruthy()
  expect(screen.queryByText(structuredPrimer)).toBeNull()
  const primer = askUnit.mock.calls[0][0]
  // The PDF's sections nearest the unit go with it, titles only (the primer's first part: where it sits).
  const outline = primer.outline!
  expect(outline.titles).toEqual(expect.arrayContaining(['Chapter One', 'Chapter Two']))
  expect(outline.titles[outline.at]).toBe('Chapter One')
  expect(outline).toMatchObject({ first: 1, total: outline.titles.length })
  expect(primer).toEqual({ unit: { key: 'outline-1', title: 'Chapter One', from: 11, to: 30 },
    atPage: 11, anchor: {page:11,frac:.1}, pages: Array.from({ length: 20 }, (_, index) => ({ n: index + 11, text: `Real extracted text on page ${index + 11}.` })), outline })
  expect(saveUnitCard).toHaveBeenCalledWith(primer, 'primer', structuredPrimer)
  fireEvent.keyDown(window, { key: 'Escape' })
  fireEvent.click(screen.getByTestId('lab-super'))
  fireEvent.click(screen.getByText('Catch me up'))
  expect(await screen.findByText('catchup from original pages.')).toBeTruthy()
  const catchup = askUnit.mock.calls[1][0]
  expect(catchup.pages.map(page => page.n)).toEqual(Array.from({ length: 13 }, (_, index) => index + 1))
  expect(catchup.atPage).toBe(14)
  expect(saveUnitCard).toHaveBeenCalledWith(catchup, 'catchup', 'catchup from original pages.')
  expect(saveUnitCard).toHaveBeenCalledTimes(2)
})

it('summarizes the whole PDF from the menu, not only the unit the reader is on (tester report, 9 Nov 2026)', async () => {
  const askUnit = vi.fn(async () => 'A summary of the whole paper.')
  const saveUnitCard = vi.fn(() => true)
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
    getPageText: vi.fn(async page => `Paper text on page ${page}.`), askUnit, saveUnitCard,
  }
  render(<PdfOriginalReaderShell title="A research paper" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} unitRules={margin} />)
  fireEvent.click(screen.getByText('Open research paper'))
  fireEvent.click(screen.getByTestId('lab-super'))
  fireEvent.click(screen.getByTestId('lab-super-row-summarize'))
  expect(await screen.findByText('A summary of the whole paper.')).toBeTruthy()
  expect(askUnit).toHaveBeenCalledOnce()
  const [source, action] = askUnit.mock.calls[0] as unknown as [Parameters<NonNullable<PdfOriginalReaderServices['askUnit']>>[0], string]
  expect(action).toBe('recap')
  expect(source.pages.map(page => page.n)).toEqual(Array.from({ length: 12 }, (_, index) => index + 1))
  expect(source.unit).toEqual(expect.objectContaining({ title: 'A research paper', from: 1, to: 12 }))
  expect(saveUnitCard).toHaveBeenCalledWith(source, 'recap', 'A summary of the whole paper.')
  // An AI card shows only its answer (30 Oct 2026): no source-range line.
  expect(screen.queryByText(/Source · Original PDF page/)).toBeNull()
})

it('summarizes the current unit from the menu when the whole PDF is over the send bound', async () => {
  const askUnit = vi.fn(async () => 'A summary of these pages.')
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
    getPageText: vi.fn(async page => page === 10 ? 'x'.repeat(199_000) : page > 3 ? 'y'.repeat(190_000) : `Opening text on page ${page}.`), askUnit, saveUnitCard: vi.fn(() => true),
  }
  render(<PdfOriginalReaderShell title="A long book" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} unitRules={margin} />)
  fireEvent.click(screen.getByText('Open research paper'))
  fireEvent.click(screen.getByTestId('lab-super'))
  fireEvent.click(screen.getByTestId('lab-super-row-summarize'))
  expect(await screen.findByText('A summary of these pages.')).toBeTruthy()
  expect(askUnit).toHaveBeenCalledOnce()
  const source = askUnit.mock.calls[0][0] as unknown as Parameters<NonNullable<PdfOriginalReaderServices['askUnit']>>[0]
  expect(source.pages.map(page => page.n)).toEqual([1])
  expect(source.unit).toEqual(expect.objectContaining({ title: 'Page 1', from: 1, to: 1 }))
  expect(screen.queryByText(/Source · Original PDF page/)).toBeNull()
})

it('does not send or save a Primer when a later required page exceeds the full-page bound', async () => {
  const askUnit = vi.fn(async () => 'A misleading partial primer.')
  const saveUnitCard = vi.fn(() => true)
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
    getPageText: vi.fn(async page => page === 12 ? 'x'.repeat(200001) : `Full page ${page}.`), askUnit, saveUnitCard,
  }
  render(<PdfOriginalReaderShell title="Outlined PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} unitRules={margin} />)
  fireEvent.click(screen.getByText('Open outlined page 14'))
  fireEvent.click(screen.getByRole('button', { name: 'Primer for Chapter One' }))
  expect(await screen.findByText('These pages contain more text than this action can safely send.')).toBeTruthy()
  expect(askUnit).not.toHaveBeenCalled()
  expect(saveUnitCard).not.toHaveBeenCalled()
})

it('appends a saved PDF card follow-up to the same source card and reopens its ordered turns', async () => {
  const cards: PdfOriginalReaderServices['cards'] = []
  let resolveAnswer!: (answer: string) => void
  let stream!: (text: string) => void
  const askCardFollow = vi.fn((_id: string, _question: string, _signal?: AbortSignal, onDelta?: (text: string) => void) => {
    stream = onDelta!
    return new Promise<string>(resolve => { resolveAnswer = resolve })
  })
  const appendCardTurn = vi.fn((id: string, question: string, answer: string) => {
    const card = cards.find(item => item.id === id)!
    card.turns.push({ role: 'user', content: question }, { role: 'assistant', content: answer })
    return true
  })
  const services: PdfOriginalReaderServices = {
    marks: [], cards, saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    ask: vi.fn(async () => 'First source answer.'), saveCard: vi.fn(() => { throw new Error('must use ID path') }),
    saveCardWithId: vi.fn((selection, kind, answer) => { cards.push({ id: 'card-1', page: selection.page, text: selection.text, rects: selection.rects, kind,
      turns: [{ role: 'user', content: selection.text }, { role: 'assistant', content: answer }], at: 11 }); return 'card-1' }),
    askCardFollow, appendCardTurn,
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Explain this PDF'))
  await screen.findByText('First source answer.')
  fireEvent.change(screen.getByLabelText('Follow up'), { target: { value: 'And why?' } })
  fireEvent.click(screen.getByTestId('lab-phone-card-send'))
  expect(screen.getByText('And why?')).toBeTruthy()
  expect(screen.getByText('First source answer.')).toBeTruthy()
  expect(screen.getByLabelText('Loading')).toBeTruthy()
  expect(appendCardTurn).not.toHaveBeenCalled()
  act(() => stream('The follow-up'))
  expect(screen.getByText('The follow-up')).toBeTruthy()
  await act(async () => resolveAnswer('The follow-up answer.'))
  await screen.findByText('The follow-up answer.')
  expect(askCardFollow).toHaveBeenCalledOnce()
  expect(askCardFollow.mock.calls[0][0]).toBe('card-1')
  expect(appendCardTurn).toHaveBeenCalledOnce()
  expect(appendCardTurn).toHaveBeenCalledWith('card-1', 'And why?', 'The follow-up answer.')
  fireEvent.keyDown(window, { key: 'Escape' })
  openNotebook()
  fireEvent.click(screen.getByText('Original PDF page 1 · explain'))
  expect(screen.getByLabelText('Follow up')).toBeTruthy()
  expect(screen.getByText('And why?')).toBeTruthy()
  expect(screen.getByText('The follow-up answer.')).toBeTruthy()
})

it('explains why a saved unit follow-up was not sent when its full source is unavailable', async () => {
  const askCardFollow = vi.fn(async () => { throw Object.assign(new Error('Incomplete source'), { code: 'pdf_original_incomplete_source' }) })
  const appendCardTurn = vi.fn(() => true)
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [{ id: 'unit-recap', page: 1, text: 'Complete section', kind: 'recap', rects: [], at: 12,
      data: { action: 'recap', unit: { key: 'unit', title: 'Complete section', from: 1, to: 2 }, source: { from: 1, to: 2 } },
      turns: [{ role: 'user', content: 'Summarize.' }, { role: 'assistant', content: 'The saved recap.' }] }],
    saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    ask: vi.fn(async () => null), saveCard: vi.fn(() => false), askCardFollow, appendCardTurn,
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  openNotebook()
  fireEvent.click(screen.getByText('Original PDF page 1 · recap'))
  fireEvent.change(screen.getByLabelText('Follow up'), { target: { value: 'What was on page two?' } })
  fireEvent.click(screen.getByTestId('lab-phone-card-send'))
  expect(await screen.findByText('The full source for this saved answer is unavailable. This follow-up was not sent.')).toBeTruthy()
  expect(askCardFollow).toHaveBeenCalledOnce()
  expect(appendCardTurn).not.toHaveBeenCalled()
})

it('a section has the library\'s pills (Primer, Summary, Quiz me) and Note; Summary summarises that section, the first included', async () => {
  const askUnit = vi.fn(async (_source: Parameters<NonNullable<PdfOriginalReaderServices['askUnit']>>[0], _action: string) => 'This section sets out the method.')
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
    getPageText: vi.fn(async page => `Real extracted text on page ${page}.`), askUnit, saveUnitCard: vi.fn(() => true), saveUnitCardWithId: vi.fn(() => 'summary-1'), saveUnitNote: vi.fn(() => 'note-1'),
    askUnitQuiz: vi.fn(async () => null), askUnitQuizCheck: vi.fn(async () => null), saveUnitQuizCardWithId: vi.fn(() => 'quiz-1'),
  }
  render(<PdfOriginalReaderShell title="Outlined PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} unitRules={margin} />)
  fireEvent.click(screen.getByText('Open outlined page 14'))
  for (const heading of ['Introduction', 'Chapter One']) {
    const words = [...screen.getByLabelText(`${heading} actions`).querySelectorAll('button')].map(button => button.textContent)
    expect(words).toEqual(['Primer', 'Summary', 'Quiz me', 'Note'].map(label => `${label} for ${heading}`))
  }
  // No "what came before" pill and no separate Recap: Catch me up is the t menu's.
  expect(screen.queryByRole('button', { name: 'Recap for Chapter One' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Summary for Chapter One' }))
  expect(await screen.findByText('This section sets out the method.')).toBeTruthy()
  expect(askUnit.mock.calls[0][1]).toBe('recap')
  // The section's own pages (11–30), not the pages before it.
  expect(askUnit.mock.calls[0][0].pages.map(page => page.n)).toEqual(Array.from({ length: 20 }, (_, index) => index + 11))
})

it('offers after-unit Summary and Note on the finished source unit, retaining its complete page range', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 700px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  const askUnit = vi.fn(async (_source: Parameters<NonNullable<PdfOriginalReaderServices['askUnit']>>[0], _action: string) => 'Complete chapter recap.')
  const saveUnitCardWithId = vi.fn(() => 'recap-1')
  const saveUnitNote = vi.fn(() => 'note-1')
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
    getPageText: vi.fn(async page => `Actual page ${page}.`), askUnit, saveUnitCard: vi.fn(() => false), saveUnitCardWithId, saveUnitNote,
  }
  render(<PdfOriginalReaderShell title="Outlined PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} unitRules={margin} />)
  fireEvent.click(screen.getByText('Open outlined page 14'))
  expect(screen.queryByRole('complementary', { name: 'After Chapter One' })).toBeNull()
  fireEvent.click(screen.getByText('Open final page top'))
  expect(screen.queryByRole('complementary', { name: 'After Chapter One' })).toBeNull()
  fireEvent.click(screen.getByText('Finish outlined unit'))
  expect(screen.getByRole('complementary', { name: 'After Chapter One' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Summary' }))
  expect(await screen.findByText('Complete chapter recap.')).toBeTruthy()
  expect(askUnit.mock.calls[0][0].pages.map(page => page.n)).toEqual(Array.from({ length: 20 }, (_, index) => index + 11))
  expect(askUnit.mock.calls[0][1]).toBe('recap')
  expect(saveUnitCardWithId).toHaveBeenCalledOnce()
  fireEvent.keyDown(window, { key: 'Escape' })
  fireEvent.click(screen.getByRole('button', { name: 'Note' }))
  fireEvent.change(screen.getByLabelText('Your note on this section'), { target: { value: 'My note on the completed unit.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
  expect(saveUnitNote).toHaveBeenCalledWith({ unit: { key: 'outline-1', title: 'Chapter One', from: 11, to: 30 },
    atPage: 30, source: { from: 11, to: 30 } }, 'My note on the completed unit.')
})

it('checks a finished-unit quiz against its actual full source and saves only the completed result', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 700px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  const quiz = JSON.stringify({ questions: [{ q: 'What ends the unit?', answer: 'The last page.' }] })
  const askUnitQuiz = vi.fn(async (_source: Parameters<NonNullable<PdfOriginalReaderServices['askUnitQuiz']>>[0]) => quiz)
  const askUnitQuizCheck = vi.fn(async () => JSON.stringify({ verdict: 'right', feedback: 'Correct.' }))
  const saveUnitQuizCardWithId = vi.fn((_source: Parameters<NonNullable<PdfOriginalReaderServices['saveUnitQuizCardWithId']>>[0], _summary: string, _generated: string) => 'quiz-1')
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => false), ask: vi.fn(async () => null),
    getPageText: vi.fn(async page => `Actual page ${page}.`), askUnitQuiz, askUnitQuizCheck, saveUnitQuizCardWithId,
  }
  render(<PdfOriginalReaderShell title="Outlined PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} unitRules={margin} />)
  fireEvent.click(screen.getByText('Finish outlined unit'))
  fireEvent.click(screen.getByRole('button', { name: 'Quiz me' }))
  expect(await screen.findByText('What ends the unit?')).toBeTruthy()
  expect(askUnitQuiz.mock.calls[0][0].pages.map(page => page.n)).toEqual(Array.from({ length: 20 }, (_, index) => index + 11))
  expect(saveUnitQuizCardWithId).not.toHaveBeenCalled()
  fireEvent.change(screen.getByRole('textbox', { name: 'Your answer' }), { target: { value: 'The last page.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  expect(await screen.findByText('Correct.')).toBeTruthy()
  expect(askUnitQuizCheck).toHaveBeenCalledOnce()
  // The last question marked: saved at once, its score and Try another quiz under it (no "See your score", 13 Nov 2026).
  await waitFor(() => expect(saveUnitQuizCardWithId).toHaveBeenCalledOnce())
  expect(screen.getByTestId('lab-phone-quiz-score').textContent).toBe('1 of 1')
  expect(screen.getByTestId('lab-phone-quiz-again')).toBeTruthy()
  expect(screen.queryByText(/See your score/)).toBeNull()
  expect(saveUnitQuizCardWithId.mock.calls[0][1]).toContain('What ends the unit?')
  expect(saveUnitQuizCardWithId.mock.calls[0][2]).toBe(quiz)
})

it('uses the common phone selection bar and its accessible More actions for original PDF text', async () => {
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: query.includes('max-width'), addEventListener: vi.fn(), removeEventListener: vi.fn() })))
  const ask = vi.fn(async (_source: Parameters<PdfOriginalReaderServices['ask']>[0], _intent: string) => 'A definition from the original PDF.')
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), saveCard: vi.fn(() => true), ask,
  }
  render(<PdfOriginalReaderShell title="Phone PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  expect(screen.getByTestId('lab-phone-bar')).toBeTruthy()
  fireEvent.click(screen.getByTestId('lab-pbar-more'))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Define' }))
  expect(await screen.findByText('A definition from the original PDF.')).toBeTruthy()
  expect(ask.mock.calls[0][1]).toBe('define')
  expect(ask.mock.calls[0][0].rects).toEqual([[1, .1, .2, .3, .04]])
})

it('renders an after-unit PDF Note as prose in Notebook and export, retaining its source pages', async () => {
  const writeText = vi.fn(async (_text: string) => {})
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [{ id: 'note-1', page: 2, kind: 'note', text: 'Section title', at: 10, rects: [],
      data: { action: 'note', unit: { key: 'all', title: 'Section title', from: 1, to: 2 }, source: { from: 1, to: 2 } },
      turns: [{ role: 'user', content: 'My thought about the section.' }, { role: 'assistant', content: 'A response to the note.' },
        { role: 'user', content: 'A later follow-up.' }, { role: 'assistant', content: 'A second response.' }] }],
    saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    ask: vi.fn(async () => null), saveCard: vi.fn(() => false),
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  openNotebook()
  fireEvent.click(screen.getByText('Copy all'))
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce())
  expect(writeText.mock.calls[0][0]).toMatch(/## Note · Original PDF page 2[\s\S]*Source · Original PDF pages 1–2[\s\S]*My thought about the section\./)
  expect(writeText.mock.calls[0][0]).not.toContain('**Q.** My thought')
  expect(writeText.mock.calls[0][0]).toMatch(/My thought about the section\.[\s\S]*\*\*A\.\*\* A response to the note\.[\s\S]*\*\*Q\.\*\* A later follow-up\.[\s\S]*\*\*A\.\*\* A second response\./)
  fireEvent.click(screen.getByRole('button', { name: 'Notes', exact: true }))
  expect(screen.getByText('Original PDF page 2 · Note')).toBeTruthy()
  fireEvent.click(screen.getByText('AI'))
  expect(screen.queryByText('Original PDF page 2 · Note')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Notes', exact: true }))
  fireEvent.click(screen.getByText('Original PDF page 2 · Note'))
  expect(screen.getByTestId('lab-phone-card-body').textContent).toContain('My thought about the section.')
  expect(screen.getByTestId('lab-phone-card-body').textContent).toContain('Source · Original PDF pages 1–2')
  expect(screen.getByTestId('lab-phone-card-body').textContent).toContain('A second response.')
})

it('projects original page selection rectangles through live scroll and zoom geometry', () => {
  const source = { page: 7, text: 'A source line.', rects: [[7, .1, .2, .3, .04]] as [number, number, number, number, number][] }
  const viewport = { left: 0, right: 1024, top: 80, bottom: 800 }
  const page = { left: 100, right: 700, top: 200, bottom: 1100 }
  expect(pdfSelectionAnchor(source, page, viewport)).toEqual({ left: 160, right: 340, top: 380, bottom: 416 })
  expect(pdfSelectionAnchor(source, { ...page, top: 100, bottom: 1000 }, viewport)).toEqual({ left: 160, right: 340, top: 280, bottom: 316 })
  expect(pdfSelectionAnchor(source, { left: 100, right: 1300, top: 200, bottom: 2000 }, viewport)).toEqual({ left: 220, right: 580, top: 560, bottom: 632 })
  expect(pdfSelectionAnchor(source, page, viewport, true)).toEqual({ left: 100, right: 700, top: 380, bottom: 416 })
  expect(pdfSelectionAnchor(source, { ...page, top: 900, bottom: 1800 }, viewport)).toBeNull()
  expect(pdfSelectionAnchor({ ...source, rects: [[8, .1, .2, .3, .04]] }, page, viewport)).toBeNull()
})

it('uses a source-anchored desktop card without a phone scrim or moving the PDF surface', () => {
  const { container } = render(<PdfOriginalReaderShell title="Original source" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} />)
  const surface = container.querySelector('.pdf-original__scroll')
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Note PDF'))
  expect(screen.getByTestId('source-margin-rail').parentElement).toBe(surface)
  expect(screen.getByTestId('source-margin-item').getAttribute('data-open')).toBe('true')
  expect(container.querySelector('.lab-desktop-card')).toBeNull()
  expect(container.querySelector('.lab-pcard-scrim')).toBeNull()
  expect(container.querySelector('.pdf-original__scroll')).toBe(surface)
  expect(surface?.getBoundingClientRect().width).toBe(930)
})

it('retains the phone bottom card for original pages at phone widths', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 700px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  const { container } = render(<PdfOriginalReaderShell title="Original source" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByTestId('lab-pbar-note'))
  expect(screen.getByRole('dialog', { name: 'Note · Original PDF page 1' }).classList.contains('lab-desktop-card')).toBe(false)
  expect(container.querySelector('.lab-pcard-dock')).toBeTruthy()
})

it('renders and reopens a persisted figure rail entry without reading its source before initialization', async () => {
  const captureRegion = vi.fn(async () => ({ src: 'data:image/png;base64,aW1hZ2U=', block: { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/png', data: 'aW1hZ2U=' } } }))
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [{ id: 'figure-1', page: 1, text: 'Figure 1. Diagram.', kind: 'figure', rects: [[1, .2, .3, .4, .2]], at: 1,
      data: { region: 'figure', label: 'Figure 1', caption: 'Figure 1. Diagram.' }, turns: [{ role: 'user', content: 'Explain this figure.' }, { role: 'assistant', content: 'An image-grounded response.' }] }],
    captureRegion, saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => ''), saveCard: vi.fn(() => true),
  }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(await screen.findByTestId('source-margin-open'))
  expect(screen.queryByRole('button', { name: 'Show Figure 1 larger' })).toBeNull()
  expect(captureRegion).not.toHaveBeenCalled()
  expect(screen.getByText('An image-grounded response.')).toBeTruthy()
})

it('uses the current chapter in the header and the normal appearance themes without a page grid', () => {
  const onOpenText = vi.fn()
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} unitRules={margin} onOpenText={onOpenText} textAvailable />)
  fireEvent.click(screen.getByText('Open outlined page 14'))
  expect(screen.getByRole('button', { name: 'Contents', exact: true }).textContent).toBe('Chapter One')
  fireEvent.click(screen.getByRole('button', { name: 'Contents', exact: true }))
  expect(screen.queryByRole('group', { name: 'Original PDF pages' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Chapter Two, unread' })).toBeTruthy()
  fireEvent.click(screen.getByLabelText('Back to book'))
  expect(screen.queryByRole('navigation', { name: 'Page' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Contents', exact: true }))
  fireEvent.change(screen.getByLabelText('Go to page'), { target: { value: '15' } })
  fireEvent.click(screen.getByRole('button', { name: 'Go', exact: true }))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('15')
  fireEvent.click(screen.getByRole('button', { name: 'Appearance' }))
  expect(screen.getByRole('group', { name: 'Theme' }).querySelectorAll('.lab-v2-theme')).toHaveLength(4)
  const appearance = screen.getByRole('dialog', { name: 'Appearance' })
  expect(appearance.classList.contains('lab-v2-sheet')).toBe(true)
  expect(appearance.querySelector('.lab-v2-sheet-body .lab-v2-themes')).toBeTruthy()
  expect(appearance.querySelector('.lab-v2-head .lab-v2-title')?.textContent).toBe('Appearance')
  expect(screen.queryByRole('radio')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Read as EPUB', exact: true }))
  expect(onOpenText).toHaveBeenCalledWith({ page: 15, frac: 0 })
})

it('keeps conversion unavailable while working and shows a retryable conversion error in Appearance', () => {
  const onOpenText = vi.fn()
  const props = { title: 'Own PDF', bytes: async () => new ArrayBuffer(4), onVisiblePlace: () => {}, onOpenText }
  const view = render(<PdfOriginalReaderShell {...props} textBusy textProgress={{stage:'text',done:3,total:10}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Appearance' }))
  const converting = screen.getByRole('button', { name: 'Converting…' })
  expect((converting as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByRole('progressbar').getAttribute('value')).toBe('3')
  expect(screen.getByRole('progressbar').getAttribute('max')).toBe('10')
  expect(screen.getByText('Preparing pages 3 of 10')).toBeTruthy()
  fireEvent.click(converting)
  expect(onOpenText).not.toHaveBeenCalled()
  view.rerender(<PdfOriginalReaderShell {...props} textError="Conversion could not finish. Your original pages are ready." />)
  expect(screen.getByText('Conversion could not finish. Your original pages are ready.').getAttribute('role')).toBe('status')
  expect((screen.getByRole('button', { name: 'Convert to EPUB' }) as HTMLButtonElement).disabled).toBe(false)
})


it('opens the normal Reading now book chooser from the PDF title and shared Contents title', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ books: [] }) })))
  render(<PdfOriginalReaderShell bookId="userbook-12345678" title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} unitRules={margin} />)
  fireEvent.click(screen.getByTestId('lab-header-book'))
  expect(screen.getByRole('dialog', { name: 'Switch books' }).classList.contains('lab-book-switcher')).toBe(true)
  expect(screen.getByText('Reading now')).toBeTruthy()
  fireEvent.click(screen.getByLabelText('Close book switcher'))
  fireEvent.click(screen.getByText('Open outlined page 14'))
  fireEvent.click(screen.getByRole('button', { name: 'Contents', exact: true }))
  expect(screen.getByRole('dialog', { name: 'Contents and conversations' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Chapter One, currently reading, unread' }).getAttribute('aria-current')).toBe('page')
  fireEvent.click(screen.getByRole('button', { name: 'Chapter Two, unread' }))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('31')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('opens a saved source highlight from the shared ToC at its original PDF page and fraction', () => {
  const services: PdfOriginalReaderServices = { marks: [{ id: 'mark-1', page: 14, text: 'Source words on page fourteen.', rects: [[.1, .42, .3, .03]], color: 'gold', at: 12 }], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => true) }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} unitRules={margin} services={services} />)
  fireEvent.click(screen.getByText('Open outlined page 14'))
  fireEvent.click(screen.getByRole('button', { name: 'Contents', exact: true }))
  fireEvent.click(screen.getByRole('button', { name: 'Highlights', exact: true }))
  fireEvent.click(screen.getByTestId('contents-highlight-mark-1'))
  fireEvent.click(screen.getByRole('button', { name: 'Open passage' }))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('14')
  expect(screen.getByTestId('requested-pdf-frac').textContent).toBe('0.42')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('shows saved PDF explanations and anchored Talk under their source unit and opens the existing source card', () => {
  const saveCard = vi.fn(() => true)
  const services: PdfOriginalReaderServices = { marks: [], cards: [{ id: 'saved-explain', page: 14, kind: 'explain', text: 'Selected source words.', rects: [[14, .1, .42, .3, .04]], at: 12, turns: [{ role: 'user', content: 'Explain this source.' }, { role: 'assistant', content: 'Saved source explanation.' }] }], talkConversations: [{ id: 'talk-2', page: 31, localOnly: true, at: 13, turns: [{ role: 'user', content: 'Talk about chapter two.' }, { role: 'assistant', content: 'A saved Talk answer.' }] }], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} unitRules={margin} services={services} />)
  fireEvent.click(screen.getByText('Open outlined page 14'))
  fireEvent.click(screen.getByRole('button', { name: 'Contents', exact: true }))
  expect(screen.getByRole('button', { name: '1 chats in Chapter One' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '1 chats in Chapter Two' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '1 chats in Chapter One' }))
  fireEvent.click(screen.getByTestId('contents-chat-card:saved-explain'))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('14')
  expect(screen.getByTestId('requested-pdf-frac').textContent).toBe('0.42')
  expect(screen.queryByRole('dialog', { name: 'Contents and conversations' })).toBeNull()
  expect(screen.getByText('Saved source explanation.')).toBeTruthy()
  expect(screen.getByTestId('source-margin-open').textContent).toBe('Explain')
  expect(saveCard).not.toHaveBeenCalled()
})

it('collapses a long unsaved PDF note from its editor with Escape and restores the draft on reopen', () => {
  const services: PdfOriginalReaderServices = { marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => false), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false) }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Note PDF'))
  const editor = screen.getByRole('textbox', { name: 'Your note' })
  expect(screen.getByTestId('source-margin-open').textContent).toBe('Note')
  const draft = 'A long unsaved note. '.repeat(80)
  editor.innerHTML = `<div class="tn-line" data-depth="-1">${draft.trim()}</div>`; fireEvent.input(editor)
  fireEvent.keyDown(editor, { key: 'Escape' })
  expect(screen.queryByRole('textbox', { name: 'Your note' })).toBeNull()
  expect(screen.getByTestId('source-margin-item').dataset.open).toBe('false')
  fireEvent.click(screen.getByTestId('source-margin-open'))
  expect(screen.getByRole('textbox', { name: 'Your note' }).textContent).toBe(draft.trim())
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('textbox', { name: 'Your note' })).toBeNull()
  fireEvent.click(screen.getByTestId('source-margin-open'))
  expect(screen.getByRole('textbox', { name: 'Your note' }).textContent).toBe(draft.trim())
})

it('leaves PDF source-hit pointer gestures to the source activation handler and collapses on plain page ink', async () => {
  vi.stubGlobal('PointerEvent', MouseEvent)
  const services: PdfOriginalReaderServices = { marks: [], cards: [{ id: 'existing', page: 1, kind: 'explain', text: 'The source words.', rects: [[1, .1, .2, .3, .04]], at: 12, turns: [{ role: 'assistant', content: 'Existing answer.' }] }], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => false), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false) }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  openNotebook(); fireEvent.click(screen.getByText('Original PDF page 1 · explain'))
  const page = document.querySelector('.pdf-original__page[data-page="1"]')!
  fireEvent.pointerDown(page, { clientX: 150, clientY: 350 })
  expect(screen.getByTestId('source-margin-item').dataset.open).toBe('true')
  fireEvent.pointerDown(page, { clientX: 900, clientY: 700 })
  expect(screen.getByTestId('source-margin-item').dataset.open).toBe('false')
})

it('folds and restores an unsent PDF question without sending or saving it', () => {
  const ask = vi.fn(async () => 'An answer.'), saveCard = vi.fn(() => false)
  const services: PdfOriginalReaderServices = { marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => false), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask, saveCard }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Compose PDF question'))
  fireEvent.change(screen.getByRole('textbox', { name: 'Ask about this passage' }), { target: { value: 'How does this relate to the argument?' } })
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' })
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.getByTestId('source-margin-item').dataset.open).toBe('false')
  fireEvent.click(screen.getByTestId('source-margin-open'))
  expect((screen.getByRole('textbox', { name: 'Ask about this passage' }) as HTMLInputElement).value).toBe('How does this relate to the argument?')
  fireEvent.pointerDown(document.body)
  fireEvent.click(screen.getByTestId('source-margin-open'))
  expect((screen.getByRole('textbox', { name: 'Ask about this passage' }) as HTMLInputElement).value).toBe('How does this relate to the argument?')
  expect(ask).not.toHaveBeenCalled(); expect(saveCard).not.toHaveBeenCalled()
})

it('folds and restores an answer that failed to save without sending it again', async () => {
  const ask = vi.fn(async () => 'An answer that could not be saved.'), saveCard = vi.fn(() => false)
  const services: PdfOriginalReaderServices = { marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => false), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask, saveCard }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text')); fireEvent.click(screen.getByText('Explain this PDF'))
  await screen.findByText('An answer that could not be saved.')
  fireEvent.keyDown(window, { key: 'Escape' })
  fireEvent.click(screen.getByTestId('source-margin-open'))
  expect(screen.getByText('An answer that could not be saved.')).toBeTruthy()
  expect(ask).toHaveBeenCalledOnce(); expect(saveCard).toHaveBeenCalledOnce()
})

it('opens menu Chat at the current PDF fraction with typing focused and preserves its unsent draft', async () => {
  const ask = vi.fn(async () => 'A current-page answer.')
  const services: PdfOriginalReaderServices = { marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => false), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask, saveCard: vi.fn(() => false) }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByTestId('lab-super'))
  fireEvent.click(screen.getByRole('button', { name: 'Chat', exact: true }))
  const field = screen.getByRole('textbox', { name: 'Ask about this page' })
  expect(document.activeElement).toBe(field)
  expect(field.closest('.source-margin-item')?.getAttribute('data-open')).toBe('true')
  fireEvent.change(field, { target: { value: 'What is happening here?' } })
  fireEvent.keyDown(field, { key: 'Escape' })
  fireEvent.click(screen.getByTestId('lab-super')); fireEvent.click(screen.getByRole('button', { name: 'Chat', exact: true }))
  expect((screen.getByRole('textbox', { name: 'Ask about this page' }) as HTMLInputElement).value).toBe('What is happening here?')
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Ask about this page' }), { key: 'Enter' })
  await screen.findByText('A current-page answer.')
  expect(ask.mock.calls[0]).toEqual([expect.objectContaining({ page: 1, rects: [[1, .1, .3, .001, .001]] }), 'ask', 'What is happening here?', expect.any(AbortSignal), expect.any(Function)])
})

it('keeps PDF source entries mounted while menu Talk opens as a popup', () => {
  const services: PdfOriginalReaderServices = { marks: [{ id: 'saved-note', page: 1, text: 'A saved source.', rects: [[.1, .2, .3, .03]], note: 'A kept note.', color: 'gold', at: 10 }], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => false), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false), TalkCard: () => <p>Active Talk popup</p> }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByTestId('lab-super')); fireEvent.click(screen.getByRole('button', { name: 'Talk', exact: true }))
  expect(screen.getByText('Active Talk popup').closest('.lab-desktop-card')).toBeTruthy()
  expect(screen.getByTestId('source-margin-rail')).toBeTruthy()
  expect(screen.getByText('A kept note.')).toBeTruthy()
  expect(screen.getAllByTestId('source-margin-item')).toHaveLength(1)
})

it('retains an active PDF question when the menu is reopened without an outside pointer gesture', () => {
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} />)
  fireEvent.click(screen.getByTestId('lab-super')); fireEvent.click(screen.getByRole('button', { name: 'Chat', exact: true }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Ask about this page' }), { target: { value: 'Still writing this question.' } })
  // Keyboard menu activation does not dispatch the outside pointerdown used by mouse input.
  fireEvent.click(screen.getByTestId('lab-super')); fireEvent.click(screen.getByRole('button', { name: 'Chat', exact: true }))
  expect((screen.getByRole('textbox', { name: 'Ask about this page' }) as HTMLInputElement).value).toBe('Still writing this question.')
})

it('keeps an unsent PDF question when switching to Talk through keyboard menu activation', () => {
  const services: PdfOriginalReaderServices = { marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => false), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false), TalkCard: ({ onClose }) => <button onClick={onClose}>End fixture Talk</button> }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByTestId('lab-super')); fireEvent.click(screen.getByRole('button', { name: 'Chat', exact: true }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Ask about this page' }), { target: { value: 'Keep this question while I talk.' } })
  fireEvent.click(screen.getByTestId('lab-super')); fireEvent.click(screen.getByRole('button', { name: 'Talk', exact: true }))
  fireEvent.click(screen.getByRole('button', { name: 'End fixture Talk' }))
  fireEvent.click(screen.getByTestId('source-margin-open'))
  expect((screen.getByRole('textbox', { name: 'Ask about this page' }) as HTMLInputElement).value).toBe('Keep this question while I talk.')
  expect(services.ask).not.toHaveBeenCalled()
})

it('applies the displayed PDF highlight color on the first click and only opens its palette on the second', () => {
  localStorage.setItem('tinct-highlight-color', 'lavender')
  const saveHighlight = vi.fn(() => true)
  const services: PdfOriginalReaderServices = { marks: [], cards: [], saveHighlight, saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false) }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Apply PDF lavender'))
  expect(saveHighlight).toHaveBeenCalledExactlyOnceWith({ page: 1, text: 'Selected PDF sentence.', rects: [[1, .1, .2, .3, .04]] }, 'lavender')
  expect(screen.queryByText('PDF palette')).toBeNull()
  expect(screen.getByText('Explain this PDF')).toBeTruthy()
  fireEvent.click(screen.getByText('Apply PDF lavender'))
  expect(saveHighlight).toHaveBeenCalledOnce()
  expect(screen.getByText('PDF palette')).toBeTruthy()
})

it('removes a completed highlight notice when opening an answer card', () => {
  const services: PdfOriginalReaderServices = { marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false) }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Apply PDF gold'))
  expect(screen.getByText('Highlight saved.')).toBeTruthy()
  fireEvent.click(screen.getByText('Compose PDF question'))
  expect(screen.queryByText('Highlight saved.')).toBeNull()
})

it('keeps the page footer on paged phone PDFs', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 700px)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} />)
  expect(screen.getByRole('navigation', { name: 'Page' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Next PDF page' }))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('2')
})


it('uses the normal grouped PDF menu and routes settings without duplicate desktop Notebook', () => {
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async()=>new ArrayBuffer(4)} onVisiblePlace={()=>{}} />)
  fireEvent.click(screen.getByTestId('lab-super'))
  const menu = screen.getByRole('navigation',{name:'Menu'})
  expect([...menu.querySelectorAll('.lab-super-row-label')].map(node=>node.textContent)).toEqual(['Chat','Summarize','Appearance','Book settings','AI settings','Print','Profile'])
  expect(menu.querySelector('.is-pair')).toBeTruthy()
  expect(screen.queryByRole('dialog',{name:'Reader menu'})).toBeNull()
  expect(screen.getByTestId('lab-header-notebook')).toBeTruthy()
  expect(screen.queryByTestId('lab-super-row-notebook')).toBeNull()
  expect(screen.queryByTestId('lab-super-row-talk')).toBeNull()
  expect(screen.queryByTestId('lab-super-row-audio')).toBeNull()
  fireEvent.click(screen.getByTestId('lab-super-row-text'))
  expect(screen.getByRole('dialog',{name:'Appearance'})).toBeTruthy()
  expect(screen.queryByTestId('lab-super-menu')).toBeNull()
})

it('retains Notebook in the normal phone PDF menu because its header has no Notebook button', () => {
  vi.stubGlobal('matchMedia',vi.fn(()=>({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()})))
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async()=>new ArrayBuffer(4)} onVisiblePlace={()=>{}} />)
  fireEvent.click(screen.getByTestId('lab-super'))
  expect(screen.queryByTestId('lab-header-notebook')).toBeNull()
  fireEvent.click(screen.getByTestId('lab-super-row-notebook'))
  expect(screen.getByRole('dialog',{name:'Notebook'})).toBeTruthy()
})

it('dismisses the PDF selection toolbar on a new outside pointer gesture', () => {
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async()=>new ArrayBuffer(4)} onVisiblePlace={()=>{}} />)
  fireEvent.click(screen.getByRole('button',{name:'Select PDF text'}))
  expect(screen.getByRole('button',{name:'Explain this PDF'})).toBeTruthy()
  fireEvent.pointerDown(screen.getByRole('button',{name:'Explain this PDF'}))
  expect(screen.getByRole('button',{name:'Explain this PDF'})).toBeTruthy()
  fireEvent.pointerDown(document.querySelector('.pdf-original__page')!)
  expect(screen.queryByRole('button',{name:'Explain this PDF'})).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Select PDF text'}))
  expect(screen.getByRole('button',{name:'Explain this PDF'})).toBeTruthy()
})


it('counts original PDF reading privately only once its document is ready', () => {
  readingTimer.mockClear()
  render(<PdfOriginalReaderShell title="Private PDF title" bookId="userbook-private-fixture" owner="owner-fixture" onVisiblePlace={() => {}} bytes={async () => new ArrayBuffer(4)} />)
  expect(readingTimer).toHaveBeenCalledWith(expect.objectContaining({ userId: 'owner-fixture', bookId: 'userbook-private-fixture', privateBook: true, onCover: true, paused: true }))
  expect(readingTimer).toHaveBeenLastCalledWith(expect.objectContaining({ userId: 'owner-fixture', privateBook: true, paused: false }))
  fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
  expect(readingTimer).toHaveBeenLastCalledWith(expect.objectContaining({ paused: true }))
})

it('shows the asked question the moment it is sent, before the answer arrives (30 Oct 2026)', async () => {
  let finish: (answer: string) => void = () => {}
  const ask = vi.fn(() => new Promise<string>(resolve => { finish = resolve }))
  const services: PdfOriginalReaderServices = { marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask, saveCard: vi.fn(() => true) }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Select PDF text'))
  fireEvent.click(screen.getByText('Ask this PDF'))
  expect(screen.getByTestId('pdf-card-question').textContent).toBe('Why?')
  finish('The case rests on three points. Each is contested.\n\n- First point.\n- Second point.')
  await waitFor(() => expect([...document.querySelectorAll('li')].map(node => node.textContent)).toEqual(expect.arrayContaining(['First point.', 'Second point.'])))
  expect(screen.queryByText(/^(You|Tinct)$/)).toBeNull()
})

it('a phone held sideways keeps its own appearance and shows the page beside its margin (iPhone, 2 Nov 2026)', () => {
  writeLabPrefs({ ...readLabPrefs('phone'), theme: 'dark' }, 'phone')
  writeLabPrefs({ ...readLabPrefs('desktop'), theme: 'light' }, 'desktop')
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1')
  vi.stubGlobal('innerWidth', 844); vi.stubGlobal('innerHeight', 390)
  const { unmount } = render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} />)
  const root = screen.getByTestId('lab-root')
  expect(root.getAttribute('data-theme')).toBe('dark')
  expect(root.classList.contains('is-sideways')).toBe(true)
  expect(screen.queryByTestId('pdf-rotate-hint')).toBeNull()
  unmount()
  // Zoomed right in, the margin turns into cards: the phone's layout, still dark.
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} initialZoom={2} />)
  expect(screen.getByTestId('lab-root').classList.contains('is-phone')).toBe(true)
  expect(screen.getByTestId('lab-root').getAttribute('data-theme')).toBe('dark')
})

it('a phone held upright offers turning it sideways once per book', () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1')
  vi.stubGlobal('innerWidth', 390); vi.stubGlobal('innerHeight', 844)
  const { unmount } = render(<PdfOriginalReaderShell bookId="own-pdf-1" title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} />)
  expect(screen.getByTestId('pdf-rotate-hint').textContent).toContain('Turn your phone sideways to read the page larger.')
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByTestId('pdf-rotate-hint')).toBeNull()
  unmount()
  render(<PdfOriginalReaderShell bookId="own-pdf-1" title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} />)
  expect(screen.queryByTestId('pdf-rotate-hint')).toBeNull()
})

it('offers the Tinct book on the desktop when another device last read it so, until the reader chooses (3 Nov 2026)', () => {
  localStorage.removeItem('tinct-addbook:text-offer-dismissed:offer-book')
  const onOpenText = vi.fn()
  const { unmount } = render(<PdfOriginalReaderShell title="Own PDF" bookId="offer-book" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} unitRules={margin} onOpenText={onOpenText} textAvailable textOffer />)
  expect(screen.getByTestId('pdf-text-offer').textContent).toContain('You last read this as a Tinct book.')
  fireEvent.click(screen.getByRole('button', { name: 'Read as Tinct book' }))
  expect(onOpenText).toHaveBeenCalledOnce()
  expect(screen.queryByTestId('pdf-text-offer')).toBeNull()
  unmount()
  // Chosen once on this device: not offered again for this book.
  render(<PdfOriginalReaderShell title="Own PDF" bookId="offer-book" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} unitRules={margin} onOpenText={onOpenText} textOffer />)
  expect(screen.queryByTestId('pdf-text-offer')).toBeNull()
  localStorage.removeItem('tinct-addbook:text-offer-dismissed:offer-book')
})

it('keeps the offer bar in place as the conversion\'s progress, then its failure, after Read as Tinct book (6 Nov 2026)', () => {
  localStorage.removeItem('tinct-addbook:text-offer-dismissed:offer-progress')
  const onOpenText = vi.fn()
  const props = { title: 'Own PDF', bookId: 'offer-progress', bytes: async () => new ArrayBuffer(4), onVisiblePlace: () => {}, unitRules: margin, onOpenText, textOffer: true }
  const view = render(<PdfOriginalReaderShell {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Read as Tinct book' }))
  expect(onOpenText).toHaveBeenCalledOnce()
  view.rerender(<PdfOriginalReaderShell {...props} textBusy textProgress={{ stage: 'text', done: 3, total: 10 }} />)
  const bar = screen.getByTestId('pdf-text-offer')
  expect(bar.textContent).toContain('Preparing the Tinct book.')
  expect(bar.textContent).toContain('Preparing pages 3 of 10')
  expect(bar.querySelector('progress')?.getAttribute('value')).toBe('3')
  expect(bar.querySelector('progress')?.getAttribute('max')).toBe('10')
  expect(bar.querySelectorAll('button')).toHaveLength(0)
  view.rerender(<PdfOriginalReaderShell {...props} textError="The Tinct book could not be prepared." />)
  expect(screen.getByTestId('pdf-text-offer').textContent).toContain('The Tinct book could not be prepared.')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(onOpenText).toHaveBeenCalledTimes(2)
  expect(onOpenText).toHaveBeenLastCalledWith(onOpenText.mock.calls[0][0])
  fireEvent.click(screen.getByRole('button', { name: 'Keep pages' }))
  expect(screen.queryByTestId('pdf-text-offer')).toBeNull()
  // A PDF without recognised text cannot succeed on a second try: no Try again.
  view.rerender(<PdfOriginalReaderShell {...props} textBusy />)
  view.rerender(<PdfOriginalReaderShell {...props} textError="This PDF needs recognised text." textRetry={false} />)
  expect(screen.getByTestId('pdf-text-offer').textContent).toContain('This PDF needs recognised text.')
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  localStorage.removeItem('tinct-addbook:text-offer-dismissed:offer-progress')
})

it('shows conversion started from a pane in the same bar once the pane closes, without an offer', () => {
  const onOpenText = vi.fn()
  const props = { title: 'Own PDF', bytes: async () => new ArrayBuffer(4), onVisiblePlace: () => {}, onOpenText }
  const view = render(<PdfOriginalReaderShell {...props} />)
  expect(screen.queryByTestId('pdf-text-offer')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Appearance' }))
  fireEvent.click(screen.getByRole('button', { name: 'Convert to EPUB' }))
  view.rerender(<PdfOriginalReaderShell {...props} textBusy textProgress={{ stage: 'scanning' }} />)
  // The pane shows it while open; one progress, not two.
  expect(screen.getAllByRole('progressbar')).toHaveLength(1)
  expect(screen.queryByTestId('pdf-text-offer')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))
  expect(screen.getByTestId('pdf-text-offer').textContent).toContain('Checking the text and chapters…')
  view.rerender(<PdfOriginalReaderShell {...props} />)
  expect(screen.queryByTestId('pdf-text-offer')).toBeNull()
})

it('names a paper’s detected sections in Contents and the header, jumps to their headings and offers each its actions', async () => {
  const sections = [
    { title: 'Abstract', page: 1, frac: .2, level: 1 }, { title: '1 Introduction', page: 1, frac: .45, level: 1 },
    { title: '2 Method', page: 2, frac: .5, level: 1 }, { title: '2.1 Setup', page: 2, frac: .7, level: 2 }, { title: '3 Results', page: 3, frac: .1, level: 1 },
  ]
  const detector = vi.fn(async () => sections)
  render(<PdfOriginalReaderShell title="Own paper" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} unitRules={margin} sectionDetector={detector} />)
  // The place (page 1, 30% down) is under the Abstract's heading, above the Introduction's.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Contents', exact: true }).textContent).toBe('Abstract'), { timeout: 3000 })
  expect(detector).toHaveBeenCalledTimes(1)
  expect(screen.getAllByTestId('mock-heading-actions').map(node => node.getAttribute('aria-label'))).toEqual(['Abstract actions', '1 Introduction actions', '2 Method actions', '3 Results actions'])
  expect(screen.getByRole('button', { name: 'Quiz me for 2 Method' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Contents', exact: true }))
  const toc = screen.getByTestId('lab-toc')
  expect(toc.textContent).toContain('1 Introduction')
  expect(toc.textContent).toContain('3 Results')
  expect(toc.textContent).not.toContain('2.1 Setup')
  fireEvent.click(screen.getByRole('button', { name: /^2 Method/ }))
  expect(screen.getByTestId('requested-pdf-place').textContent).toBe('2')
  expect(Number(screen.getByTestId('requested-pdf-frac').textContent)).toBeCloseTo(.48)
  expect(screen.getByRole('button', { name: 'Contents', exact: true }).textContent).toBe('2 Method')
})

it('keeps page units when section detection finds nothing', async () => {
  const detector = vi.fn(async () => null)
  render(<PdfOriginalReaderShell title="Own notes" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} unitRules={margin} sectionDetector={detector} />)
  await waitFor(() => expect(detector).toHaveBeenCalled(), { timeout: 3000 })
  expect(screen.getByRole('button', { name: 'Contents', exact: true }).textContent).toBe('Page 1')
  expect(screen.queryAllByTestId('mock-heading-actions')).toHaveLength(0)
})

const listenServices = (audio: NonNullable<PdfOriginalReaderServices['audio']>, listen = vi.fn()): PdfOriginalReaderServices => ({ marks: [], cards: [],
  saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
  ask: vi.fn(async () => ''), saveCard: vi.fn(() => true), listen, audio })
const idleAudio = (extra: Partial<NonNullable<PdfOriginalReaderServices['audio']>> = {}) => ({ speed: 1, setSpeed: vi.fn(), playing: false, pause: vi.fn(), available: true, ...extra })

it('reads the page aloud from Play, and Play pauses while a page is heard', () => {
  const listen = vi.fn()
  const { rerender } = render(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={listenServices(idleAudio(), listen)} />)
  fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
  expect(listen).toHaveBeenCalledWith(1, 'A page with usable text.')
  const pause = vi.fn()
  rerender(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={listenServices(idleAudio({ playing: true, pause }), listen)} />)
  expect(screen.queryByRole('button', { name: 'Listen' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
  expect(pause).toHaveBeenCalledTimes(1)
  expect(listen).toHaveBeenCalledTimes(1)
})

it('takes Play away and says so once when read aloud fails for this PDF, and never shows a dead Play', () => {
  const listen = vi.fn()
  const { rerender } = render(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={listenServices(idleAudio(), listen)} />)
  fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
  rerender(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={listenServices(idleAudio({ available: false, unavailable: true }), listen)} />)
  expect(screen.queryByRole('button', { name: 'Listen' })).toBeNull()
  expect(screen.getByText('Read aloud is not available for this book right now.').closest('[role="status"]')).toBeTruthy()
  cleanup()
  // Unavailable from the start (never tapped): no Play and nothing said.
  render(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={listenServices(idleAudio({ available: false, unavailable: true }), listen)} />)
  expect(screen.queryByRole('button', { name: 'Listen' })).toBeNull()
  expect(screen.queryByText('Read aloud is not available for this book right now.')).toBeNull()
})

it('goes back to My shelf with the place kept', () => {
  const assign = vi.fn()
  vi.stubGlobal('location', { ...window.location, assign })
  const onBeforeLeave = vi.fn()
  render(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} onBeforeLeave={onBeforeLeave} services={listenServices(idleAudio())} />)
  const back = screen.getByRole('link', { name: 'Back to library' })
  expect(back.getAttribute('href')).toBe('/library?sharedReader=1#my-shelf')
  fireEvent.click(back)
  expect(onBeforeLeave).toHaveBeenCalledWith({ page: 1, frac: .3 })
  expect(assign).toHaveBeenCalledWith('/library?sharedReader=1#my-shelf')
})

it('follows the voice to its next page but never pulls a reader who scrolled away back to it; the pills take them back or move the voice', async () => {
  requestedPages.length = 0
  let heard = 2
  const listenFromScreen = vi.fn(async () => true)
  const services = (): PdfOriginalReaderServices => ({ ...listenServices(idleAudio({ playing: true })), heardPage: heard, listenFromScreen })
  const { rerender } = render(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services()} />)
  // Play started the voice on page 2 while page 1 was in view: the view goes with it.
  await waitFor(() => expect(requestedPages).toEqual([2]))
  // The reader scrolls on to page 14 while the voice reads page 2: no snap back.
  fireEvent.wheel(document.querySelector('.pdf-original__scroll')!)
  fireEvent.click(screen.getByRole('button', { name: 'Open outlined page 14' }))
  rerender(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services()} />)
  // The voice turns its page: the view stays with the reader.
  heard = 3
  rerender(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services()} />)
  expect(requestedPages).toEqual([2])
  // Off the voice for a moment: the two pills.
  await waitFor(() => expect(screen.getByTestId('lab-listen-pills')).toBeTruthy(), { timeout: 2000 })
  expect(screen.getByTestId('lab-back-to-voice').textContent).toBe('↑ Back to the voice')
  fireEvent.click(screen.getByTestId('lab-back-to-voice'))
  expect(requestedPages).toEqual([2, 3])
  expect(screen.queryByTestId('lab-listen-pills')).toBeNull()
  // Back with the voice, its next page turn moves the view again.
  heard = 4
  rerender(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services()} />)
  expect(requestedPages).toEqual([2, 3, 4])
  // Away again: Listen from here moves the voice to what is on screen and leaves the reader's place alone.
  fireEvent.wheel(document.querySelector('.pdf-original__scroll')!)
  fireEvent.click(screen.getByRole('button', { name: 'Open outlined page 14' }))
  await waitFor(() => expect(screen.getByTestId('lab-listen-from-here')).toBeTruthy(), { timeout: 2000 })
  fireEvent.click(screen.getByTestId('lab-listen-from-here'))
  expect(listenFromScreen).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ page: 14 })]))
  expect(requestedPages).toEqual([2, 3, 4])
})

it('keeps a Play pressed before the PDF is ready, and starts the voice once it is', () => {
  const listen = vi.fn()
  const shell = (services?: PdfOriginalReaderServices, serviceStatus = 'Preparing highlights and AI…') => <PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} serviceStatus={serviceStatus} onRetryServices={() => {}} />
  const { rerender } = render(shell())
  fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy()
  rerender(shell(listenServices(idleAudio(), listen), ''))
  expect(listen).toHaveBeenCalledTimes(1)
  expect(listen).toHaveBeenCalledWith(1, 'A page with usable text.')
})

it('a Play taken back before the PDF is ready starts nothing', () => {
  const listen = vi.fn()
  const shell = (services?: PdfOriginalReaderServices) => <PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} serviceStatus="" />
  const { rerender } = render(shell())
  fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
  rerender(shell(listenServices(idleAudio(), listen)))
  expect(listen).not.toHaveBeenCalled()
})

it('says why Play cannot start when the PDF\'s account copy is out of reach, and offers another try', () => {
  const retry = vi.fn()
  render(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} serviceStatus="This PDF could not connect to your account. Try again." onRetryServices={retry} />)
  fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
  expect(screen.getByText(/Reading aloud needs this PDF in your account/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(retry).toHaveBeenCalledTimes(1)
})

it('gives the pages drawn before the account answered to the services that come up later', () => {
  const setPdfPageText = vi.fn()
  const shell = (services?: PdfOriginalReaderServices) => <PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />
  const { rerender } = render(shell())
  rerender(shell({ ...listenServices(idleAudio()), setPdfPageText }))
  expect(setPdfPageText).toHaveBeenCalledWith(1, 'A page with usable text.', 3)
})

it('says in words why a Play did not start', () => {
  const shell = (audio: ReturnType<typeof idleAudio>) => <PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={listenServices(audio)} />
  const { rerender } = render(shell(idleAudio()))
  fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
  rerender(shell(idleAudio({ problem: 'There is no text to read aloud here.' })))
  expect(screen.getByText('There is no text to read aloud here.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Listen' })).toBeTruthy()
})

it('offers Listen from here on a selection while the PDF can be read aloud, starting the voice at the selected words', () => {
  const listenAt = vi.fn(async () => true)
  const { rerender } = render(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={{ ...listenServices(idleAudio()), listenAt }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Select PDF text' }))
  fireEvent.click(screen.getByRole('button', { name: 'Listen from the selection' }))
  expect(listenAt).toHaveBeenCalledWith(1, null)
  expect(screen.queryByRole('toolbar')).toBeNull()
  rerender(<PdfOriginalReaderShell title="Own PDF" owner="o" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={{ ...listenServices(idleAudio({ available: false, unavailable: true })), listenAt }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Select PDF text' }))
  expect(screen.queryByRole('button', { name: 'Listen from the selection' })).toBeNull()
})

it('removes the highlight clicked on the page, over both its pages, and puts it back with Undo', () => {
  const mark = (id: string, page: number, text = 'Marked words.', at = 5) => ({ id, page, text, rects: [[.1, .2, .3, .04]], color: 'gold', at })
  const restore = vi.fn(() => true), removeMark = vi.fn((_id: string) => restore)
  const services: PdfOriginalReaderServices = { marks: [mark('m1', 1), mark('m2', 2), mark('other', 1, 'Other words.', 9)], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark, removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false) }
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  fireEvent.click(screen.getByText('Click PDF mark'))
  fireEvent.click(screen.getByText('Remove PDF highlight'))
  expect(removeMark.mock.calls.map(call => call[0])).toEqual(['m1', 'm2'])
  expect(screen.getByText(/Highlight removed\./)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(restore).toHaveBeenCalledTimes(2)
})

it('goes on where the voice paused while its page is in view, and reads from the screen once the reader has moved on', () => {
  const resume = vi.fn(() => true), listenFromScreen = vi.fn(async () => true), listen = vi.fn()
  const services = (page: number): PdfOriginalReaderServices => ({ marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true), removeMark: vi.fn(() => null), removeCard: vi.fn(() => null),
    ask: vi.fn(async () => null), saveCard: vi.fn(() => false), listen, listenFromScreen,
    audio: { speed: 1, setSpeed: vi.fn(), playing: false, pause: vi.fn(), available: true, resume, paused: true, page } })
  // Page 2 was read; page 1 is the one at the top of the screen, page 2 is in view under it.
  const view = render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services(2)} />)
  fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
  expect(resume).toHaveBeenCalledOnce()
  expect(listen).not.toHaveBeenCalled(); expect(listenFromScreen).not.toHaveBeenCalled()
  view.rerender(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services(50)} />)
  fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
  expect(resume).toHaveBeenCalledOnce()
  expect(listenFromScreen).toHaveBeenCalledOnce(); expect(listen).not.toHaveBeenCalled()
})

it('says a notice once as the pages open (a PDF the fidelity guard kept on them), and offers its Tinct book still', () => {
  const services: PdfOriginalReaderServices = {
    marks: [], cards: [], saveHighlight: vi.fn(() => true), saveNote: vi.fn(() => true),
    removeMark: vi.fn(() => null), removeCard: vi.fn(() => null), ask: vi.fn(async () => null), saveCard: vi.fn(() => false),
  }
  const line = 'This PDF’s text didn’t convert cleanly, so it opens as Original PDF.'
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} notice={line} onOpenText={() => {}} textAvailable />)
  const shown = screen.getAllByRole('status').filter(node => node.textContent?.trim() === line)
  expect(shown).toHaveLength(1)
  expect(shown[0].className).toBe('pdf-original-reader__status')
  cleanup()
  render(<PdfOriginalReaderShell title="Own PDF" bytes={async () => new ArrayBuffer(4)} onVisiblePlace={() => {}} services={services} />)
  expect(screen.queryByText(line)).toBeNull()
})
