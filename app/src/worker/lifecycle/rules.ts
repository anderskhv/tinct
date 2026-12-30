/**
 * The lifecycle email rules (docs/lifecycle-emails/README.md, "The emails" and
 * "Global rules"), as pure functions over one reader's facts and send log, so
 * every trigger and suppression rule is testable without a database.
 */

import { PREMIUM_EXTENDED_UNTIL, PREMIUM_EXTENSION_FROM, TRIAL_RESET_AT, trialEndsAt as premiumTrialEndsAt } from '../lib/aiAllowance'
import { FREE_PREMIUM_ENDING_DAYS } from '../../freePremiumNotice'

export const HOUR = 3600 * 1000
export const DAY = 24 * HOUR

/** "Quiet readers only": nothing but welcome and the trial notices within 48 h of reading. */
export const QUIET_READER_MS = 48 * HOUR
/** "At most one lifecycle email every 3 days per reader." */
export const FREQUENCY_MS = 3 * DAY
/** keep-reading: "3 days without reading a started book", "at most weekly". */
export const KEEP_READING_IDLE_MS = 3 * DAY
export const KEEP_READING_GAP_MS = 7 * DAY
/** "Stop after 2 ignored." */
export const KEEP_READING_MAX_IGNORED = 2
/** The ended notice: day 30 from real sign-up. */
export const TRIAL_DAYS = 30
/**
 * The ending notice goes 3 days before free Premium really ends (Anders, 30 Dec
 * 2026: first warnings on 2 January for 5 January; it was 4 days), the same
 * window as the in-app note (src/freePremiumNotice.ts). Held by the 3-day rule
 * or quiet hours it waits, but never into the last 12 hours.
 */
export const FREE_PREMIUM_ENDING_MS = FREE_PREMIUM_ENDING_DAYS * DAY
export const FREE_PREMIUM_ENDING_LAST_MS = 12 * HOUR
/** A notice blocked by the 3-day rule waits, but not past this day. */
export const TRIAL_ENDED_LAST_DAY = 36
/** "None between 21:00 and 08:00 in the reader's time zone." */
export const QUIET_HOURS = { from: 21, to: 8 }
export const DEFAULT_TIME_ZONE = 'Europe/Copenhagen'
/**
 * The send log only remembers 24 months: email_log rows are deleted 24 months
 * after sent_at (routes/retention.ts, privacy notice). A log row is the only
 * proof an email went out, so the rules never plan an email whose earlier
 * send could be older than this horizon. 700 days sits a month inside 24
 * months, which also absorbs a device clock running ahead of the server.
 */
export const LOG_HORIZON_MS = 700 * DAY

export type OptInTemplate = 'keep-reading' | 'keep-reading-with-question' | 'next-book' | 'next-book-classic-lead'
export type ServiceTemplate = 'welcome' | 'welcome-google' | 'trial-ending' | 'trial-ended' | 'announce'
export type LifecycleTemplate = OptInTemplate | ServiceTemplate

export const OPT_IN_TEMPLATES: ReadonlySet<string> = new Set<OptInTemplate>(['keep-reading', 'keep-reading-with-question', 'next-book', 'next-book-classic-lead'])

export interface LogRow {
  template: string
  book_id: string | null
  dedupe_key: string
  sent_at: string
  meta?: Record<string, unknown> | null
}

export interface ReaderPlace {
  bookId: string
  updatedAt: number
  sequentialChapter: number
  paragraphIndex: number
}

export interface ReaderFacts {
  userId: string
  email: string
  /** Real sign-up (profiles.created_at): the trial clock. */
  createdAt: number
  timeZone: string
  /** Ticked the consent box (or switched reading emails on later) and has not unsubscribed since. */
  optedIn: boolean
  /** Ship 2's confirmed email: true / false, or null when the column does not exist yet. */
  confirmed: boolean | null
  /** A subscription in force or already bought, whose billing may be scheduled (engine.ts profileSubscribed). */
  subscribed: boolean
  /** Premium for life by grant (lib/aiAllowance.ts hasLifetimeGrant): no trial, so no trial notice. */
  lifetime?: boolean
  /** Latest reading anywhere (the position record), or null. */
  lastReadAt: number | null
  /** Started books, newest first, without hidden and finished ones. */
  places: ReaderPlace[]
  /** Books whose last chapter is finished, newest place first. */
  finished: ReaderPlace[]
  /** Every book with a place, a finished chapter or a recent chapter. */
  opened: ReadonlySet<string>
  log: LogRow[]
}

const sentAt = (row: LogRow) => Date.parse(row.sent_at)

export function localHour(now: number, timeZone: string): number {
  const format = (zone: string) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: zone }).format(new Date(now)))
  try { return format(timeZone) } catch { return format(DEFAULT_TIME_ZONE) }
}

