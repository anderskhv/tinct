/**
 * Opening the account cards over the page the reader is on: the reader
 * (/reader, src/lab) and the library (/library). No page load to open or
 * close; the page behind never unloads.
 *
 * Old account URLs (/you, /your-reading, /friends, /sign-in?mode=account)
 * redirect to the page with `?card=<name>`; the page opens that card on
 * load and drops the parameter (cardRoutes.ts).
 */
import { endSession } from './endSession'
import { supabase } from '../services/supabase'
import { clearSignedInCookie } from '../utils/authCookie'
import { authRedirectTo } from '../utils/nativeAuth'
import { isNativeCapacitor } from '../utils/nativePlatform'
import { LAB_AUTH_CALLBACK_PATH } from '../lab/labSignInProviders'
import { safeLabReturnTo } from '../lab/labSignInReturn'
import { wipeLabDeviceUserData } from '../lab/labSignOut'
import { sealReaderDataForSignOut } from '../services/signOutSeal'
import { watchAiAllowance } from '../lab/labAiAllowance'
import { fetchSubscriptionInfo, premiumOfferIntervals, type SubscriptionInfo } from '../lab/labPremiumOffer'
import { consumePaymentReturn, type PaymentReturn } from './paymentReturn'
import { dayMonthYear } from './cardsFormat'
import { socialFriendsOn } from '../social/friendsClient'
import { fetchFind, fetchOwnProfile, flushForFigures, loadReading } from './cardsApi'
import { forgetBoards, knownDefaultBoard, loadDefaultBoard, noteOwnSeconds, onBoardsChanged } from './boardMemory'
import { followBackCount } from './cardsRules'
import { rankOf } from './cardsFormat'
import type { CardName } from './cardRoutes'
import { CardStack } from './cardStack'
import { cardSpec, forgetProfiles, type CardsData, type CardsEnv, type CardsSession } from './cardViews'
import { clearCardsCache, readCardsCache, writeCardsCache } from './cardsCache'
import { CARDS_COPY } from './cardsCopy'

/**
 * The new reader's per-device switch, read as lab/newReader/newReaderFlag.ts reads it (stored '1' or '0', else the build
 * default, which is on). Read here, not imported: that module belongs to the reader's entry,
 * and this file is in the library's entry too (nrAiSettingsModules.ts says why a shared module matters).
 */
function newReaderSwitchedOn(): boolean {
  try {
    const stored = window.localStorage.getItem('tinct:new-reader')
    return stored === '1' || (stored !== '0' && import.meta.env.VITE_NEW_READER_DEFAULT !== '0')
  } catch {
    return import.meta.env.VITE_NEW_READER_DEFAULT !== '0'
  }
}
import { sessionStorageKey, storedSession, toCardsSession, type StoredAuthSession } from './cardsBoot'
import { currentBookHint } from '../social/socialClient'
import { socialEnabledFor } from '../social/socialRules'

export type { CardName } from './cardRoutes'
export { consumeCardParam, storedSession } from './cardsBoot'

export interface OpenCardsOptions {
  /** The card to show; You is always underneath, so back leads to it. */
  start?: CardName
  dark: boolean
  /** Desktop panel top: 76 over the reader (default), 68 over the library. */
  deskTop?: number
  onClose?: () => void
  /** Profile › AI settings: the page's own AI settings (the new reader's card) instead of the full-screen dialog. */
  onOpenAiSettings?: () => void
  /** Tests: a session instead of Supabase's. */
  session?: CardsSession
  /** Tests: the Leaderboard / Find readers switch instead of the page marker. */
  social?: boolean
}

let current: { stack: CardStack; env: CardsEnv } | null = null
/** The last data read in this page, so a second open paints at once (then refreshes). */
let cached: { userId: string | null; data: CardsData } | null = null

