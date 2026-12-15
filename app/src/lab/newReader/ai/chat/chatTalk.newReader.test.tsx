// @vitest-environment jsdom

import type React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nrChatRows, NrChatAnswerBody } from './NrChatPanel'
import { NR_CHAT_INTERRUPTED, nrChatFailureLine, nrChatNoticeKind, nrDictationNotice } from './notices'
import { NrChatField } from './NrChatField'
import { DICTATION_COPY } from '../../../useLabDictation'
import { MICROPHONE_MESSAGES } from '../../../../voice/microphoneRequest'
import { NrTalkRibbon, nrTalkCaption } from '../talk/NrTalkRibbon'
import { NrRibbon } from '../../audio/NrRibbon'
import type { LabCallView } from '../../../labVoiceCall'

vi.mock('../../../VoiceOrb', () => ({ VoiceOrb: () => <canvas data-testid="orb" /> }))

afterEach(cleanup)

describe('chat thread rows (N-32: one thread per book, chapter dividers)', () => {
  it('puts a divider above the first question and wherever the chapter changes', () => {
    const rows = nrChatRows([{ chapterNumber: 3 }, { chapterNumber: 3 }, { chapterNumber: 9 }, {}])
    expect(rows.map(row => row.type === 'divider' ? `d${row.chapter}` : `t${row.index}`)).toEqual(['d3', 't0', 't1', 'd9', 't2', 't3'])
  })

  it('starts a shown window with its chapter divider', () => {
    const rows = nrChatRows([{ chapterNumber: 1 }, { chapterNumber: 1 }, { chapterNumber: 1 }], 2)
    expect(rows.map(row => row.type === 'divider' ? `d${row.chapter}` : `t${row.index}`)).toEqual(['d1', 't2'])
  })

  it('draws a "> " block of an answer as the quoted passage, without the mark', () => {
    const { container } = render(<NrChatAnswerBody content={'Because of Cato.\n\n> “I quietly take to the ship.”'} />)
    expect(container.querySelector('.nr-chat-quote')?.textContent).toBe('“I quietly take to the ship.”')
    expect(container.textContent).not.toContain('>')
  })
})

describe('quiet lines (rule 12.1)', () => {
  it('keeps production’s worded failures and reads a raw server reply as an interrupted answer', () => {
    expect(nrChatFailureLine('Chat is busy. Please try again in a minute.')).toBe('Chat is busy. Please try again in a minute.')
    expect(nrChatFailureLine('server')).toBe(NR_CHAT_INTERRUPTED)
    expect(nrChatNoticeKind(NR_CHAT_INTERRUPTED)).toBe('ai-interrupted')
  })

  it('tells dictation’s lines from an answer’s', () => {
    expect(nrDictationNotice(DICTATION_COPY.noSpeech)).toEqual({ kind: 'no-speech' })
    expect(nrDictationNotice(NR_CHAT_INTERRUPTED)).toBeNull()
  })
})

describe('the chat field (rule 11.10, N-40)', () => {
  const base = { testId: 'nr-chat-input', micTestId: 'nr-chat-mic', value: '', placeholder: 'Ask a follow-up', onChange: () => {}, onSend: () => {}, composerKey: () => null }
  it('always offers microphone, talk and send', () => {
    render(<NrChatField {...base} dictation="idle" onMic={() => {}} onTalk={() => {}} />)
    expect(screen.getByTestId('nr-chat-mic')).toBeTruthy()
    expect(screen.getByTestId('nr-chat-talk')).toBeTruthy()
    expect(screen.getByTestId('nr-chat-send')).toBeTruthy()
  })
  it('speaks inside the field while dictating, and the microphone becomes stop', () => {
    const mic = vi.fn()
    render(<NrChatField {...base} dictation="listening" onMic={mic} onTalk={() => {}} />)
    expect(screen.getByTestId('nr-dictation-status').textContent).toBe('Listening — tap stop to finish')
    expect((screen.getByTestId('nr-chat-input') as HTMLTextAreaElement).placeholder).toBe('')
    fireEvent.click(screen.getByTestId('nr-chat-mic'))
    expect(mic).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('nr-chat-talk')).toBeNull()
  })
})

