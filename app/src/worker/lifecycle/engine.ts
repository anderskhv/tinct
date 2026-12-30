/**
 * The lifecycle email sweep (docs/lifecycle-emails/README.md): builds each
 * reader's facts, applies the rules (./rules.ts), fills the approved template
 * (./render.ts), reserves the send in the log (unique per reader + key, so a
 * template/book pair is never sent twice) and sends through Brevo.
 *
 * Every dependency is injected (./runtime.ts wires Supabase, the Durable
 * Objects, static assets and Brevo), so the tests drive it without a network.
 * Nothing here runs unless LIFECYCLE_EMAILS is on, and nothing reaches an
 * address that fails isLifecycleTestRecipient.
 */
import { isBookFinished } from '../../preReader/bookFinished'
import { hasLifetimeGrant } from '../lib/aiAllowance'
import { finishedChaptersFor, libraryBookIdForPlace, libraryResumePlace, type LabPositionState } from '../../lab/labPosition'
import { isOwnTestAccount, LIFECYCLE_TEST_GATE } from '../routes/emails'
import { EMAIL_ART_BOOK_IDS } from './emailArt.generated'
import { chooseNextBook, type Acclaim, type CatalogueBook } from './nextBook'
import { renderEmail, TemplateFillError, type EmailVars, type RenderedEmail } from './render'
import { confirmUrl, EMAIL_ORIGIN, stayFreeUrl, unsubscribeHeaders, unsubscribeUrl } from './links'
import {
  DAY,
  DEFAULT_TIME_ZONE,
  OPT_IN_TEMPLATES,
  planLifecycle,
  freePremiumEndsAt,
  type LogRow,
  type ReaderFacts,
  type ReaderPlace,
  type ReadingPlan,
} from './rules'
import type { EmailTemplateName } from './templates.generated'

export const SENDER_ADDRESS = 'Tinct, Copenhagen, Denmark'
export const SENDER_NAME = 'Anders at Tinct'
export const CHECKOUT_URL = `${EMAIL_ORIGIN}/sign-in?mode=account`
export const LIBRARY_ART = { art_url: `${EMAIL_ORIGIN}/email-art/library.jpg`, art_alt: 'The Tinct library: shelves of old books by a tall window' }
/** Welcome waits a few minutes after sign-up so the reader's place has synced. */
export const WELCOME_DELAY_MS = 5 * 60 * 1000
export const WELCOME_WINDOW_MS = 48 * 3600 * 1000

export interface CatalogueEntry extends CatalogueBook {
  readingStructure?: { chapters?: Array<{ number: number }> } | null
}

export interface Profile {
  id: string
  email: string | null
  created_at: string
  [column: string]: unknown
}

export interface AuthUserInfo {
  provider: string | null
  firstName: string | null
}

export interface PreparedRecap {
  summary: string
  chapterNumber: number
  paragraphIndex: number
}

export interface OutgoingEmail extends RenderedEmail {
  to: string
  senderName: string
  replyTo?: string
  headers?: Record<string, string>
}

export interface LifecycleDeps {
  now(): number
  linkSecret: string | null
  replyTo: string | null
  trialNotices: boolean
  /**
   * routes/emails.ts LIFECYCLE_TEST_GATE (default). While it is on only the test
   * addresses are read, and they may get any email; once it is off, Tinct's own
   * test accounts get no trial notice (profileIsTest, as the announcement).
   */
  testGate?: boolean
  /** The owner's (the single site admin's) user id: no real trial notice once the gate is off; they get the owner test. */
  ownerId?: string | null
  isRecipientAllowed(email: string): boolean
  /** The per-template allowlist (routes/emails.ts lifecycleTemplateAllowed), checked at the last moment like the test gate. */
  templateAllowed(template: string, email: string): boolean
  catalogue(): Promise<ReadonlyMap<string, CatalogueEntry>>
  hook(bookId: string): Promise<string | null>
  acclaim(bookId: string): Promise<Acclaim[] | null>
  position(userId: string): Promise<LabPositionState | null>
  preparedRecap(userId: string, bookId: string): Promise<PreparedRecap | null>
  authUser(userId: string): Promise<AuthUserInfo | null>
  /** reading_time rows since a day (ship 1); null when the ledger is missing. */
  readingTime(userId: string, sinceDay: string): Promise<Array<{ book_id: string; read_seconds: number; listen_seconds: number }> | null>
  /** The reader's send log, or null when email_log is missing (then nothing is sent). */
  log(userId: string): Promise<LogRow[] | null>
  /**
   * The users who already have this dedupe key (an announcement's
   * `announce:<campaign>`), read once per run; null when it cannot be read.
   * Optional: without it each reader's own log is read.
   */
  sentKey?(dedupeKey: string): Promise<ReadonlySet<string> | null>
  /** Inserts the log row; false when the key exists already (or the insert failed). */
  reserve(userId: string, row: { template: string; book_id: string | null; dedupe_key: string; meta: Record<string, unknown> }): Promise<boolean>
  release(userId: string, dedupeKey: string): Promise<void>
  send(email: OutgoingEmail): Promise<boolean>
}

