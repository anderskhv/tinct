import { handleReaderSwitches, READER_SWITCHES_PATH } from './worker/routes/readerSwitches'
import type { ReaderPositionCoordinator } from './worker/readerPositionCoordinator'
import { handleRecapPreparation } from './worker/routes/recapPreparation'
import type { RecapPreparationCoordinator } from './worker/recapPreparationCoordinator'
import { handleVoiceResearch } from './worker/routes/voiceResearch'
/**
 * Cloudflare Worker entry point.
 * Handles /api/* routes and falls through to static assets for everything else.
 */

import { handleOptions, jsonResponse } from './worker/lib/responses'
import { createRateLimiter } from './worker/lib/rateLimit'
import { aiSpendSurface, createGuestSpendHolder, createGuestSpendReserver } from './worker/lib/aiSpend'
import { createAllowanceGate, loadPremiumAccess, loadPremiumTier, requestAllowsAiFeature } from './worker/lib/aiAllowance'
import { handleAiAllowance } from './worker/routes/aiAllowance'
import type { UsageCoordinator } from './worker/usageCoordinator'
import type { OwnOcrCoordinator } from './worker/ownOcrCoordinator'
import type { ShareStore } from './worker/shareStore'
import { handleShareApi, handleSharePage } from './worker/routes/share'
import { isValidUUID } from './worker/lib/security'
import { supabaseGet } from './worker/lib/supabase'
import { handleAudioFile, handleAudioManifest, parseByteRange } from './worker/routes/audio'
import { handleNarration } from './worker/routes/narration'
import { keepMaking } from './worker/lib/narrationLease'
import { handleOwnAudio, handleOwnEnsure } from './worker/routes/ownBookNarration'
import { handleOwnCatchUp } from './worker/routes/ownCatchUp'
import { handleOwnTextRepair } from './worker/routes/ownTextRepair'
import { deleteOwnBookWithLayout, handlePdfLayout } from './worker/routes/pdfLayout'
import {
  handleBalance,
  handleCancelSubscription,
  handleCreateCheckout,
  handleCreatePortal,
  handleSubscriptionInfo,
  handleWebhook,
} from './worker/routes/billing'
import { handleAdminIssues } from './worker/routes/adminIssues'
import { handleEvents, recordServerEvent } from './worker/routes/events'
import { handleAdminMetricsUsers } from './worker/routes/adminMetrics'
import { handleAdminDeleteUser, handleAdminExportUser, handleAdminPositionHistory } from './worker/routes/adminAccounts'
import { ACCOUNT_DELETE_PATH, handleAccountDelete } from './worker/routes/accountDelete'
import { handleChat, handleLabChat } from './worker/routes/chat'
import { handleDictation } from './worker/routes/dictation'
import { handleImportArticle } from './worker/routes/importArticle'
import { handleImportFile } from './worker/routes/importFile'
import { handleLabVoiceRelay, handleLabVoiceSession, handleVoiceSession, handleVoiceUsage, LAB_VOICE_RELAY_PATH } from './worker/routes/voice'
import { handleLabPosition } from './worker/routes/labPosition'
import { handleLabChatHistory } from './worker/routes/labChatHistory'
import { handleLabRecap } from './worker/routes/labRecap'
import { handleLabCatchUp } from './worker/routes/labCatchUp'
import { handleLabChapterNotes } from './worker/routes/labChapterNotes'
import { handleUserBooks } from './worker/routes/userBooks'
import { COVER_RUN_LIMIT, handlePublicBooks, handlePublicEditionData, runPublicCoverJobs } from './worker/routes/publicBooks'
import { MODERN_EDITION_CRON, grantModernEdition, handleModernDiagnostics, releaseModernCheckout, runModernEditionJobs } from './worker/routes/publicBookModern'
import { handleEditionPatches } from './worker/routes/editionPatches'
import { handleScheduled, sendEmail } from './worker/routes/emails'
import { handleEmailLink, isEmailLinkRequest } from './worker/routes/emailLinks'
import { handleAdminAnnounceEmail } from './worker/routes/adminAnnounce'
import { announceSwitchesOn, runAnnouncementCron, runLifecycleCron } from './worker/lifecycle/runtime'
import { RETENTION_CRON, runRetentionCleanup } from './worker/routes/retention'
import {
  changedSegment,
  fetchParagraphContext,
  handleReportIssue,
  queueAudioRegen,
  tryCommentReplacement,
  upsertEditionPatch,
  validateCorrectedParagraph,
} from './worker/routes/issueReports'
import { handleApproveFix } from './worker/routes/issueReview'
import { handleFixesCount, handleReportStatus } from './worker/routes/issueStatus'
import { handleProfiles, isProfileApiPath, socialProfilesOn, type ProfileAuthUser } from './worker/routes/profiles'
import { confirmLinkLimiter, confirmLinkSender } from './worker/routes/confirmLink'
import { withSocialMarkers } from './worker/routes/socialPages'
import { accountPageRedirect } from './cards/cardRoutes'
import {
  ADMIN_SOCIAL_PATHS,
  FRIENDS_META,
  handleSocial,
  isSocialApiPath,
  isSocialAssetPage,
  profileHandleFromPath,
  runLeaderboardCron,
  serveProfilePage,
  serveSocialAssetPage,
  type SocialDeps,
} from './worker/routes/social'
import { socialFriendsOn } from './social/socialRules'
import {
  handleIndexNowVerification,
  handleSeoAndStaticRequest,
  isBlockedBot,
  serveNotFoundPage,
} from './worker/routes/seo'
import { handleReadingTime } from './worker/routes/readingTime'
import { handleGoogleAuth, isGoogleAuthPath } from './worker/routes/googleAuth'
import { BEAT_MIN_GAP_MS } from './readingTime/model'
import { regionGate, regionResponse, shareRegion } from './worker/lib/regionGate'
import { removedBookGate } from './worker/lib/removedBooks'
import { withEdgeHtmlCache } from './worker/lib/edgeHtmlCache'
import { withWorkersDevNoindex, workersDevRobotsResponse } from './worker/lib/workersDev'
import { stagingAccount } from './worker/lib/staging'
import { CHECK_POOLS_PATH, handleCheckPools } from './worker/routes/checkPools'
import { resetJwksCacheForTest, verifySupabaseJwtLocally } from './worker/lib/supabaseJwt'
import { AccountDeletedError, refuseDeletedAccount, resetLivingAccountsForTest } from './worker/lib/deletedAccounts'