// Owner ruling 11 Dec 2026, option A ("Yes A"), refined: Talk is the narration ribbon in every layout (rule 12.5a). The
// old desktop panel and phone card cases are drawn as the ribbon's Talk row; their states and words are unchanged.
describe('Talk in the narration ribbon (N-38, N-39, rule 12.5a)', () => {
  const view = (patch: Partial<LabCallView> = {}): LabCallView => ({ status: 'listening', statusText: 'Listening', connected: true, motion: 'breathe', broken: false, micOff: false, showReconnect: false, ...patch })
  const handlers = { onMuteToggle: () => {}, onEnd: () => {}, onReconnect: () => {} }
  const ribbon = (talk: React.ReactNode, layout: 'spread' | 'margin' | 'phone' = 'spread', toggle: { to: 'talk' | 'narration'; onPress: () => void } | null = null) =>
    <NrRibbon layout={layout} playing={false} loading={false} narration="AI narration" chapter="Loomings" time={null} share={0}
      slider={{ min: 0, max: 1, now: 0, text: '', onSeek: () => {}, onKey: () => {} }} speed={1} trayOpen={false}
      onSpeed={() => {}} onChooseSpeed={() => {}} onCloseTray={() => {}} onPlay={() => {}} onCancel={() => {}} onBack={() => {}}
      onForward={() => {}} onSettings={() => {}} talk={talk} toggle={toggle} />

  for (const layout of ['spread', 'margin', 'phone'] as const) {
    it(`draws the call in the ribbon's frame on the ${layout}: orb, status, Mute, Speed, End`, () => {
      render(ribbon(<NrTalkRibbon {...handlers} layout={layout} view={view()} />, layout))
      const frame = screen.getByTestId('nr-ribbon')
      expect(frame.getAttribute('data-mode')).toBe('talk')
      expect(frame.className).toContain(`is-${layout}`)
      expect(frame.querySelector('.nr-talk-orb [data-testid="orb"]')).toBeTruthy()
      expect(screen.getByTestId('nr-talk-status').textContent).toBe('Listening')
      expect(screen.getByTestId('nr-talk-mute').getAttribute('aria-label')).toBe('Mute')
      expect(screen.getByTestId('nr-talk-speed').textContent).toBe('1×')
      expect(screen.getByTestId('nr-talk-end').getAttribute('aria-label')).toBe('End')
      expect(screen.queryByTestId('nr-ribbon-play')).toBeNull()
      expect(document.querySelector('.nr-panel, .nr-talk-layer')).toBeNull()
    })
  }

  it('toggles: Talk’s mark in narration’s ribbon, ▶ in Talk’s', () => {
    const toTalk = vi.fn()
    const toNarration = vi.fn()
    const { rerender } = render(ribbon(undefined, 'spread', { to: 'talk', onPress: toTalk }))
    expect(screen.getByTestId('nr-ribbon-play')).toBeTruthy()
    fireEvent.click(screen.getByTestId('nr-ribbon-toggle'))
    expect(toTalk).toHaveBeenCalledTimes(1)
    rerender(ribbon(<NrTalkRibbon {...handlers} layout="spread" view={view()} />, 'spread', { to: 'narration', onPress: toNarration }))
    expect(screen.getByTestId('nr-ribbon-toggle').getAttribute('data-to')).toBe('narration')
    fireEvent.click(screen.getByTestId('nr-ribbon-toggle'))
    expect(toNarration).toHaveBeenCalledTimes(1)
  })

  it('keeps "Connecting to AI…" and adds the AI voice line while connecting', () => {
    render(<NrTalkRibbon {...handlers} layout="spread" view={view({ status: 'connecting', statusText: 'Connecting to AI…', connected: false })} />)
    expect(screen.getByTestId('nr-talk-status').textContent).toBe('Connecting to AI…')
    expect(screen.getByTestId('nr-notice').getAttribute('data-notice')).toBe('ai-voice')
  })

  it('splits a blocked microphone into its heading and production’s instruction, with Close', () => {
    render(<NrTalkRibbon {...handlers} layout="spread" notice={MICROPHONE_MESSAGES.denied}
      view={view({ status: 'disconnected', statusText: 'Disconnected', connected: false, showReconnect: true })} />)
    expect(screen.getByTestId('nr-talk-status').textContent).toBe('Microphone access is blocked')
    expect(screen.getByTestId('nr-notice').textContent).toBe('Allow the microphone for this site in your browser settings, then tap Talk again.')
    expect(screen.getByTestId('nr-talk-close').getAttribute('aria-label')).toBe('Close')
  })

  it('offers undo after Talk moved the book', () => {
    const undo = vi.fn()
    render(<NrTalkRibbon {...handlers} layout="spread" view={view({ status: 'speaking', statusText: 'Speaking' })} moved={{ chapter: 2, onUndo: undo }} />)
    expect(screen.getByTestId('nr-notice').textContent).toBe('moved to chapter 2 · Undo')
    fireEvent.click(screen.getByText('Undo'))
    expect(undo).toHaveBeenCalledTimes(1)
  })

  it('shows one live caption line of this call only, the last words said', () => {
    const old = { id: 'old', role: 'assistant' as const, content: 'From an earlier call.', source: 'voice' as const }
    const speaking = view({ status: 'speaking', statusText: 'Speaking' })
    const { rerender } = render(<NrTalkRibbon {...handlers} layout="spread" view={speaking} turns={[old]} />)
    expect(screen.queryByTestId('nr-talk-caption')).toBeNull()
    rerender(<NrTalkRibbon {...handlers} layout="spread" view={speaking}
      turns={[old, { id: 'a', role: 'assistant', content: 'Whiteness is less a colour than the absence of colour.', source: 'voice' }]} />)
    expect(screen.getByTestId('nr-talk-caption').textContent).toBe('“Whiteness is less a colour than the absence of colour.”')
  })

  it('cuts a long caption to its last words', () => {
    const caption = nrTalkCaption('word '.repeat(60) + 'the end of it', 40)
    expect(caption.startsWith('…')).toBe(true)
    expect(caption.endsWith('the end of it')).toBe(true)
    expect(caption.length).toBeLessThanOrEqual(41)
  })
})
