import { claimWhatsNew, returningAccount, WHATS_NEW_TITLE, WHATS_NEW_BULLETS } from '../social/whatsNew'
/**
 * The library's way into the account cards (/lab/account-cards.js, loaded by
 * the library page). Signed in, the top bar's "Account" becomes the reader's
 * picture, the size of the search icon; it opens the cards over the library,
 * in the dark theme, without leaving the page. An old account link arrives as
 * /library?card=<name> and opens that card.
 *
 * Since 24 Nov 2026 (Anders, option B) no account is offered a profile step:
 * a profile never set up has no social, and the header shows the account's
 * initial, as the You card does.
 */
import { supabase } from '../services/supabase'
import { fetchOwnProfile, ownPictureView, paintAvatar, privateImageUrl, currentBookHint } from '../social/socialClient'
import { cardUrl } from './cardRoutes'
import { forgetProfileCopy } from './openCards'
import { consumeCardParam, openAccountCards, sessionStorageState, storedSession, type CardName } from './openCards'
import { clearCardsCache, readCardsCache } from './cardsCache'
import { trackFunnel } from '../utils/funnel'
import type { OwnProfile } from '../social/socialClient'
import { avatarSignature, captureAvatar, clearAvatarCache, headerPictureView, paintCachedAvatar, readAvatarCache, writeAvatarCache } from './avatarCache'
import { pictureView, type PictureView } from '../social/profileRules'
import { socialEnabledFor } from '../social/socialRules'
import { newDesignPage, ownPictureInNewDesign } from '../social/ownProfileView'
import { fetchFollowRequests, socialFriendsOn } from '../social/friendsClient'
import { FOLLOW_REQUESTS_SEEN_EVENT, REQUEST_DOT_CLASS, requestDotDue, type RequestRow } from '../social/followRequests'

/**
 * The header's picture: a set-up profile's own; else the account's initial, or an empty disc for an account
 * with no name, as the You card shows it (no profile is shown, option B; never the stand-in "R").
 */
export function headerViewFor(profile: OwnProfile, accountName: string | null | undefined): PictureView {
  // The new design shows every reader's own picture, and a painting before one is chosen.
  if (newDesignPage()) return headerPictureView(ownPictureInNewDesign(profile))
  if (socialEnabledFor(profile)) return headerPictureView(ownPictureView(profile))
  return accountName?.trim() ? pictureView('initial', null, accountName) : { kind: 'initial', initial: '' }
}

