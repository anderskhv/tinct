/**
 * /stay-free?t=… — "Stay on Free" from the trial-ending notice (Anders, 30 Dec
 * 2026). A signed personal link (lifecycle/links.ts, purpose 's', 60 days).
 *
 * - GET shows the choice with one confirm button and records nothing: mail
 *   scanners open links, and only a person presses the button. No script
 *   submits it.
 * - POST records the choice as the reader's `stay-free:-` row in email_log
 *   (no new column or table; covered by account export, deletion and the
 *   24-month retention like every email_log row). The rules then send this
 *   reader no further trial notice (lifecycle/rules.ts planTrialNotice).
 *   Premium stays until free Premium ends; then the account is on Free, and
 *   nothing is charged either way: no card is on file for a free account.
 */
import { CHECKOUT_URL, localDate, profileSubscribed, profileTimeZone, type Profile } from '../lifecycle/engine'
import { hasLifetimeGrant } from '../lib/aiAllowance'
import { verifyLink } from '../lifecycle/links'
import { freePremiumEndsAt, STAY_FREE_KEY } from '../lifecycle/rules'

export interface StayFreeEnv {
  EMAIL_LINK_SECRET?: string
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
}

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** The design system's page (docs/design-system.md): Playfair title, UI text, pill buttons, one left edge. */
function page(title: string, body: string, status = 200): Response {
  const html = '<!doctype html><html lang="en" data-tui-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">'
    + `<title>${escapeHtml(title)} · Tinct</title><link rel="stylesheet" href="/fonts/tinct-fonts.css"><link rel="stylesheet" href="/lab/tinct-ui.css?v=20261009rel10"></head>`
    + '<body class="tui-root" style="margin:0;min-height:100vh"><main style="max-width:520px;margin:0 auto;padding:var(--tui-space-8) var(--tui-space-4)">'
    + `<h1 class="tui-page-title" style="margin:0 0 24px">${escapeHtml(title)}</h1>${body}</main></body></html>`
  return new Response(html, { status, headers: HEADERS })
}

const text = (value: string) => `<p class="tui-body" style="margin:0 0 16px;font-size:var(--tui-text-body);color:var(--tui-ink)">${value}</p>`
const LIBRARY = '<p class="tui-body" style="margin:24px 0 0"><a class="tui-link" href="/library">Open the library</a></p>'

async function supabase(env: StayFreeEnv, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY!}`, ...(init.headers as Record<string, string> ?? {}) },
  })
}

export async function handleStayFree(request: Request, env: StayFreeEnv, now: () => number = Date.now): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const token = new URL(request.url).searchParams.get('t')
  const payload = await verifyLink(env.EMAIL_LINK_SECRET ?? '', token, 's', now())
  if (!payload) return page('This link has expired', text('Nothing has changed. If you don&rsquo;t choose, you move to Free when free Premium ends, and nothing is charged.') + LIBRARY, 400)

  const res = await supabase(env, `profiles?id=eq.${payload.u}&select=*&limit=1`)
  const profile = res.ok ? (await res.json() as Profile[])[0] ?? null : null
  if (!profile) return page('Something went wrong', text('Please try again later, or reply to the email.'), 503)
  const at = now()
  if (profileSubscribed(profile, at) || hasLifetimeGrant(profile)) return page('You have Premium', text('Your Premium plan is in your account settings.') + LIBRARY)
  const ends = freePremiumEndsAt({ createdAt: Date.parse(profile.created_at) }, at)
  if (ends === null || ends <= at) return page('You’re on Free', text('Your free Premium has ended, and nothing is charged.') + LIBRARY)
  const date = escapeHtml(localDate(ends, profileTimeZone(profile)))

  if (request.method !== 'POST') {
    const action = escapeHtml(`/stay-free?t=${encodeURIComponent(token!)}`)
    return page('Stay on Free?', text(`You keep Premium until ${date}. After that you continue on Free, and nothing is charged.`)
      + `<form method="post" action="${action}" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:24px">`
      + `<a class="tui-btn tui-btn--secondary" href="${escapeHtml(CHECKOUT_URL)}">Keep Premium</a>`
      + '<button type="submit" class="tui-btn tui-btn--primary">Stay on Free</button></form>')
  }

  const saved = await supabase(env, 'email_log?on_conflict=user_id,dedupe_key', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: payload.u, template: 'stay-free', book_id: null, dedupe_key: STAY_FREE_KEY, meta: { chosen_at: new Date(at).toISOString() } }),
  })
  if (!saved.ok) return page('Something went wrong', text('Please try again later, or reply to the email.'), 503)
  return page('You’re staying on Free', text(`You keep Premium until ${date}. After that you continue on Free, and nothing is charged. We won&rsquo;t remind you again.`) + LIBRARY)
}
