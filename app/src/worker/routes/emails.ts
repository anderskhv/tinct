import { AI_ALLOWANCE_ENFORCED } from '../../aiAllowanceSwitch'
import { hasLifetimeGrant, TRIAL_RESET_AT } from '../lib/aiAllowance'
import { isReservedTestEmail } from '../../social/socialRules'

export type EmailEnv = {
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  BREVO_API_KEY?: string
  /** "1": the lifecycle engine replaces the legacy trial-day emails (src/worker/lifecycle/runtime.ts). */
  LIFECYCLE_EMAILS?: string
  /** Templates that may reach real readers (comma list); see lifecycleTemplateAllowed. */
  LIFECYCLE_ALLOWED_TEMPLATES?: string
}
// ===== Email: Send via Brevo =====

export async function sendEmail(
  env: EmailEnv,
  to: string,
  subject: string,
  html: string,
  options: { senderName?: string; replyTo?: string; text?: string; headers?: Record<string, string> } = {}
): Promise<boolean> {
  if (!env.BREVO_API_KEY) return false
  try {
    const body: Record<string, unknown> = {
      sender: { name: options.senderName || 'Tinct', email: 'contact@tinct.app' },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }
    if (options.replyTo) body.replyTo = { email: options.replyTo }
    // Lifecycle emails (src/worker/lifecycle): the plain-text part and the
    // List-Unsubscribe headers. Absent for every other email.
    if (options.text) body.textContent = options.text
    if (options.headers && Object.keys(options.headers).length) body.headers = options.headers
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const errText = await res.text()
      console.error('[sendEmail] failed:', res.status, errText)
    }
    return res.ok
  } catch (err) {
    console.error('[sendEmail] error:', err)
    return false
  }
}

// ═══ Lifecycle emails ═══
// Four emails across the 30-day trial. Voice is Tinct's, not personal.
// The mid-trial email is the feedback-request beat — it says we read every
// reply, so the inbox is a real feedback loop.

const EMAIL_FOOTER = `
  <p style="color: #aaa; font-size: 12px; margin-top: 32px;">Tinct · a new way to read<br>
  <a href="https://tinct.app" style="color: #aaa;">tinct.app</a></p>
`

const EMAIL_STYLE = `font-family: Georgia, serif; max-width: 520px; margin: 0 auto; color: #2a2a2a; line-height: 1.55; font-size: 16px;`

const BTN_STYLE = `background: #1f4a5c; color: #fff; padding: 11px 24px; text-decoration: none; font-size: 15px; display: inline-block;`

function wrapEmail(inner: string): string {
  return `<div style="${EMAIL_STYLE}">${inner}${EMAIL_FOOTER}</div>`
}

// V1 lab pause: lifecycle/promotional emails are temporarily limited to
// Anders' own account and numbered Tinct test aliases. Keep this gate local to
// the scheduled campaign so transactional auth, issue-review, and internal
// anomaly emails continue to work normally.
// The lifecycle engine (src/worker/lifecycle) uses the same gate and, while
// LIFECYCLE_TEST_GATE is true, only ever reads the test aliases' profiles.
export const LIFECYCLE_TEST_GATE = true
export function isLifecycleTestRecipient(email: string): boolean {
  if (!LIFECYCLE_TEST_GATE) return true
  return isLifecycleTestAddress(email)
}

/** Anders's own account and the numbered test aliases, whatever the gate says. */
export function isLifecycleTestAddress(email: string): boolean {
  const normalized = email.trim().toLowerCase()
  return normalized === 'ahvelplund@fastmail.com' || /^tinct\d+@fastmail\.com$/.test(normalized)
}

/**
 * Tinct's own test accounts: profiles.is_test, a reserved test domain such as
 * qa-…@test.tinct.app, or one of the test addresses (the tinct{n}@fastmail.com
 * aliases and the owner's own). lifecycle/engine.ts profileIsTest is this.
 */
export function isOwnTestAccount(profile: { email?: string | null; is_test?: unknown }): boolean {
  return profile.is_test === true || isReservedTestEmail(profile.email) || (typeof profile.email === 'string' && isLifecycleTestAddress(profile.email))
}