const STYLE = `
#sign-in.cards-you{display:inline-grid;place-items:center;width:44px;height:44px;min-width:0;padding:0;border-radius:50%;background:transparent;border:0}
#sign-in.cards-you{position:relative}
#sign-in.cards-you .${REQUEST_DOT_CLASS}{position:absolute;top:8px;right:7px;width:9px;height:9px;border-radius:50%;background:#78aabd;box-shadow:0 0 0 2px rgba(16,21,15,.85);pointer-events:none}
#sign-in.cards-you .tinct-avatar{width:24px;height:24px;border-radius:50%;display:inline-grid;place-items:center;background-repeat:no-repeat;background-color:#6a6a6a;color:#fff;font:700 12px/1 "Playfair Display",Georgia,serif;box-shadow:0 0 0 1px rgba(238,238,238,.4)}
.social-prompt{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(calc(100% - 24px),420px);z-index:60;background:#1a2318;color:#eee7d0;border-radius:18px;box-shadow:0 18px 40px rgba(0,0,0,.5);padding:18px 18px 12px;font-family:Georgia,serif}
.social-prompt ul{padding-left:20px;margin:12px 0;font-size:15px;line-height:1.45}.social-prompt li+li{margin-top:10px}
.social-prompt b{display:block;font:700 17px system-ui,-apple-system,sans-serif;margin-bottom:6px}
.social-prompt p{margin:0;color:#b1bba4;font-size:16px;line-height:1.4}
.social-prompt .go{display:block;width:100%;margin-top:14px;padding:11px;border:0;border-radius:999px;background:#eee7d0;color:#10150f;text-align:center;font:600 15px system-ui,-apple-system,sans-serif;cursor:pointer}
.social-prompt .later{display:block;width:100%;min-height:40px;margin-top:4px;border:0;background:transparent;color:#b1bba4;font:15px Georgia,serif;cursor:pointer}
html[data-nr-library="1"] .social-prompt{box-sizing:border-box;max-height:calc(100dvh - 40px - env(safe-area-inset-bottom));overflow-y:auto;background:#232323;color:#eeeae2;border-radius:8px;font:17px/1.4 "EB Garamond",Georgia,serif}
html[data-nr-library="1"] #sign-in.cards-you .tinct-avatar[data-kind="initial"]{background:linear-gradient(150deg,#345038,#18241a);color:#ecdcab;font:600 13px/1 "EB Garamond",Georgia,serif}
html[data-nr-library="1"] #sign-in.cards-you .tinct-avatar[data-kind="initial"]:empty{background:none;box-shadow:none}
html[data-nr-library="1"] .social-prompt b{font:600 23px/1.2 "EB Garamond",Georgia,serif}
html[data-nr-library="1"] .social-prompt ul{font-size:17px}
html[data-nr-library="1"] .social-prompt .go{font:600 17px/1.25 "EB Garamond",Georgia,serif;background:#eeeae2;color:#232323}
html[data-nr-library="1"] .social-prompt .later{font:italic 17px/1.25 "EB Garamond",Georgia,serif;color:#ccc}
`

function cardReturn(card: CardName): string {
  return cardUrl(card, new URLSearchParams(location.search).get('sharedReader') === '1' ? '/library?sharedReader=1' : null)
}

function signedIn(): boolean {
  return document.documentElement.classList.contains('signed-in')
}

let opening = false
let openingTimer: number | null = null
/** No tap is ever swallowed for good: an open that never settles stops counting as in progress after this. */
const OPENING_MS = 8000

/** An open still unsettled after this is reported (the funnel), with what the open path saw. */
const STUCK_MS = 2500

function open(start: CardName = 'you'): void {
  if (opening) return
  opening = true
  if (openingTimer) window.clearTimeout(openingTimer)
  openingTimer = window.setTimeout(() => { opening = false }, OPENING_MS)
  const stuck = window.setTimeout(() => trackFunnel('cards_open_stuck', { ...sessionStorageState(), phase: 'await' }), STUCK_MS)
  const attempt = (retrying: boolean): Promise<void> => openAccountCards({ start, dark: true, deskTop: 68 }).then(opened => {
    if (opened) return
    // Nothing to open with. A browser that still holds a session is not sent to sign in
    // (that page bounces straight back, and with ?card= would loop); the tap is reported.
    const state = sessionStorageState()
    if (state.raw) { trackFunnel('cards_open_stuck', { ...state, phase: 'no-session' }); return }
    location.assign(`/sign-in?returnTo=${encodeURIComponent(cardReturn(start))}`)
  }).catch(error => {
    console.error('account cards: could not open', error)
    trackFunnel('cards_open_failed', { ...sessionStorageState(), retrying })
    // A device cache the cards cannot paint from is dropped, and the open is tried once more without it.
    if (retrying) return
    clearCardsCache(storedSession()?.session.userId ?? null)
    return attempt(true)
  })
  void attempt(false).finally(() => { window.clearTimeout(stuck); opening = false; if (openingTimer) { window.clearTimeout(openingTimer); openingTimer = null } })
}

/**
 * The tap on the top bar's picture, delegated from the document (capture), so
 * it works whatever the library does to its header and whenever this script
 * runs: bound once at load, before the signed-in check, and it matches the
 * account button itself, not only once it shows the picture. Signed out, the
 * library's own handler (sign in) runs.
 */