export function inQuietHours(now: number, timeZone: string): boolean {
  const hour = localHour(now, timeZone)
  return hour >= QUIET_HOURS.from || hour < QUIET_HOURS.to
}

export function readRecently(facts: Pick<ReaderFacts, 'lastReadAt'>, now: number): boolean {
  return facts.lastReadAt !== null && now - facts.lastReadAt < QUIET_READER_MS
}

/** The reader's "Stay on Free" choice (routes/stayFree.ts): a row in the send log that is not an email. */
export const STAY_FREE_KEY = 'stay-free:-'
const NOT_EMAILS: ReadonlySet<string> = new Set([STAY_FREE_KEY])

/** An announcement's row (`announce:<campaign>`). */
export function isAnnouncementRow(row: Pick<LogRow, 'dedupe_key'>): boolean {
  return row.dedupe_key.startsWith('announce:')
}

/**
 * "At most one lifecycle email every 3 days": the rows that are emails sent
 * within FREQUENCY_MS. `exceptAnnouncements`: an announcement does not hold
 * back the trial-ending notice (Anders, 30 Dec 2026: the new-design email
 * goes out days before the first warnings).
 */
export function sentWithinFrequency(log: LogRow[], now: number, options: { exceptAnnouncements?: boolean } = {}): boolean {
  return log.some(row => !NOT_EMAILS.has(row.dedupe_key) && !(options.exceptAnnouncements && isAnnouncementRow(row)) && now - sentAt(row) < FREQUENCY_MS)
}

export function alreadySent(log: LogRow[], dedupeKey: string): boolean {
  return log.some(row => row.dedupe_key === dedupeKey)
}

/**
 * True when no row of this reader's log can have expired yet: the account is
 * younger than the horizon, and every row is newer than the account. Only then
 * does a missing once-per-book key prove the email was never sent.
 */
export function logComplete(facts: Pick<ReaderFacts, 'createdAt'>, now: number): boolean {
  return Number.isFinite(facts.createdAt) && now - facts.createdAt < LOG_HORIZON_MS
}

/** Opt-in emails need the consent box and a confirmed email (ship 2). Missing column = not confirmed. */
export function mayReceiveOptIn(facts: Pick<ReaderFacts, 'optedIn' | 'confirmed'>): boolean {
  return facts.optedIn && facts.confirmed === true
}

/** When free Premium really ends: the entitlement's own rule (lib/aiAllowance.ts), with the trial reset and the extension. */
export function freePremiumEndsAt(facts: Pick<ReaderFacts, 'createdAt'>, now: number): number | null {
  if (!Number.isFinite(facts.createdAt)) return null
  const profile = { created_at: new Date(facts.createdAt).toISOString(), subscription_status: null, subscription_period_end: null }
  return premiumTrialEndsAt(profile, new Date(now))?.getTime() ?? null
}

export type TrialPlan = { template: 'trial-ending' | 'trial-ended'; dedupeKey: string }

/**
 * From the trial reset (lib/aiAllowance.ts TRIAL_RESET_AT, 15 Oct 2026),
 * accounts created before it get no ended notice: their trial no longer runs from sign-up,
 * so the sign-up schedule would be wrong, and counting from the reset would
 * send every one of them the same notice on the same day.
 */
export function trialResetAccount(facts: Pick<ReaderFacts, 'createdAt'>, now: number): boolean {
  const reset = TRIAL_RESET_AT.getTime()
  return now >= reset && !(facts.createdAt >= reset)
}

/**
 * The Premium extension (lib/aiAllowance.ts PREMIUM_EXTENDED_UNTIL, 9 Nov 2026):
 * an account whose 30-day trial ends before 5 Jan 2027 10:00 UTC keeps Premium until then,
 * so the sign-up schedule of the ended notice would be wrong and it gets none,
 * as the reset's accounts. The ending notice reaches both groups: it counts back
 * from the real end (Anders, 24 Dec 2026).
 */
export function extendedTrialAccount(facts: Pick<ReaderFacts, 'createdAt'>, now: number): boolean {
  return now >= PREMIUM_EXTENSION_FROM.getTime() && facts.createdAt + TRIAL_DAYS * DAY < PREMIUM_EXTENDED_UNTIL.getTime()
}

export function planTrialNotice(facts: ReaderFacts, now: number): TrialPlan | null {
  if (facts.subscribed || facts.lifetime) return null
  // Chose "Stay on Free": no further trial notice.
  if (alreadySent(facts.log, STAY_FREE_KEY)) return null
  const ends = freePremiumEndsAt(facts, now)
  if (ends !== null && now >= ends - FREE_PREMIUM_ENDING_MS && now < ends - FREE_PREMIUM_ENDING_LAST_MS) {
    return alreadySent(facts.log, 'trial-ending:-') ? null : { template: 'trial-ending', dedupeKey: 'trial-ending:-' }
  }
  if (trialResetAccount(facts, now)) return null
  if (extendedTrialAccount(facts, now)) return null
  const day = (now - facts.createdAt) / DAY
  if (day >= TRIAL_DAYS && day < TRIAL_ENDED_LAST_DAY + 1) {
    return alreadySent(facts.log, 'trial-ended:-') ? null : { template: 'trial-ended', dedupeKey: 'trial-ended:-' }
  }
  return null
}