/**
 * Who may get a legacy 09:00 trial-day email: the test gate and the allowlist
 * (nobody lists legacy-trial-day), and, once the gate is off, never Tinct's own
 * test accounts (as the lifecycle trial notices, engine.ts trialNoticeExcluded).
 */
export function legacyTrialRecipient(env: { LIFECYCLE_ALLOWED_TEMPLATES?: string }, user: { email?: string | null; is_test?: unknown }, testGate: boolean = LIFECYCLE_TEST_GATE): boolean {
  if (!user.email) return false
  if (testGate ? !isLifecycleTestAddress(user.email) : isOwnTestAccount(user)) return false
  return lifecycleTemplateAllowed(env, LEGACY_TRIAL_TEMPLATE, user.email)
}

/**
 * The per-template allowlist (Anders, 30 Dec 2026): a lifecycle email reaches a
 * real reader only when its template is listed in the LIFECYCLE_ALLOWED_TEMPLATES
 * var (comma-separated, default empty). The test addresses may receive any
 * template, so testing never needs the list. This holds whatever
 * LIFECYCLE_TEST_GATE, LIFECYCLE_EMAILS and LIFECYCLE_TRIAL_NOTICES say, so
 * turning the gate off never starts an email nobody listed (welcome, the
 * reading emails, trial-ended, the legacy trial-day emails).
 */
export function lifecycleAllowedTemplates(env: { LIFECYCLE_ALLOWED_TEMPLATES?: string }): Set<string> {
  return new Set((env.LIFECYCLE_ALLOWED_TEMPLATES ?? '').split(',').map(name => name.trim()).filter(Boolean))
}

export function lifecycleTemplateAllowed(env: { LIFECYCLE_ALLOWED_TEMPLATES?: string }, template: string, email: string): boolean {
  return isLifecycleTestAddress(email) || lifecycleAllowedTemplates(env).has(template)
}

/** The legacy 09:00 trial-day emails' name in the allowlist; nobody lists it, so they reach test addresses only. */
export const LEGACY_TRIAL_TEMPLATE = 'legacy-trial-day'

// With the AI allowance on (src/aiAllowanceSwitch.ts), Premium is AI use plus
// audiobooks and adding any book (Anders, 2026-10-07; narration is never
// counted as AI use); Cast and Feed stay open to every account, so the emails
// name what Premium adds in the /about page's words, and the button opens the
// account page where the plan is chosen (the old ?action=subscribe opened
// nothing). Off, the emails are unchanged.
const PREMIUM_FEATURES_LEGACY = 'AI companion, audiobook, adding any book, Cast, and Feed'
const PREMIUM_FEATURES_ALLOWANCE = 'AI chat, Talk, chapter recaps, audiobooks and adding any book'
const SUBSCRIBE_URL_LEGACY = 'https://tinct.app?action=subscribe'
const SUBSCRIBE_URL_ALLOWANCE = 'https://tinct.app/sign-in?mode=account'

const premiumFeatures = (allowanceOn: boolean) => (allowanceOn ? PREMIUM_FEATURES_ALLOWANCE : PREMIUM_FEATURES_LEGACY)
const subscribeUrl = (allowanceOn: boolean) => (allowanceOn ? SUBSCRIBE_URL_ALLOWANCE : SUBSCRIBE_URL_LEGACY)

// Day 0 — welcome
export function welcomeEmail(allowanceOn: boolean = AI_ALLOWANCE_ENFORCED): { subject: string; html: string } {
  return {
    subject: 'Welcome to Tinct',
    html: wrapEmail(`
      <h2 style="font-weight: 400; margin: 0 0 16px;">Welcome.</h2>
      <p>You're in. For the next 30 days you have full Premium: ${premiumFeatures(allowanceOn)}. No card on file, no charges. On day 30 you roll into the free tier automatically. Reading stays free forever.</p>
      <p style="margin: 22px 0;">
        <a href="https://tinct.app/read" style="${BTN_STYLE}">Open Tinct</a>
      </p>
      <p style="color: #555; font-size: 14px;">Tip: set a reading angle before you start a book. It sharpens what you notice and what the AI says back.</p>
    `),
  }
}