/** The name or picture changed outside the cards: the next open does not paint the old one first. */
export function forgetProfileCopy(userId: string): void {
  if (cached?.userId === userId) cached = null
  clearCardsCache(userId)
}

export function accountCardsOpen(): boolean {
  return Boolean(current && !current.stack.isClosed)
}

export function closeAccountCards(): void {
  current?.stack.closeAll()
}

/** How long Supabase's own answer is waited for before the open gives up (its lock can hold for ever on iPhone Safari). */
export const LIVE_SESSION_WAIT_MS = 4000

/** Supabase's own answer, or null once LIVE_SESSION_WAIT_MS has passed: it can wait a long time (or for ever) behind a token refresh stuck in its lock, e.g. on iPhone Safari after the page was suspended. */
async function readSession(): Promise<CardsSession | null> {
  if (!supabase) return null
  try {
    const answer = supabase.auth.getSession().then(({ data }) => toCardsSession(data.session as StoredAuthSession | null))
    const late = new Promise<null>(resolve => setTimeout(() => resolve(null), LIVE_SESSION_WAIT_MS))
    return await Promise.race([answer, late])
  } catch {
    return null
  }
}

/** What the open path can see of the session in this browser, as booleans only (for the funnel; never the token). */
export function sessionStorageState(): { key: boolean; raw: boolean; parsed: boolean; fresh: boolean; native: boolean } {
  const native = isNativeCapacitor()
  const key = sessionStorageKey()
  let raw: string | null = null
  try { raw = key ? localStorage.getItem(key) : null } catch { raw = null }
  const stored = storedSession()
  return { key: Boolean(key), raw: Boolean(raw), parsed: stored !== null, fresh: Boolean(stored?.fresh), native }
}

function emptyData(): CardsData {
  return { profile: null, reading: null, allowance: null, plan: null, intervals: [], rank: null, find: null, findBadge: 0, billing: false }
}

/**
 * What the cards paint first: this page's last data, else this device's last
 * profile and figures for this account (cardsCache.ts). Whatever is not known
 * yet is marked loading, so the You card shows a quiet skeleton, never a
 * placeholder name.
 */
function firstData(session: CardsSession): CardsData {
  if (cached && cached.userId === session.userId) return { ...cached.data, loading: { profile: !cached.data.profile, reading: !cached.data.reading } }
  const stored = readCardsCache(session.userId)
  const data = emptyData()
  if (stored) Object.assign(data, stored)
  // The board the idle warm-up read on this page, if any (memory only).
  data.board = knownDefaultBoard(session.userId)
  data.loading = { profile: !data.profile, reading: !data.reading }
  return data
}

/** After a paid return: how often, and how many times, the subscription is asked for until Stripe's own record shows it. */
const CONFIRM_EVERY_MS = 2000
const CONFIRM_TRIES = 8

/** Stripe's live answer: a bought subscription in force, its first charge made or still to come. */
const subscriptionInForce = (info: SubscriptionInfo | null) => ['active', 'trialing', 'past_due'].includes(info?.stripe?.status ?? '')

/**
 * The line after a paid return. The address alone proves nothing, so Premium
 * is only said once the Worker, reading Stripe, says so.
 */
function paidLine(info: SubscriptionInfo | null): string | null {
  if (!subscriptionInForce(info)) return null
  const starts = info!.stripe!.status === 'trialing' ? dayMonthYear(info!.billing_starts_at) : ''
  return starts ? CARDS_COPY.premiumBillingStarts(starts) : CARDS_COPY.paymentReceivedPremium
}