interface Env {
  READER_POSITION?: DurableObjectNamespace<ReaderPositionCoordinator>
  RECAP_PREPARATION?: DurableObjectNamespace<RecapPreparationCoordinator>
  /** Atomic rate-limit windows and the daily ceiling for signed-out AI. */
  USAGE_COORDINATOR?: DurableObjectNamespace<UsageCoordinator>
  /** Shared highlight links (routes/share.ts). */
  SHARE_STORE?: DurableObjectNamespace<ShareStore>
  /** "1" on the staging rehearsal (wrangler.jsonc env.staging): test accounts only, events internal (lib/staging.ts). */
  TINCT_STAGING?: string
  /** Whole US cents per UTC day for signed-out AI; see lib/aiSpend.ts. */
  GUEST_AI_DAILY_CENTS?: string
  /** The /try page's own daily AI budget in whole US cents (lib/aiSpend.ts DEFAULT_TRY_AI_DAILY_CENTS when unset). */
  TRY_AI_DAILY_CENTS?: string
  ANTHROPIC_API_KEY: string
  OPENAI_API_KEY?: string
  XAI_API_KEY?: string
  INDEXNOW_KEY?: string
  STRIPE_SECRET_KEY?: string
  STRIPE_WEBHOOK_SECRET?: string
  STRIPE_PRICE_PREMIUM?: string
  STRIPE_PRICE_PREMIUM_YEARLY?: string
  STRIPE_PRICE_CHAT_100?: string
  STRIPE_PRICE_CHAT_200?: string
  STRIPE_PRICE_TOP_UP_10?: string
  /** The $10 top-up under the name the Cloudflare secret was created with; read as STRIPE_PRICE_TOP_UP_10. */
  STRIPE_PRICE_TOPUP_10?: string
  STRIPE_AUTOMATIC_TAX?: string
  /** Google sign-in on tinct.app (routes/googleAuth.ts). Both set turns it on; the secret never leaves the Worker. */
  GOOGLE_OAUTH_CLIENT_ID?: string
  GOOGLE_OAUTH_CLIENT_SECRET?: string
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  BREVO_API_KEY?: string
  /** "1": lifecycle emails (src/worker/lifecycle/runtime.ts). Off by default. */
  LIFECYCLE_EMAILS?: string
  /** "1": the trial-ending / trial-ended notices. Off until checkout is confirmed. */
  LIFECYCLE_TRIAL_NOTICES?: string
  /** Secret: signs one-click unsubscribe and confirm links in lifecycle emails. */
  EMAIL_LINK_SECRET?: string
  /** Optional Reply-To for lifecycle emails (Anders's inbox). */
  LIFECYCLE_REPLY_TO?: string
  /** Templates that may reach real readers, comma-separated (routes/emails.ts lifecycleTemplateAllowed). Empty by default. */
  LIFECYCLE_ALLOWED_TEMPLATES?: string
  /** An announcement campaign to send to every account (lifecycle/runtime.ts runAnnouncementCron). Empty by default. */
  LIFECYCLE_ANNOUNCE?: string
  /** Campaigns to send once to the owner (the single site admin) only, as a test. Empty by default. */
  LIFECYCLE_OWNER_TEST?: string
  /** Fish Audio narration pilot (docs/fish-audio-pilot-2026-09-18.md). Secret; never sent to clients. */
  FISH_AUDIO_API_KEY?: string
  NARRATION_PILOT?: string
  NARRATION_MODEL?: string
  NARRATION_VOICE_A_ID?: string
  NARRATION_VOICE_A_LABEL?: string
  NARRATION_VOICE_B_ID?: string
  NARRATION_VOICE_B_LABEL?: string
  NARRATION_DAILY_BYTES?: string
  NARRATION_MONTHLY_BYTES?: string
  /** "1": read-aloud of readers' own books (routes/ownBookNarration.ts). Off when absent. */
  OWN_BOOK_NARRATION?: string
  OWN_BOOK_NARRATION_MONTHLY_USD?: string
  OWN_BOOK_NARRATION_GLOBAL_MONTHLY_USD?: string
  /** "1": recognising the text of scanned own PDFs (lib/ownOcr.ts). Off when absent; every OCR route is then 404. */
  OWN_PDF_OCR?: string
  /** "1" turns on the PDF layout labeller (routes/pdfLayout.ts); off by default. */
  PDF_LAYOUT?: string
  OWN_PDF_OCR_MONTHLY_PAGES?: string
  OWN_PDF_OCR_TRIAL_MONTHLY_PAGES?: string
  OWN_PDF_OCR_MONTHLY_USD?: string
  OWN_PDF_OCR_GLOBAL_MONTHLY_USD?: string
  OCR_MAX_PAGES?: string
  OCR_MODEL?: string
  /** One OCR job per account and book (ownOcrCoordinator.ts). */
  OWN_OCR?: DurableObjectNamespace<OwnOcrCoordinator>
  RATE_LIMIT?: KVNamespace
  AUDIO_BUCKET?: R2Bucket
  /** Private bucket for readers' own PDF/EPUB files (routes/userBooks.ts). Never public. */
  USER_BOOKS?: R2Bucket
  /** Optional dedicated bucket for added public-domain books; AUDIO_BUCKET's public-books/ prefix otherwise (routes/publicBooks.ts). */
  PUBLIC_BOOKS?: R2Bucket
  /** "1": a model places added books the rules cannot. Production only; off by default. */
  PUBLIC_BOOK_AI_CLASSIFY?: string
  /** Anthropic's web search in the book reader's Chat/Ask ('1' on; unset, off): chat.ts chatWebSearchOn. */
  CHAT_WEB_SEARCH?: string
  /** "1": queue painted xAI covers for added books. Production only; off by default. */
  PUBLIC_BOOK_PAINTED_COVERS?: string
  /** "1": offer and generate paid Modern English editions of added books (routes/publicBookModern.ts). Off by default. */
  PUBLIC_BOOK_MODERN_EDITIONS?: string
  PUBLIC_BOOK_MODERN_MODEL?: string
  /** Stripe prices of the four Modern English tiers (secrets). */
  STRIPE_PRICE_MODERN_T1?: string
  STRIPE_PRICE_MODERN_T2?: string
  STRIPE_PRICE_MODERN_T3?: string
  STRIPE_PRICE_MODERN_T4?: string
  /** "1": reading time ledger, the new account-sheet block and Your reading (routes/readingTime.ts). Off by default. */
  SOCIAL_READING_TIME?: string
  /** "1": profiles (social ship 2). Off by default: no profile route, page or marker exists. */
  SOCIAL_PROFILES?: string
  /** "1" (with SOCIAL_PROFILES "1"): social ship 3, follows, leaderboard, @profiles (routes/social.ts). Off by default. */
  SOCIAL_FRIENDS?: string
  ASSETS: { fetch: (request: Request) => Promise<Response> }
  /** This Worker version (wrangler.jsonc version_metadata): keys the SEO pages' edge cache, so a deploy starts it empty. */
  CF_VERSION_METADATA?: { id: string }
}