export function accountButtonTap(event: Event): boolean {
  const target = event.target as Element | null
  const button = target?.closest?.('#sign-in')
  // Signed in by the page's class, or by the session this browser still holds:
  // a transient null from Supabase (a stalled refresh, a lock held by another
  // tab) can clear the class while the picture is still up, and the tap then
  // went to the sign-in page and straight back (nothing, to the reader; 11 Oct 2026).
  if (!button || !(signedIn() || storedSession() !== null)) return false
  event.preventDefault()
  event.stopPropagation()
  open()
  return true
}

let started = false

async function start(pending: CardName | null): Promise<void> {
  if (started || !signedIn() || !supabase) return
  started = true
  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)
  // boot.js may already show this device's copy on the bare button (--own-avatar, from
  // the page's head); this disc takes its place at the same size: no shift, no second picture.
  const avatar = document.createElement('span')
  if (pending) open(pending)
  // At once, from the session stored in this browser and this device's copy of
  // the reader's own picture (avatarCache.ts), else the last profile the cards
  // showed: the picture the reader chose, else an empty disc. Never a stand-in
  // letter ("R" for "Reader" showed for seconds on iPhone, where getSession()
  // can wait behind a token refresh).
  const stored = storedSession()
  let userId = stored?.session.userId ?? null
  const kept = readAvatarCache(userId)
  const known = readCardsCache(userId)?.profile ?? null
  const accountName = stored?.session.accountName ?? null
  const mount = () => {
    // Looked up now: the header may have been drawn again since the script loaded.
    const button = document.getElementById('sign-in')
    if (button && !button.contains(avatar)) {
      button.replaceChildren(avatar)
      button.classList.add('cards-you')
      button.setAttribute('aria-label', 'You')
    }
  }
  const show = (token: string) => {
    if (kept) paintCachedAvatar(avatar, kept.src)
    else paintAvatar(avatar, known ? headerViewFor(known, accountName) : { kind: 'initial', initial: '' }, token)
    mount()
  }
  if (stored) show(stored.session.token)
  let token = stored?.fresh ? stored.session.token : ''
  if (!token) {
    const { data } = await supabase.auth.getSession()
    token = data.session?.access_token ?? ''
    userId = userId ?? data.session?.user.id ?? null
  }
  if (!token) return
  if (!stored) show(token)
  const result = await fetchOwnProfile(token, currentBookHint())
  if (!result.ok) return
  // Then the profile: the same picture keeps the copy already shown (nothing is
  // downloaded); a different one is painted and a new copy kept for next time.
  let shownSig = kept?.sig ?? null
  const showProfile = (profile: OwnProfile) => {
    const view = headerViewFor(profile, accountName)
    const sig = avatarSignature(view)
    if (shownSig && shownSig === sig) return
    shownSig = sig
    paintAvatar(avatar, view, token)
    mount()
    if (sig && view.kind === 'image') void keepAvatar(userId, sig, view, token)
    else clearAvatarCache(userId)
  }
  showProfile(result.profile)
  // Follow requests only for a reader with social (socialEnabledFor; Anders, 24 Nov 2026).
  if (socialFriendsOn() && socialEnabledFor(result.profile)) void showRequestDot(token, userId, mount)
  if (userId && returningAccount(result.profile.accountCreatedAt)) {
    if (await claimWhatsNew(userId) && storedSession()?.session.userId === userId) { showWhatsNew(result.profile); return }
  }
  // A new account not asked at sign-up (it closed that page), in the new design only. Not over a card the reader came for, nor an Add they
  // signed in to finish: then at the next visit.
  if (result.profile.askNewReader && newDesignPage() && !pending && !new URLSearchParams(location.search).has('add')) {
    const { askWhenLibraryIsFree } = await import('../social/newReaderQuestions')
    askWhenLibraryIsFree({
      token: () => storedSession()?.session.token ?? token, profile: result.profile,
      signedIn: () => storedSession()?.session.userId === userId,
      changed: profile => { showProfile(profile); if (userId) forgetProfileCopy(userId) },
    })
  }
}