// Day 14 — mid-trial feedback ask
function midTrialEmail(): { subject: string; html: string } {
  return {
    subject: 'Halfway through — anything we should know?',
    html: wrapEmail(`
      <p>Two weeks in. You're halfway through your free Premium trial.</p>
      <p>We'd love to hear what's working and what isn't. <strong>Every reply to this email gets read.</strong> If something's bugging you, this is a good time to tell us before we build more on top of the same assumptions.</p>
      <p>What's felt right? What's felt off? Any book you wish was in the library?</p>
      <p style="color: #555; font-size: 14px;">No reply is fine too — just keep reading.</p>
    `),
  }
}

// Day 27 — 3 days left, the single warning
export function threeDayEmail(allowanceOn: boolean = AI_ALLOWANCE_ENFORCED): { subject: string; html: string } {
  return {
    subject: 'Your Tinct trial ends in 3 days',
    html: wrapEmail(`
      <h2 style="font-weight: 400; margin: 0 0 16px;">3 days left of Premium.</h2>
      <p>Your free Premium trial ends in <strong>3 days</strong>. To keep ${allowanceOn ? PREMIUM_FEATURES_ALLOWANCE : `the ${PREMIUM_FEATURES_LEGACY}`}, subscribe for <strong>$5/month</strong>.</p>
      <p style="margin: 22px 0;">
        <a href="${subscribeUrl(allowanceOn)}" style="${BTN_STYLE}">Keep Premium · $5/mo</a>
      </p>
      <p style="color: #555; font-size: 14px;">Reading is always free. All your books, editions, highlights, and notes stay yours whether you subscribe or not.</p>
      <p style="color: #555; font-size: 14px;">Can't afford it? Reply to this email. We'll work something out.</p>
    `),
  }
}

// Day 30 — trial ended
export function trialEndedEmail(allowanceOn: boolean = AI_ALLOWANCE_ENFORCED): { subject: string; html: string } {
  return {
    subject: 'Your Tinct trial has ended',
    html: wrapEmail(`
      <h2 style="font-weight: 400; margin: 0 0 16px;">Your trial ended.</h2>
      <p>You're now on the free tier. Reading stays free: all the books, every edition, your highlights, your notes, your reading position across devices. Nothing you've already made is gone.</p>
      <p>Premium features (${allowanceOn ? PREMIUM_FEATURES_ALLOWANCE : 'AI companion, audiobook, adding any book, Cast, Feed'}) have paused. $5/month brings them back whenever you want.</p>
      <p style="margin: 22px 0;">
        <a href="${subscribeUrl(allowanceOn)}" style="${BTN_STYLE}">Resubscribe · $5/mo</a>
      </p>
      <p style="color: #555; font-size: 14px;">Or just keep reading for free. The books are still here.</p>
    `),
  }
}

// ===== Cron: Trial lifecycle emails =====

/** Users whose account was created roughly `daysAgo` days ago (±12h window).
 * Filtered to accounts that haven't subscribed and have no lifetime Premium
 * grant (lib/aiAllowance.ts hasLifetimeGrant: no trial, so no trial email).
 * Once `notBefore` has passed, only accounts created at or after it. */
async function usersAgedDays(env: EmailEnv, daysAgo: number, notBefore?: Date): Promise<Array<{ id: string; email: string }>> {
  const rows = await profilesAgedDays(env, daysAgo, notBefore)
  return rows.filter(row => !hasLifetimeGrant(row)).map(row => ({ id: row.id, email: row.email }))
}

type AgedProfile = { id: string; email: string; is_test?: unknown; premium_grant?: unknown; premium_granted_at?: unknown }