/**
 * A token verified with Supabase is remembered for a minute per isolate, so
 * later requests can reuse completed verification data without another
 * Supabase round trip. Concurrent cold requests keep their own I/O. Only
 * successful answers are kept, never past the
 * token's own expiry, and at most a few hundred at a time. Account deletion
 * forgets the token at once (forgetVerifiedUser).
 *
 * Most routes now verify the token locally first (verifyUser, lib/supabaseJwt.ts):
 * the ES256 signature against the project's published JWKS, plus exp, aud, iss
 * and sub. Supabase is asked (verifyUserRemote) only when that is impossible,
 * and always by the routes that need the full auth user or a fresh server-side
 * answer: profiles, account deletion and site-admin checks.
 */
const VERIFIED_TTL_MS = 60_000
const VERIFIED_MAX = 500
const verifiedUsers = new Map<string, { until: number; user: { id: string; email: string } }>()
class AuthUnavailableError extends Error {
  constructor(readonly reason: 'timeout' | 'upstream' | 'network') {
    super('Authentication is temporarily unavailable')
  }
}

/** The JWT's own expiry in ms, or null when unreadable. */
function tokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: unknown }
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

/**
 * Tokens of accounts deleted on this isolate, until their own expiry: local
 * verification would otherwise accept them until they lapse (about an hour).
 * Per isolate only, like the cache above; every other device and isolate asks for the
 * mark deletion leaves (lib/deletedAccounts.ts).
 */
