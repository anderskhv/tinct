// @vitest-environment jsdom
//
// The whole book's Summary on an own book never fails silently: a failure says why above Retry
// (13 Nov 2026). Since 2 Dec 2026 it is written from one note per chapter, asked for side by side,
// and the run outlives the card: closing it never stops the Summary. The Worker is a stub; no
// provider is reached.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { LabOwnCatchUpSheet } from './LabOwnCatchUpSheet'
import { ownBookSummaryJob, resetOwnBookSummaryJobs } from './ownBookSummary'

const HEX = 'ab12cd34ef56ab12cd34ef56'
const chapters = [
  { number: 1, title: 'About the Author', paragraphs: ['David Deutsch is a physicist.'] },
  { number: 2, title: 'The Theory of Everything', paragraphs: ['Explanation is the point of science.', 'More text.'] },
]

afterEach(() => { cleanup(); vi.unstubAllGlobals(); resetOwnBookSummaryJobs() })

type Post = (body: Record<string, unknown>) => Response | Promise<Response>

function stub(post: Post) {
  const posts: Array<Record<string, unknown>> = []
  vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if ((init?.method ?? 'GET') === 'GET') return Response.json({ notes: [], overview: null })
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>
    posts.push(body)
    return post(body)
  }))
  return posts
}

const sheet = (props: { chapters?: typeof chapters } = {}) => (
  <LabOwnCatchUpSheet embedded wholeBook bookHex={HEX} bookTitle="The Fabric of Reality" chapters={props.chapters ?? chapters} chapterNumber={1} paragraphIndex={0} completed
    readToken={async () => 'token'} onClose={() => {}} onChat={() => {}} onTalk={() => {}} />
)

const answers: Post = body => body.kind === 'note'
  ? Response.json({ note: `Note on chapter ${body.chapter}.`, chapter: body.chapter, cached: false })
  : Response.json({ overview: 'Deutsch argues that explanation is the point of science.', cached: false })

it('a failed whole-book Summary says why, with Retry', async () => {
  stub(() => Response.json({ error: 'Not found' }, { status: 404 }))
  render(sheet())
  expect((await screen.findByTestId('lab-catch-up-reason')).textContent).toBe('This book is not in your account’s library, so it cannot be summarised.')
  expect(screen.getByTestId('lab-catch-up-retry')).toBeTruthy()
  expect(screen.getByText('The whole book')).toBeTruthy()
})

it('a finished whole-book Summary shows the overview, then each chapter’s note folded to a line', async () => {
  stub(answers)
  render(sheet())
  expect(await screen.findByText('Deutsch argues that explanation is the point of science.')).toBeTruthy()
  expect(screen.queryByTestId('lab-catch-up-reason')).toBeNull()
  const notes = screen.getAllByTestId('lab-catch-up-note')
  expect(notes.map(note => note.dataset.chapter)).toEqual(['1', '2'])
  expect(notes[1].dataset.expanded).toBe('false')
  fireEvent.click(screen.getByRole('button', { name: 'The Theory of Everything' }))
  expect(screen.getAllByTestId('lab-catch-up-note')[1].dataset.expanded).toBe('true')
})

it('embedded in a margin card it is the timeline only: no sheet layer, no floating window of its own', async () => {
  stub(answers)
  render(sheet())
  await screen.findByText('Deutsch argues that explanation is the point of science.')
  expect(screen.queryByTestId('lab-catch-up-layer')).toBeNull()
  expect(screen.queryByTestId('lab-catch-up')).toBeNull()
  expect(document.querySelector('[data-reader-window]')).toBeNull()
})

it('shows each chapter’s note as it is written, with how many are done, before the overview', async () => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  stub(async body => {
    if (body.chapter === 2 || body.kind === 'overview') await held
    return answers(body)
  })
  render(sheet())
  expect(await screen.findByText('Note on chapter 1.')).toBeTruthy()
  expect(screen.getByTestId('lab-catch-up-progress').textContent).toBe('1 of 2 chapters summarised')
  expect(screen.getByTestId('lab-catch-up-entry').dataset.state).toBe('loading')
  await act(async () => { release() })
  expect(await screen.findByText('Deutsch argues that explanation is the point of science.')).toBeTruthy()
})

it('clicking away does not stop it: the run goes on, and opening it again shows it finished, nothing asked for twice', async () => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const posts = stub(async body => {
    if (body.chapter === 2) await held
    return answers(body)
  })
  const first = render(sheet())
  await screen.findByText('Note on chapter 1.')
  first.unmount()
  // The card is gone; the Summary is not.
  expect(ownBookSummaryJob(HEX)?.running()).toBe(true)
  await act(async () => { release(); await ownBookSummaryJob(HEX)!.done })
  expect(ownBookSummaryJob(HEX)?.state().phase).toBe('ok')
  render(sheet())
  expect(screen.getByText('Deutsch argues that explanation is the point of science.')).toBeTruthy()
  expect(posts.map(body => body.kind === 'note' ? `note ${body.chapter}` : 'overview')).toEqual(['note 1', 'note 2', 'overview'])
})

it('reopened while it is still running, it shows where the run is, not a fresh start', async () => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const posts = stub(async body => {
    if (body.chapter === 2) await held
    return answers(body)
  })
  const first = render(sheet())
  await screen.findByText('Note on chapter 1.')
  first.unmount()
  render(sheet())
  // Straight away, from the run in progress.
  expect(screen.getByText('Note on chapter 1.')).toBeTruthy()
  await act(async () => { release() })
  expect(await screen.findByText('Deutsch argues that explanation is the point of science.')).toBeTruthy()
  expect(posts.filter(body => body.chapter === 1)).toHaveLength(1)
})

it('a chapter that cannot be summarised is named; the Summary is written from the rest, and Retry asks only for that chapter', async () => {
  let broken = true
  const posts = stub(body => body.kind === 'note' && body.chapter === 2 && broken
    ? Response.json({ error: 'Request too large' }, { status: 413 })
    : answers(body))
  render(sheet())
  expect(await screen.findByText('Deutsch argues that explanation is the point of science.')).toBeTruthy()
  expect(screen.getByTestId('lab-catch-up-missing').textContent).toBe('Left out, could not be summarised: “The Theory of Everything”.')
  const overview = posts.find(body => body.kind === 'overview')!
  expect(overview.partial).toBe(true)
  expect((overview.notes as Array<{ chapter: number }>).map(note => note.chapter)).toEqual([1])
  broken = false
  posts.length = 0
  fireEvent.click(screen.getByTestId('lab-catch-up-retry'))
  await act(async () => { await ownBookSummaryJob(HEX)!.done })
  expect(posts.map(body => body.kind === 'note' ? `note ${body.chapter}` : 'overview')).toEqual(['note 2', 'overview'])
  expect(screen.queryByTestId('lab-catch-up-missing')).toBeNull()
  expect(screen.getAllByTestId('lab-catch-up-note')).toHaveLength(2)
})