export interface SweepResult {
  considered: number
  sent: Array<{ userId: string; template: string; bookId: string | null }>
  skipped: Record<string, number>
}

function count(result: SweepResult, reason: string): void {
  result.skipped[reason] = (result.skipped[reason] ?? 0) + 1
}

// ---------------------------------------------------------------- facts ----

/** Opt-in: the consent box (or the settings switch) given after any unsubscribe. */
export function profileOptedIn(profile: Profile): boolean {
  if (profile.email_opt_in !== true) return false
  const optOut = typeof profile.email_opt_out_at === 'string' ? Date.parse(profile.email_opt_out_at) : NaN
  if (Number.isNaN(optOut)) return true
  const optIn = typeof profile.email_opt_in_at === 'string' ? Date.parse(profile.email_opt_in_at) : NaN
  return !Number.isNaN(optIn) && optIn > optOut
}

/** Ship 2's `email_confirmed_at`: null when the column does not exist yet. */
export function profileConfirmed(profile: Profile): boolean | null {
  if (!('email_confirmed_at' in profile)) return null
  return typeof profile.email_confirmed_at === 'string' && profile.email_confirmed_at.length > 0
}

/**
 * Has bought Premium, so no notice about free Premium ending is true for them:
 * any Stripe status but an ended one (a scheduled first charge and a failed
 * payment included), or a cancelled plan that still runs. 'canceled' with a
 * past end is also what the October 2026 first-month grant left behind.
 */
export function profileSubscribed(profile: Profile, now: number = Date.now()): boolean {
  const status = profile.subscription_status
  if (typeof status !== 'string' || !status || status === 'incomplete_expired') return false
  if (status !== 'canceled') return true
  return typeof profile.subscription_period_end === 'string' && Date.parse(profile.subscription_period_end) > now
}

export function profileTimeZone(profile: Profile): string {
  const zone = typeof profile.time_zone === 'string' ? profile.time_zone : typeof profile.timezone === 'string' ? profile.timezone : ''
  if (!zone) return DEFAULT_TIME_ZONE
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); return zone } catch { return DEFAULT_TIME_ZONE }
}