/**
 * The dot on the picture while someone asks to be friends and this device has
 * not shown it yet (followRequests.ts). Opening the You card or Following you
 * marks them seen, and the dot goes.
 */
export async function showRequestDot(token: string, userId: string | null, mount: () => void = () => {}): Promise<void> {
  if (!userId) return
  const found = await fetchFollowRequests(token)
  const rows: RequestRow[] = found?.followingYou ?? []
  const paint = () => {
    const button = document.getElementById('sign-in')
    if (!button) return
    const due = storedSession()?.session.userId === userId && requestDotDue(userId, rows)
    let dot = button.querySelector<HTMLElement>(`.${REQUEST_DOT_CLASS}`)
    if (!due) { dot?.remove(); button.setAttribute('aria-label', 'You'); return }
    mount()
    if (!dot) {
      dot = document.createElement('span')
      dot.className = REQUEST_DOT_CLASS
      dot.setAttribute('aria-hidden', 'true')
      dot.dataset.testid = 'request-dot'
      button.append(dot)
    }
    button.setAttribute('aria-label', 'You, new friend requests')
  }
  paint()
  window.addEventListener(FOLLOW_REQUESTS_SEEN_EVENT, paint)
}

/** The returning-reader notice replaces the findable notice, with no email. */
export function showWhatsNew(profile: OwnProfile): void {
  if (document.querySelector('[data-testid="whats-new"]')) return
  const card = document.createElement('section')
  card.className = 'social-prompt'; card.dataset.testid = 'whats-new'
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', WHATS_NEW_TITLE)
  const title = document.createElement('b'); title.textContent = WHATS_NEW_TITLE
  const list = document.createElement('ul')
  // "Read with friends" only for a reader who has social (option B).
  for (const [heading, text] of WHATS_NEW_BULLETS.filter(([heading]) => socialEnabledFor(profile) || !/friends/i.test(heading))) {
    const item = document.createElement('li'), strong = document.createElement('strong')
    strong.textContent = heading; item.append(strong, ' ' + text); list.append(item)
  }
  const go = document.createElement('button'); go.type = 'button'; go.className = 'go'; go.textContent = 'Continue'
  // Continue closes it: no profile step follows any more (Anders, 24 Nov 2026).
  go.addEventListener('click', () => card.remove())
  const later = document.createElement('button'); later.type = 'button'; later.className = 'later'; later.textContent = 'Later'
  later.addEventListener('click', () => card.remove())
  card.append(title, list, go, later); document.body.append(card)
}

/** Keep a small copy of the reader's own header picture on this device (avatarCache.ts). */
async function keepAvatar(userId: string | null, sig: string, view: Extract<PictureView, { kind: 'image' }>, token: string): Promise<void> {
  if (!userId) return
  const src = view.private ? await privateImageUrl(token, view.src) : view.src
  if (!src) return
  const copy = await captureAvatar(view, src)
  // Still this reader's browser: a sign-out or account switch meanwhile keeps nothing.
  if (copy && storedSession()?.session.userId === userId) writeAvatarCache(userId, { sig, src: copy })
}

function boot(): void {
  // The library's own handler goes to the account page; signed in, the picture opens the cards instead.
  document.addEventListener('click', accountButtonTap, { capture: true })
  const pending = consumeCardParam()
  if (signedIn()) { void start(pending).catch(() => {}); return }
  // The library marks a signed-in device from its cookie at boot; the auth check may mark it later.
  const observer = new MutationObserver(() => {
    if (!signedIn()) return
    observer.disconnect()
    void start(pending).catch(() => {})
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  // An old link opened while signed out: sign in, then come back to the card.
  if (pending) {
    observer.disconnect()
    location.assign(`/sign-in?returnTo=${encodeURIComponent(cardReturn(pending))}`)
  }
}

boot()
