// @vitest-environment jsdom

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest'
import { LabApp } from './LabApp'
import { fallbackLabSource, resetLabBibleManifestCache, resetLabChapterTextCache } from './labSource'
import { DEFAULT_LAB_PREFS, writeLabPrefs } from './labPrefs'
import { LAB_TEE_CROSS, LAB_TEE_MORPH_FRAMES, LAB_TEE_REST } from './labSuperGlyph'
import { labSuperMenuRows } from './labSuperMenu'
const accountCards = vi.hoisted(() => ({ open: vi.fn(async (_options: { start?: string }) => true) }))
vi.mock('../cards/openCards', async importOriginal => ({ ...await importOriginal<typeof import('../cards/openCards')>(), openAccountCards: accountCards.open }))

// Transport geometry uses a synthetic Bible fixture; availability has its own regression.
vi.mock('../data/audioAvailability', async importOriginal => ({ ...await importOriginal<typeof import('../data/audioAvailability')>(), isAudioHeld: () => false }))

// These UI regressions intentionally use their synthetic legacy MP3 fixtures.
// Production Grok failure behavior is covered independently.
vi.mock('./labNarration', async importOriginal => ({
  ...await importOriginal<typeof import('./labNarration')>(),
  initialNarrationPilotInfo: () => ({ enabled:false, provider:'google', voices:[] }),
  fetchNarrationPilotInfo: async () => ({ enabled:false, provider:'google', voices:[] }),
}))

// Talk's session code and the account cards load on demand in the reader
// (first use). Loaded here up front so a busy machine's first transform of
// those modules is not counted against a waitFor below.
beforeAll(async () => {
  await import('../cards/openCards')
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  try { localStorage.clear() } catch { /* jsdom */ }
  resetLabBibleManifestCache()
  resetLabChapterTextCache()
})

function reducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? matches : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  }))
}

/** Enough of an audio element and a manifest for playback to actually start. */
class FakeAudio {
  src = ''
  currentTime = 0
  duration = 20
  playbackRate = 1
  paused = true
  preload = 'auto'
  listeners = new Map<string, Set<() => void>>()
  addEventListener(type: string, fn: () => void) {
    const set = this.listeners.get(type) ?? new Set<() => void>()
    set.add(fn)
    this.listeners.set(type, set)
  }
  removeEventListener(type: string, fn: () => void) { this.listeners.get(type)?.delete(fn) }
  play() { this.paused = false; return Promise.resolve() }
  pause() { this.paused = true }
  load() { /* jsdom */ }
  removeAttribute() { /* jsdom */ }
}

function stubAudio() {
  // The default Bible text (Berean Standard Bible) streams its narration and
  // has no recording; the recorded-audio transport is exercised with the KJV recording.
  writeLabPrefs({ ...DEFAULT_LAB_PREFS, audioEdition: 'kjv-en', audioFollowsPrimary: false }, 'phone')
  const audio = new FakeAudio()
  vi.stubGlobal('Audio', class { constructor() { return audio } })
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).includes('audio-manifest')) {
      return {
        ok: true,
        json: async () => ({
          version: 1,
          paragraphs: [
            { paragraph: 0, file: 'p0.mp3', duration: 20, words: [] },
            { paragraph: 1, file: 'p1.mp3', duration: 20, words: [] },
          ],
        }),
      }
    }
    return { ok: false, json: async () => ({}) }
  }))
  return audio
}

function renderPhone(search = '?chrome=v2', props: Record<string, unknown> = {}) {
  return render(<LabApp pathname="/lab/phone" search={search} source={fallbackLabSource()} authToken={null} {...props} />)
}

const root = () => screen.getByTestId('lab-root')

describe('the chrome V2 flag', () => {
  it('stamps the new shell only on a reader route carrying the flag', () => {
    const { unmount } = renderPhone('?chrome=v2')
    expect(root().getAttribute('data-chrome-version')).toBe('v2')
    expect(screen.getByTestId('lab-super')).toBeTruthy()
    unmount()

    render(<LabApp pathname="/lab/reader" source={fallbackLabSource()} authToken={null} />)
    expect(root().getAttribute('data-chrome-version')).toBe('v2')
  })

  it('uses the tested voice experience by default with the new chrome', () => {
    renderPhone('?chrome=v2')
    expect(root().getAttribute('data-voice-version')).toBe('v2')
    expect(root().getAttribute('data-chrome-version')).toBe('v2')
  })
})