const revokedTokens = new Map<string, number>()

export function forgetVerifiedUser(request: Request, deleted = false): void {
  const authHeader = request.headers.get('authorization') || ''
  for (const key of verifiedUsers.keys()) if (key.endsWith('|' + authHeader.slice(7))) verifiedUsers.delete(key)
  if (deleted && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7)
    const now = Date.now()
    for (const [known, until] of revokedTokens) if (until <= now) revokedTokens.delete(known)
    if (revokedTokens.size >= VERIFIED_MAX) revokedTokens.delete(revokedTokens.keys().next().value!)
    revokedTokens.set(token, tokenExpiry(token) ?? now + 2 * 60 * 60_000)
  }
}

export function resetVerifiedUsersForTest(): void {
  verifiedUsers.clear()
  revokedTokens.clear()
  resetLivingAccountsForTest()
  resetJwksCacheForTest()
}

/**
 * The signed-in reader as `{ id, email }`, verified locally when the token is
 * an asymmetrically signed session token, else by Supabase (verifyUserRemote).
 */
async function verifyUser(env: Env, request: Request): Promise<{ id: string; email: string } | null> {
  // On the staging rehearsal only test accounts are signed in (lib/staging.ts).
  return stagingAccount(env, await verifyAccount(env, request))
}

async function verifyAccount(env: Env, request: Request): Promise<{ id: string; email: string } | null> {
  const authHeader = request.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ') || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  const token = authHeader.slice(7)
  const revokedUntil = revokedTokens.get(token)
  if (revokedUntil !== undefined && revokedUntil > Date.now()) throw new AccountDeletedError()
  const verdict = await verifySupabaseJwtLocally(env.SUPABASE_URL, token)
  if (verdict.kind === 'user') {
    await refuseDeletedAccount(env, request, verdict.user.id)
    return verdict.user
  }
  if (verdict.kind === 'invalid') return null
  return verifyUserRemote(env, request)
}

/** The full Supabase auth user from `/auth/v1/user` (cached a minute per isolate); on staging, test accounts only. */
async function verifyUserRemote(env: Env, request: Request): Promise<{ id: string; email: string } | null> {
  return stagingAccount(env, await verifyAccountRemote(env, request))
}

async function verifyAccountRemote(env: Env, request: Request): Promise<{ id: string; email: string } | null> {
  const authHeader = request.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ') || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  const token = authHeader.slice(7)
  const key = `${env.SUPABASE_URL}|${token}`
  const now = Date.now()
  const known = verifiedUsers.get(key)
  if (known && known.until > now) {
    await refuseDeletedAccount(env, request, known.user.id)
    return known.user
  }
  verifiedUsers.delete(key)
  // Only completed data may be shared across Worker invocations. A pending
  // fetch belongs to this request and must never block another request.
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10_000)
  try {
    const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: { 'Authorization': `Bearer ${token}`, 'apikey': env.SUPABASE_SERVICE_ROLE_KEY },
      signal: controller.signal,
    })
    if (res.status === 401 || res.status === 403) return null
    if (!res.ok) throw new AuthUnavailableError('upstream')
    const user = await res.json() as { id: string; email: string }
    if (user && typeof user.id === 'string') {
      const until = Math.min(now + VERIFIED_TTL_MS, tokenExpiry(token) ?? Infinity)
      if (until > now) {
        if (verifiedUsers.size >= VERIFIED_MAX) verifiedUsers.delete(verifiedUsers.keys().next().value!)
        verifiedUsers.set(key, { until, user })
      }
    }
    return user
  } catch (error) {
    if (error instanceof AuthUnavailableError) throw error
    throw new AuthUnavailableError(controller.signal.aborted ? 'timeout' : 'network')
  } finally {
    clearTimeout(timeout)
  }
}

/** Ledger attribution for routes that accept signed-out callers: resolved in the background write only. */
function ledgerUser(env: Env) {
  return async (request: Request): Promise<string | null> => {
    if (!request.headers.get('authorization')) return null
    const user = await verifyUser(env, request)
    return user && isValidUUID(user.id) ? user.id : null
  }
}

async function verifySiteAdmin(env: Env, request: Request): Promise<boolean> {
  // Admin rights act on other readers' data: Supabase answers, never a local check.
  const user = await verifyUserRemote(env, request)
  if (!user || !isValidUUID(user.id)) return false

  const res = await supabaseGet(env, `site_admins?user_id=eq.${user.id}&select=user_id&limit=1`)
  if (!res.ok) return false
  const rows = await res.json() as { user_id: string }[]
  return rows.length > 0
}

