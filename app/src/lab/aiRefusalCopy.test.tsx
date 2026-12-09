// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DefinitionFallback } from '../components/reader/DefinitionFallback'
import { PhoneStreamAnswer } from './marginPhone/LabPhoneCards'
import { aiRefusalOfError, aiRefusalOfResponse, labChatErrorFrom, labChatErrorType, LabChatError } from './labCompanion'
import { LAB_COPY } from './labCopy'
import { fetchChapterNotes } from './labChapterNotes'

/**
 * Every AI surface tells the three refusals apart (Anders, 9 Dec 2026): a guest's spent free AI asks them to sign
 * in, a provider pause is "AI is resting", and a signed-in reader at zero gets the allowance line.
 */
const json = (status: number, body: unknown) => ({ ok: false, status, json: async () => body })
const resting = (cause?: string) => ({ type: 'error', error: { type: 'ai_resting', message: 'x', ...(cause ? { cause } : {}) } })

afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear() })

describe('the refusal behind a failed AI response', () => {
  it('guest_ceiling is the guest refusal; provider and unavailable causes are resting; 402 allowance_used is the allowance', async () => {
    expect(await aiRefusalOfResponse(json(503, resting('guest_ceiling')))).toBe('guest')
    for (const cause of ['provider_budget', 'provider_rate_limit', 'ceiling_unavailable', undefined]) {
      expect(await aiRefusalOfResponse(json(503, resting(cause)))).toBe('resting')
    }
    expect(await aiRefusalOfResponse(json(402, { error: 'allowance_used' }))).toBe('allowance')
    expect(await aiRefusalOfResponse(json(502, { error: 'x' }))).toBeNull()
  })

  it('the error a surface catches keeps the cause, and reads as the right copy', async () => {
    const guest = await labChatErrorFrom(json(503, resting('guest_ceiling')))
    expect(guest).toBeInstanceOf(LabChatError)
    expect(guest.message).toBe(LAB_COPY.guestAiUsedUp)
    expect(aiRefusalOfError(guest)).toBe('guest')
    const pause = await labChatErrorFrom(json(503, resting('provider_rate_limit')))
    expect(pause.message).toBe(LAB_COPY.aiResting)
    expect(aiRefusalOfError(pause)).toBe('resting')
    expect(aiRefusalOfError(await labChatErrorFrom(json(402, { error: 'allowance_used' })))).toBe('allowance')
    expect(aiRefusalOfError(new LabChatError('timeout'))).toBeNull()
    // The type alone is unchanged for callers that only ask whether AI rests.
    expect(await labChatErrorType(json(503, resting('guest_ceiling')))).toBe('ai_resting')
  })

  it('chapter notes report a guest refusal apart from a resting one', async () => {
    const fetchImpl = vi.fn(async () => json(503, resting('guest_ceiling')))
    expect(await fetchChapterNotes({ bookId: 'b', editionKey: 'e', chapterNumber: 1, kind: 'end' }, { fetchImpl })).toEqual({ ok: false, status: 503, guest: true })
    fetchImpl.mockImplementation(async () => json(503, resting('provider_budget')))
    expect(await fetchChapterNotes({ bookId: 'b', editionKey: 'e', chapterNumber: 2, kind: 'end' }, { fetchImpl })).toEqual({ ok: false, status: 503, resting: true })
  })

  it('chapter notes name a signed-in reader to the Worker, so their card never draws on the guest ceiling', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init: RequestInit) => json(502, {}))
    await fetchChapterNotes({ bookId: 'b', editionKey: 'e', chapterNumber: 3, kind: 'end' }, { fetchImpl, readToken: async () => 'tok' })
    expect((fetchImpl.mock.calls[0][1].headers as Record<string, string>).Authorization).toBe('Bearer tok')
  })
})

describe('Define', () => {
  const define = (error: unknown) => render(<DefinitionFallback word="sepulchre" request={vi.fn().mockRejectedValue(error)} />)
  it('a guest\'s spent day asks them to sign in, with the link', async () => {
    define(new LabChatError('ai_resting', 'guest_ceiling'))
    const line = await screen.findByTestId('popup-define-refusal')
    expect(line.textContent).toBe('Free AI for guests is used up for today. Sign in to keep going.')
    expect(line.querySelector('a')?.getAttribute('href')).toMatch(/^\/sign-in\?returnTo=/)
  })
  it('a provider pause is "AI is resting"; a signed-in reader at zero gets the allowance line', async () => {
    define(new LabChatError('ai_resting', 'provider_rate_limit'))
    expect((await screen.findByTestId('popup-define-refusal')).textContent).toBe(LAB_COPY.aiResting)
    cleanup()
    define(new LabChatError('allowance_used'))
    expect((await screen.findByTestId('popup-define-refusal')).textContent).toBe(LAB_COPY.balanceEmpty)
  })
})

describe('the phone margin\'s cards (Explain, Simplify, quiz)', () => {
  it('a guest\'s spent day asks them to sign in; a provider pause rests; the allowance keeps its own line with Retry', async () => {
    render(<PhoneStreamAnswer request={vi.fn().mockRejectedValue(new LabChatError('ai_resting', 'guest_ceiling'))} />)
    const line = await screen.findByTestId('lab-phone-card-guest')
    expect(line.textContent).toBe('Free AI for guests is used up for today. Sign in to keep going.')
    expect(screen.queryByText(LAB_COPY.aiResting)).toBeNull()
    cleanup()
    render(<PhoneStreamAnswer request={vi.fn().mockRejectedValue(new LabChatError('ai_resting', 'provider_budget'))} />)
    expect(await screen.findByText(LAB_COPY.aiResting)).toBeTruthy()
    expect(screen.queryByTestId('lab-phone-card-guest')).toBeNull()
    cleanup()
    render(<PhoneStreamAnswer request={vi.fn().mockRejectedValue(new LabChatError('allowance_used'))} />)
    expect(await screen.findByText(/Not enough AI credits for this request\. Top up to continue\./)).toBeTruthy()
  })
})