describe('the V2 top bar', () => {
  it('carries a Play and the super button, and a drawn t rather than a glyph', () => {
    renderPhone()
    expect(screen.getByTestId('lab-v2-play')).toBeTruthy()
    const mark = screen.getByTestId('lab-super').querySelector('svg.lab-super-mark')!
    expect(mark.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(mark.getAttribute('stroke')).toBe('currentColor')
    expect(mark.getAttribute('stroke-width')).toBe('1.6')
    expect(mark.getAttribute('stroke-linecap')).toBe('round')
    // The morph is a ladder of pre-drawn frames; only the first is showing.
    const frames = [...mark.querySelectorAll('.lab-super-frame')] as HTMLElement[]
    expect(frames).toHaveLength(LAB_TEE_MORPH_FRAMES.length)
    expect(frames.filter(frame => frame.style.opacity === '1')).toHaveLength(1)
    expect(frames[0].style.opacity).toBe('1')
    const paths = frames[0].querySelectorAll('path')
    expect(paths).toHaveLength(2)
    expect(paths[0].getAttribute('d')).toBe(LAB_TEE_REST.stemPath)
    expect(paths[1].getAttribute('d')).toBe(LAB_TEE_REST.barPath)
    // The 11° lean, applied about y = 12.
    expect(frames[0].querySelector('g')!.getAttribute('transform')).toBe(LAB_TEE_REST.skewTransform)
    // And the far end of the ladder is the ×.
    const cross = frames[frames.length - 1].querySelectorAll('path')
    expect(cross[0].getAttribute('d')).toBe(LAB_TEE_CROSS.stemPath)
    expect(cross[1].getAttribute('d')).toBe(LAB_TEE_CROSS.barPath)
    // No container at rest.
    expect(screen.getByTestId('lab-super').classList.contains('is-open')).toBe(false)
    // 15% larger than the grid, on the same targets: 27.6px and 20.7px.
    expect(mark.getAttribute('width')).toBe('27.599999999999998')
    expect(screen.getByTestId('lab-v2-play').querySelector('svg')!.getAttribute('width')).toBe('20.7')
  })

  it('leaves the title as plain dimmed text and no buttons when the chrome hides', () => {
    renderPhone()
    const stage = screen.getByTestId('lab-reading-stage')
    fireEvent.pointerDown(stage, { clientX: 195, clientY: 400, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 195, clientY: 400, pointerId: 1 })

    expect(root().getAttribute('data-reader-controls')).toBe('hidden')
    // Absent, not dimmed.
    expect(screen.queryByTestId('lab-super')).toBeNull()
    expect(screen.queryByTestId('lab-v2-play')).toBeNull()
    expect(document.querySelectorAll('.lab-header-controls button')).toHaveLength(0)
    // The title and its chapter are still there to read.
    expect(screen.getByTestId('lab-header-work').textContent).toBeTruthy()
    expect(screen.getByTestId('lab-header-chapter')).toBeTruthy()
  })
})

describe('reveal', () => {
  it('reveals on a press in the top bar without also opening what sits under it', () => {
    renderPhone()
    const chapter = screen.getByTestId('lab-header-chapter')

    // Hide the chrome the way a centre tap does.
    const stage = screen.getByTestId('lab-reading-stage')
    fireEvent.pointerDown(stage, { clientX: 195, clientY: 400, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 195, clientY: 400, pointerId: 1 })
    expect(root().getAttribute('data-reader-controls')).toBe('hidden')
    expect(screen.queryByTestId('lab-super')).toBeNull()
    expect(screen.queryByTestId('lab-v2-play')).toBeNull()

    // A press on the chapter pill reveals — and does not open the contents.
    fireEvent.pointerDown(chapter, { pointerId: 2 })
    fireEvent.click(chapter)
    expect(root().getAttribute('data-reader-controls')).toBe('visible')
    expect(screen.queryByTestId('lab-contents-v2')).toBeNull()
    expect(screen.getByTestId('lab-super')).toBeTruthy()

    // Now that the chrome is up, the pill is a control again.
    fireEvent.click(screen.getByTestId('lab-header-chapter'))
    expect(screen.getByTestId('lab-contents-v2')).toBeTruthy()
  })

  it('still opens the picker after a press that revealed but never became a click', () => {
    renderPhone()
    const chapter = screen.getByTestId('lab-header-chapter')
    const stage = screen.getByTestId('lab-reading-stage')
    fireEvent.pointerDown(stage, { clientX: 195, clientY: 400, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 195, clientY: 400, pointerId: 1 })
    expect(root().getAttribute('data-reader-controls')).toBe('hidden')

    // A finger lands on the pill and slides off: the browser sends no click.
    fireEvent.pointerDown(chapter, { pointerId: 2 })
    fireEvent.pointerCancel(chapter, { pointerId: 2 })
    expect(root().getAttribute('data-reader-controls')).toBe('visible')
    expect(screen.queryByTestId('lab-contents-v2')).toBeNull()
    // The next tap on the pill is a tap on the pill.
    fireEvent.pointerDown(screen.getByTestId('lab-header-chapter'), { pointerId: 3 })
    fireEvent.click(screen.getByTestId('lab-header-chapter'))
    expect(screen.getByTestId('lab-contents-v2')).toBeTruthy()
  })

  it('opens the picker from the pill whenever the chrome is already up', () => {
    renderPhone()
    expect(root().getAttribute('data-reader-controls')).toBe('visible')
    fireEvent.pointerDown(screen.getByTestId('lab-header-chapter'), { pointerId: 1 })
    fireEvent.click(screen.getByTestId('lab-header-chapter'))
    expect(screen.getByTestId('lab-contents-v2')).toBeTruthy()
  })

  it('keeps the progress line live and tappable while the chrome is hidden', () => {
    renderPhone()
    const stage = screen.getByTestId('lab-reading-stage')
    fireEvent.pointerDown(stage, { clientX: 195, clientY: 400, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 195, clientY: 400, pointerId: 1 })
    expect(root().getAttribute('data-reader-controls')).toBe('hidden')

    const tracker = screen.getByTestId('lab-chapter-progress')
    const before = tracker.textContent
    fireEvent.click(tracker)
    expect(screen.getByTestId('lab-chapter-progress').textContent).not.toBe(before)
    // Cycling the tracker is all it did.
    expect(root().getAttribute('data-reader-controls')).toBe('hidden')
  })
})

describe('the super-menu', () => {
  it('opens from the t, morphs it to an ×, and closes again', async () => {
    renderPhone()
    const button = screen.getByTestId('lab-super')
    expect(button.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(button)
    expect(screen.getByTestId('lab-super-menu')).toBeTruthy()
    expect(root().getAttribute('data-super-menu')).toBe('open')
    expect(screen.getByTestId('lab-super').getAttribute('aria-expanded')).toBe('true')

    // The × is the way back out: pressing the mark again closes it.
    fireEvent.click(screen.getByTestId('lab-super'))
    await waitFor(() => expect(screen.queryByTestId('lab-super-menu')).toBeNull())
    expect(screen.getByTestId('lab-super').getAttribute('aria-expanded')).toBe('false')

    // So is the page behind it.
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-scrim'))
    await waitFor(() => expect(screen.queryByTestId('lab-super-menu')).toBeNull())
  })

  it('lists Chat · Talk, Catch me up, Notebook, Aa, Book settings, Audio settings, Library and Profile — and no Play row', () => {
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-super'))
    const labels = [...screen.getByTestId('lab-super-menu').querySelectorAll('.lab-super-row-label')]
      .map(node => node.textContent)
    // The fixture is the book's first chapter: Catch me up stays available.
    expect(labels).toEqual(['Chat', 'Talk', 'Catch me up', 'Notebook', 'Appearance', 'Book settings', 'Audio settings', 'AI settings', 'Print', 'Library', 'Profile'])
    expect(labels).not.toContain('Librarian')
    // Chat and Talk are one row, each half a button with its own icon and name.
    const pair = screen.getByTestId('lab-super-menu').querySelector('[data-row="conversation"]')!
    expect([...pair.querySelectorAll('button')].map(button => button.getAttribute('data-testid'))).toEqual(['lab-super-row-chat', 'lab-super-row-talk'])
    expect(screen.getByTestId('lab-super-row-chat').querySelector('svg[data-icon="chat"]')).toBeTruthy()
    // Aa wears a small and a large A, so the row reads "Aa" once.
    expect(screen.getByTestId('lab-super-row-text').querySelector('.lab-super-row-icon svg[data-icon="text-size"]')).toBeTruthy()
    expect(screen.getByTestId('lab-super-row-text').querySelector('.lab-super-row-label')?.textContent).toBe('Appearance')
    // Audio settings wears a speaker, not Talk's bars.
    expect(screen.getByTestId('lab-super-row-audio').querySelector('.lab-super-row-icon svg path')).toBeTruthy()
    // Talk wears the audio bar's "ılı" bars (TalkIcon), not a microphone.
    const talkGlyph = screen.getByTestId('lab-super-row-talk').querySelector('svg')!
    expect(talkGlyph.querySelectorAll('rect')).toHaveLength(3)
    expect(talkGlyph.querySelector('path')).toBeNull()
    expect(labels).not.toContain('Play')
    // No section headers and no sub-labels: a row is an icon and a word.
    expect(screen.getByTestId('lab-super-menu').querySelectorAll('h1, h2, h3, h4')).toHaveLength(0)
  })

  it('AI settings is a settings row with a chevron, and opens the AI settings dialog over the reader (11 Nov 2026)', async () => {
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-super'))
    const row = screen.getByTestId('lab-super-row-ai')
    expect(row.querySelector('svg[data-icon="ai-settings"]')).toBeTruthy()
    fireEvent.click(row)
    await waitFor(() => expect(document.querySelector('[data-testid="ai-settings-host"]')).toBeTruthy())
    expect(screen.queryByTestId('lab-super-menu')).toBeNull()
    fireEvent.keyDown(window, { key: 'Escape' })
  })

  it('has no Compare row, with or without a compare edition', () => {
    expect(labSuperMenuRows({ phone: true }).map(row => row.id))
      .toEqual(['conversation', 'catchup', 'notebook', 'text', 'editions', 'audio', 'ai', 'print', 'library', 'account'])

    renderPhone()
    fireEvent.click(screen.getByTestId('lab-super'))
    expect(screen.queryByTestId('lab-super-row-compare')).toBeNull()
  })

  it('keeps Compare off the phone even with a stored compare choice: no row, no switch', () => {
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ compareOpen: true }))
    render(<LabApp
      pathname="/lab/phone"
     
      authToken={null}
      source={{
        ...fallbackLabSource(),
        paragraphs: ['Old wording begins here and continues through the original passage.'],
        compareParagraphs: ['Modern wording starts here and continues through the comparison passage.'],
      }}
    />)
    fireEvent.click(screen.getByTestId('lab-super'))
    expect(screen.queryByTestId('lab-super-row-compare')).toBeNull()
    fireEvent.click(screen.getByTestId('lab-super-row-editions'))
    expect(screen.queryByTestId('lab-v2-show-compare')).toBeNull()
    expect(screen.queryByTestId('lab-v2-compare-edition')).toBeNull()
  })

  it('opens Aa (themes, size, Advanced), Book settings (editions) and Audio settings (voice, speed) from their rows', () => {
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-text'))
    expect(screen.queryByTestId('lab-super-menu')).toBeNull()
    const sheet = screen.getByTestId('lab-v2-sheet')
    expect(sheet.getAttribute('data-layer')).toBe('reading')
    expect(sheet.getAttribute('aria-label')).toBe('Appearance')
    expect(screen.getByTestId('lab-v2-themes')).toBeTruthy()
    expect(screen.getByTestId('lab-v2-size')).toBeTruthy()
    expect(screen.getByTestId('lab-v2-advanced')).toBeTruthy()
    expect(screen.queryByTestId('lab-v2-narration-voice')).toBeNull()
    expect(screen.queryByTestId('lab-v2-main-edition')).toBeNull()
    fireEvent.click(screen.getByTestId('lab-v2-advanced'))
    expect(screen.getByTestId('lab-v2-sheet-back').textContent).toBe('‹ Appearance')
    fireEvent.click(screen.getByTestId('lab-v2-sheet-confirm'))

    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-editions'))
    const book = screen.getByTestId('lab-v2-sheet')
    expect(book.getAttribute('data-layer')).toBe('editions')
    expect(book.getAttribute('aria-label')).toBe('Book settings')
    expect(screen.getByTestId('lab-v2-main-edition')).toBeTruthy()
    expect(screen.queryByTestId('lab-v2-compare-edition')).toBeNull()
    expect(screen.queryByTestId('lab-v2-narration-voice')).toBeNull()
    expect(screen.queryByTestId('lab-v2-themes')).toBeNull()
    fireEvent.click(screen.getByTestId('lab-v2-sheet-close'))

    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-audio'))
    const audio = screen.getByTestId('lab-v2-sheet')
    expect(audio.getAttribute('data-layer')).toBe('audio')
    expect(audio.getAttribute('aria-label')).toBe('Audio settings')
    expect(screen.getByTestId('lab-v2-audio-edition')).toBeTruthy()
    expect(screen.getByTestId('lab-v2-narration-voice')).toBeTruthy()
    expect(screen.getByTestId('lab-v2-audio-speed')).toBeTruthy()
    expect(screen.queryByTestId('lab-v2-main-edition')).toBeNull()
    expect(screen.queryByTestId('lab-v2-themes')).toBeNull()
  })

  it('the desktop Notebook uses an accessible icon and opens notes without moving the passage', () => {
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    const place = screen.getByTestId('lab-root').getAttribute('data-place')
    const notebook = screen.getByTestId('lab-header-notebook')
    expect(notebook.getAttribute('aria-label')).toBe('Notebook')
    expect(notebook.textContent).toBe('')
    expect(notebook.querySelector('svg')).toBeTruthy()
    fireEvent.click(notebook)
    expect(screen.getByTestId('contents-notebook-all')).toBeTruthy()
    expect(screen.getByTestId('lab-root').getAttribute('data-place')).toBe(place)
  })

  it('the phone’s Notebook opens the Contents’ Notebook list (cards, highlights and notes); its close goes straight back to the book', () => {
    renderPhone()
    const place = screen.getByTestId('lab-root').getAttribute('data-place')
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-notebook'))
    expect(screen.queryByTestId('lab-super-menu')).toBeNull()
    expect(screen.getByTestId('lab-toc')).toBeTruthy()
    expect(screen.getByLabelText('Notebook')).toBeTruthy()
    expect(screen.getByTestId('contents-notebook-all').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByLabelText('Close overlay'))
    expect(screen.queryByTestId('lab-toc')).toBeNull()
    expect(screen.getByTestId('lab-root').getAttribute('data-place')).toBe(place)
    // The chapter's own way into Contents still opens the tree, not the notebook.
    fireEvent.click(screen.getByTestId('lab-header-chapter'))
    expect(screen.getByTestId('lab-toc')).toBeTruthy()
    expect(screen.queryByLabelText('Notebook')).toBeNull()
  })

  it('the desktop opens the same three groups, with the same names and contents, from its t menu', () => {
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    const open = (row: string) => {
      fireEvent.click(screen.getByTestId('lab-super'))
      fireEvent.click(screen.getByTestId(`lab-super-row-${row}`))
      const sheet = screen.getByTestId('lab-v2-sheet')
      return { layer: sheet.getAttribute('data-layer'), label: sheet.getAttribute('aria-label'), themes: !!screen.queryByTestId('lab-v2-themes'), main: !!screen.queryByTestId('lab-v2-main-edition'), voice: !!screen.queryByTestId('lab-v2-narration-voice') }
    }
    expect(open('text')).toEqual({ layer: 'reading', label: 'Appearance', themes: true, main: false, voice: false })
    fireEvent.click(screen.getByTestId('lab-v2-sheet-close'))
    expect(open('editions')).toEqual({ layer: 'editions', label: 'Book settings', themes: false, main: true, voice: false })
    fireEvent.click(screen.getByTestId('lab-v2-sheet-close'))
    expect(open('audio')).toEqual({ layer: 'audio', label: 'Audio settings', themes: false, main: false, voice: true })
  })

  it('keeps Catch me up on a book\u2019s first chapter on the phone; the desktop menu is unchanged', () => {
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-super'))
    expect(screen.getByTestId('lab-super-row-catchup')).toBeTruthy()
    // No Summarize (Anders, 10 Nov 2026): the start and chapter pills hold Summary.
    expect(screen.queryByTestId('lab-super-row-summarize')).toBeNull()
    cleanup()
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    fireEvent.click(screen.getByTestId('lab-super'))
    expect([...screen.getByTestId('lab-super-menu').querySelectorAll('.lab-super-row-label')].map(node => node.textContent))
      .toEqual(['Chat', 'Talk', 'Catch me up', 'Appearance', 'Book settings', 'Audio settings', 'AI settings', 'Print', 'Profile'])
  })

  it('puts Catch me up right under Chat · Talk, with its timeline icon', () => {
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    fireEvent.click(screen.getByTestId('lab-super'))
    const rows = [...screen.getByTestId('lab-super-menu').querySelectorAll('[data-row]')].map(node => node.getAttribute('data-row'))
    expect(rows.indexOf('catchup')).toBe(rows.indexOf('conversation') + 1)
    const icon = screen.getByTestId('lab-super-row-catchup').querySelector('svg')!
    expect(icon.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(icon.getAttribute('stroke-width')).toBe('1.6')
    expect(icon.querySelectorAll('circle')).toHaveLength(3)
    expect(icon.querySelector('circle[r="2.2"]')).toBeTruthy()
    expect(screen.getByTestId('lab-super-row-catchup').textContent).toBe('Catch me up')
  })

  it('opens Catch me up as its own sheet; a failing AI shows a quiet retry and closing leaves the page where it was', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/lab-recap') || url.includes('/api/lab-catch-up')) return { ok: false, status: 502, json: async () => ({ error: 'x' }) }
      return { ok: false, status: 404, json: async () => ({}) }
    })
    vi.stubGlobal('fetch', fetchMock)
    // The phone hides Catch me up on a book's first chapter; the sheet is the same on the desktop.
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    const before = { chapter: root().getAttribute('data-chapter'), header: screen.getByTestId('lab-super').closest('.lab')?.querySelector('.lab-header')?.textContent }
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-catchup'))
    expect(screen.queryByTestId('lab-super-menu')).toBeNull()
    expect(screen.getByTestId('lab-catch-up')).toBeTruthy()
    expect(root().getAttribute('data-super-sheet')).toBe('catchup')
    // The settings sheet does not draw over it.
    expect(screen.queryByTestId('lab-v2-sheet')).toBeNull()
    expect(screen.getByTestId('lab-catch-up-here').textContent).toBe('You are here')
    // The fixture opens on the first chapter: nothing before it, and the current chapter is never recapped.
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(screen.queryAllByTestId('lab-catch-up-entry')).toHaveLength(0)
    expect(fetchMock.mock.calls.some(call => String(call[0]).includes('/api/lab-recap') || String(call[0]).includes('/api/lab-catch-up'))).toBe(false)
    fireEvent.click(screen.getByTestId('lab-catch-up-close'))
    expect(screen.queryByTestId('lab-catch-up')).toBeNull()
    expect(root().getAttribute('data-super-sheet')).toBe('closed')
    expect(root().getAttribute('data-chapter')).toBe(before.chapter)
    expect(screen.getByTestId('lab-super').closest('.lab')?.querySelector('.lab-header')?.textContent).toBe(before.header)
  })

  it('opens the account cards over the book (Profile) rather than leaving it', async () => {
    renderPhone()
    accountCards.open.mockClear()
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-account'))
    expect(screen.getByTestId('lab-root').getAttribute('data-super-sheet')).toBe('account')
    await waitFor(() => expect(accountCards.open).toHaveBeenCalledTimes(1))
    expect(accountCards.open.mock.calls[0][0]).toMatchObject({ start: 'you' })
    expect(screen.queryByTestId('lab-v2-sheet')).toBeNull()
  })
})