/** Read everything the cards show, in parallel; each part fills in as it arrives. */
function load(env: CardsEnv, social: boolean, confirming = false): () => void {
  const { token, userId } = env.session
  const set = (patch: Partial<CardsData>) => {
    Object.assign(env.data, patch)
    if (cached?.userId === userId) cached.data = env.data
    const { profile, reading, rank, plan, firstMonthFreeUntil, lifetime, billing, allowance } = env.data
    writeCardsCache(userId, { profile, reading, rank, plan, firstMonthFreeUntil, lifetime: lifetime === true, billing: billing === true, allowance: allowance ?? null })
    env.changed()
  }
  const settled = (part: 'profile' | 'reading') => ({ ...env.data.loading, [part]: false })
  // The board and Find only for a reader with social (socialEnabledFor; Anders, 24 Nov 2026). At once
  // unless this device knows the profile was never set up: a first open here does not wait for the
  // profile (the Worker refuses a reader without social, and nothing of it is shown).
  let socialStarted = false
  const startSocial = () => {
    if (socialStarted || !social) return
    socialStarted = true
    // The viewer's own row took the flushed time: the rank follows.
    const stop = onBoardsChanged(() => { if (current?.env !== env) stop(); else showBoard(env, set) })
    // The leaderboard now, beside the flush rather than after it (21 Oct 2026):
    // the You row's rank comes from it (one request, not /api/social/rank as
    // well, which computes the same board again: 1-2 s each, 10 Oct 2026), and
    // Leaderboard opens without a wait. Kept in memory only. The board the
    // Leaderboard opens on (boardMemory loadDefaultBoard), so its rank is the one shown.
    void loadDefaultBoard(token, userId).then(board => { if (board) showBoard(env, set) })
    loadFind(env, set)
  }
  if (!env.data.profile || socialEnabledFor(env.data.profile)) startSocial()
  // Profile, reading time and rank are asked for at once; each paints as it arrives.
  void fetchOwnProfile(token, currentBookHint()).then(result => {
    // Profiles off or unavailable: the card shows what needs no profile (the last one stays painted if it was).
    set(result.ok ? { profile: result.profile, loading: settled('profile') } : { loading: settled('profile') })
    if (result.ok && socialEnabledFor(result.profile)) startSocial()
    else if (result.ok) dropSocialCards(env)
  })
  // Your reading after this device's pending time has gone up (at most a 2 s
  // wait), so it reads the ledger rows the board does (21 Oct 2026).
  // The Leaderboard, when it asks again later, sends what was read since too.
  let syncing: Promise<void> | null = null
  env.syncOwnTime = () => {
    // One at a time: a Leaderboard opened while the open's own is on its way shares it.
    syncing ??= syncOwnTime(env, set).finally(() => { syncing = null })
  }
  env.syncOwnTime()
  const stopAllowance = watchAiAllowance(() => env.session.token, allowance => set({ allowance }))
  const showPlan = (info: SubscriptionInfo | null) => {
    if (!info) return
    const status = info.subscription_status ?? null
    const paying = subscriptionInForce(info) || status === 'active' || status === 'trialing' || status === 'past_due'
      || (status === 'canceled' && Boolean(info.subscription_period_end) && new Date(info.subscription_period_end!).getTime() > Date.now())
    // Stripe's portal only for an account with a Stripe subscription to manage
    // (not Premium by grant, whose portal would be empty).
    // Premium for life by grant reads as Premium everywhere (top-ups as Premium has them,
    // no plans on sale) and names itself on the plan line.
    set({ plan: info.premium || paying ? 'premium' : 'free', firstMonthFreeUntil: info.first_month_free_until ?? null, lifetime: info.lifetime === true, intervals: subscriptionInForce(info) ? [] : premiumOfferIntervals(info), billingStartsAt: info.billing_starts_at ?? null, billing: Boolean(info.stripe) })
  }
  let stopped = false
  void (async () => {
    for (let tries = 1; ; tries++) {
      const info = await fetchSubscriptionInfo(token)
      if (stopped) return
      const line = confirming ? paidLine(info) : null
      if (line) env.data.paymentLine = { card: 'account', text: line }
      else if (confirming && tries === CONFIRM_TRIES) env.data.paymentLine = { card: 'account', text: CARDS_COPY.checkoutConfirming }
      showPlan(info)
      if (!confirming || line || tries >= CONFIRM_TRIES) { env.changed(); return }
      await new Promise(resolve => setTimeout(resolve, CONFIRM_EVERY_MS))
      if (stopped) return
    }
  })()
  return () => { stopped = true; stopAllowance() }
}

