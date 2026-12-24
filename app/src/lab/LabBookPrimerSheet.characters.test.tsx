// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { LabBookPrimerSheet, bookCharactersText, parseBookPrimer } from './LabBookPrimerSheet'

afterEach(cleanup)
const raw = { opening: 'A feud in Verona.', structure: [{ title: 'Act 1', text: 'They meet.' }], people: [{ name: 'Juliet', role: 'a Capulet', text: 'Thirteen, and decisive.' }] }

it('the Character gallery shows the book\'s people; the Primer no longer does (Anders, 16 Dec 2026)', async () => {
  const data = parseBookPrimer(raw)!
  expect(data.people[0]).toEqual({ name: 'Juliet', role: 'a Capulet', text: 'Thirteen, and decisive.' })
  expect(bookCharactersText('Character gallery · Romeo and Juliet', data)).toContain('Juliet (a Capulet): Thirteen, and decisive.')
  const fetchImpl = async () => new Response(JSON.stringify(raw))
  ;(globalThis as unknown as { fetch: unknown }).fetch = fetchImpl
  render(<LabBookPrimerSheet bookId="zz-characters" bookTitle="Romeo and Juliet" view="characters" onClose={() => {}} />)
  expect(await screen.findByTestId('lab-book-characters')).toBeTruthy()
  expect(screen.getByText('Thirteen, and decisive.')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Character gallery' })).toBeTruthy()
  cleanup()
  render(<LabBookPrimerSheet bookId="zz-characters" bookTitle="Romeo and Juliet" onClose={() => {}} />)
  expect(await screen.findByText('A feud in Verona.')).toBeTruthy()
  expect(screen.queryByText('Juliet')).toBeNull()
})

it('a reader card receives the authored introduction and follow-up without an older sheet underneath', async () => {
  const prior = globalThis.fetch
  try {
    globalThis.fetch = async () => new Response(JSON.stringify(raw))
    render(<LabBookPrimerSheet bookId="zz-reader-intro" bookTitle="Romeo and Juliet" onClose={() => {}}
      renderCard={(body, field) => <section data-testid="reader-card">{body}{field}</section>}
      follow={shown => <button title={shown()}>Follow up</button>} />)
    expect(await screen.findByText('A feud in Verona.')).toBeTruthy()
    expect(screen.getByTestId('reader-card').textContent).toContain('They meet.')
    expect(screen.getByRole('button', { name: 'Follow up' }).title).toContain('A feud in Verona.')
    expect(screen.queryByTestId('lab-book-primer-layer')).toBeNull()
    expect(screen.queryByTestId('lab-phone-card')).toBeNull()
  } finally { globalThis.fetch = prior }
})