describe('the foot', () => {
  it('has no reading bar under V2 — only the progress line, and the transport while audio plays', async () => {
    renderPhone()
    expect(screen.queryByTestId('lab-phone-bar')).toBeNull()
    expect(screen.queryByTestId('lab-phone-chat')).toBeNull()
    expect(screen.queryByTestId('lab-phone-talk')).toBeNull()
    // The progress line is there, live, with the chrome up.
    expect(screen.getByTestId('lab-chapter-progress')).toBeTruthy()
    expect(root().getAttribute('data-transport')).toBe('closed')

    stubAudio()
    fireEvent.click(screen.getByTestId('lab-v2-play'))
    await waitFor(() => expect(root().getAttribute('data-transport')).toBe('open'))
    expect(screen.getByTestId('lab-phone-bar')).toBeTruthy()
    expect(screen.getByTestId('lab-chapter-progress')).toBeTruthy()
  })

})

describe('Escape on the phone', () => {
  it('closes the Chat sheet, leaves the menu shut, and discards the draft', () => {
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-chat'))
    expect(root().className).toContain('has-phone-ask')

    fireEvent.change(screen.getByTestId('lab-ask-input'), { target: { value: 'half a thought' } })
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(root().className).not.toContain('has-phone-ask')
    // The menu the Chat was chosen from does not come back in its place.
    expect(root().getAttribute('data-super-menu')).toBe('closed')
    expect(screen.queryByTestId('lab-super-menu')).toBeNull()

    // Leaving Chat discards an unsent line.
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-chat'))
    expect((screen.getByTestId('lab-ask-input') as HTMLTextAreaElement).value).toBe('')
  })
})