export function readerFacts(profile: Profile, position: LabPositionState | null, catalogue: ReadonlyMap<string, CatalogueEntry>, log: LogRow[], now: number = Date.now()): ReaderFacts {
  const places: ReaderPlace[] = []
  const finished: ReaderPlace[] = []
  const opened = new Set<string>()
  let lastReadAt: number | null = null
  if (position) {
    // Places are keyed by library book, except the Bible's, which are kept per
    // biblical book (genesis, psalms): those count as the catalogue's `bible`,
    // at the place the reader's Bible link resumes (libraryResumePlace).
    const registeredId = (bookId: string) => catalogue.has(bookId) ? bookId : null
    const touched = new Map<string, number>()
    for (const [key, place] of Object.entries(position.books ?? {})) {
      lastReadAt = Math.max(lastReadAt ?? 0, place.updatedAt)
      const bookId = libraryBookIdForPlace(key, registeredId)
      opened.add(key)
      if (!bookId) continue
      opened.add(bookId)
      touched.set(bookId, Math.max(touched.get(bookId) ?? 0, place.updatedAt))
    }
    for (const [bookId, updatedAt] of touched) {
      const place = libraryResumePlace(position, bookId, registeredId)
      if (!place) continue
      const entry: ReaderPlace = { bookId, updatedAt, sequentialChapter: place.sequentialChapter, paragraphIndex: place.paragraphIndex }
      // The shared finished rule (preReader/bookFinished.ts), as the library shows it.
      const chapters = (catalogue.get(bookId)?.readingStructure?.chapters ?? []).map(chapter => Number(chapter.number))
      if (isBookFinished({ chapterNumbers: chapters, finishedChapters: finishedChaptersFor(position, bookId) })) finished.push(entry)
      else if (!((position.hidden?.[bookId] ?? 0) >= updatedAt) && catalogue.has(bookId)) places.push(entry)
    }
    for (const bookId of Object.keys(position.finished ?? {})) opened.add(bookId)
    for (const bookId of Object.keys(position.recentChapters ?? {})) {
      opened.add(bookId)
      const library = libraryBookIdForPlace(bookId, registeredId)
      if (library) opened.add(library)
    }
    if (position.lastSettledAt) lastReadAt = Math.max(lastReadAt ?? 0, position.lastSettledAt)
  }
  places.sort((a, b) => b.updatedAt - a.updatedAt)
  finished.sort((a, b) => b.updatedAt - a.updatedAt)
  return {
    userId: profile.id,
    email: profile.email ?? '',
    createdAt: Date.parse(profile.created_at),
    timeZone: profileTimeZone(profile),
    optedIn: profileOptedIn(profile),
    confirmed: profileConfirmed(profile),
    subscribed: profileSubscribed(profile, now),
    lifetime: hasLifetimeGrant(profile),
    lastReadAt,
    places,
    finished,
    opened,
    log,
  }
}

// ------------------------------------------------------------- variables ----

/**
 * The reader link for a book. A book's own link (`/reader?book=<id>`) resumes
 * the reader's latest place in it. The Bible's link names its place: the
 * sequential chapter (Genesis 1 = 1, as the reader's deep links number it) and
 * paragraph, so it opens there on a device that has no saved Bible place yet.
 */
/**
 * The book-only link: the reader resumes the account's latest place for the
 * book (the Bible's chosen by libraryResumePlace, #433), so an old email never
 * sends a reader back to where they were when it was written.
 */
export function readerUrl(bookId: string): string {
  return `${EMAIL_ORIGIN}/reader?book=${encodeURIComponent(bookId)}`
}

export function bookArt(bookId: string | null, title: string | null): { art_url: string; art_alt: string } {
  if (!bookId || !EMAIL_ART_BOOK_IDS.has(bookId)) return LIBRARY_ART
  return { art_url: `${EMAIL_ORIGIN}/email-art/${bookId}.jpg`, art_alt: `The painted cover of ${title ?? bookId}` }
}

export function localDate(ms: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone }).format(new Date(ms))
  } catch {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: DEFAULT_TIME_ZONE }).format(new Date(ms))
  }
}

function hoursPhrase(hours: number): string {
  return hours === 1 ? '1 hour' : `${hours} hours`
}

function listTitles(titles: string[]): string {
  const wrapped = titles.map(title => `<em>${title.replace(/[<>&]/g, '')}</em>`)
  if (wrapped.length <= 1) return wrapped.join('')
  return `${wrapped.slice(0, -1).join(', ')} and ${wrapped[wrapped.length - 1]}`
}