export const parseByteRangeForTest = parseByteRange
export const tryCommentReplacementForTest = tryCommentReplacement
export const changedSegmentForTest = changedSegment
export const validateCorrectedParagraphForTest = validateCorrectedParagraph

// ===== Router =====

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const forwardedProto = request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '')
    if ((url.hostname === 'www.tinct.app') || (url.hostname === 'tinct.app' && forwardedProto === 'http')) {
      url.hostname = 'tinct.app'
      url.protocol = 'https:'
      return new Response(null, {
        status: 308,
        headers: {
          Location: url.toString(),
          'Cache-Control': 'public, max-age=3600',
        },
      })
    }

    // 403 known bot UAs immediately. Cheap (no KV, no upstream fetch) and
    // keeps the free KV tier intact. Honest crawlers honour this; the rest
    // burned through quota.
    if (isBlockedBot(request)) {
      return new Response('Forbidden', {
        status: 403,
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain' },
      })
    }

    // Handle CORS preflight for all /api/ routes
    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return handleOptions(request)
    }

    const indexNowResponse = handleIndexNowVerification(request, env)
    if (indexNowResponse) return indexNowResponse

    // Atomic and fail-closed (see lib/rateLimit.ts).
    const checkRateLimit = createRateLimiter(env)
    // Signed-out AI spend: the guest day, or the /try page's own day for its reader (X-Tinct-Surface: try).
    const spendSurface = aiSpendSurface(request)
    const reserveGuestSpend = createGuestSpendReserver(env, Date.now, spendSurface)
    const holdGuestSpend = createGuestSpendHolder(env, Date.now, spendSurface)
    // The AI allowance (lib/aiAllowance.ts); with the switch off it reads nothing.
    const allowanceGate = createAllowanceGate(env)
    const allowsAi = (feature: 'recap' | 'chapter_notes' | 'catch_up') => (req: Request) => requestAllowsAiFeature(allowanceGate, ledgerUser(env), req, feature)

    // Signed unsubscribe / confirm links from lifecycle emails. Without
    // EMAIL_LINK_SECRET (no such link was ever sent) this never matches.
    if (isEmailLinkRequest(url, env)) return handleEmailLink(request, env)
    // Google sign-in on tinct.app: config switch, Google's redirect_uri, and the code exchange.
    if (isGoogleAuthPath(url.pathname)) return handleGoogleAuth(request, env, { checkRateLimit })
    // The reader's remote switches (the 3D book's off switch), turned in KV without a release.
    if (url.pathname === READER_SWITCHES_PATH) return handleReaderSwitches(request, env, ctx)

    if (url.pathname === '/api/share' || url.pathname.startsWith('/api/share/')) {
      return handleShareApi(request, env, ctx, { verifyUser: req => verifyUser(env, req), checkRateLimit })
    }
    const sharePage = url.pathname.startsWith('/q/') ? await handleSharePage(request, env, ctx, shareRegion(request)) : null
    if (sharePage) return sharePage

    if (url.pathname === '/api/user-books' || url.pathname.startsWith('/api/user-books/')) {
      const userBooks = () => handleUserBooks(request, env, { verifyUser: req => verifyUser(env, req), checkRateLimit, premiumAccess: userId => loadPremiumAccess(env, userId), premiumTier: userId => loadPremiumTier(env, userId) })
      // A deleted book's layout labels go with it (routes/pdfLayout.ts).
      return request.method === 'DELETE' ? deleteOwnBookWithLayout(request, env.USER_BOOKS, req => verifyUser(env, req), userBooks) : userBooks()
    }

    if (url.pathname === '/api/public-books' || url.pathname.startsWith('/api/public-books/')) {
      const windows = env.USAGE_COORDINATOR
      return handlePublicBooks(request, env, {
        verifyUser: req => verifyUser(env, req),
        checkRateLimit,
        // Fail closed like the rate limiter: without the coordinator nothing is imported.
        countDaily: async (key, limit) => { try { return windows ? await windows.getByName(`rl:${key}`).hit(limit, 86_400_000) : false } catch { return false } },
        acquireLock: async bookId => { try { return windows ? await windows.getByName(`rl:public-book-lock:${bookId}`).hit(1, 600_000) : false } catch { return false } },
        // An add that downloaded nothing gives back its daily counts and its lock (routes/publicBooks.ts prepare).
        uncountDaily: async key => { try { await windows?.getByName(`rl:${key}`).unhit() } catch { /* the count stays */ } },
        releaseLock: async bookId => { try { await windows?.getByName(`rl:public-book-lock:${bookId}`).unhit() } catch { /* the lock runs out */ } },
        premiumAccess: userId => loadPremiumAccess(env, userId),
        waitUntil: promise => ctx.waitUntil(promise),
      })
    }
    if (url.pathname.startsWith('/data/editions/pd-')) {
      const edition = await handlePublicEditionData(request, env)
      if (edition) return edition
    }

    if (url.pathname === '/api/reading-time' || url.pathname.startsWith('/api/reading-time/')) {
      const windows = env.USAGE_COORDINATOR
      // Atomic and fail-closed, like the rate limiter: no coordinator, no credit.
      const once = async (key: string, windowMs: number) => { try { return windows ? await windows.getByName(`rl:${key}`).hit(1, windowMs) : false } catch { return false } }
      return handleReadingTime(request, env, {
        verifyUser: req => verifyUser(env, req),
        beatGate: userId => once(`reading-beat:${userId}`, BEAT_MIN_GAP_MS),
        flushOnce: (userId, flushId) => once(`reading-flush:${userId}:${flushId}`, 30 * 86_400_000),
        checkRateLimit,
      })
    }
    // The old account pages (/you, /your-reading, /friends) are cards now (CARDS-BRIEF.md):
    // their links, in emails too, open the matching card over the library or the reader.
    if (request.method === 'GET' || request.method === 'HEAD') {
      const card = accountPageRedirect(url.pathname, url.search)
      if (card) return new Response(null, { status: 302, headers: { Location: card, 'Cache-Control': 'no-store' } })
    }
    // Profiles (social ship 2): nothing here runs while SOCIAL_PROFILES is off.
    const social = socialProfilesOn(env)
    // Social (ship 3): nothing here runs unless SOCIAL_FRIENDS and SOCIAL_PROFILES are both on.
    const friends = socialFriendsOn(env)
    const pageRequest = request.method === 'GET' || request.method === 'HEAD'
    if (social && isProfileApiPath(url.pathname)) {
      return handleProfiles(request, env, {
        // Profiles read identities, metadata and created_at: the full Supabase auth user.
        verifyUser: req => verifyUserRemote(env, req) as Promise<ProfileAuthUser | null>,
        // The brief's profile events land in the funnel while ship 3 is on.
        track: friends ? (name, userId, props) => recordServerEvent(env, ctx, { name, userId, props }) : undefined,
        // "Send confirmation link": a service email, so LIFECYCLE_EMAILS and the lifecycle test gate do not apply (routes/confirmLink.ts).
        sendConfirmLink: confirmLinkSender(env),
        confirmLinkAllowed: confirmLinkLimiter(env),
        // The same email, once, at sign-up (first profile read), sent after the reply.
        defer: promise => ctx.waitUntil(promise),
      })
    }
    if (friends) {
      const socialDeps: SocialDeps = {
        verifyUser: req => verifyUser(env, req) as Promise<ProfileAuthUser | null>,
        verifySiteAdmin: req => verifySiteAdmin(env, req),
        checkRateLimit,
        track: (name, userId, props) => recordServerEvent(env, ctx, { name, userId, props }),
      }
      if (isSocialApiPath(url.pathname)) return handleSocial(request, env, socialDeps)
      if (pageRequest) {
        const handle = profileHandleFromPath(url.pathname)
        if (handle) return serveProfilePage(request, env, socialDeps, handle)
        const asset = ADMIN_SOCIAL_PATHS.has(url.pathname) ? '/lab/admin-social/' : null
        if (asset) {
          const page = await serveSocialAssetPage(request, env, asset)
          if (page) return page
        }
      }
    } else if (pageRequest && isSocialAssetPage(url.pathname)) {
      return serveNotFoundPage(request, env)
    }

    // Read-aloud of a reader's own book: separate routes, storage and budget (ownBookNarration.ts).
    if (url.pathname === '/api/narration/own/ensure') return keepMaking(ctx, hold => handleOwnEnsure(request, env, ctx, { verifyUser, verifySiteAdmin, checkRateLimit }, hold))
    if (url.pathname === '/api/narration/own/audio') return handleOwnAudio(request, env, Date.now())
    // Catch me up on a reader's own book: one chapter per request, recap kept privately (ownCatchUp.ts).
    if (url.pathname === '/api/own-catch-up') return handleOwnCatchUp(request, env, ctx, { verifyUser, checkRateLimit, allowsAi: allowsAi('catch_up') })
    // Scanning errors in a converted own PDF: flagged paragraphs only, fixed by small edits (ownTextRepair.ts).
    if (url.pathname === '/api/own-text-repair') return handleOwnTextRepair(request, env, ctx, { verifyUser, checkRateLimit, reserveGuestSpend })
    // Layout labels for a reader's own PDF: blocks' text and geometry, labelled once per file (pdfLayout.ts); off unless PDF_LAYOUT is "1".
    if (url.pathname === '/api/pdf-layout' || url.pathname.startsWith('/api/pdf-layout/')) return handlePdfLayout(request, env, ctx, { verifyUser, checkRateLimit, reserveGuestSpend, premiumAccess: userId => loadPremiumAccess(env, userId) })
    if (url.pathname.startsWith('/api/narration/')) {
      return handleNarration(request, env, ctx, { verifyUser, verifySiteAdmin, checkRateLimit: createRateLimiter(env, { throwOnUnavailable: true }) })
    }

    switch (url.pathname) {
      case '/api/chat': return handleChat(request, env, ctx, verifyUser, checkRateLimit, { allowanceGate })
      case '/api/lab-chat': return handleLabChat(request, env, ctx, checkRateLimit, reserveGuestSpend, holdGuestSpend)
      case '/api/voice-research': return handleVoiceResearch(request, env, verifyUser, checkRateLimit, ctx, allowanceGate)
      // The release pre-flight's read of today's check pools (counters only, release-signed; routes/checkPools.ts).
      case CHECK_POOLS_PATH: return handleCheckPools(request, env)
      case '/api/voice-session': return handleVoiceSession(request, env, ctx, verifyUser, checkRateLimit, allowanceGate)
      case '/api/events': return handleEvents(request, env, ctx, verifyUser, checkRateLimit)
      case '/api/dictation': return handleDictation(request, env, ctx, verifyUser, checkRateLimit)
      // A link pasted into Paste text: the article's text, fetched once and not kept (importArticle.ts).
      case '/api/import-article': return handleImportArticle(request, env, { verifyUser, checkRateLimit })
      // A link to a PDF or EPUB: the file, fetched once and not kept; the browser adds it as a chosen file (importFile.ts).
      case '/api/import-file': return handleImportFile(request, env, { verifyUser, checkRateLimit })
      case '/api/voice-usage': return handleVoiceUsage(request, env, ctx, verifyUser, checkRateLimit)
      case '/api/lab-voice-session': return handleLabVoiceSession(request, env, checkRateLimit, holdGuestSpend)
      case LAB_VOICE_RELAY_PATH: return handleLabVoiceRelay(request, env, ctx, checkRateLimit)
      case '/api/lab-position': return handleLabPosition(request, env, verifyUser)
      case '/api/lab-chat-history': return handleLabChatHistory(request, env, verifyUser)
      case '/api/recap-preparation': return handleRecapPreparation(request, env, verifyUser)
      case '/api/lab-recap': return handleLabRecap(request, env, ctx, checkRateLimit, { holdGuestSpend, resolveUser: ledgerUser(env), allowsAi: allowsAi('recap'), prepared: async target => {
        if (!env.RECAP_PREPARATION) return null
        const user = await verifyUser(env, request)
        return user && isValidUUID(user.id) ? env.RECAP_PREPARATION.getByName(user.id).lookup(target) : null
      } })
      case '/api/lab-catch-up': return handleLabCatchUp(request, env, ctx, checkRateLimit, { holdGuestSpend, resolveUser: ledgerUser(env), allowsAi: allowsAi('catch_up') })
      case '/api/lab-chapter-notes': return handleLabChapterNotes(request, env, ctx, checkRateLimit, { holdGuestSpend, resolveUser: ledgerUser(env), allowsAi: allowsAi('chapter_notes') })
      case '/api/balance': return handleBalance(request, env, verifyUser)
      case '/api/create-checkout': return handleCreateCheckout(request, env, verifyUser, ctx)
      case '/api/webhook': return handleWebhook(request, env, ctx, {
        modernEdition: session => grantModernEdition(env, session, { waitUntil: promise => ctx.waitUntil(promise) }),
        modernRelease: session => releaseModernCheckout(env, session),
      })
      case '/api/create-portal': return handleCreatePortal(request, env, verifyUser)
      case '/api/cancel-subscription': return handleCancelSubscription(request, env, verifyUser)
      case '/api/subscription-info': return handleSubscriptionInfo(request, env, verifyUser)
      case '/api/ai-allowance': return handleAiAllowance(request, env, verifyUser, allowanceGate)
      case '/api/report-issue': return handleReportIssue(request, env, ctx, verifyUser, sendEmail, { checkRateLimit, reserveGuestSpend })
      case '/api/report-status': return handleReportStatus(request, env)
      case '/api/approve-fix': return handleApproveFix(request, env, {
        fetchParagraphContext,
        tryCommentReplacement,
        validateCorrectedParagraph,
        upsertEditionPatch,
        queueAudioRegen,
        sendEmail,
      })
      case '/api/admin/issues': return handleAdminIssues(request, env, verifySiteAdmin)
      case '/api/admin/metrics-users': return handleAdminMetricsUsers(request, env, verifySiteAdmin)
      case '/api/admin/modern-diagnostics': return handleModernDiagnostics(request, env, verifySiteAdmin)
      case '/api/admin/export-user': return handleAdminExportUser(request, env, verifySiteAdmin)
      case '/api/admin/delete-user': return handleAdminDeleteUser(request, env, verifySiteAdmin)
      case '/api/admin/position-history': return handleAdminPositionHistory(request, env, verifySiteAdmin)
      // The reader's own Delete account (Settings → Account): the same erasure, for the caller's own account.
      case ACCOUNT_DELETE_PATH: {
        // Deletion is irreversible: Supabase confirms the session, not a local check.
        const response = await handleAccountDelete(request, env, { verifyUser: req => verifyUserRemote(env, req), checkRateLimit })
        // The deleted account's token is not remembered as verified on this isolate,
        // and once the account is gone it is refused here until it expires.
        forgetVerifiedUser(request, response.ok)
        return response
      }
      case '/api/admin/announce-email': if (env.LIFECYCLE_EMAILS === '1') return handleAdminAnnounceEmail(request, env, verifySiteAdmin)
        break
      case '/api/fixes-count': return handleFixesCount(request, env, verifyUser)
      case '/api/edition-patches': return handleEditionPatches(request, env, checkRateLimit)
      case '/api/audio-manifest': return handleAudioManifest(request, env)
      case '/api/audio-file': return handleAudioFile(request, env)
    }

    // The SEO pages (book, chapter, scene, shelf and Danish pages, the hubs) come from the edge cache when this
    // version already rendered them there (lib/edgeHtmlCache.ts); every other request is rendered as before.
    const edgeCache = (globalThis as { caches?: { default?: Cache } }).caches?.default ?? null
    const page = await withEdgeHtmlCache(request, ctx, { cache: edgeCache, version: env.CF_VERSION_METADATA?.id }, () => handleSeoAndStaticRequest(request, env, ctx))
    return social ? withSocialMarkers(page, request, friends ? FRIENDS_META : '') : page
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    // Each cron gets its own invocation: retention never re-runs the emails.
    if (event.cron === RETENTION_CRON) {
      ctx.waitUntil(runRetentionCleanup(env))
      // Painted covers for added public books (no-op unless PUBLIC_BOOK_PAINTED_COVERS=1).
      ctx.waitUntil(runPublicCoverJobs(env, { limit: COVER_RUN_LIMIT, backfill: true }).catch(() => null))
    }
    else if (event.cron === MODERN_EDITION_CRON) {
      // Modern English editions still being written (no-op unless PUBLIC_BOOK_MODERN_EDITIONS=1).
      ctx.waitUntil(runModernEditionJobs(env, { budgetMs: 8 * 60_000 }).catch(() => 0))
      // Painted covers too, so a new book is not left with a paper cover until 03:17
      // (no-op unless PUBLIC_BOOK_PAINTED_COVERS=1). A short budget: about 15 s per painting.
      ctx.waitUntil(runPublicCoverJobs(env, { limit: COVER_RUN_LIMIT, backfill: true, budgetMs: 60_000 }).catch(() => null))
      // Lifecycle emails: welcome every run, reading/trial emails hourly
      // (no-op unless LIFECYCLE_EMAILS=1; only the test aliases while gated).
      if (env.LIFECYCLE_EMAILS === '1') ctx.waitUntil(runLifecycleCron(env, event.scheduledTime).catch(error => console.error('[lifecycle]', error)))
      // Announcements: the owner's test and the real send (no-op unless LIFECYCLE_OWNER_TEST or
      // LIFECYCLE_ANNOUNCE is set; the real send also needs the template in LIFECYCLE_ALLOWED_TEMPLATES).
      if (announceSwitchesOn(env)) ctx.waitUntil(runAnnouncementCron(env).catch(error => console.error('[lifecycle]', error)))
      // The 7-day leaderboard, rebuilt hourly (no-op unless SOCIAL_FRIENDS and SOCIAL_PROFILES are on).
      if (socialFriendsOn(env)) ctx.waitUntil(runLeaderboardCron(env, event.scheduledTime).catch(() => false))
    }
    else ctx.waitUntil(handleScheduled(env))
  },
}