describe('the desktop', () => {
  it('gets the same two controls, and the same menu and sheet behind them', () => {
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    expect(root().getAttribute('data-chrome-version')).toBe('v2')
    expect(screen.getByTestId('lab-v2-play')).toBeTruthy()
    expect(screen.getByTestId('lab-super')).toBeTruthy()
    // Desktop chrome does not hide, so the two controls are never gated on a
    // reveal the desktop reader has no way to ask for.
    expect(screen.queryByTestId('lab-gear')).toBeNull()
    // And no rail: Play is in the top bar, the rest is in the menu.
    expect(screen.queryByTestId('lab-desktop-action-rail')).toBeNull()

    fireEvent.click(screen.getByTestId('lab-super'))
    expect(screen.getByTestId('lab-super-menu')).toBeTruthy()
    fireEvent.click(screen.getByTestId('lab-super-row-text'))
    expect(screen.getByTestId('lab-v2-sheet').getAttribute('data-layer')).toBe('reading')
  })

  it('goes back to the library from an icon-only arrow; the menu has no Library row', () => {
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    const back = screen.getByTestId('lab-library-back')
    expect(back.getAttribute('aria-label')).toBe('Back to library')
    expect(back.textContent).toBe('')
    fireEvent.click(screen.getByTestId('lab-super'))
    expect(screen.queryByTestId('lab-super-row-library')).toBeNull()
  })

  it('keeps Library in the phone menu and draws no arrow there', () => {
    renderPhone()
    expect(screen.queryByTestId('lab-library-back')).toBeNull()
  })

  it('closes the Chat panel on Escape, like the menu and the sheet', () => {
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-chat'))
    expect(root().getAttribute('data-desktop-panel')).toBe('chat')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(root().getAttribute('data-desktop-panel')).toBe('none')
  })
})