const keepReadingRows = (log: LogRow[], bookId?: string) =>
  log.filter(row => (row.template === 'keep-reading' || row.template === 'keep-reading-with-question') && (bookId === undefined || row.book_id === bookId))

/** keep-reading emails for this book the reader has not answered by reading it since. */
export function ignoredKeepReading(log: LogRow[], place: ReaderPlace): number {
  return keepReadingRows(log, place.bookId).filter(row => sentAt(row) >= place.updatedAt).length
}

export function nextBookKey(bookId: string): string {
  return `next-book:${bookId}`
}

export type ReadingPlan =
  | { kind: 'next-book'; opening: 'finished' | 'stalled'; source: ReaderPlace; dedupeKey: string }
  | { kind: 'keep-reading'; place: ReaderPlace; dedupeKey: string }

/**
 * The opt-in emails due for this reader now, in priority order; the sweep
 * sends the first one it can fill (consent, quiet hours,
 * frequency and quiet-reader rules are applied by `planLifecycle`).
 *
 * 1. Finished a book → one next-book for it (finished opening).
 * 2. The last-read started book, 3 days untouched → keep-reading, at most
 *    weekly; after 2 ignored → one stalled next-book for that book; then nothing.
 *
 * Each email is logged per template family and book; keep-reading's key also
 * carries the reading episode (the place's time) and its count, which is how
 * "never the same template/book pair twice" and "stop after 2 ignored" agree.
 *
 * The log keeps 24 months (LOG_HORIZON_MS), so nothing is planned that an
 * expired row could have blocked: next-book's key is once per book, ever, so
 * it needs a complete log (an account younger than the horizon); keep-reading
 * and the stalled next-book are only about a place touched within the horizon,
 * since every email about that place was sent after it.
 */
export function readingCandidates(facts: ReaderFacts, now: number): ReadingPlan[] {
  const candidates: ReadingPlan[] = []
  const complete = logComplete(facts, now)
  if (complete) {
    for (const source of facts.finished) {
      const key = nextBookKey(source.bookId)
      if (!alreadySent(facts.log, key)) candidates.push({ kind: 'next-book', opening: 'finished', source, dedupeKey: key })
    }
  }
  const place = facts.places[0]
  if (!place || now - place.updatedAt < KEEP_READING_IDLE_MS) return candidates
  if (now - place.updatedAt >= LOG_HORIZON_MS) return candidates
  const stalledKey = nextBookKey(place.bookId)
  if (alreadySent(facts.log, stalledKey)) return candidates
  const ignored = ignoredKeepReading(facts.log, place)
  if (ignored >= KEEP_READING_MAX_IGNORED) {
    if (complete) candidates.push({ kind: 'next-book', opening: 'stalled', source: place, dedupeKey: stalledKey })
    return candidates
  }
  const latest = Math.max(-Infinity, ...keepReadingRows(facts.log).map(sentAt))
  if (now - latest >= KEEP_READING_GAP_MS) candidates.push({ kind: 'keep-reading', place, dedupeKey: `keep-reading:${place.bookId}:${place.updatedAt}:${ignored + 1}` })
  return candidates
}

export type LifecyclePlan =
  | { kind: 'trial'; plan: TrialPlan }
  | { kind: 'reading'; candidates: ReadingPlan[] }

export type Suppressed = 'quiet-hours' | 'frequency' | 'none-due' | 'no-consent' | 'read-recently'

/** One sweep's decision for one reader: at most one email. */
export function planLifecycle(facts: ReaderFacts, now: number, switches: { trialNotices: boolean }): LifecyclePlan | { kind: 'skip'; reason: Suppressed } {
  if (inQuietHours(now, facts.timeZone)) return { kind: 'skip', reason: 'quiet-hours' }
  // The trial-ending notice is held by earlier emails, but not by an announcement.
  if (switches.trialNotices) {
    const trial = planTrialNotice(facts, now)
    if (trial && !sentWithinFrequency(facts.log, now, { exceptAnnouncements: trial.template === 'trial-ending' })) return { kind: 'trial', plan: trial }
  }
  if (sentWithinFrequency(facts.log, now)) return { kind: 'skip', reason: 'frequency' }
  if (!mayReceiveOptIn(facts)) return { kind: 'skip', reason: 'no-consent' }
  if (readRecently(facts, now)) return { kind: 'skip', reason: 'read-recently' }
  const candidates = readingCandidates(facts, now)
  return candidates.length ? { kind: 'reading', candidates } : { kind: 'skip', reason: 'none-due' }
}