/** "This month you read for 6 hours and listened for 3, across <em>X</em> and <em>Y</em>." Empty under an hour. */
export function monthSummary(rows: Array<{ book_id: string; read_seconds: number; listen_seconds: number }> | null, catalogue: ReadonlyMap<string, CatalogueEntry>): string {
  if (!rows?.length) return ''
  let read = 0
  let listen = 0
  const perBook = new Map<string, number>()
  for (const row of rows) {
    read += Math.max(0, Number(row.read_seconds) || 0)
    listen += Math.max(0, Number(row.listen_seconds) || 0)
    const title = catalogue.get(row.book_id)?.title
    if (title) perBook.set(title, (perBook.get(title) ?? 0) + (Number(row.read_seconds) || 0) + (Number(row.listen_seconds) || 0))
  }
  if (read + listen < 3600) return ''
  const readHours = Math.round(read / 3600)
  const listenHours = Math.round(listen / 3600)
  const titles = [...perBook.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([title]) => title)
  const across = titles.length ? `, across ${listTitles(titles)}` : ''
  if (readHours > 0 && listenHours > 0) return `This month you read for ${hoursPhrase(readHours)} and listened for ${listenHours}${across}.`
  if (readHours > 0) return `This month you read for ${hoursPhrase(readHours)}${across}.`
  return `This month you listened for ${hoursPhrase(Math.max(1, listenHours))}${across}.`
}

/** Spoiler-safe: the prepared recap must not reach past the reader's place. */
export function recapWithinPlace(recap: PreparedRecap | null, place: ReaderPlace): string | null {
  if (!recap?.summary?.trim()) return null
  if (recap.chapterNumber > place.sequentialChapter) return null
  if (recap.chapterNumber === place.sequentialChapter && recap.paragraphIndex > place.paragraphIndex) return null
  return recap.summary.trim()
}

// ----------------------------------------------------------------- send ----

async function deliver(
  deps: LifecycleDeps,
  facts: Pick<ReaderFacts, 'userId' | 'email'>,
  template: EmailTemplateName,
  vars: EmailVars,
  log: { book_id: string | null; dedupe_key: string; meta?: Record<string, unknown> },
  result: SweepResult,
  options: { omitFeatures?: string[]; unsubscribe?: boolean; senderName?: string } = {},
): Promise<boolean> {
  // Opt-in emails, and the announcements that carry one (new-design-2026-12), get the
  // personal unsubscribe link and the one-click headers.
  const optIn = OPT_IN_TEMPLATES.has(template) || options.unsubscribe === true
  let unsubscribe = ''
  if (optIn) {
    if (!deps.linkSecret) { count(result, 'no-link-secret'); return false }
    unsubscribe = await unsubscribeUrl(deps.linkSecret, facts.userId)
  }
  let rendered: RenderedEmail
  try {
    rendered = renderEmail(template, { sender_address: SENDER_ADDRESS, ...(optIn ? { unsubscribe_url: unsubscribe } : {}), ...vars }, options)
  } catch (error) {
    if (error instanceof TemplateFillError) { count(result, 'unfilled'); console.error('[lifecycle]', error.message); return false }
    throw error
  }
  // The test gate, checked again at the last moment.
  if (!deps.isRecipientAllowed(facts.email)) { count(result, 'test-gate'); return false }
  if (!deps.templateAllowed(template, facts.email)) { count(result, 'template-off'); return false }
  if (!await deps.reserve(facts.userId, { template, book_id: log.book_id, dedupe_key: log.dedupe_key, meta: log.meta ?? {} })) {
    count(result, 'already-sent')
    return false
  }
  const ok = await deps.send({
    ...rendered,
    to: facts.email,
    senderName: options.senderName ?? SENDER_NAME,
    ...(deps.replyTo ? { replyTo: deps.replyTo } : {}),
    ...(optIn ? { headers: unsubscribeHeaders(unsubscribe) } : {}),
  })
  if (!ok) {
    await deps.release(facts.userId, log.dedupe_key)
    count(result, 'send-failed')
    return false
  }
  result.sent.push({ userId: facts.userId, template, bookId: log.book_id })
  return true
}