describe('the transport', () => {
  it('opens from the top Play, which then shows a pause', async () => {
    stubAudio()
    renderPhone()
    expect(root().getAttribute('data-transport')).toBe('closed')
    expect(screen.getByTestId('lab-v2-play').getAttribute('aria-label')).toBe('Play')

    fireEvent.click(screen.getByTestId('lab-v2-play'))
    await waitFor(() => expect(root().getAttribute('data-transport')).toBe('open'))
    expect(screen.getByTestId('lab-v2-play').getAttribute('aria-label')).toBe('Pause')
    // Today's bottom bar, not a second panel.
    expect(screen.getByTestId('lab-phone-bar')).toBeTruthy()
  })

  it('keeps Pause through the gap between two recordings once the voice has sounded', async () => {
    const audio = stubAudio()
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-v2-play'))
    await waitFor(() => expect(screen.getByTestId('lab-v2-play').getAttribute('aria-label')).toBe('Pause'))
    const emit = (type: string) => act(() => { for (const fn of [...audio.listeners.get(type) ?? []]) fn() })
    emit('playing')
    // The first recording ends; the next one is started but has not sounded yet.
    let starts = 0
    audio.play = () => { starts++; audio.paused = false; return new Promise<void>(() => {}) }
    audio.currentTime = 20; audio.paused = true
    emit('ended')
    await waitFor(() => expect(starts).toBeGreaterThan(0))
    const play = screen.getByTestId('lab-v2-play')
    expect(play.getAttribute('aria-label')).toBe('Pause')
    expect(play.getAttribute('aria-busy')).toBeNull()
  })

  it('reads speed · back · pause · forward · Talk', async () => {
    stubAudio()
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-v2-play'))
    await waitFor(() => expect(root().getAttribute('data-transport')).toBe('open'))
    const order = [...screen.getByTestId('lab-phone-bar').querySelectorAll('.lab-audio-control')]
      .map(node => node.getAttribute('data-testid'))
    expect(order).toEqual([
      'lab-hearing-speed',
      'lab-hearing-back',
      'lab-listen',
      'lab-hearing-forward',
      'lab-phone-talk',
    ])
  })

  it('puts a paused transport away on the next page turn, and keeps a playing one', async () => {
    stubAudio()
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-v2-play'))
    await waitFor(() => expect(root().getAttribute('data-transport')).toBe('open'))
    // Playing: a page turn leaves the transport where it is.
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(root().getAttribute('data-transport')).toBe('open')
    // Paused: it stays for the moment, then goes with the next page turn.
    fireEvent.click(screen.getByTestId('lab-listen'))
    await waitFor(() => expect(screen.getByTestId('lab-v2-play').getAttribute('aria-label')).toBe('Play'))
    expect(root().getAttribute('data-transport')).toBe('open')
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    await waitFor(() => expect(root().getAttribute('data-transport')).toBe('closed'))
  })

  it('lets the chrome hide over playing audio while the transport stays', async () => {
    stubAudio()
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-v2-play'))
    await waitFor(() => expect(root().getAttribute('data-transport')).toBe('open'))

    const stage = screen.getByTestId('lab-reading-stage')
    fireEvent.pointerDown(stage, { clientX: 195, clientY: 400, pointerId: 1 })
    fireEvent.pointerUp(stage, { clientX: 195, clientY: 400, pointerId: 1 })

    // The top buttons go with the chrome; the transport does not.
    expect(root().getAttribute('data-reader-controls')).toBe('hidden')
    expect(screen.queryByTestId('lab-super')).toBeNull()
    expect(root().getAttribute('data-transport')).toBe('open')
    expect(screen.getByTestId('lab-phone-bar')).toBeTruthy()
  })
})

