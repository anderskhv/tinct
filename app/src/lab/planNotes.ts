/**
 * The plan notes in a book (Anders, 24 Dec 2026): once after sign-up, once three days before free Premium ends, once
 * after it has ended, and when a reader on Free tries something that is part of Premium. Quiet, and never moving the
 * reader's place (PlanNoteView.tsx). Loaded only for a signed-in reader, after the page is up.
 *
 * "Once" is per reader: the notes seen are kept on this device (`tinct:plan-notes`, wiped with the rest on sign-out)
 * and in the account's existing `preferences` row as `planNotesSeen`, beside `languagesOpened`. No schema change.
 */
import { supabase } from '../services/supabase'
import { fetchAiAllowance } from './labAiAllowance'
import { fetchSubscriptionInfo, type SubscriptionInfo } from './labPremiumOffer'
import type { PlanLimitDetail, PlanNote } from './planLimit'
import { FREE_PREMIUM_ENDING_DAYS } from '../freePremiumNotice'

export const PLAN_NOTES_KEY = 'tinct:plan-notes'
export const ACCOUNT_PLAN_NOTES_FIELD = 'planNotesSeen'
type TimedNote = Exclude<PlanNote['kind'], 'limit'>
const NOTES: readonly TimedNote[] = ['welcome', 'ending', 'ended']

const DAY_MS = 86_400_000
/** The same window as the trial-ending email (src/freePremiumNotice.ts). */
export const PLAN_ENDING_DAYS = FREE_PREMIUM_ENDING_DAYS
/** An account this new has just signed up; an older one is not welcomed. */
export const PLAN_WELCOME_DAYS = 3
/** Longer ago than this, "You are now on Free" is no news. */
export const PLAN_ENDED_DAYS = 30

interface PlanNotesRecord { userId: string; seen: TimedNote[]; /** The day nothing was due, so the plan is asked for once a day. */ quietDay?: string }

const local = (): Storage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }
const names = (value: unknown): TimedNote[] => Array.isArray(value) ? NOTES.filter(note => value.includes(note)) : []

export function readPlanNotes(userId: string, storage: Storage | null = local()): PlanNotesRecord {
  try {
    const raw = JSON.parse(storage?.getItem(PLAN_NOTES_KEY) || 'null') as Partial<PlanNotesRecord> | null
    if (raw?.userId === userId) return { userId, seen: names(raw.seen), quietDay: typeof raw.quietDay === 'string' ? raw.quietDay : undefined }
  } catch { /* unreadable: as none */ }
  return { userId, seen: [] }
}

function writePlanNotes(record: PlanNotesRecord, storage: Storage | null = local()): void {
  try { storage?.setItem(PLAN_NOTES_KEY, JSON.stringify(record)) } catch { /* private mode: this page still knows */ }
}

/** Which note is due now, or null. A reader with a plan has neither date, so gets none. */
export function planNoteDue(input: { info: SubscriptionInfo; createdAt: string | null | undefined; seen: readonly TimedNote[]; now: number }): PlanNote | null {
  const { info, seen, now } = input
  if (info.lifetime === true) return null
  const until = Date.parse(info.first_month_free_until ?? '')
  if (until > now) {
    if (until - now <= PLAN_ENDING_DAYS * DAY_MS) return seen.includes('ending') ? null : { kind: 'ending', date: info.first_month_free_until! }
    const age = now - Date.parse(input.createdAt ?? '')
    return age <= PLAN_WELCOME_DAYS * DAY_MS && !seen.includes('welcome') ? { kind: 'welcome', date: info.first_month_free_until! } : null
  }
  const ended = Date.parse(info.first_month_ended_at ?? '')
  return info.premium === false && ended <= now && now - ended <= PLAN_ENDED_DAYS * DAY_MS && !seen.includes('ended') ? { kind: 'ended' } : null
}

type Client = NonNullable<typeof supabase>
async function readPreferences(userId: string, client: Client) {
  const { data, error } = await client.from('user_data').select('value,rev').eq('user_id', userId).eq('key', 'preferences').maybeSingle()
  if (error) throw new Error('account unavailable')
  const row = data as { value?: unknown; rev?: number | null } | null
  return { value: (row?.value && typeof row.value === 'object' ? row.value : {}) as Record<string, unknown>, rev: typeof row?.rev === 'number' ? row.rev : null }
}

/** The note to show in this book, or null. An account that cannot be read shows none, so no note is ever repeated. */
export async function loadPlanNote(input: { userId: string; createdAt: string | null | undefined; getToken: () => Promise<string | null | undefined>; now?: number; client?: Client | null }): Promise<PlanNote | null> {
  const now = input.now ?? Date.now()
  const client = input.client === undefined ? supabase : input.client
  const record = readPlanNotes(input.userId)
  const today = new Date(now).toISOString().slice(0, 10)
  if (record.quietDay === today || !client) return null
  try {
    const token = await input.getToken()
    const info = token ? await fetchSubscriptionInfo(token) : null
    if (!info) return null
    const due = planNoteDue({ info, createdAt: input.createdAt, seen: record.seen, now })
    if (due) {
      const seen = names((await readPreferences(input.userId, client)).value[ACCOUNT_PLAN_NOTES_FIELD])
      if (!seen.includes(due.kind as TimedNote)) return due
      writePlanNotes({ ...record, seen: NOTES.filter(note => seen.includes(note) || record.seen.includes(note)), quietDay: today })
      return null
    }
    writePlanNotes({ ...record, quietDay: today })
  } catch { /* offline or no account: another day */ }
  return null
}

/** The reader has seen `kind`: never again, on this device and the account's others. */
export async function markPlanNoteSeen(userId: string, kind: PlanNote['kind'], client: Client | null = supabase): Promise<void> {
  if (kind === 'limit') return
  const record = readPlanNotes(userId)
  writePlanNotes({ ...record, seen: NOTES.filter(note => note === kind || record.seen.includes(note)) })
  if (!client) return
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const { value, rev } = await readPreferences(userId, client)
      const had = names(value[ACCOUNT_PLAN_NOTES_FIELD])
      if (had.includes(kind)) return
      const { data, error } = await client.rpc('commit_user_data', {
        p_user_id: userId, p_key: 'preferences',
        p_value: { ...value, [ACCOUNT_PLAN_NOTES_FIELD]: [...had, kind] }, p_expected_rev: rev,
      })
      if (error) return
      const row = (Array.isArray(data) ? data[0] : data) as { applied?: boolean | null; conflict?: boolean | null } | null
      if (row && row.applied !== false && row.conflict !== true) return
    }
  } catch { /* this device knows */ }
}

/** A refusal at zero, for a reader on Free (no monthly allowance). Premium with its month used up keeps its own line. */
export async function planLimitNote(detail: PlanLimitDetail, getToken: () => Promise<string | null | undefined>): Promise<PlanNote | null> {
  const token = await getToken().catch(() => null)
  const allowance = token ? await fetchAiAllowance(token) : null
  return allowance && !allowance.hasAllowance ? { kind: 'limit', ...detail } : null
}