async function sendReadingPlan(deps: LifecycleDeps, facts: ReaderFacts, plan: ReadingPlan, catalogue: ReadonlyMap<string, CatalogueEntry>, result: SweepResult): Promise<boolean> {
  if (plan.kind === 'keep-reading') {
    const book = catalogue.get(plan.place.bookId)
    if (!book) return false
    const recap = recapWithinPlace(await deps.preparedRecap(facts.userId, plan.place.bookId), plan.place)
    if (!recap) { count(result, 'no-recap'); return false }
    // keep-reading-with-question needs a reviewed per-chapter question; none is published yet.
    return deliver(deps, facts, 'keep-reading', {
      subject: book.title,
      book_title: book.title,
      recap,
      continue_url: readerUrl(book.id),
      ...bookArt(book.id, book.title),
    }, { book_id: book.id, dedupe_key: plan.dedupeKey, meta: { place_at: plan.place.updatedAt } }, result)
  }
  const source = catalogue.get(plan.source.bookId)
  if (!source) return false
  const choice = await chooseNextBook({
    sourceId: source.id,
    sourceTitle: source.title,
    opening: plan.opening,
    opened: facts.opened,
    books: catalogue,
    loaders: { hook: id => deps.hook(id), acclaim: id => deps.acclaim(id) },
    startUrl: readerUrl,
    art: id => bookArt(id, catalogue.get(id)?.title ?? null),
  })
  if (!choice) { count(result, 'no-next-book'); return false }
  return deliver(deps, facts, choice.template, choice.vars, {
    book_id: source.id,
    dedupe_key: plan.dedupeKey,
    meta: { target: choice.targetId, opening: plan.opening },
  }, result)
}

async function sendTrialNotice(deps: LifecycleDeps, facts: ReaderFacts, template: 'trial-ending' | 'trial-ended', dedupeKey: string, catalogue: ReadonlyMap<string, CatalogueEntry>, result: SweepResult): Promise<boolean> {
  const vars: EmailVars = { checkout_url: CHECKOUT_URL }
  if (template === 'trial-ending') {
    const now = deps.now()
    const ends = freePremiumEndsAt(facts, now)
    if (ends === null) return false
    const date = localDate(ends, facts.timeZone)
    // "Stay on Free" (routes/stayFree.ts) needs a signed personal link: none without the secret.
    if (!deps.linkSecret) { count(result, 'no-link-secret'); return false }
    // "This month": the last 30 days, also for an account whose free time was longer.
    const since = new Date(Math.max(facts.createdAt, now - 30 * DAY)).toISOString().slice(0, 10)
    Object.assign(vars, {
      subject: `Your free Premium ends on ${date}`,
      trial_end_date: date,
      month_summary: monthSummary(await deps.readingTime(facts.userId, since), catalogue),
      stay_free_url: await stayFreeUrl(deps.linkSecret, facts.userId, now),
    })
  } else {
    vars.subject = 'Your free month has ended'
  }
  return deliver(deps, facts, template, vars, { book_id: null, dedupe_key: dedupeKey }, result)
}

/**
 * The owner's test of the trial-ending notice (runtime.ts LIFECYCLE_OWNER_TEST
 * "trial-ending"): the real email with the owner's own values (end date,
 * month summary, a working Stay on Free link), once, under its own key so
 * the owner's real notice is not taken by it.
 */
export async function runOwnerTrialTest(deps: LifecycleDeps, owner: Profile): Promise<SweepResult> {
  const result: SweepResult = { considered: 0, sent: [], skipped: {} }
  if (!owner.email) { count(result, 'no-email'); return result }
  const log = await deps.log(owner.id)
  if (log === null) { count(result, 'no-log-table'); return result }
  if (log.some(row => row.dedupe_key === OWNER_TRIAL_TEST_KEY)) { count(result, 'already-sent'); return result }
  result.considered++
  const catalogue = await deps.catalogue()
  await sendTrialNotice(deps, readerFacts(owner, null, catalogue, log, deps.now()), 'trial-ending', OWNER_TRIAL_TEST_KEY, catalogue, result)
  return result
}
export const OWNER_TRIAL_TEST_KEY = 'owner-test:trial-ending'

// ---------------------------------------------------------------- sweeps ----