async function serve(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  try {
    // Books removed from the library (lib/removedBooks.ts): old links go to the library, their text is gone.
    const removed = await removedBookGate(request)
    if (removed instanceof Response) return removed
    // Books not served in the request's country (lib/regionGate.ts): decided per request, never stored.
    const gated = await regionGate(removed ?? request, env)
    if (gated instanceof Response) return gated
    return await regionResponse(request, await worker.fetch(gated ?? removed ?? request, env, ctx))
  } catch (error) {
    if (error instanceof AccountDeletedError) {
      const response = jsonResponse({ error: 'Unauthorized', reason: 'account_deleted' }, 401, request)
      response.headers.set('Cache-Control', 'no-store')
      return response
    }
    if (!(error instanceof AuthUnavailableError)) throw error
    console.warn(JSON.stringify({ event: 'auth_unavailable', reason: error.reason }))
    const response = jsonResponse({ error: error.message, reason: 'auth_unavailable' }, 503, request)
    response.headers.set('Cache-Control', 'no-store')
    return response
  }
}

export default {
  ...worker,
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // The *.workers.dev address stays out of search indexes (lib/workersDev.ts); tinct.app is unaffected.
    return workersDevRobotsResponse(request) ?? withWorkersDevNoindex(request, await serve(request, env, ctx))
  },
}