describe('the first view', () => {
  it('spins once per reader load, 400 ms after the page lays out, and again on the next load', async () => {
    reducedMotion(false)
    const { unmount } = renderPhone()
    await waitFor(() => expect(root().getAttribute('data-reader-ready')).toBe('true'))
    expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(false)

    await waitFor(
      () => expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(true),
      { timeout: 2000 },
    )
    await waitFor(
      () => expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(false),
      { timeout: 2000 },
    )
    // Nothing on this mount arms it a second time.
    await new Promise(done => setTimeout(done, 700))
    expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(false)
    unmount()

    // Next load: it is a per-load introduction, not a once-ever flag, so it
    // spins again.
    renderPhone()
    await waitFor(() => expect(root().getAttribute('data-reader-ready')).toBe('true'))
    await waitFor(
      () => expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(true),
      { timeout: 2000 },
    )
  })

  it('does not re-arm when the account resolves after the spin on the same load', async () => {
    reducedMotion(false)
    const view = renderPhone()
    await waitFor(() => expect(root().getAttribute('data-reader-ready')).toBe('true'))
    await waitFor(
      () => expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(true),
      { timeout: 2000 },
    )
    await waitFor(
      () => expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(false),
      { timeout: 2000 },
    )
    // Auth resolving late used to flip the one-shot identity from device to
    // account and replay the spin. The latch is per mount now.
    view.rerender(<LabApp pathname="/lab/phone" source={fallbackLabSource()} authToken="late-token" />)
    await new Promise(done => setTimeout(done, 700))
    expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(false)
  })

  it('fades instead of spinning under reduced motion', async () => {
    reducedMotion(true)
    renderPhone()
    await waitFor(
      () => expect(screen.getByTestId('lab-super').classList.contains('is-arriving')).toBe(true),
      { timeout: 2000 },
    )
    expect(screen.getByTestId('lab-super').classList.contains('is-spinning')).toBe(false)
    // Reduced motion cross-fades the ladder's ends instead of stepping it.
    expect(screen.getByTestId('lab-super').classList.contains('is-reduced')).toBe(true)
    const frames = [...screen.getByTestId('lab-super').querySelectorAll('.lab-super-frame')] as HTMLElement[]
    expect(frames[0].style.opacity).toBe('1')
    expect(frames[frames.length - 1].style.opacity).toBe('0')
  })

  it('never renders the teal full stop: the mark promises nothing it does not have', () => {
    renderPhone()
    const button = screen.getByTestId('lab-super')
    expect(button.querySelector('.lab-super-stop')).toBeNull()
    expect(button.hasAttribute('data-hint')).toBe(false)
    expect(button.classList.contains('has-hint')).toBe(false)
    fireEvent.click(button)
    expect(screen.getByTestId('lab-super').querySelector('.lab-super-stop')).toBeNull()
  })
})