/** The hourly sweep: trial notices (switch) and the opt-in reading emails. */
export async function runLifecycleSweep(deps: LifecycleDeps, profiles: Profile[]): Promise<SweepResult> {
  const result: SweepResult = { considered: 0, sent: [], skipped: {} }
  const now = deps.now()
  let catalogue: ReadonlyMap<string, CatalogueEntry> | null = null
  for (const profile of profiles) {
    if (!profile.email || !deps.isRecipientAllowed(profile.email)) { count(result, 'test-gate'); continue }
    result.considered++
    const log = await deps.log(profile.id)
    if (log === null) { count(result, 'no-log-table'); return result }
    catalogue ??= await deps.catalogue()
    const position = await deps.position(profile.id)
    const facts = readerFacts(profile, position, catalogue, log, now)
    const plan = planLifecycle(facts, now, { trialNotices: deps.trialNotices })
    if (plan.kind === 'skip') { count(result, plan.reason); continue }
    if (plan.kind === 'trial') {
      if (trialNoticeExcluded(profile, deps.testGate ?? LIFECYCLE_TEST_GATE, deps.ownerId)) { count(result, 'test-account'); continue }
      await sendTrialNotice(deps, facts, plan.plan.template, plan.plan.dedupeKey, catalogue, result)
      continue
    }
    for (const candidate of plan.candidates) {
      if (await sendReadingPlan(deps, facts, candidate, catalogue, result)) break
    }
  }
  return result
}

/**
 * Welcome (service): new accounts 5 minutes to 48 hours old, once each.
 * Email sign-ups get `welcome` with the one-click confirm link; readers
 * already confirmed (Google, per ship 2) get `welcome-google`. Until ship 2's
 * confirmed-at column exists an email sign-up waits (its confirm link would
 * lead nowhere). Welcome is exempt from the 48-hour, 3-day and quiet-hour
 * rules: it answers the sign-up.
 */
export async function runWelcomeSweep(deps: LifecycleDeps, profiles: Profile[]): Promise<SweepResult> {
  const result: SweepResult = { considered: 0, sent: [], skipped: {} }
  const now = deps.now()
  let catalogue: ReadonlyMap<string, CatalogueEntry> | null = null
  for (const profile of profiles) {
    const created = Date.parse(profile.created_at)
    if (!(now - created >= WELCOME_DELAY_MS && now - created <= WELCOME_WINDOW_MS)) continue
    if (!profile.email || !deps.isRecipientAllowed(profile.email)) { count(result, 'test-gate'); continue }
    result.considered++
    const log = await deps.log(profile.id)
    if (log === null) { count(result, 'no-log-table'); return result }
    if (log.some(row => row.dedupe_key === 'welcome:-')) { count(result, 'already-sent'); continue }
    const user = await deps.authUser(profile.id)
    const confirmed = profileConfirmed(profile)
    let template: 'welcome' | 'welcome-google'
    if (confirmed === true || user?.provider === 'google') template = 'welcome-google'
    else if (confirmed === false && deps.linkSecret) template = 'welcome'
    else { count(result, confirmed === null ? 'awaiting-confirmed-column' : 'no-link-secret'); continue }

    catalogue ??= await deps.catalogue()
    const facts = readerFacts(profile, await deps.position(profile.id), catalogue, log)
    const last = [...facts.places, ...facts.finished].sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null
    const book = last ? catalogue.get(last.bookId) ?? null : null
    const firstName = user?.firstName ?? (typeof profile.display_name === 'string' ? profile.display_name.split(/\s+/)[0] : '') ?? ''
    const vars: EmailVars = {
      subject: 'Welcome to Tinct',
      first_name: firstName,
      book_title: book?.title ?? '',
      continue_url: book ? readerUrl(book.id) : '',
      ...bookArt(book?.id ?? null, book?.title ?? null),
    }
    if (template === 'welcome') vars.confirm_url = await confirmUrl(deps.linkSecret!, profile.id, profile.email, now)
    await deliver(deps, facts, template, vars, { book_id: book?.id ?? null, dedupe_key: 'welcome:-', meta: { provider: user?.provider ?? null } }, result)
  }
  return result
}

export const ANNOUNCE_FEATURES = ['reading-time', 'profiles-friends-leaderboard', 'listen-own-books', 'librarian', 'search'] as const

export const ANNOUNCE_DEFAULTS = {
  subject: 'Add any book to Tinct, plus a privacy update',
  library_url: `${EMAIL_ORIGIN}/library`,
  privacy_url: `${EMAIL_ORIGIN}/privacy`,
  ...LIBRARY_ART,
}

