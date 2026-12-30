// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PlanNoteView, { PLAN_NOTE_SEEN_MS } from './PlanNoteView'
import { loadPlanNote, markPlanNoteSeen, planLimitNote, planNoteDue, readPlanNotes } from './planNotes'
import './planLimit'
import type { PlanNote } from './planLimit'
import { FREE_PREMIUM_ENDING_MS } from '../worker/lifecycle/rules'
import { PREMIUM_EXTENDED_UNTIL } from '../worker/lib/aiAllowance'

const DAY = 86_400_000
const END = '2027-01-05T10:00:00.000Z' // PREMIUM_EXTENDED_UNTIL (Anders, 30 Dec 2026)
const end = Date.parse(END)
const info = { premium: true, lifetime: false, first_month_free_until: END, first_month_ended_at: null }

function account(value: Record<string, unknown> = {}) {
  const state = { value, rev: 3, commits: 0 }
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: { value: state.value, rev: state.rev }, error: null }) }
  const client = { from: () => query, rpc: async (_name: string, args: { p_value: Record<string, unknown> }) => { state.value = args.p_value; state.commits += 1; return { data: { applied: true }, error: null } } }
  return { state, client: client as unknown as NonNullable<Parameters<typeof markPlanNoteSeen>[2]> }
}
const answer = (body: object) => vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)))

beforeEach(() => localStorage.clear())
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('which plan note is due (Anders, 24 Dec 2026)', () => {
  it('welcome just after sign-up only, ending from three days before, ended for thirty days after', () => {
    const due = (now: number, extra = {}, seen: Parameters<typeof planNoteDue>[0]['seen'] = [], createdAt = '2026-12-01T00:00:00Z') => planNoteDue({ info: { ...info, ...extra }, createdAt, seen, now })?.kind ?? null
    expect(due(end - 11 * DAY, {}, [], new Date(end - 11 * DAY - 60_000).toISOString())).toBe('welcome')
    expect(due(end - 11 * DAY)).toBeNull()
    expect(due(end - 3 * DAY - 1)).toBeNull()
    expect(due(end - 3 * DAY)).toBe('ending')
    expect(due(end - DAY, {}, ['ending'])).toBeNull()
    const over = { premium: false, first_month_free_until: null, first_month_ended_at: END }
    expect(due(end + 1, over)).toBe('ended')
    expect(due(end + 1, over, ['ended'])).toBeNull()
    expect(due(end + 31 * DAY, over)).toBeNull()
  })

  it('ending from 2 January 10:00 UTC for free Premium ending on 5 January, the same moment as the email', () => {
    expect(END).toBe(PREMIUM_EXTENDED_UNTIL.toISOString())
    const at = (iso: string) => planNoteDue({ info, createdAt: '2026-10-01T00:00:00Z', seen: [], now: Date.parse(iso) })
    expect(at('2026-12-31T08:00:00Z')).toBeNull()
    expect(at('2027-01-01T10:00:00Z')).toBeNull()
    expect(at('2027-01-02T09:59:59Z')).toBeNull()
    expect(at('2027-01-02T10:00:00Z')).toEqual({ kind: 'ending', date: END })
    expect(at('2027-01-05T09:59:59Z')).toEqual({ kind: 'ending', date: END })
    expect(end - Date.parse('2027-01-02T10:00:00Z')).toBe(FREE_PREMIUM_ENDING_MS)
  })

  it('none for a plan, or for Premium for life', () => {
    const paid = { ...info, first_month_free_until: null }
    expect(planNoteDue({ info: paid, createdAt: END, seen: [], now: end - DAY })).toBeNull()
    expect(planNoteDue({ info: { ...info, lifetime: true }, createdAt: END, seen: [], now: end - DAY })).toBeNull()
  })
})

