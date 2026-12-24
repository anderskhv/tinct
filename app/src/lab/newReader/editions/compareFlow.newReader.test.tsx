// @vitest-environment jsdom
/**
 * The compare flow (the owner's ruling of 10 Dec 2026): "Read both side by side" in the rows' own type with no icon
 * (item 1) and handed to Compare's chooser (item 2); in Compare the rows read one edition and the last line is
 * "Read one edition" (item 3); Aa offers Compare whenever the book has two editions that line up (item 4).
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NrEditionPanel, nrChoosePair } from './NrEditionPanel'
import { NrComparePicker } from './NrComparePicker'
import { nrBookHasComparePair, nrComparePartners } from './comparePartners'

afterEach(cleanup)

const moby = [
  { key: 'original-en', label: 'Original (1851)', style: 'original', language: 'en', aligned: true },
  { key: 'modern-en', label: 'Modern English', style: 'modern', language: 'en', aligned: true },
]

async function panel(props: Partial<Parameters<typeof NrEditionPanel>[0]>) {
  const onChoose = vi.fn(), onSideBySide = vi.fn(), onClose = vi.fn()
  const trigger = document.createElement('button')
  trigger.dataset.testid = 'nr-header-edition'
  document.body.appendChild(trigger)
  await act(async () => {
    render(<NrEditionPanel bookId="moby-dick" editions={moby} current="modern-en" onChoose={onChoose} onSideBySide={onSideBySide} onClose={onClose} {...props} />)
  })
  return { onChoose, onSideBySide, onClose }
}

describe('the edition panel’s last line (items 1–3)', () => {
  it('reads "Read both side by side" in the rows’ type, with no icon, and hands over to the chooser', async () => {
    const { onSideBySide, onChoose } = await panel({})
    const both = screen.getByTestId('nr-edition-both')
    expect(both.textContent).toBe('Read both side by side')
    expect(both.classList.contains('nr-edition-row')).toBe(true)
    expect(both.querySelector('.nr-edition-label')).not.toBeNull()
    expect(both.querySelector('svg')).toBeNull()
    expect(screen.getAllByTestId('nr-edition-row')).toHaveLength(2)
    fireEvent.click(both)
    expect(onSideBySide).toHaveBeenCalledTimes(1)
    expect(onChoose).not.toHaveBeenCalled()
  })
  it('reads "Read two side by side" when three or more editions are offered (Anders, 16 Dec 2026)', async () => {
    const four = [...moby, { ...moby[0], key: 'third-en', label: 'Third' }, { ...moby[0], key: 'fourth-en', label: 'Fourth' }]
    await panel({ editions: four })
    expect(screen.getByTestId('nr-edition-both').textContent).toBe('Read two side by side')
  })
  const pair = (onPair = vi.fn()) => ({ left: 'modern-en', right: 'original-en', partners: (key: string) => moby.map(edition => edition.key).filter(other => other !== key), onPair })
  it('in Compare shows the two pages’ editions, each to be changed, and no row that reads one alone', async () => {
    const onPair = vi.fn()
    await panel({ pair: pair(onPair), onSideBySide: null })
    expect(screen.queryAllByTestId('nr-edition-row')).toHaveLength(0)
    expect((screen.getByTestId('nr-edition-left') as HTMLSelectElement).value).toBe('modern-en')
    expect((screen.getByTestId('nr-edition-right') as HTMLSelectElement).value).toBe('original-en')
    fireEvent.change(screen.getByTestId('nr-edition-left'), { target: { value: 'original-en' } })
    expect(onPair).toHaveBeenCalledWith('original-en', 'modern-en')
  })
  it('in Compare reads "Read one edition", which keeps the left page’s edition', async () => {
    const { onChoose } = await panel({ pair: pair(), onSideBySide: null })
    expect(screen.queryByTestId('nr-edition-both')).toBeNull()
    const one = screen.getByTestId('nr-edition-one')
    expect(one.textContent).toBe('Read one edition')
    fireEvent.click(one)
    expect(onChoose).toHaveBeenCalledWith('modern-en')
  })
  it('a new left edition keeps the right one while they line up, else takes the first that does', () => {
    const partners = (key: string) => ({ a: ['b', 'c'], b: ['a', 'c'], c: ['a', 'b'], d: ['c'] } as Record<string, string[]>)[key] ?? []
    expect(nrChoosePair({ left: 'a', right: 'b', partners }, 'left', 'c')).toEqual({ left: 'c', right: 'b' })
    expect(nrChoosePair({ left: 'a', right: 'b', partners }, 'left', 'd')).toEqual({ left: 'd', right: 'c' })
    expect(nrChoosePair({ left: 'a', right: 'b', partners }, 'right', 'c')).toEqual({ left: 'a', right: 'c' })
    expect(nrChoosePair({ left: 'a', right: 'b', partners }, 'right', 'a')).toEqual({ left: 'b', right: 'a' })
  })
})

describe('Compare’s chooser (item 2)', () => {
  it('with one partner opens with it chosen, so one press on Compare confirms', () => {
    const onCompare = vi.fn()
    render(<NrComparePicker left="Modern English" partners={[{ key: 'original-en', name: 'Original · 1851' }]} onCancel={() => {}} onCompare={onCompare} />)
    expect(screen.getByTestId('nr-compare-option').getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByTestId('nr-compare-go'))
    expect(onCompare).toHaveBeenCalledWith('original-en')
  })
  it('with no partner for the edition read says so and cannot compare', () => {
    render(<NrComparePicker left="Pope · 1726" partners={[]} someLeftOut onCancel={() => {}} onCompare={() => {}} />)
    expect(screen.getByTestId('nr-compare-note')).toBeTruthy()
    expect((screen.getByTestId('nr-compare-go') as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('Aa offers Compare whichever edition is read (item 4)', () => {
  const odyssey = [
    { key: 'original-en', label: 'Butler (Prose, 1900)', style: 'original', language: 'en', aligned: true },
    { key: 'modern-en', label: 'Modern English', style: 'modern', language: 'en', aligned: true },
    { key: 'verse-en', label: 'Pope (Verse, 1726)', style: 'verse', language: 'en', aligned: false },
  ]
  it('offers it from the original and from the modern edition alike', () => {
    expect(nrComparePartners(moby, 'original-en', null).partners.map(e => e.key)).toEqual(['modern-en'])
    expect(nrComparePartners(moby, 'modern-en', null).partners.map(e => e.key)).toEqual(['original-en'])
    expect(nrBookHasComparePair(moby)).toBe(true)
  })
  it('offers it while an edition without a partner is read, when two others line up', () => {
    expect(nrComparePartners(odyssey, 'verse-en', null).partners).toEqual([])
    expect(nrBookHasComparePair(odyssey)).toBe(true)
  })
  it('does not offer it for a book whose editions do not line up', () => {
    expect(nrBookHasComparePair([moby[0], { ...moby[1], aligned: false }])).toBe(false)
  })
})