describe('the V2 surface', () => {
  const css = readFileSync(resolve(__dirname, 'lab.css'), 'utf8')

  it('gives iOS a solid top-edge header without taking it out of reader flow', () => {
    const header = css.match(/\.lab\[data-chrome-version="v2"\]:is\(\.is-phone, \.has-phone-chrome\) \.lab-header\s*\{([^}]+)\}/)?.[1]
    expect(header).toBeDefined()
    expect(header).toMatch(/position:\s*sticky/)
    expect(header).toMatch(/top:\s*0/)
    expect(header).toMatch(/background:\s*var\(--lab-paper\)/)
    expect(header).not.toMatch(/(?:height|padding|filter):/)
  })

  it('blurs in the panel and only dims the page', () => {
    expect(css).toContain('--lab-v2-panel-blur: 16px')
    expect(css).toContain('--lab-v2-panel-fill: 0.86')
    expect(css).toContain('--lab-v2-panel-fill-top: 0.92')
    expect(css).toContain('--lab-v2-panel-fill: 0.88')
    expect(css).toContain('--lab-v2-panel-fill-top: 0.94')
    expect(css).toContain('--lab-v2-page-dim: rgba(28, 24, 18, 0.08)')
    expect(css).toContain('--lab-v2-page-dim: rgba(0, 0, 0, 0.14)')
    // The blur belongs to the panel; nothing filters the page itself.
    expect(css).not.toMatch(/lab-page-wrap[^{]*\{[^}]*backdrop-filter/)
  })

  it('keeps every chrome rule scoped to the chrome attribute', () => {
    const v2 = css.slice(css.indexOf('Reader chrome V2'))
    const selectors = v2
      .split('\n')
      .filter(line => line.trim().startsWith('.lab') && !line.includes('--'))
    expect(selectors.length).toBeGreaterThan(20)
    for (const selector of selectors) {
      expect(selector).toContain('[data-chrome-version="v2"]')
    }
  })

  it('gives the menu its 40px gutter, 18px icons, 16px labels and 44px rows', () => {
    expect(css).toMatch(/lab-super-row-icon\s*\{[^}]*flex: 0 0 40px/)
    expect(css).toMatch(/lab-super-row-label\s*\{[^}]*font-size: 16px/)
    expect(css).toMatch(/lab-super-row\s*\{[^}]*min-height: 44px/)
    renderPhone()
    fireEvent.click(screen.getByTestId('lab-super'))
    for (const icon of screen.getByTestId('lab-super-menu').querySelectorAll('.lab-super-row-icon svg')) {
      expect(icon.getAttribute('width')).toBe('18')
    }
  })
})