/**
 * An announcement goes once per reader per campaign, proven by its email_log
 * row, which is deleted after 24 months (routes/retention.ts). So a campaign
 * slug ends in its month (`-YYYY-MM`) and is sent only from a month before
 * that month until 12 months after it: two sends of one campaign are never
 * 24 months apart, and the first send's row is always still there.
 */
export function announceCampaignOpen(campaign: string, now: number): boolean {
  const match = /-(\d{4})-(\d{2})$/.exec(campaign)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return false
  return now >= Date.UTC(year, month - 1, 1) - 31 * DAY && now < Date.UTC(year, month - 1 + 12, 1)
}

/** The new-design announcement (Anders, 30 Dec 2026): from Anders, plain, with a personal unsubscribe link. */
export const NEW_DESIGN_CAMPAIGN = 'new-design-2026-12'
export const ANNOUNCEMENT_SENDER_NAME = 'Anders Hvelplund'

export interface AnnouncementCampaign {
  template: EmailTemplateName
  vars: EmailVars
  /** Carries the personal unsubscribe link and the one-click headers. */
  unsubscribe: boolean
  senderName: string
}

/** The template a campaign sends: its own for new-design-2026-12, else the old `announce` one. */
export function announcementCampaign(campaign: string): AnnouncementCampaign {
  if (campaign === NEW_DESIGN_CAMPAIGN) {
    return { template: 'new-design-2026-12', vars: { subject: 'Tinct has a brand new design' }, unsubscribe: true, senderName: ANNOUNCEMENT_SENDER_NAME }
  }
  return { template: 'announce', vars: { ...ANNOUNCE_DEFAULTS }, unsubscribe: false, senderName: SENDER_NAME }
}

/**
 * Has unsubscribed or switched emails off (the unsubscribe link, the one-click
 * header, or Settings): an `email_opt_out_at` not followed by a newer opt-in.
 * A reader who never ticked the consent box has not opted out.
 */
export function profileUnsubscribed(profile: Profile): boolean {
  const optOut = typeof profile.email_opt_out_at === 'string' ? Date.parse(profile.email_opt_out_at) : NaN
  if (Number.isNaN(optOut)) return false
  return !profileOptedIn(profile)
}

/**
 * Tinct's own test accounts: profiles.is_test, a reserved test domain such as
 * qa-…@test.tinct.app, or one of the test addresses (the tinct{n}@fastmail.com
 * aliases and the owner's own, who gets the owner test instead).
 */
export function profileIsTest(profile: Profile): boolean {
  return isOwnTestAccount(profile)
}

/**
 * Trial notices (Anders, 30 Dec 2026): with the test gate off, Tinct's own test
 * accounts and the owner's account (by address, or as the single site admin) get none (the owner gets the owner test,
 * LIFECYCLE_OWNER_TEST "trial-ending", instead). The same rule as the
 * announcement's test-account exclusion. While the gate is on only test
 * addresses are read at all, and they may get one, to test it.
 */
export function trialNoticeExcluded(profile: Profile, testGate: boolean, ownerId: string | null = null): boolean {
  return !testGate && (profileIsTest(profile) || (ownerId !== null && profile.id === ownerId))
}

const PLAUSIBLE_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export type AnnouncementExclusion = 'no-email' | 'invalid-email' | 'test-account' | 'unsubscribed' | 'duplicate-email'

/**
 * Who an announcement goes to (Anders, 30 Dec 2026): every account with an
 * email address, without test accounts and anyone who unsubscribed, one email
 * per address (case-insensitive; the first account in the given order keeps
 * it). An address is left out entirely when any of its accounts unsubscribed
 * or is a test account.
 */
