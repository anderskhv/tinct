// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nrChatRows, NrChatAnswerBody } from './NrChatPanel'
import { NR_CHAT_INTERRUPTED, nrChatFailureLine, nrChatNoticeKind, nrDictationNotice } from './notices'
import { NrChatField } from './NrChatField'
import { DICTATION_COPY } from '../../../useLabDictation'
import { MICROPHONE_MESSAGES } from '../../../../voice/microphoneRequest'
import { NrTalkPanel } from '../talk/NrTalkPanel'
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

describe('Talk (N-38, N-39)', () => {
  const view = (patch: Partial<LabCallView> = {}): LabCallView => ({ status: 'listening', statusText: 'Listening', connected: true, motion: 'breathe', broken: false, micOff: false, showReconnect: false, ...patch })
  const handlers = { onMuteToggle: () => {}, onEnd: () => {}, onReconnect: () => {}, onMinimize: () => {}, onExpand: () => {} }

  it('draws the call: status, Mute, Speed, End', () => {
    render(<NrTalkPanel {...handlers} phone={false} minimized={false} view={view()} />)
    expect(screen.getByTestId('nr-talk-status').textContent).toBe('Listening')
    expect(screen.getByTestId('nr-talk-mute').textContent).toBe('Mute')
    expect(screen.getByTestId('nr-talk-speed').textContent).toBe('1×Speed')
    expect(screen.getByTestId('nr-talk-end').textContent).toBe('End')
  })

  it('keeps "Connecting to AI…" and adds the AI voice line while connecting', () => {
    render(<NrTalkPanel {...handlers} phone={false} minimized={false} view={view({ status: 'connecting', statusText: 'Connecting to AI…', connected: false })} />)
    expect(screen.getByTestId('nr-talk-status').textContent).toBe('Connecting to AI…')
    expect(screen.getByTestId('nr-notice').getAttribute('data-notice')).toBe('ai-voice')
  })

  it('splits a blocked microphone into its heading and production’s instruction, with Close', () => {
    render(<NrTalkPanel {...handlers} phone={false} minimized={false} notice={MICROPHONE_MESSAGES.denied}
      view={view({ status: 'disconnected', statusText: 'Disconnected', connected: false, showReconnect: true })} />)
    expect(screen.getByTestId('nr-talk-status').textContent).toBe('Microphone access is blocked')
    expect(screen.getByTestId('nr-notice').textContent).toBe('Allow the microphone for this site in your browser settings, then tap Talk again.')
    expect(screen.getByTestId('nr-talk-close').textContent).toBe('Close')
  })

  it('offers undo after Talk moved the book', () => {
    const undo = vi.fn()
    render(<NrTalkPanel {...handlers} phone={false} minimized={false} view={view({ status: 'speaking', statusText: 'Speaking' })}
      moved={{ chapter: 2, onUndo: undo }} turns={[
        { id: 'u', role: 'user', content: 'Go on to the next chapter.', source: 'voice' },
        { id: 'a', role: 'assistant', content: 'On to the next chapter.', source: 'voice' },
      ]} />)
    expect(screen.getByTestId('nr-notice').textContent).toBe('moved to chapter 2 · Undo')
    expect(screen.getByTestId('nr-talk-heard').textContent).toBe('“Go on to the next chapter.”')
    fireEvent.click(screen.getByText('Undo'))
    expect(undo).toHaveBeenCalledTimes(1)
  })

  it('minimised: the tab "⁂ talk · listening" with ▾ and ×', () => {
    render(<NrTalkPanel {...handlers} phone={false} minimized view={view()} />)
    expect(screen.getByTestId('nr-talk-label').textContent).toBe('⁂ talk · listening')
    expect(screen.getByTestId('nr-talk-minimise').textContent).toBe('▾')
  })
})