/** Cards that belong to social; a reader without it (an old ?card= link) is taken back to You. */
const SOCIAL_CARDS: ReadonlySet<string> = new Set(['leaderboard', 'find', 'profile', 'picture', 'background'])

function dropSocialCards(env: CardsEnv): void {
  const stack = current?.env === env ? current.stack : null
  while (stack && !stack.isClosed && stack.depth > 1 && SOCIAL_CARDS.has(stack.ids[stack.ids.length - 1])) stack.back()
}

/** The You card's rank from the board the Leaderboard opens on (as this page knows it now). */
function showBoard(env: CardsEnv, set: (patch: Partial<CardsData>) => void): void {
  const board = knownDefaultBoard(env.session.userId)
  if (!board) return
  env.data.board = board
  const me = board.entries.find(entry => entry.me) ?? board.me
  set({ rank: rankOf(me?.rank, board.total) })
}

/**
 * Sends this device's pending reading time (flushForFigures), then reads Your
 * reading. When the flush sent time, a board read before it landed takes the
 * viewer's own seconds from that figure (boardMemory noteOwnSeconds), so the
 * You card, its rank and the Leaderboard say the same minutes (#522) without
 * the board ever waiting for the flush. Also run by the Leaderboard when it
 * asks again later (time read since the cards opened).
 */
function syncOwnTime(env: CardsEnv, set: (patch: Partial<CardsData>) => void): Promise<void> {
  const { token, userId } = env.session
  return flushForFigures(token, userId).then(async after => {
    const reading = await loadReading(token, userId)
    const loading = { ...env.data.loading, reading: false }
    set(reading ? { reading, loading } : { loading })
    if (after && reading) noteOwnSeconds(userId, reading.stats.last7Seconds, after, env.data.profile?.name ?? null)
  })
}

function loadFind(env: CardsEnv, set: (patch: Partial<CardsData>) => void): void {
  void fetchFind(env.session.token).then(find => { if (find) set({ find, findBadge: followBackCount(find.followingYou) }) })
}

function returnTo(): string {
  try { return safeLabReturnTo(location.pathname + location.search + location.hash) } catch { return '/library' }
}

/**
 * Open the cards. Resolves false (and opens nothing) for a signed-out reader;
 * the caller sends them to sign in.
 */