describe('the Margins preference on the desktop leaves', () => {
  const css = readFileSync(resolve(__dirname, 'lab.css'), 'utf8')

  function openAdvanced() {
    fireEvent.click(screen.getByTestId('lab-super'))
    fireEvent.click(screen.getByTestId('lab-super-row-text'))
    fireEvent.click(screen.getByTestId('lab-v2-advanced'))
  }

  it('carries the margins choice to the desktop leaves as a scale, not only as a rem figure', () => {
    render(<LabApp pathname="/lab/desktop" source={fallbackLabSource()} authToken={null} />)
    openAdvanced()
    // The rem figure the phone reads, and the scale the desktop leaves read.
    for (const [rem, scale] of [['1.085rem', '0.7'], ['2.2475rem', '1.45'], ['1.55rem', '1']] as const) {
      fireEvent.change(screen.getByTestId('lab-v2-margins'), { target: { value: scale } })
      expect(root().style.getPropertyValue('--lab-reader-margin')).toBe(rem)
      expect(root().style.getPropertyValue('--lab-reader-margin-scale')).toBe(scale)
    }
  })

  it('makes the desktop side padding — painted and measured — depend on that scale', () => {
    // Before this, --desktop-pad-x was a fixed clamp, so Margins moved nothing
    // on the desktop. The painted passage and the hidden measure box take
    // their inset from the same variable, so pagination follows the paint.
    expect(css).toMatch(/--desktop-pad-x: calc\(clamp\(28px, 3vw, 64px\) \* var\(--lab-reader-margin-scale, 1\)\)/)
    expect(css).toMatch(/--desktop-pad-x: calc\(24px \* var\(--lab-reader-margin-scale, 1\)\)/)
    expect(css).toMatch(/lab-page-wrap > \.lab-passage \{\s*padding: var\(--desktop-pad-top\) var\(--desktop-pad-x\)/)
    expect(css).toMatch(/lab-desktop-measure \{\s*\n?\s*position: absolute; inset: var\(--desktop-pad-top\) var\(--desktop-pad-x\)/)
  })
})

it('opens desktop menu Chat in the existing focused companion and discards its draft', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })))
  render(<LabApp pathname="/reader" search="?sharedReader=1&view=margin" source={fallbackLabSource()} authToken={null} sharedReader />)
  fireEvent.click(screen.getByTestId('lab-super'))
  fireEvent.click(screen.getByTestId('lab-super-row-chat'))
  const field = await screen.findByTestId('lab-ask-input')
  expect(field.closest('.lab-ask')).toBeTruthy()
  expect(document.activeElement).toBe(field)
  expect(screen.getByTestId('lab-root').getAttribute('data-desktop-panel')).toBe('chat')
  fireEvent.change(field, { target: { value: 'An unsent current-position question.' } })
  fireEvent.keyDown(field, { key: 'Escape' })
  fireEvent.click(screen.getByTestId('lab-super')); fireEvent.click(screen.getByTestId('lab-super-row-chat'))
  expect((screen.getByTestId('lab-ask-input') as HTMLTextAreaElement).value).toBe('')
})


it('uses the compact Explain card surface for mobile Chat and discards its draft when closed', () => {
  renderPhone('?chrome=v2', { marginPhone: true, sharedReader: true })
  fireEvent.click(screen.getByTestId('lab-super'))
  fireEvent.click(screen.getByTestId('lab-super-row-chat'))
  const card = document.querySelector('.lab-pcard[data-kind="chat"]')!
  expect(card).toBeTruthy()
  expect(card.className).not.toContain('is-tall')
  expect(card.querySelector('.lab-pcard-label')?.textContent).toBe('Chat')
  expect(screen.getByTestId('lab-ask-input').getAttribute('placeholder')).toMatch(/^Ask about /)
  fireEvent.change(screen.getByTestId('lab-ask-input'), { target: { value: 'My unfinished question' } })
  fireEvent.click(screen.getByRole('button', { name: 'Close chat' }))
  expect(document.querySelector('.lab-pcard[data-kind="chat"]')).toBeNull()
  fireEvent.click(screen.getByTestId('lab-super'))
  fireEvent.click(screen.getByTestId('lab-super-row-chat'))
  expect((screen.getByTestId('lab-ask-input') as HTMLTextAreaElement).value).toBe('')
})
