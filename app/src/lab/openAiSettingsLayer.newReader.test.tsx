// @vitest-environment jsdom

import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { aiSettingsLayerOpen, openAiSettingsLayer } from './openAiSettingsLayer'
// The reader's seam provides the new reader's modules to the layer, as it does on the reader page (nrAiSettingsModules.ts).
import './newReaderSeam'

// One-shot D5 (16 Dec 2026): every path that opens AI settings (Profile's row on a page with no AI settings of its own, an
// own PDF's t menu, the Profile fallback) goes through this layer. Under the new reader it is the card of rule 7.5b with a
// way out, never today's full-screen dialog.
async function until(check: () => boolean) {
  for (let i = 0; i < 600 && !check(); i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 25)) })
}
const panel = () => document.querySelector('[data-testid="ai-settings-host"] [data-testid="nr-panel"][data-panel="ai-settings"]')

beforeEach(() => { localStorage.clear(); document.documentElement.setAttribute('data-new-reader', '1') })
afterEach(() => { document.documentElement.removeAttribute('data-new-reader'); document.body.innerHTML = '' })

describe('AI settings layer under the new reader', () => {
  it('opens the bottom card on the phone, not the full-screen dialog, and Escape closes it', async () => {
    let closed = 0
    act(() => openAiSettingsLayer({ phone: true, book: { id: 'moby-dick', title: 'Moby-Dick' }, onClosed: () => { closed++ } }))
    await until(() => !!panel())
    expect(panel()?.classList.contains('is-sheet')).toBe(true)
    expect(document.querySelector('[data-testid="nr-sheet-grab"], .nr-sheet-grab')).not.toBeNull()
    expect(document.querySelector('[data-testid="ai-settings-dialog"], .lab-ai-settings')).toBeNull()
    expect(document.querySelector('[data-testid="nr-scrim"]')).not.toBeNull()
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    await until(() => !aiSettingsLayerOpen())
    expect(aiSettingsLayerOpen()).toBe(false)
    expect(closed).toBe(1)
  })

  it('closes by a tap on its scrim and by its head ×', async () => {
    act(() => openAiSettingsLayer({ phone: true }))
    await until(() => !!panel())
    act(() => { (document.querySelector('[data-testid="nr-scrim"]') as HTMLElement).click() })
    await until(() => !aiSettingsLayerOpen())
    expect(aiSettingsLayerOpen()).toBe(false)
    act(() => openAiSettingsLayer({ phone: true }))
    await until(() => !!panel())
    act(() => { (document.querySelector('[data-testid="nr-panel-close"]') as HTMLElement).click() })
    await until(() => !aiSettingsLayerOpen())
    expect(aiSettingsLayerOpen()).toBe(false)
  })
})

describe('AI settings layer off the reader page (Profile over the library)', () => {
  // Anders, 19 Dec 2026: from the test link, which starts in the library, Profile > AI settings drew today's dialog.
  // With the new reader switched on for the device (openCards passes newReader), the card is drawn and its host carries
  // the switch, so the new reader's scoped styles reach it; the page's root is left alone.
  it('draws the card in a host marked for the new reader when the root is not', async () => {
    document.documentElement.removeAttribute('data-new-reader')
    act(() => openAiSettingsLayer({ phone: true, newReader: true, dark: true }))
    await until(() => !!panel())
    const host = document.querySelector('[data-testid="ai-settings-host"]')!
    expect(host.getAttribute('data-new-reader')).toBe('1')
    expect(host.getAttribute('data-theme')).toBe('dark')
    expect(document.documentElement.hasAttribute('data-new-reader')).toBe(false)
    expect(panel()?.querySelector('.nr-panel-inner')?.classList.contains('nr-s')).toBe(true)
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    await until(() => !aiSettingsLayerOpen())
  })

  it('keeps today\'s dialog with the switch off', async () => {
    document.documentElement.removeAttribute('data-new-reader')
    act(() => openAiSettingsLayer({ phone: true }))
    await until(() => !!document.querySelector('[data-testid="ai-settings-host"]')?.firstElementChild)
    expect(panel()).toBeNull()
    expect(document.querySelector('[data-testid="ai-settings-host"]')?.hasAttribute('data-new-reader')).toBe(false)
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  })
})

describe('AI settings layer and the bundle', () => {
  // The layer is reached from other bundle entries (the library's account cards). An import() of the new reader here
  // split the reader's shared modules into chunks whose CSS the reader page linked first, and the old reader's
  // selection bar lost its side borders (one-shot release, 16 Dec 2026). The seam provides the modules instead.
  it('has no import() of the new reader of its own', async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const source = readFileSync(resolve(__dirname, 'openAiSettingsLayer.tsx'), 'utf8')
    // `typeof import(...)` is a type only and adds nothing to the bundle.
    expect(source).not.toMatch(/(?<!typeof )import\(\s*['"][^'"]*newReader/)
  })
})