export async function openAccountCards(options: OpenCardsOptions): Promise<boolean> {
  // Signed in on this device: open now from the stored session; Supabase's own
  // answer follows and replaces the token (or closes the cards if signed out).
  const stored = options.session ? null : storedSession()
  const live = options.session || stored?.fresh ? null : readSession()
  const session = options.session ?? stored?.session ?? await live
  if (!session) return false
  // A stack already open is replaced quietly: its own onClose is not told.
  if (current) { const previous = current; current = null; previous.stack.closeAll() }
  const social = options.social ?? socialFriendsOn()
  const data = firstData(session)
  // Back from Checkout: said once, on the card the purchase started from.
  const payment: PaymentReturn | null = consumePaymentReturn()
  const paidFrom = options.start === 'account' ? 'account' : 'you'
  data.paymentLine = payment === 'cancelled' ? { card: paidFrom, text: CARDS_COPY.checkoutCancelled }
    : payment === 'success' && paidFrom === 'you' ? { card: 'you', text: CARDS_COPY.paymentReceived } : undefined
  const confirming = payment === 'success' && paidFrom === 'account'
  cached = { userId: session.userId, data }
  let stack: CardStack | null = null
  let stopAllowance = () => {}
  const env: CardsEnv = {
    session,
    data,
    social,
    changed: () => stack?.refreshLive(),
    reloadFind: () => loadFind(env, patch => { Object.assign(env.data, patch); env.changed() }),
    navigate: url => { location.assign(url) },
    signOut: async (landing = '/library') => {
      if (landing === '/library' && newReaderSwitchedOn() && new URLSearchParams(location.search).get('sharedReader') === '1') landing = '/library?sharedReader=1'
      // From here this page writes no reader data: the reader's pagehide save, its timers and the library
      // snapshot would otherwise put this reader's place back after the wipe below (services/signOutSeal.ts).
      sealReaderDataForSignOut()
      await endSession(supabase?.auth)
      clearSignedInCookie()
      // The next person on this device must not inherit this reader's data.
      wipeLabDeviceUserData()
      cached = null
      forgetBoards()
      forgetProfiles()
      location.assign(landing)
    },
    // The sign-in page's reset flow (labSignIn.ts 'forgot'): the same email, the same return link.
    // Profile › AI settings (approved mock, 10 Nov 2026): the cards close and the settings open over the page.
    openAiSettings: () => {
      stack?.closeAll()
      if (options.onOpenAiSettings) { options.onOpenAiSettings(); return }
      // With the new reader switched on for this device, its own AI settings card (owner, 19 Dec 2026: from the
      // library's Profile the old dialog made the card look unfixed). Off, nothing here changes: today's dialog.
      if (newReaderSwitchedOn()) {
        void Promise.all([import('../lab/openAiSettingsLayer'), import('../lab/nrAiSettingsLibrary')]).then(([layer, library]) => {
          library.provideLibraryNrAiSettings()
          layer.openAiSettingsLayer({ dark: options.dark, userId: session.userId, newReader: true })
        })
        return
      }
      void import('../lab/openAiSettingsLayer').then(layer => layer.openAiSettingsLayer({ dark: options.dark, userId: session.userId }))
    },
    resetPassword: async () => {
      if (!supabase || !session.email) return CARDS_COPY.actionFailed
      try {
        const back = returnTo()
        const { error } = await supabase.auth.resetPasswordForEmail(session.email, {
          redirectTo: await authRedirectTo(supabase, back, 'reset', `${location.origin}${LAB_AUTH_CALLBACK_PATH}?mode=reset&returnTo=${encodeURIComponent(back)}`),
        })
        // Supabase's own words for its refusals (e.g. asking again too soon); anything else is ours.
        if (error) return typeof (error as { status?: unknown }).status === 'number' && error.message ? error.message : CARDS_COPY.actionFailed
        return CARDS_COPY.resetSent
      } catch {
        return CARDS_COPY.actionFailed
      }
    },
  }
  stack = new CardStack({
    dark: options.dark,
    deskTop: options.deskTop,
    onClosed: () => {
      stopAllowance()
      if (current?.stack !== stack) return
      current = null
      options.onClose?.()
    },
  })
  current = { stack, env }
  stack.push(cardSpec('you', env))
  // Leaderboard and Find readers only for a reader with social: known here from this device's last profile;
  // otherwise opened, and taken back to You if the profile says no (dropSocialCards).
  const known = data.profile
  const start = options.start && options.start !== 'you' && !(SOCIAL_CARDS.has(options.start) && known && !socialEnabledFor(known)) ? options.start : null
  if (start) stack.push(cardSpec(start, env))
  if (stored && !stored.fresh && live) {
    // An expired token: paint the cached data, load once Supabase has refreshed it.
    void live.then(fresh => {
      if (current?.env !== env) return
      if (!fresh || fresh.userId !== session.userId) { stack?.closeAll(); if (!fresh) location.assign(`/sign-in?returnTo=${encodeURIComponent(returnTo())}`); return }
      env.session.token = fresh.token
      stopAllowance = load(env, social, confirming)
    })
  } else {
    stopAllowance = load(env, social, confirming)
  }
  return true
}