export function announcementRecipients(profiles: Profile[]): { recipients: Profile[]; excluded: Partial<Record<AnnouncementExclusion, number>> } {
  const recipients: Profile[] = []
  const excluded: Partial<Record<AnnouncementExclusion, number>> = {}
  const skip = (reason: AnnouncementExclusion) => { excluded[reason] = (excluded[reason] ?? 0) + 1 }
  const normalized = (profile: Profile) => (profile.email ?? '').trim().toLowerCase()
  const blocked = new Map<string, AnnouncementExclusion>()
  for (const profile of profiles) {
    const email = normalized(profile)
    if (!email) continue
    if (profileIsTest(profile)) blocked.set(email, 'test-account')
    else if (profileUnsubscribed(profile) && !blocked.has(email)) blocked.set(email, 'unsubscribed')
  }
  const seen = new Set<string>()
  for (const profile of profiles) {
    const email = normalized(profile)
    if (!email) { skip('no-email'); continue }
    if (!PLAUSIBLE_EMAIL.test(email)) { skip('invalid-email'); continue }
    const reason = blocked.get(email)
    if (reason) { skip(reason); continue }
    if (seen.has(email)) { skip('duplicate-email'); continue }
    seen.add(email)
    recipients.push(profile)
  }
  return { recipients, excluded }
}

/** A run stops after this many failed sends in a row (Brevo down or its daily limit reached). */
export const ANNOUNCE_MAX_FAILURES_IN_A_ROW = 3

/**
 * A one-off announcement: admin-triggered (routes/adminAnnounce.ts) or by the
 * LIFECYCLE_ANNOUNCE / LIFECYCLE_OWNER_TEST switches (runtime.ts), once per
 * reader per campaign, logged. Exempt from the reading-email rules, never
 * past the test gate or the template allowlist.
 *
 * A campaign with an unsubscribe link (new-design-2026-12) goes to
 * announcementRecipients: never to anyone who unsubscribed, a test account or
 * the same address twice. The old `announce` service notice (a privacy
 * update) keeps its rule: every account the gate lets through.
 * `ownerTest`: the given profiles as they are (the owner's own test).
 * `limit` caps the sends tried in one run; the next run continues where it
 * stopped (the log skips the sent).
 */
export async function runAnnouncement(deps: LifecycleDeps, profiles: Profile[], campaign: string, omitFeatures: string[], options: { limit?: number; ownerTest?: boolean } = {}): Promise<SweepResult> {
  const result: SweepResult = { considered: 0, sent: [], skipped: {} }
  if (!announceCampaignOpen(campaign, deps.now())) { count(result, 'campaign-closed'); return result }
  const { template, vars, unsubscribe, senderName } = announcementCampaign(campaign)
  let recipients = profiles.filter(profile => profile.email)
  if (unsubscribe && !options.ownerTest) {
    const chosen = announcementRecipients(profiles)
    recipients = chosen.recipients
    for (const [reason, n] of Object.entries(chosen.excluded)) result.skipped[reason] = n
  }
  const key = `announce:${campaign}`
  let sentBefore: ReadonlySet<string> | null = null
  if (deps.sentKey) {
    sentBefore = await deps.sentKey(key)
    if (sentBefore === null) { count(result, 'no-log-table'); return result }
  }
  let tried = 0
  let failuresInARow = 0
  for (const profile of recipients) {
    if (!deps.isRecipientAllowed(profile.email!)) { count(result, 'test-gate'); continue }
    if (!deps.templateAllowed(template, profile.email!)) { count(result, 'template-off'); continue }
    if (sentBefore?.has(profile.id)) { count(result, 'already-sent'); continue }
    if (options.limit !== undefined && tried >= options.limit) { count(result, 'next-run'); continue }
    if (failuresInARow >= ANNOUNCE_MAX_FAILURES_IN_A_ROW) { count(result, 'stopped-after-failures'); continue }
    result.considered++
    if (!sentBefore) {
      const log = await deps.log(profile.id)
      if (log === null) { count(result, 'no-log-table'); return result }
      if (log.some(row => row.dedupe_key === key)) { count(result, 'already-sent'); continue }
    }
    tried++
    const before = result.skipped['send-failed'] ?? 0
    const ok = await deliver(deps, { userId: profile.id, email: profile.email! }, template, { ...vars }, { book_id: null, dedupe_key: key, meta: { campaign, omitted: omitFeatures } }, result, { omitFeatures, unsubscribe, senderName })
    failuresInARow = ok ? 0 : (result.skipped['send-failed'] ?? 0) > before ? failuresInARow + 1 : failuresInARow
  }
  return result
}
