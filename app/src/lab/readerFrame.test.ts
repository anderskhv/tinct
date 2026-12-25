// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { backToHostedLibrary, installReaderFrame, libraryHost, pageLocation, type ReaderFrameHost } from './readerFrame'

const real = window.parent
const frame = {} as HTMLIFrameElement
function inFrame(host: Partial<ReaderFrameHost> | null) {
  const parent = { location: { assign: vi.fn() }, visualViewport: { height: 300 }, ...(host ? { __tinctReaderFrame: { frame, address: vi.fn(), title: vi.fn(), back: vi.fn(() => true), ...host } } : {}) }
  Object.defineProperty(window, 'parent', { configurable: true, value: parent })
  Object.defineProperty(window, 'frameElement', { configurable: true, value: frame })
  return parent as unknown as { location: Location; visualViewport: VisualViewport; __tinctReaderFrame: ReaderFrameHost }
}
afterEach(() => {
  Object.defineProperty(window, 'parent', { configurable: true, value: real })
  Object.defineProperty(window, 'frameElement', { configurable: true, value: null })
  delete (window.history as { replaceState?: unknown }).replaceState
  delete (window as { visualViewport?: unknown }).visualViewport
  document.querySelector('base')?.remove()
})

describe('the reader in the library\'s frame', () => {
  it('is only the library\'s own frame, never a page of its own or another preview', () => {
    expect(libraryHost()).toBeNull()
    expect(pageLocation()).toBe(window.location)
    inFrame(null)
    expect(libraryHost()).toBeNull()
    inFrame({ frame: {} as HTMLIFrameElement })
    expect(libraryHost()).toBeNull()
    const parent = inFrame({})
    expect(libraryHost()).toBe(parent.__tinctReaderFrame)
    expect(pageLocation()).toBe(parent.location)
  })
  it('goes back to the library under it, and nowhere else that way', () => {
    expect(backToHostedLibrary('/library')).toBe(false)
    const host = inFrame({}).__tinctReaderFrame
    expect(backToHostedLibrary('/library?sharedReader=1&newReader=1')).toBe(true)
    for (const url of ['/library?card=you', '/library?book=jane-eyre', '/library#my-shelf', '/sign-in']) expect(backToHostedLibrary(url)).toBe(false)
    expect(host.back).toHaveBeenCalledTimes(1)
  })
  it('gives the window its address, and its links and the keyboard\'s room are the window\'s', () => {
    const parent = inFrame({}), before = window.location.href
    installReaderFrame()
    window.history.replaceState({ a: 1 }, '', '/reader?book=x')
    expect(window.location.pathname).toBe('/reader')
    expect(parent.__tinctReaderFrame.address).toHaveBeenCalledWith('/reader?book=x', { a: 1 })
    expect(document.querySelector('base')?.target).toBe('_top')
    expect(window.visualViewport).toBe(parent.visualViewport)
    window.history.replaceState(null, '', before)
  })
})
