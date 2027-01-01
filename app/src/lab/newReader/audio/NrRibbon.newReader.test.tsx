// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NrRibbon } from './NrRibbon'

const book3d = vi.hoisted(() => ({ on: false }))
vi.mock('../../book3dSeam', () => ({ book3dOn: () => book3d.on }))

afterEach(() => { cleanup(); book3d.on = false })

const noop = () => {}
const row = (layout: 'spread' | 'phone', loading = false) => {
  const { container } = render(<NrRibbon layout={layout} playing={!loading} loading={loading} narration="AI narration" chapter="Loomings" time="2:28 / 14:12" share={0.2}
    slider={{ min: 0, max: 100, now: 20, text: '20%', onSeek: noop, onKey: noop }} speed={1} trayOpen={false} onSpeed={noop} onChooseSpeed={noop} onCloseTray={noop}
    onPlay={noop} onCancel={noop} onBack={noop} onForward={noop} onSettings={noop} toggle={{ to: 'talk', onPress: noop }} />)
  return container.querySelector('.nr-ribbon-row')!
}
const names = (parts: Iterable<Element>) => [...parts].map(part => part.classList[0])
const PARTS = ['nr-ribbon-skip', 'nr-ribbon-play', 'nr-ribbon-skip', 'nr-ribbon-sep', 'nr-ribbon-label', 'nr-ribbon-track', 'nr-ribbon-time', 'nr-ribbon-sep', 'nr-ribbon-chipwrap', 'nr-ribbon-settings', 'nr-ribbon-toggle']

describe('the ribbon\'s row and the 3D book', () => {
  it('without it, the parts stand in the row itself, in their order', () => {
    expect(names(row('spread').children)).toEqual(PARTS)
  })

  it('without it, Cancel follows the transport while the voice is prepared', () => {
    expect(names(row('spread', true).children)).toEqual([...PARTS.slice(0, 3), 'nr-ribbon-cancel', ...PARTS.slice(3)])
  })

  it('on the phone, the settings stand between the speed and the toggle', () => {
    expect(names(row('phone').children)).toEqual(['nr-ribbon-skip', 'nr-ribbon-play', 'nr-ribbon-skip', 'nr-ribbon-mid', 'nr-ribbon-chipwrap', 'nr-ribbon-settings', 'nr-ribbon-toggle'])
  })

  it('with it, the same parts in the same order stand in three groups', () => {
    book3d.on = true
    const children = [...row('spread').children]
    expect(names(children)).toEqual(['nr-ribbon-group', 'nr-ribbon-sep', 'nr-ribbon-group', 'nr-ribbon-sep', 'nr-ribbon-group', 'nr-ribbon-toggle'])
    expect(names(children.flatMap(part => part.classList.contains('nr-ribbon-group') ? [...part.children] : [part]))).toEqual(PARTS)
  })
})
