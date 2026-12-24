// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PdfOriginalReaderShell } from './sharedReader/pdf/PdfOriginalReaderShell'
import { loadNewReaderCore, newReaderPanelsSettled, readerRecoveryCount } from './newReaderSeam'

vi.mock('./newReader/core', () => ({
  prepareNewReaderCore: async () => {},
  NrHeader: ({ t }: { t: { onToggle: () => void } }) => <button onClick={t.onToggle}>Menu</button>,
}))
vi.mock('./newReader/opening', () => ({}))
vi.mock('./newReader/panels', () => { throw new Error('panel download failed') })
vi.mock('./sharedReader/pdf/PdfContinuousSurface', () => ({
  PdfContinuousSurface: () => <div data-testid="original-page" />,
}))

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
})

it('a failed deferred menu waits for a request, offers retry, and keeps the original PDF mounted', async () => {
  // jsdom does not implement native dialog methods.
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false } },
  })
  await loadNewReaderCore()
  const leave = vi.fn()
  render(<PdfOriginalReaderShell newReader title="Paper" bytes={async () => new ArrayBuffer(4)}
    onBeforeLeave={leave} onVisiblePlace={vi.fn()} />)
  const page = screen.getByTestId('original-page')
  await waitFor(() => expect(newReaderPanelsSettled()).toBe(true))
  expect(readerRecoveryCount()).toBe(1)
  expect(screen.queryByTestId('nr-load-recovery')).toBeNull()
  fireEvent.click(screen.getByText('Menu'))
  expect(screen.getByText('Reload and try again')).toBeTruthy()
  expect(screen.queryByTestId('lab-super-menu')).toBeNull()
  fireEvent.click(screen.getByText('Keep reading'))
  expect(screen.queryByTestId('nr-load-recovery')).toBeNull()
  expect(screen.getByTestId('original-page')).toBe(page)
  expect(leave).not.toHaveBeenCalled()
})