async function profilesAgedDays(env: EmailEnv, daysAgo: number, notBefore?: Date): Promise<AgedProfile[]> {
  const now = Date.now()
  const from = now - (daysAgo + 0.5) * 24 * 60 * 60 * 1000
  const start = new Date(notBefore && now >= notBefore.getTime() ? Math.max(from, notBefore.getTime()) : from).toISOString()
  const end = new Date(now - (daysAgo - 0.5) * 24 * 60 * 60 * 1000).toISOString()
  // Only readers who ticked the email opt-in at sign-up (profiles.email_opt_in).
  // select=*: the grant's columns are read when they exist, and their absence
  // (before 20261126_premium_grant.sql has run) never fails the query.
  const query = `profiles?select=*&subscription_status=is.null&email_opt_in=is.true&created_at=gte.${start}&created_at=lt.${end}`
  try {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${query}`, {
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    })
    if (!res.ok) {
      console.error(`[cron] Supabase query failed for daysAgo=${daysAgo}: ${res.status}`)
      return []
    }
    const users = await res.json() as AgedProfile[]
    return Array.isArray(users) ? users : []
  } catch (err) {
    console.error(`[cron] query error for daysAgo=${daysAgo}:`, err)
    return []
  }
}

export async function handleScheduled(env: EmailEnv): Promise<void> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('[cron] Missing Supabase config, skipping')
    return
  }
  if (!env.BREVO_API_KEY) {
    console.error('[cron] Missing BREVO_API_KEY, skipping emails')
    return
  }

  // With LIFECYCLE_EMAILS on, the lifecycle engine (src/worker/lifecycle,
  // */10 cron) replaces these four trial-day emails; the anomaly check stays.
  if (env.LIFECYCLE_EMAILS !== '1') await sendLegacyTrialEmails(env)

  // Anomaly detection: chapters with 3+ reports in the last 24h
  await sendAnomalyAlert(env)
}

async function sendLegacyTrialEmails(env: EmailEnv): Promise<void> {
  // Four emails across the trial. Sent from "Tinct" brand voice. Mid-trial
  // email is the feedback ask — we commit to reading every reply.
  const milestones: Array<{ daysAgo: number; email: () => { subject: string; html: string } }> = [
    { daysAgo: 0,  email: () => welcomeEmail() },         // welcome
    { daysAgo: 14, email: () => midTrialEmail() },        // halfway — ask for feedback
    { daysAgo: 27, email: () => threeDayEmail() },        // 3 days left
    { daysAgo: 30, email: () => trialEndedEmail() },      // trial ended
  ]

  let totalSent = 0
  for (const { daysAgo, email } of milestones) {
    // The trial-day emails after the welcome count from sign-up, so they skip
    // accounts created before the trial reset, whose trial now runs from it
    // (lib/aiAllowance.ts TRIAL_RESET_AT).
    const users = await usersAgedDays(env, daysAgo, daysAgo > 0 ? TRIAL_RESET_AT : undefined)
    if (users.length === 0) {
      console.log(`[cron] daysAgo=${daysAgo}: 0 users`)
      continue
    }
    const { subject, html } = email()
    let sent = 0
    let skipped = 0
    for (const user of users) {
      if (!user.email) continue
      if (!legacyTrialRecipient(env, user)) {
        skipped++
        continue
      }
      const ok = await sendEmail(env, user.email, subject, html)
      if (ok) sent++
    }
    totalSent += sent
    console.log(`[cron] daysAgo=${daysAgo}: sent ${sent}/${users.length}, paused ${skipped}`)
  }
  console.log(`[cron] total emails sent: ${totalSent}`)
}

async function sendAnomalyAlert(env: EmailEnv): Promise<void> {
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const anomalyRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/rpc/issue_anomalies`,
      {
        method: 'POST',
        headers: {
          'apikey': env.SUPABASE_SERVICE_ROLE_KEY!,
          'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ since_ts: since }),
      }
    )
    const anomalies = await anomalyRes.json() as { book_id: string; chapter_number: number; n: number }[]
    if (Array.isArray(anomalies) && anomalies.length > 0) {
      const rows = anomalies.map(a => `<li><strong>${a.book_id}</strong> ch${a.chapter_number}: ${a.n} reports</li>`).join('')
      await sendEmail(
        env,
        'contact@tinct.app',
        '[Tinct Anomaly] High issue volume detected',
        `<div style="font-family:sans-serif;max-width:600px">
          <p>The following chapters had 3+ issue reports in the last 24 hours:</p>
          <ul>${rows}</ul>
        </div>`
      )
    }
  } catch {
    // Silent
  }
}
