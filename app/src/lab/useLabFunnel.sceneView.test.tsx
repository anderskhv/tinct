// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const tracked: Array<[string, unknown]> = []
vi.mock('../utils/funnel', () => ({
  funnel: () => ({ start: () => {}, stop: () => {} }),
  setFunnelDeviceId: () => {},
  setFunnelToken: () => {},
  trackFunnel: (name: string, props?: unknown) => { tracked.push([name, props]) },
}))
vi.mock('./labPositionStore', () => ({ readLabDeviceId: () => 'device-1' }))
vi.mock('./labAuth', () => ({ readSupabaseAccessToken: async () => null }))
const { useLabFunnel } = await import('./useLabFunnel')

// Google Ads brief (10 Dec 2026): one scene_view per scene or chapter the reader shows, so a landing's second scene
// counts whether it was opened on a static page or in the reader.
describe('scene_view', () => {
  it('once per scene shown, none before the text is on screen or without a chapter', () => {
    tracked.length = 0
    const { rerender } = renderHook((props: { chapter?: number; ready: boolean }) => useLabFunnel({ bookId: 'hamlet', signedIn: false, authToken: null, ...props }), { initialProps: { chapter: 5, ready: false } as { chapter?: number; ready: boolean } })
    rerender({ chapter: 5, ready: true })
    rerender({ chapter: 6, ready: true })
    rerender({ chapter: 5, ready: true })
    rerender({ chapter: undefined, ready: true })
    expect(tracked.filter(([name]) => name === 'scene_view')).toEqual([['scene_view', { book_id: 'hamlet', chapter: 5 }], ['scene_view', { book_id: 'hamlet', chapter: 6 }]])
  })
})