describe('once per reader', () => {
  const load = (client: ReturnType<typeof account>['client'], now = end - DAY) => loadPlanNote({ userId: 'u1', createdAt: null, getToken: async () => 'tok', now, client })

  it('seen on one device is seen on the next, and other preferences are kept', async () => {
    answer(info)
    const { state, client } = account({ languagesOpened: ['da'] })
    expect(await load(client)).toEqual({ kind: 'ending', date: END })
    await markPlanNoteSeen('u1', 'ending', client)
    expect(state.value).toEqual({ languagesOpened: ['da'], planNotesSeen: ['ending'] })
    expect(await load(client)).toBeNull()
    localStorage.clear()
    expect(await load(client)).toBeNull()
    expect(readPlanNotes('u1').seen).toEqual(['ending'])
  })

  it('asks about the plan once a day when nothing is due, and says nothing when the account cannot be read', async () => {
    answer(info)
    const { client } = account()
    expect(await load(client, end - 20 * DAY)).toBeNull()
    expect(await load(client, end - 20 * DAY)).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
    const broken = { from: () => { throw new Error('offline') } } as unknown as typeof client
    expect(await load(broken)).toBeNull()
  })
})

describe('a refusal', () => {
  const allowance = (hasAllowance: boolean) => ({ enabled: true, usedFraction: 1, state: 'used_up', resetsAt: null, hasAllowance, topUps: [] })
  it('is the plan note on Free only; Premium with its month used up keeps its own line', async () => {
    answer(allowance(false))
    expect(await planLimitNote({ feature: 'ask', question: 'Why?' }, async () => 'tok')).toEqual({ kind: 'limit', feature: 'ask', question: 'Why?' })
    answer(allowance(true))
    expect(await planLimitNote({ feature: 'ask' }, async () => 'tok')).toBeNull()
  })
})

describe('the note', () => {
  const view = (note: PlanNote, place: 'margin' | 'sheet' = 'sheet') => {
    const calls = { onSeen: vi.fn(), onClose: vi.fn(), onPlans: vi.fn() }
    render(<PlanNoteView note={note} place={place} {...calls} />)
    return calls
  }
  const buttons = () => screen.getAllByRole('button').map(button => [button.textContent, button.classList.contains('is-primary')])

  it('ending: both choices, Free first and nothing to do; seen after two seconds', () => {
    vi.useFakeTimers()
    const calls = view({ kind: 'ending', date: END })
    expect(screen.getByRole('heading').textContent).toBe('Free Premium ends on 5 January')
    expect(screen.getByText('Books and your notes stay free. Audiobooks, Ask, Talk and your own books are $5 a month.')).toBeTruthy()
    expect(buttons()).toEqual([['Stay on Free', false], ['Keep Premium', true]])
    act(() => { vi.advanceTimersByTime(PLAN_NOTE_SEEN_MS - 1) })
    expect(calls.onSeen).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(1) })
    expect(calls.onSeen).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByText('Stay on Free'))
    expect(calls.onClose).toHaveBeenCalledTimes(1)
    expect(calls.onPlans).not.toHaveBeenCalled()
  })

  it('ended: reading on is the main button', () => {
    view({ kind: 'ended' })
    expect(buttons()).toEqual([['See Premium', false], ['Keep reading', true]])
  })

  it('a refused question is shown, and Get Premium opens the plans', () => {
    const calls = view({ kind: 'limit', feature: 'ask', question: 'Why does Ishmael go to sea?' }, 'margin')
    expect(screen.getByText('Why does Ishmael go to sea?')).toBeTruthy()
    expect(screen.getByRole('heading').textContent).toBe('Asking is part of Premium')
    fireEvent.click(screen.getByText('Get Premium'))
    expect(calls.onPlans).toHaveBeenCalledTimes(1)
    expect(calls.onClose).toHaveBeenCalledTimes(1)
  })

  it('a press on it is not a press outside an open card', () => {
    const outside = vi.fn()
    window.addEventListener('pointerdown', outside, true)
    view({ kind: 'limit', feature: 'ask' })
    fireEvent.pointerDown(screen.getByText('Not now'))
    expect(outside).not.toHaveBeenCalled()
    fireEvent.pointerDown(document.body)
    expect(outside).toHaveBeenCalledTimes(1)
    window.removeEventListener('pointerdown', outside, true)
  })

  it('Play on Free names audiobooks', () => {
    view({ kind: 'limit', feature: 'listen' })
    expect(screen.getByRole('heading').textContent).toBe('Audiobooks are part of Premium')
  })
})
