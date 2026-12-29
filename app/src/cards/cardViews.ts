import { NOT_INCLUDED_IN_ACCOUNT, STORE_BUILD } from '../utils/storeBuild'
import { toggleReadingLanguage, type ReadingLanguage } from '../social/readingLanguages'
/**
 * The six account cards (and the small cards behind their rows), as
 * cards.html draws them: You, Your reading, Leaderboard, Find readers, a
 * reader's profile and Settings; behind them Account, Choose a picture and
 * Change background.
 *
 * Data from the existing endpoints only (cardsApi.ts). Every reading figure
 * on You and Your reading comes from one readingTimeStats.
 */
import { CARDS_COPY } from './cardsCopy'
// Highlights and chat waiting for their debounce reach the account before the device is wiped.
import { flushBeforeSignOut } from '../lab/signOutFlush'
import { croppedPicture, hasAvatarCrop, type AvatarCropSize } from '../social/avatarCrops'
import { chartWeeks, dayMonth, dayMonthShort, dayMonthShortDate, dayMonthYear, durationShort, finishedValue, rankOf, readingFigures, shortEmail, weekHeights, weekRange } from './cardsFormat'
import { addDays, localDay } from '../readingTime/model'
import {
  blockedReaderId,
  deleteOwnAccount,
  fetchFind,
  fetchProfile,
  openBillingPortal,
  saveProfile,
  searchReaders,
  socialAction,
  unblockReader,
  type BoardData,
  type BoardEntry,
  type FindRow,
  type OwnProfile,
  type ProfilePageData,
  type ProfilePicture,
  type ReadingLoad,
} from './cardsApi'
import { boardHiddenLine, boardRows, chapterFraction, followBackCount, followButton, followingYouRows, leaderboardAllowed, privacyChange, readerCardView, relationAfter, type PrivacyFields } from './cardsRules'
import { CardStack, ICONS, el, group, heading, navBar, row, type CardHandle, type CardSpec } from './cardStack'
import { COVER_BOOK_IDS, EMAIL_CONSENT_TEXT, LIBRARY_BACKGROUND, PICTURE_SETS, backgroundView, pictureView, type BackgroundKind, type NewBooksOpenIn, type PictureKind, type Relation, type Visibility } from '../social/profileRules'
import { photoInMemory, photoUploadMessage, preparePhoto, privateImageUrl, rememberNewBooksOpenIn, rememberNewBooksOpenInChosen, newBooksOpenInChosen, readerBeforeOriginalDefault, rememberReadingLanguages, uploadProfileImage } from '../social/socialClient'
import { PHOTO_COPY } from '../social/photoFile'
import { photoAccept } from '../social/photoAccept'
import { markRequestsSeen, pendingRequests, requestsLine } from '../social/followRequests'
import { knownBoard, knownBoardAge, knownDefaultBoard, loadBoard, loadDefaultBoard, onBoardsChanged, rememberPickedBoard, type BoardTab } from './boardMemory'
import { startTopUpCheckout, type AiAllowance, type TopUpPack } from '../lab/labAiAllowance'
import { startPremiumCheckout, type PremiumInterval } from '../lab/labPremiumOffer'
import { socialEnabledFor } from '../social/socialRules'
import { newDesignPage, ownName as nameToShow, ownPicture } from '../social/ownProfileView'

// ===== Shared state =====

export type FindData = NonNullable<Awaited<ReturnType<typeof fetchFind>>>

export interface CardsData {
  /** null: profiles are off or unavailable; the cards show what needs no profile. */
  profile: OwnProfile | null
  /** The ledger's figures and the books (null while reading time is off or unavailable). */
  reading: ReadingLoad | null
  allowance: AiAllowance | null
  plan: 'premium' | 'free' | null
  firstMonthFreeUntil?: string | null
  /** The first charge: scheduled, or when it would fall for a plan bought now in the free month (/api/subscription-info). */
  billingStartsAt?: string | null
  /** The return from Checkout, said once on the card the purchase started from. */
  paymentLine?: { card: 'you' | 'account'; text: string }
  /** Premium for life by grant: the plan line says so; no plans on sale, Stripe's Manage only with a subscription too. */
  lifetime?: boolean
  /** Premium intervals on sale to this reader (free readers, and the free month). */
  intervals: PremiumInterval[]
  /** "3rd of 5" among friends (/api/social/rank). */
  rank: string | null
  /**
   * The Friends board, asked for when the cards open so the Leaderboard card
   * paints at once (it refreshes behind). In memory only: it names other
   * readers, so it is never written to this device's storage.
   */
  board?: BoardData | null
  /** Find readers: Following you, Also reading your books, the invite link. */
  find: FindData | null
  /** Readers who follow you whom you do not follow back. */
  findBadge: number
  /** The account has a Stripe subscription, so Stripe's portal has something to manage. */
  billing?: boolean
  /** Not answered yet (and nothing cached): the You card shows a quiet skeleton there. */
  loading?: { profile?: boolean; reading?: boolean }
}

export interface CardsSession {
  token: string
  userId: string | null
  email: string | null
  /** The account's own name (Google's full name), for a reader without a profile. */
  accountName: string | null
}

export interface CardsEnv {
  session: CardsSession
  data: CardsData
  /**
   * Leaderboard and Find readers exist on this page (the Worker's SOCIAL_FRIENDS marker). Whether
   * this reader has them is socialOn(env): the account's own rule as well (socialEnabledFor).
   */
  social: boolean
  /** Re-render the live cards after `data` changed. */
  changed: () => void
  /** Read Find readers again (after a follow). */
  reloadFind: () => void
  /** Sign out and wipe this device's reader data; then go to `landing` (default: the library). */
  signOut: (landing?: string) => Promise<void>
  resetPassword: () => Promise<string>
  navigate: (url: string) => void
  clipboard?: (text: string) => Promise<boolean>
  /** Send this device's pending reading time and read Your reading again (openCards syncOwnTime); the board does not wait for it. */
  syncOwnTime?: () => void
  /** Profile › AI settings: closes the cards and opens AI settings over the page (lab/openAiSettingsLayer.tsx). */
  openAiSettings?: () => void
}

// ===== Pictures =====

/** A picture: the reader's own ({ kind, value, url }) or the social API's ProfilePicture. */
export type CardPicture = Partial<ProfilePicture> & { kind?: PictureKind; value?: string | null; url?: string | null }

/**
 * Draw a picture into a round element. Stored photos load with the reader's token.
 * A painted picture is drawn from its disc-sized crop (avatarCrops.ts): `s` for a
 * row (36 px), `l` for a hero (76 px), instead of the whole painting.
 */
export function paintPicture(node: HTMLElement, picture: CardPicture | null | undefined, name: string, token: string | null, size: AvatarCropSize = 'l'): void {
  // No name, no letter: never a stand-in initial.
  const initial = (name.trim()[0] || '').toUpperCase()
  let view: { src: string | null; pos: string; cover: boolean; private: boolean; initial: string }
  if (picture?.kind) {
    const own = pictureView(picture.kind, picture.value ?? null, name, picture.url ?? null)
    view = own.kind === 'image' ? { src: own.src, pos: own.pos, cover: own.cover, private: Boolean(own.private), initial } : { src: null, pos: '', cover: false, private: false, initial: own.initial }
  } else if (picture?.src) {
    view = { src: picture.src, pos: picture.pos || '50% 35%', cover: picture.cover !== false, private: picture.private === true, initial: picture.initial || initial }
  } else {
    view = { src: null, pos: '', cover: false, private: false, initial: picture?.initial || initial }
  }
  if (view.src) view = croppedPicture(view, size)
  node.textContent = ''
  node.style.backgroundImage = ''
  if (!view.src) {
    node.classList.add('is-init')
    node.textContent = view.initial
    return
  }
  node.classList.remove('is-init')
  node.style.backgroundPosition = view.pos
  node.style.backgroundSize = view.cover ? '260% auto' : 'cover'
  if (view.private) {
    if (token) void privateImageUrl(token, view.src).then(src => { if (src) node.style.backgroundImage = `url("${src}")` })
  } else {
    node.style.backgroundImage = `url("${view.src}")`
  }
}

function paintBanner(node: HTMLElement, view: { src: string; private?: boolean }, token: string | null): void {
  if (view.private) {
    if (token) void privateImageUrl(token, view.src).then(src => { if (src) node.style.setProperty('--bgimg', `url("${src}")`) })
  } else {
    node.style.setProperty('--bgimg', `url("${view.src}")`)
  }
}

/**
 * Paintings with a 480px copy (the library's cover derivatives, the same
 * image at the same 2:3 shape): a 36px row avatar shows about a 94px-wide
 * detail, so the 480px copy is plenty, against 0.5–0.75 MB for the original.
 */
export const AVATAR_480_IDS: readonly string[] = [
  'candide', 'confessions', 'crime-and-punishment', 'frankenstein', 'iliad', 'jane-eyre', 'jekyll-and-hyde', 'julius-caesar',
  'meditations', 'nicomachean-ethics', 'odyssey', 'pride-and-prejudice', 'the-prince', 'the-republic', 'to-the-lighthouse',
]

/** A row avatar's painting at the size it is shown (the original when there is no smaller copy). */
export function smallAvatarSrc(src: string): string {
  const match = /^\/lab\/library_2\/assets\/([a-z0-9-]+)\.jpg$/.exec(src)
  return match && AVATAR_480_IDS.includes(match[1]) ? `/lab/library_2/assets/covers/${match[1]}-480.webp` : src
}

/** Row pictures this page has drawn: a row built again (a refresh, a reopen) paints them at once. */
const shownAvatars = new Set<string>()

/**
 * A small row avatar (Leaderboard, Find readers): the row-sized crop, painted
 * once it scrolls near view, or at once when this page has drawn it before, so
 * rows built again never show a blank disc for a frame (21 Oct 2026: the
 * reopened board's pictures came 150 ms after its rows).
 */
function avatar(picture: CardPicture | null | undefined, name: string, token: string): HTMLElement {
  const node = el('span', { className: 'tc-av is-s', 'aria-hidden': 'true' })
  // No crop for it (a painting added since): the small copy, as before.
  const small = picture?.src && !hasAvatarCrop(picture.src, picture.pos) ? { ...picture, src: smallAvatarSrc(picture.src) } : picture
  const paint = () => { paintPicture(node, small, name, token, 's'); if (small?.src) shownAvatars.add(small.src) }
  if (!small?.src || shownAvatars.has(small.src) || typeof IntersectionObserver === 'undefined') { paint(); return node }
  const seen = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    seen.disconnect()
    paint()
  }, { rootMargin: '200px' })
  seen.observe(node)
  return node
}

/**
 * This reader's profile, when it is theirs to show and change: set up (socialEnabledFor; Anders,
 * 24 Nov 2026, option B). A profile never set up is not shown at all, as when profiles are off.
 */
function socialProfile(env: CardsEnv): OwnProfile | null {
  const profile = env.data.profile
  return profile && socialEnabledFor(profile) ? profile : null
}

/** The profile whose name and picture You shows: in the new design every reader's own (Anders, 26 Dec 2026). */
function shownProfile(env: CardsEnv): OwnProfile | null {
  return newDesignPage() ? env.data.profile : socialProfile(env)
}

/**
 * Leaderboard, Find readers and follow requests for this reader: the page's switch and the
 * account's own rule. While the profile is on its way its rows keep their place (skeletons).
 */
export function socialOn(env: CardsEnv): boolean {
  if (!env.social) return false
  return env.data.profile ? socialEnabledFor(env.data.profile) : env.data.loading?.profile === true
}

/** The reader's own name: the profile's, else the account's; '' rather than a stand-in. */
function ownName(env: CardsEnv): string {
  const shown = shownProfile(env)
  return (shown && (newDesignPage() ? nameToShow(shown) : shown.name)) || env.session.accountName || ''
}

/** Premium that comes only from the free month: the plans are on sale beside it. */
function inFreeMonth(env: CardsEnv): boolean {
  return Boolean(env.data.firstMonthFreeUntil && Date.parse(env.data.firstMonthFreeUntil) > Date.now())
}

/** When a plan bought now is first charged; '' when it is charged at once. */
function billingStartLine(env: CardsEnv): string {
  const { billingStartsAt: starts, firstMonthFreeUntil: free } = env.data
  const date = inFreeMonth(env) ? dayMonthYear(starts) : ''
  if (!date) return ''
  // In the last two days the first charge falls after the free month (Stripe's 48 hours): the date alone.
  return Date.parse(starts!) - Date.parse(free!) < 60_000 ? CARDS_COPY.billingStartsWithFreeEnd(date) : CARDS_COPY.billingStarts(date)
}

function paymentLine(env: CardsEnv, card: 'you' | 'account'): string {
  return env.data.paymentLine?.card === card ? env.data.paymentLine.text : ''
}

function planWord(env: CardsEnv): string {
  if (env.data.lifetime && env.data.plan === 'premium') return CARDS_COPY.premiumForLife
  if (inFreeMonth(env)) return 'Premium · first month free'
  return env.data.plan === 'premium' ? CARDS_COPY.premium : env.data.plan === 'free' ? CARDS_COPY.free : ''
}

/** Under the name on You: in the new design the free month names its last day. */
function planLine(env: CardsEnv): string {
  const until = newDesignPage() && !env.data.lifetime && inFreeMonth(env) ? dayMonthYear(env.data.firstMonthFreeUntil).replace(/ \d{4}$/, '') : ''
  return until ? CARDS_COPY.premiumFreeUntil(until) : planWord(env)
}

// ===== Small parts =====

function statusLine(text = ''): HTMLElement {
  return el('p', { className: 'tc-status', role: 'status', 'aria-live': 'polite', text })
}

function button(label: string, style: 'fill' | 'line', onClick: (() => void) | null, testid?: string): HTMLButtonElement {
  const node = el('button', { type: 'button', className: `tc-btn is-${style}`, text: label, dataset: testid ? { testid } : undefined }) as HTMLButtonElement
  if (onClick) node.addEventListener('click', event => { event.stopPropagation(); onClick() })
  else node.disabled = true
  return node
}

function segmented<T extends string>(label: string, options: Array<{ value: T; label: string }>, selected: T, choose: (value: T) => void, extra: { wide?: boolean; testid?: string } = {}): HTMLElement {
  const seg = el('div', { className: `tc-seg${extra.wide ? ' is-wide' : ''}`, role: 'radiogroup', 'aria-label': label, dataset: extra.testid ? { testid: extra.testid } : undefined })
  for (const option of options) {
    seg.append(el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(option.value === selected), text: option.label, dataset: { value: option.value },
      onclick: () => { if (option.value !== selected) choose(option.value) },
    }))
  }
  return seg
}

/** A choice that names itself, on or off (aria-pressed). */
function chip(label: string, on: boolean, flip: () => void, testid: string): HTMLElement {
  return el('button', { type: 'button', className: 'tc-chip', 'aria-pressed': String(on), text: label, dataset: { testid }, onclick: flip })
}

function toggle(label: string, on: boolean, enabled: boolean, flip: () => void, testid: string): HTMLElement {
  return el('button', {
    type: 'button', role: 'switch', className: 'tc-sw', 'aria-checked': String(on), 'aria-label': label,
    'aria-disabled': enabled ? null : 'true', disabled: !enabled, dataset: { testid }, onclick: flip,
  })
}

/** The tap that closes a menu or a tip does only that: its click is swallowed. */
function swallowNextClick(): void {
  const swallow = (event: Event) => { event.stopPropagation(); event.preventDefault(); done() }
  const done = () => { document.removeEventListener('click', swallow, true); clearTimeout(timer) }
  const timer = setTimeout(done, 600)
  document.addEventListener('click', swallow, true)
}

/** A small menu where you tapped (cards.html step 2). Tap anywhere else to close. */
function popMenu(card: HTMLElement, top: number, items: Array<{ label: string; run: () => void; testid?: string }>, dim?: HTMLElement | null, align: 'start' | 'end' = 'start'): void {
  card.querySelector('.tc-pop')?.remove()
  const pop = el('div', { className: 'tc-pop', role: 'menu', dataset: { testid: 'card-menu' } },
    el('div', { className: 'tc-g' }, ...items.map(item => row({ label: item.label, onClick: () => { close(); item.run() }, testid: item.testid }))))
  pop.style.top = `${top}px`
  if (align === 'end') pop.classList.add('is-end')
  dim?.classList.add('tc-dim')
  function close() {
    pop.remove()
    dim?.classList.remove('tc-dim')
    card.removeEventListener('pointerdown', outside, true)
  }
  function outside(event: Event) {
    if (!pop.contains(event.target as Node)) { event.stopPropagation(); event.preventDefault(); swallowNextClick(); close() }
  }
  card.append(pop)
  setTimeout(() => card.addEventListener('pointerdown', outside, true), 0)
}

/** A dark explanation box under an (i) (cards.html step 9). Tap anywhere to close. */
function openTip(body: HTMLElement, rowNode: HTMLElement, info: HTMLElement, text: readonly [string, string]): void {
  body.querySelector('.tc-tip')?.remove()
  const tip = el('div', { className: 'tc-tip', role: 'tooltip', dataset: { testid: 'card-tip' } }, el('b', { text: text[0] }), text[1])
  const bodyBox = body.getBoundingClientRect()
  const rowBox = rowNode.getBoundingClientRect()
  const infoBox = info.getBoundingClientRect()
  tip.style.top = `${rowBox.bottom - bodyBox.top + 8}px`
  tip.style.setProperty('--arrow', `${Math.max(12, infoBox.left + infoBox.width / 2 - bodyBox.left - 16 - 6)}px`)
  body.append(tip)
  const close = (event: Event) => {
    event.stopPropagation()
    event.preventDefault()
    swallowNextClick()
    tip.remove()
    document.removeEventListener('pointerdown', close, true)
  }
  setTimeout(() => document.addEventListener('pointerdown', close, true), 0)
}

function bookRow(title: string, fraction: number | null, value: string, testid?: string): HTMLElement {
  const label = el('span', { className: 'tc-l' }, el('span', { className: 'tc-lt', text: title }))
  if (fraction !== null) {
    const bar = el('span', { className: 'tc-pr' }, el('i'))
    ;(bar.firstChild as HTMLElement).style.width = `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`
    label.append(bar)
  }
  return row({ label, value, className: fraction !== null ? 'is-bk' : '', testid })
}

function factsRow(facts: Array<{ value: string; label: string }>, ruled: boolean): HTMLElement | null {
  if (!facts.length) return null
  return el('div', { className: `tc-three${ruled ? ' is-ruled' : ''}`, dataset: { testid: 'card-facts' } },
    ...facts.map(fact => el('div', {}, el('b', { text: fact.value }), el('span', { text: fact.label }))))
}

function heroClose(card: CardHandle): HTMLElement {
  return el('button', { type: 'button', className: 'tc-disc is-x', 'aria-label': 'Close', html: ICONS.x, dataset: { testid: 'card-close' }, onclick: () => card.stack.closeAll() })
}

// ===== Cards =====

export type CardId = 'you' | 'reading' | 'leaderboard' | 'find' | 'settings' | 'account' | 'picture' | 'background'

export function cardSpec(id: CardId, env: CardsEnv): CardSpec {
  switch (id) {
    case 'you': return youCard(env)
    case 'reading': return readingCard(env)
    case 'leaderboard': return leaderboardCard(env)
    case 'find': return findCard(env)
    case 'settings': return settingsCard(env)
    case 'account': return accountCard(env)
    case 'picture': return pictureCard(env)
    case 'background': return backgroundCard(env)
  }
}

/** An account from today has no reading time to wait for. */
function madeToday(profile: OwnProfile | null): boolean {
  return Date.now() - Date.parse(profile?.accountCreatedAt ?? '') < 86_400_000
}

/** 1 · You */
export function youCard(env: CardsEnv): CardSpec {
  let status = ''
  /** The AI credits row's reset line, open or not; kept across refreshes. */
  const credits = { resets: false, buying: false, status: '' }
  /** Editing the name in place (tap the name); the draft survives refreshes. */
  const naming = { open: false, draft: '', saving: false }
  // One file field per slot for the card's life, so a re-render while the
  // system picker is open never drops the reader's choice.
  const files = { picture: fileField(), background: fileField() }
  /** The slot being prepared and uploaded: both photo buttons wait meanwhile. */
  let busy: 'picture' | 'background' | null = null
  for (const slot of ['picture', 'background'] as const) {
    const field = files[slot]
    field.addEventListener('change', async () => {
      const chosen = field.files?.[0]
      if (!chosen) { field.value = ''; return }
      busy = slot
      env.changed()
      try {
        // Read into memory before the input is cleared (iPadOS may release a converted HEIC; photoInMemory).
        const photo = await photoInMemory(chosen)
        // Every failure says why: the photo's own problem, or the upload's.
        const prepared = photo ? await preparePhoto(photo, slot) : { ok: false as const, message: PHOTO_COPY.unreadable }
        if (!prepared.ok) { status = prepared.message; return }
        const saved = await uploadProfileImage(env.session.token, slot, prepared.image)
        // Shown to others at once, with no review (19 Oct 2026): no line after a saved upload.
        if (saved.ok) env.data.profile = saved.profile
        else status = photoUploadMessage(saved, CARDS_COPY.saveFailed)
      } finally {
        field.value = ''
        busy = null
        env.changed()
      }
    })
  }
  return {
    id: 'you',
    label: CARDS_COPY.you,
    live: true,
    render: card => {
      const { data, session } = env
      // Name, picture and background only for a set-up profile; the rest of You is everyone's.
      const fresh = newDesignPage()
      const profile = shownProfile(env)
      const social = socialProfile(env) !== null
      const waitingProfile = !data.profile && data.loading?.profile === true
      const name = waitingProfile ? '' : ownName(env)
      const bg = el('div', { className: 'tc-hero-bg' })
      // While the profile is on its way: no painting yet rather than the wrong one.
      if (!waitingProfile) paintBanner(bg, profile ? backgroundView(profile.background.kind, profile.background.value, profile.background.url) : { src: LIBRARY_BACKGROUND }, session.token)
      const pic = el('button', { type: 'button', className: `tc-av${waitingProfile ? ' is-skel' : ''}`, 'aria-label': CARDS_COPY.choosePicture, dataset: { testid: 'you-picture' } }) as HTMLButtonElement
      if (!waitingProfile) paintPicture(pic, profile ? (fresh ? ownPicture(profile) : profile.picture) : null, name, session.token)
      const body = el('div', { className: `tc-body is-under-hero${fresh ? ' is-one-list' : ''}` })
      let bgButton: HTMLElement | null = null
      if (profile) {
        // Uploads only while the Worker accepts them (SOCIAL_PHOTO_UPLOADS); otherwise straight to the choices.
        const uploads = profile.uploads === true
        const menuTop = (anchor: HTMLElement) => {
          const box = card.element.getBoundingClientRect()
          return anchor.getBoundingClientRect().bottom - box.top + card.element.scrollTop + 6
        }
        // The picture: the camera on the avatar is for the profile picture only.
        pic.append(el('span', { className: 'tc-cam', html: ICONS.cam, 'aria-hidden': 'true' }))
        pic.addEventListener('click', () => {
          if (!uploads) { card.stack.push(pictureCard(env)); return }
          popMenu(card.element, menuTop(pic), [
            { label: CARDS_COPY.uploadPicture, run: () => files.picture.click(), testid: 'menu-upload' },
            { label: CARDS_COPY.choosePicture, run: () => card.stack.push(pictureCard(env)), testid: 'menu-choose' },
          ], body)
        })
        // The background: its own small button on the painting.
        const button = el('button', { type: 'button', className: 'tc-disc is-bg', 'aria-label': CARDS_COPY.changeBackground, html: ICONS.cam, dataset: { testid: 'you-background' } })
        button.addEventListener('click', () => {
          if (!uploads) { card.stack.push(backgroundCard(env)); return }
          popMenu(card.element, menuTop(button), [
            { label: CARDS_COPY.chooseBackground, run: () => card.stack.push(backgroundCard(env)), testid: 'menu-background' },
            { label: CARDS_COPY.uploadBackground, run: () => files.background.click(), testid: 'menu-upload-background' },
          ], body, 'end')
        })
        // A background is part of a profile page others can open.
        if (social) bgButton = button
        if (busy) {
          for (const node of [pic, button] as HTMLButtonElement[]) node.disabled = true
          ;(busy === 'picture' ? pic : button).setAttribute('aria-busy', 'true')
        }
        body.append(files.picture, files.background)
      } else {
        pic.disabled = true
        pic.removeAttribute('aria-label')
      }
      const nameNode = waitingProfile
        ? el('span', { className: 'tc-nm', dataset: { testid: 'you-name-skeleton' } }, el('i', { className: 'tc-skel is-name', 'aria-hidden': 'true' }))
        : el('span', { className: 'tc-nm' }, profile ? nameField(env, card, naming, name, text => { status = text }) : el('b', { text: name }), el('span', { text: planLine(env) }))
      const hero = el('div', { className: 'tc-hero' }, bg, bgButton, heroClose(card), el('div', { className: 'tc-who' }, pic, nameNode))

      const stats = data.reading?.stats
      // The new design leaves the row out until there is a minute to show.
      const nothingRead = fresh && (stats ? stats.totalSeconds < 60 : madeToday(data.profile))
      const readingRow = nothingRead ? null : stats
        ? row({ label: CARDS_COPY.yourReading, value: readingFigures(stats).youRow, chevron: true, onClick: () => card.stack.push(readingCard(env)), testid: 'you-reading' })
        : data.loading?.reading ? row({ label: CARDS_COPY.yourReading, value: el('i', { className: 'tc-skel', 'aria-hidden': 'true' }), testid: 'you-reading-skeleton' }) : null
      const readingGroup = group(
        readingRow,
        // Only once the reader joined the leaderboard.
        socialOn(env) && profile?.onLeaderboard ? row({ label: CARDS_COPY.leaderboard, value: shownRank(env), chevron: true, onClick: () => card.stack.push(leaderboardCard(env)), testid: 'you-leaderboard' })
          // The profile on its way (a first open on this device): its row's place is kept, so nothing moves when it comes.
          : env.social && waitingProfile ? row({ label: CARDS_COPY.leaderboard, value: el('i', { className: 'tc-skel', 'aria-hidden': 'true' }), testid: 'you-leaderboard-skeleton' }) : null,
      )
      const badge = data.findBadge > 0 ? el('span', { className: 'tc-badge', text: String(data.findBadge) }) : null
      const moreGroup = group(
        socialOn(env) && profile ? row({ label: CARDS_COPY.findReaders, value: badge, chevron: true, onClick: () => card.stack.push(findCard(env)), testid: 'you-find' })
          : env.social && waitingProfile ? row({ label: CARDS_COPY.findReaders, testid: 'you-find-skeleton' }) : null,
        env.openAiSettings ? row({ label: CARDS_COPY.aiSettings, chevron: true, onClick: env.openAiSettings, testid: 'you-ai-settings' }) : null,
        row({ label: CARDS_COPY.settings, chevron: true, onClick: () => card.stack.push(settingsCard(env)), testid: 'you-settings' }),
      )
      body.append(...[requestsGroup(env, card), readingGroup, data.allowance ? creditsGroup(env, card, credits) : null, moreGroup].filter(Boolean) as Node[], statusLine(status || (data.allowance ? '' : paymentLine(env, 'you'))))
      status = ''
      return [hero, body]
    },
  }
}

/**
 * Follow requests waiting (20 Oct 2026): "Anna and 1 other want to be
 * friends" at the top of the You card, opening Find readers, where Following
 * you lists them with Follow back. Shown here, they count as seen on this
 * device, so the dot on the reader's picture clears.
 */
function requestsGroup(env: CardsEnv, card: CardHandle): HTMLElement | null {
  if (!socialOn(env) || !socialProfile(env)) return null
  const rows = env.data.find?.followingYou
  const pending = pendingRequests(rows)
  const line = requestsLine(pending)
  if (!line) return null
  markRequestsSeen(env.session.userId, rows)
  const node = row({ label: line, className: 'is-av', chevron: true, testid: 'you-requests', onClick: () => card.stack.push(findCard(env)) })
  node.prepend(avatar(pending[0].picture, pending[0].name, env.session.token))
  return group(node)
}

/**
 * The You card's name: tap it to change it in place. Saved through the
 * profile save path (POST /api/profile { name }), so the rules are the
 * sign-up profile step's: at most 40 characters, and the Worker's
 * cleanDisplayName decides, its message shown when it refuses. Enter or
 * leaving the field saves; Escape keeps the old name.
 */
function nameField(env: CardsEnv, card: CardHandle, naming: { open: boolean; draft: string; saving: boolean }, name: string, say: (text: string) => void): HTMLElement {
  if (!naming.open) {
    return el('button', {
      type: 'button', className: 'tc-nm-b', 'aria-label': CARDS_COPY.changeName, dataset: { testid: 'you-name' },
      onclick: () => {
        naming.open = true
        naming.draft = name
        env.changed()
        const field = card.element.querySelector<HTMLInputElement>('[data-testid="you-name-input"]')
        field?.focus()
        field?.select()
      },
    }, el('b', { text: name || CARDS_COPY.addName }), el('span', { className: 'tc-name-pencil', html: ICONS.pencil, 'aria-hidden': 'true' }))
  }
  const input = el('input', {
    type: 'text', className: 'tc-nm-in', name: 'profileName', value: naming.draft, maxLength: '40', autocomplete: 'name', enterkeyhint: 'done',
    'aria-label': CARDS_COPY.nameLabel, dataset: { testid: 'you-name-input', ownEscape: '' },
  }) as HTMLInputElement
  input.value = naming.draft
  const close = () => { naming.open = false; env.changed() }
  const commit = async () => {
    if (!naming.open || naming.saving) return
    const next = naming.draft
    if (next.trim() === name) { close(); return }
    naming.saving = true
    input.disabled = true
    const saved = await saveProfile(env.session.token, { name: next })
    naming.saving = false
    if (saved.ok) {
      env.data.profile = saved.profile
      naming.open = false
    } else {
      say(saved.message || CARDS_COPY.saveFailed)
    }
    env.changed()
    if (naming.open) card.element.querySelector<HTMLInputElement>('[data-testid="you-name-input"]')?.focus()
  }
  input.addEventListener('input', () => { naming.draft = input.value })
  input.addEventListener('click', event => event.stopPropagation())
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); void commit() }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close() }
  })
  // Leaving the field saves; a re-render that replaced it does not.
  input.addEventListener('blur', () => { setTimeout(() => { if (input.isConnected) void commit() }, 0) })
  return input
}

function fileField(): HTMLInputElement {
  return el('input', { type: 'file', accept: photoAccept(), className: 'tc-file', 'aria-hidden': 'true', tabindex: '-1' }) as HTMLInputElement
}

/** At or above this share of the month's credits used, a Premium reader's Top up row ($5, $10) shows: 50% (Anders,
 * 9 Dec 2026, owner round 1; it was 90% from 14 Oct 2026). */
export const TOP_UP_ROW_FROM_PERCENT = 50
/** At or above this share used, a free reader's Get Premium row shows (Anders, 14 Oct 2026; unchanged). */
export const GET_PREMIUM_ROW_FROM_PERCENT = 90

function creditsGroup(env: CardsEnv, card: CardHandle, open: { resets: boolean; buying: boolean; status: string }): HTMLElement {
  const allowance = env.data.allowance!
  // A free account after its trial has no allowance this month: nothing was
  // used, so no bar and no percentage, only the row and Get Premium (15 Oct 2026).
  const noAllowance = allowance.hasAllowance === false
  // The bars fill as the allowance is used, toward 100% (Anders, 2026-10-12, as Claude and ChatGPT show it).
  const used = Math.max(0, Math.min(100, Math.round((allowance.monthUsedFraction ?? allowance.usedFraction) * 100)))
  const resets = noAllowance ? null : dayMonthShort(allowance.resetsAt)
  const track = (label: string, usedPercent: number) => {
    const node = el('span', { className: 'tc-tr', role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(usedPercent) }, el('i'))
    ;(node.firstChild as HTMLElement).style.width = `${usedPercent}%`
    return node
  }
  const top = (label: string, usedPercent: number, words: string) =>
    el('span', { className: 'tc-top' }, el('span', { text: label }), el('span', { className: 'tc-v' }, el('b', { text: `${usedPercent}%` }), ` ${words}`))
  const meter = (label: string, usedPercent: number, words: string, light: boolean, testid: string) =>
    el('div', { className: `tc-r tc-meter${light ? ' is-light' : ''}`, dataset: { testid } }, top(label, usedPercent, words), track(label, usedPercent))
  // The reset date without hover: the AI credits row is a toggle that shows
  // "Resets 13 Nov" under the bar (Anders, 14 Oct 2026). Toggled in place, so focus stays.
  const creditsRow = noAllowance
    ? row({ label: CARDS_COPY.aiCredits, value: CARDS_COPY.noCredits, testid: 'you-ai-credits' })
    : resets
      ? (() => {
        const line = el('span', { className: 'tc-reset', text: CARDS_COPY.resets(resets), hidden: !open.resets, dataset: { testid: 'you-ai-resets' } })
        const button = el('button', {
          type: 'button', className: 'tc-r tc-meter', 'aria-expanded': String(open.resets), dataset: { testid: 'you-ai-credits' },
          onclick: () => {
            open.resets = !open.resets
            button.setAttribute('aria-expanded', String(open.resets))
            line.hidden = !open.resets
          },
        }, top(CARDS_COPY.aiCredits, used, CARDS_COPY.usedThisMonth), track(CARDS_COPY.aiCredits, used), line)
        return button
      })()
      : meter(CARDS_COPY.aiCredits, used, CARDS_COPY.usedThisMonth, false, 'you-ai-credits')
  // The lighter top-up bar only while a bought top-up has credit left: never
  // for a reader who bought none, never 0 of 0 shown as 100% (15 Oct 2026).
  const topUpLeft = allowance.hasTopUp ? allowance.topUpLeftFraction : null
  const packs = allowance.topUps
  // Top up from half the month's credits used (Anders, 9 Dec 2026; 90% before).
  // Top-ups are for Premium readers; a free reader is offered Premium, on the
  // Account card where Settings → Account offers it, when the credits are
  // nearly gone (at least 90% used; Anders, 14 Oct 2026), and always once the
  // trial's allowance is over.
  const topUpOffered = !noAllowance && used >= TOP_UP_ROW_FROM_PERCENT
  const nearlyGone = !noAllowance && used >= GET_PREMIUM_ROW_FROM_PERCENT
  const offeredRow = topUpOffered && env.data.plan === 'premium' && packs.length ? row({
    label: open.buying ? 'Opening checkout…' : CARDS_COPY.topUp,
    value: resets ? CARDS_COPY.orWaitUntil(resets) : null,
    chevron: true,
    testid: 'you-top-up',
    onClick: () => {
      if (open.buying) return
      const rowNode = card.element.querySelector<HTMLElement>('[data-testid="you-top-up"]')
      const cardBox = card.element.getBoundingClientRect()
      const top = rowNode ? rowNode.getBoundingClientRect().bottom - cardBox.top + card.element.scrollTop + 4 : 180
      const buy = (pack: TopUpPack) => async () => {
        if (open.buying) return
        open.buying = true
        open.status = ''
        card.refresh()
        const url = await startTopUpCheckout(env.session.token, pack)
        if (url) { env.navigate(url); return }
        open.buying = false
        open.status = CARDS_COPY.topUpFailed
        card.refresh()
      }
      popMenu(card.element, top, [
        ...(packs.includes('chat_pack_200') ? [{ label: CARDS_COPY.buyTopUp, run: buy('chat_pack_200'), testid: 'menu-top-up' }] : []),
        ...(packs.includes('top_up_10') ? [{ label: CARDS_COPY.buyTopUpMore, run: buy('top_up_10'), testid: 'menu-top-up-more' }] : []),
      ])
    },
  }) : (nearlyGone || noAllowance) && env.data.plan === 'free' && env.data.intervals.length ? row({
    label: CARDS_COPY.getPremium,
    chevron: true,
    testid: 'you-get-premium',
    onClick: () => card.stack.push(accountCard(env)),
  }) : null
  // A store build sells nothing here: the row that would have sold says so instead (src/utils/storeBuild.ts).
  const topUpRow = offeredRow && STORE_BUILD ? notIncludedRow('you-not-included') : offeredRow
  return group(
    creditsRow,
    topUpLeft !== null ? meter(CARDS_COPY.topUpBar, Math.round((1 - Math.max(0, Math.min(1, topUpLeft))) * 100), CARDS_COPY.used, true, 'you-top-up-bar') : null,
    topUpRow,
    open.status || paymentLine(env, 'you') ? el('p', { className: 'tc-top-up-status', role: 'status', 'aria-live': 'polite', text: open.status || paymentLine(env, 'you'), dataset: { testid: 'top-up-status' } }) : null,
  )!
}

/** 2 · Your reading */
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

type ReadingView = 'days' | 'weeks' | 'months'

/** "October 2026", or "Oct" for an axis. */
function monthName(start: string, short = false): string {
  const [y, m] = start.split('-').map(Number)
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const name = names[m - 1] ?? ''
  return short ? name.slice(0, 3) : `${name} ${y}`
}

export function readingCard(env: CardsEnv): CardSpec {
  /** The bar (a day, a week's Monday or a month) whose books show under the chart; null: none. Kept across refreshes. */
  let picked: string | null = null
  /** Days, Weeks or Months; Days first. */
  let view: ReadingView = 'days'
  /** The Monday of the week the Days view shows. */
  let shownWeek: string | null = null
  return {
    id: 'reading',
    label: CARDS_COPY.yourReading,
    live: true,
    render: card => {
      const reading = env.data.reading
      const body = el('div', { className: 'tc-body' })
      if (reading) {
        const { stats } = reading
        const seconds = new Map(stats.books.map(book => [book.bookId, book]))
        const figures = readingFigures(stats)
        // The chart reads by Days, Weeks or Months (Anders, 2 Nov 2026): one chart at a time. Days is this week's
        // seven days, stepped back week by week; Weeks the twelve weekly bars; Months every month since the first.
        // A bar opens its books under the chart; tapping it again closes them. Without the day and month figures
        // (a cache written before 2 Nov 2026) only Weeks shows, as before.
        const weeks = chartWeeks(stats.weeks, stats.firstDay)
        const booksOf = new Map((reading.weeks ?? []).map(week => [week.start, week.books]))
        const secondsOfDays = new Map((reading.weeks ?? []).flatMap(week => week.days?.length === 7 ? [[week.start, week.days] as const] : []))
        const booksOfDay = new Map((reading.days ?? []).map(day => [day.day, day.books]))
        const months = (reading.months ?? []).slice(-12)
        const views = reading.days && reading.months && secondsOfDays.size > 0
        // Only the views that say something yet (Anders, 2 Nov 2026): Weeks once the chart spans more than one week,
        // Months once reading spans more than one month; with Days alone there is no control at all.
        const offered: ReadingView[] = views ? ['days', ...(weeks.length > 1 ? ['weeks' as const] : []), ...(months.length > 1 ? ['months' as const] : [])] : ['weeks']
        if (!offered.includes(view)) view = offered[0]
        const today = localDay()
        const thisWeek = weeks[weeks.length - 1]?.start ?? today
        if (!shownWeek || !weeks.some(week => week.start === shownWeek)) shownWeek = thisWeek
        const sum = el('div', { className: 'tc-sum' })
        const detail = el('div', { className: 'tc-week', id: 'tc-week-books', dataset: { testid: 'reading-week' } })
        const chartBars = (items: Array<{ key: string; seconds: number; label: string; className?: string; empty?: boolean }>, className: string) => {
          const bars = el('div', { className: `tc-bars ${className}${picked && items.some(item => item.key === picked) ? ' is-picked' : ''}`, dataset: { testid: 'reading-weeks' } })
          bars.style.setProperty('--tc-weeks', String(items.length))
          const heights = weekHeights(items.map(item => ({ seconds: item.empty ? 0 : item.seconds })))
          bars.append(...items.map((item, index) => {
            const on = item.key === picked
            const bar = el('i')
            if (!item.empty) bar.style.height = `${heights[index]}%`
            return el('button', {
              type: 'button', className: item.className, disabled: item.empty || undefined,
              'aria-label': item.label, 'aria-controls': detail.id, 'aria-pressed': String(on), 'aria-expanded': String(on),
              dataset: { week: item.key },
              onclick: () => { picked = on ? null : item.key; paint() },
            }, item.empty ? null : bar)
          }))
          return bars
        }
        const paint = () => {
          const total = view === 'days'
            ? (secondsOfDays.get(shownWeek!) ?? []).reduce((a, b) => a + b, 0)
            : view === 'weeks' ? weeks.reduce((a, week) => a + week.seconds, 0) : stats.totalSeconds
          const figure = el('div', { className: 'tc-figure', dataset: { testid: 'reading-total' } })
          for (const [n, unit] of readingFigures({ totalSeconds: total, last7Seconds: 0 }).total) figure.append(n, el('small', { text: unit }))
          const since = dayMonth(stats.firstDay)
          let sub: HTMLElement | null
          let bars: HTMLElement
          let axis: HTMLElement
          let rows: HTMLElement[] = []
          if (view === 'days') {
            const at = weeks.findIndex(week => week.start === shownWeek)
            const step = (by: number) => { shownWeek = weeks[at + by]?.start ?? shownWeek; picked = null; paint() }
            const label = el('span', { text: shownWeek === thisWeek ? CARDS_COPY.thisWeek : weekRange(shownWeek) })
            // Arrows only when there is another week to step to.
            sub = weeks.length > 1
              ? el('div', { className: 'tc-sub tc-weeknav' },
                el('button', { type: 'button', 'aria-label': CARDS_COPY.previousWeek, disabled: at <= 0 || undefined, text: '‹', onclick: () => step(-1) }),
                label,
                el('button', { type: 'button', 'aria-label': CARDS_COPY.nextWeek, disabled: at >= weeks.length - 1 || undefined, text: '›', onclick: () => step(1) }))
              : el('div', { className: 'tc-sub' }, label)
            const values = secondsOfDays.get(shownWeek!) ?? [0, 0, 0, 0, 0, 0, 0]
            const items = WEEKDAYS.map((name, index) => {
              const day = addDays(shownWeek!, index)
              const future = day > today
              return { key: day, seconds: values[index], empty: future, className: day === today ? 'is-today' : undefined, label: future ? `${name} ${dayMonthShortDate(day)}` : `${name} ${dayMonthShortDate(day)}, ${durationShort(values[index])}` }
            })
            bars = chartBars(items, 'is-days')
            // Each day's time over its bar, as asked on 2 Nov ("–" under a minute; nothing over the days to come).
            const dayValues = el('div', { className: 'tc-axis is-days is-values', 'aria-hidden': 'true', dataset: { testid: 'reading-day-values' } },
              ...items.map(item => el('span', { text: item.empty ? '' : item.seconds >= 60 ? durationShort(item.seconds) : '–' })))
            bars = el('div', { className: 'tc-days-chart' }, dayValues, bars)
            axis = el('div', { className: 'tc-axis is-days', 'aria-hidden': 'true' }, ...items.map(item => el('span', { className: item.className, text: WEEKDAYS[items.indexOf(item)] })))
            const pickedDay = items.find(item => item.key === picked)
            if (pickedDay) {
              const name = WEEKDAYS[items.indexOf(pickedDay)]
              rows = [row({ label: `${name} ${dayMonthShortDate(pickedDay.key)}`, value: durationShort(pickedDay.seconds), className: 'is-head' }),
                ...(booksOfDay.get(pickedDay.key) ?? []).map(book => bookRow(book.title, null, durationShort(book.seconds), 'reading-week-row'))]
            }
          } else if (view === 'weeks') {
            sub = since ? el('div', { className: 'tc-sub', text: CARDS_COPY.since(since) }) : null
            bars = chartBars(weeks.map(week => ({ key: week.start, seconds: week.seconds, label: `${weekRange(week.start)}, ${durationShort(week.seconds)}` })), 'is-weeks')
            axis = el('div', { className: 'tc-axis', 'aria-hidden': 'true' },
              el('span', { text: weeks.length > 1 ? dayMonthShortDate(weeks[0].start) : '' }),
              el('span', { text: CARDS_COPY.thisWeek }))
            const week = weeks.find(item => item.start === picked)
            if (week) rows = [row({ label: weekRange(week.start), value: durationShort(week.seconds), className: 'is-head' }),
              ...(booksOf.get(week.start) ?? []).map(book => bookRow(book.title, null, durationShort(book.seconds), 'reading-week-row'))]
          } else {
            sub = since ? el('div', { className: 'tc-sub', text: CARDS_COPY.since(since) }) : null
            bars = chartBars(months.map(month => ({ key: month.start, seconds: month.seconds, label: `${monthName(month.start)}, ${durationShort(month.seconds)}` })), 'is-months')
            axis = el('div', { className: 'tc-axis', 'aria-hidden': 'true' },
              el('span', { text: months.length > 1 ? monthName(months[0].start, true) : '' }),
              el('span', { text: CARDS_COPY.thisMonth }))
            const month = months.find(item => item.start === picked)
            if (month) rows = [row({ label: monthName(month.start), value: durationShort(month.seconds), className: 'is-head' }),
              ...month.books.map(book => bookRow(book.title, null, durationShort(book.seconds), 'reading-week-row'))]
          }
          const labels: Record<ReadingView, string> = { days: CARDS_COPY.byDays, weeks: CARDS_COPY.byWeeks, months: CARDS_COPY.byMonths }
          const control = offered.length > 1 ? segmented(CARDS_COPY.readingBy, offered.map(value => ({ value, label: labels[value] })), view, next => { view = next; picked = null; shownWeek = thisWeek; paint() }, { wide: true, testid: 'reading-view' }) : null
          sum.replaceChildren(...[control, figure, sub, bars, axis].filter((node): node is HTMLElement => !!node))
          detail.hidden = rows.length === 0
          detail.replaceChildren(...rows)
        }
        paint()
        body.append(el('div', { className: 'tc-g' },
          sum,
          detail,
          factsRow([
            { value: figures.last7, label: CARDS_COPY.last7 },
            { value: String(reading.finished.length), label: CARDS_COPY.finished },
            { value: `${stats.streak} ${stats.streak === 1 ? 'day' : 'days'}`, label: CARDS_COPY.streak },
          ], true)))
        const time = (bookId: string) => {
          const s = seconds.get(bookId)?.seconds ?? 0
          return s >= 60 ? durationShort(s) : ''
        }
        if (reading.readingNow.length) {
          body.append(heading(CARDS_COPY.readingNow), group(...reading.readingNow.map(book => bookRow(book.title, book.fraction ?? 0, time(book.bookId), 'reading-now-row')))!)
        }
        if (reading.finished.length) {
          body.append(heading(CARDS_COPY.finishedHeading), group(...reading.finished.map(book => {
            const entry = seconds.get(book.bookId)
            return bookRow(book.title, null, finishedValue(entry?.lastDay ?? null, entry && entry.seconds >= 60 ? entry.seconds : null), 'finished-row')
          }))!)
        }
      }
      return [navBar(card, CARDS_COPY.yourReading), body]
    },
  }
}

/** A Friends board read this recently is shown without asking again. */
const BOARD_FRESH_MS = 15_000

/**
 * The You card's rank: from the board the Leaderboard opens on as this page
 * knows it now (the tab picked here, boardMemory knownDefaultBoard), else the
 * last one shown. One source, so the You row and the board never disagree, and
 * a reopened You card never shows the other tab's rank first (21 Oct 2026:
 * "8th of 12", then "5th of 8").
 */
function shownRank(env: CardsEnv): string | null {
  const board = socialOn(env) ? knownDefaultBoard(env.session.userId) : null
  const me = board ? board.entries.find(entry => entry.me) ?? board.me : null
  return (board && rankOf(me?.rank, board.total)) || env.data.rank
}

/** How many rows a board still loading will have: the last count this page saw for the tab, else its friends, else five. */
function expectedRows(env: CardsEnv, tab: BoardTab): number {
  const known = knownBoard(env.session.userId, tab)
  if (known) {
    // As many rows as the folded board will draw (boardRows), its Show all row included.
    const view = boardRows(known.me && !known.entries.some(entry => entry.me) ? [...known.entries, known.me] : known.entries, false)
    return Math.max(1, view.rows.length + (view.toggle ? 1 : 0))
  }
  const friends = env.data.board?.friends
  return tab === 'friends' && typeof friends === 'number' ? Math.min(BOARD_SKELETON_MAX, friends + 1) : 5
}
const BOARD_SKELETON_MAX = 12

/** Rows the height of the board's own while it loads, so nothing under them moves when it arrives. */
function boardSkeleton(count: number): HTMLElement {
  const rows = Array.from({ length: Math.min(count, BOARD_SKELETON_MAX) }, () => {
    const node = row({ label: el('span', { className: 'tc-l' }, el('i', { className: 'tc-skel is-row', 'aria-hidden': 'true' })), value: el('i', { className: 'tc-skel', 'aria-hidden': 'true' }), className: 'is-av' })
    node.prepend(el('span', { className: 'tc-rank', 'aria-hidden': 'true' }), el('span', { className: 'tc-av is-s is-skel', 'aria-hidden': 'true' }))
    return node
  })
  const list = group(...rows)!
  list.dataset.testid = 'board-skeleton'
  list.setAttribute('aria-busy', 'true')
  return list
}

/**
 * 3 · Leaderboard (Friends | Everyone). A row opens that reader's profile, as
 * Find readers does (everyone on your board is someone whose profile you can
 * already open; social.ts BoardEntry); your own row opens the You card.
 */
export function leaderboardCard(env: CardsEnv): CardSpec {
  const userId = env.session.userId
  const tabOf = (data: BoardData | null | undefined): BoardTab => (data?.tab === 'everyone' ? 'everyone' : 'friends')
  // Opens on the board the cards read on open (boardMemory loadDefaultBoard):
  // the tab picked on this page; else Friends with a mutual friend (19 Oct
  // 2026); else Everyone while it is open (Anders, 15 Oct 2026); else Friends.
  // This page's board for the tab the cards open on first (the one the You card's rank reads), then the open's.
  const first = knownDefaultBoard(userId) ?? env.data.board
  let tab: BoardTab = tabOf(first)
  /** undefined: not asked yet; 'loading'; null: not available. */
  let board: BoardData | null | 'loading' | undefined
  // Every time the board opens it starts folded (top five); the tab switch folds it too.
  let expanded = false
  // Known before any board from Find readers' answer, so the tabs show from the first frame.
  let everyoneOpen = first ? first.everyoneOpen === true || tabOf(first) === 'everyone' : env.data.find?.everyoneOpen === true
  let handle: CardHandle | null = null
  // The viewer's own row took this device's flushed time (boardMemory noteOwnSeconds): show it in place.
  const stop = onBoardsChanged(() => {
    if (handle?.stack.isClosed) { stop(); return }
    if (!handle || !board || board === 'loading') return
    const known = knownBoard(userId, tabOf(board))
    if (known && known !== board) { board = known; handle.refresh() }
  })
  return {
    id: 'leaderboard',
    label: CARDS_COPY.leaderboard,
    render: card => {
      handle = card
      // Nothing read yet: the board the cards open on (sharing the request the
      // cards made on open), so the tab is known before anything is asked twice.
      // Never behind the flush (21 Oct 2026): the two go side by side.
      if (board === undefined && !first) {
        board = 'loading'
        env.syncOwnTime?.()
        void loadDefaultBoard(env.session.token, userId).then(result => {
          if (board !== 'loading') return
          board = result ?? null
          if (result) {
            tab = tabOf(result)
            everyoneOpen = result.everyoneOpen === true || tab === 'everyone'
            env.data.board = result
            const me = result.entries.find(entry => entry.me) ?? result.me
            env.data.rank = rankOf(me?.rank, result.total)
          }
          if (!card.stack.isClosed) card.refresh()
        })
      }
      if (board === undefined) {
        // The last rows this page read for this tab paint at once; a fresh read
        // follows unless they are a few seconds old, sharing a request already on its way.
        const known = knownBoard(userId, tab) ?? (env.data.board && tabOf(env.data.board) === tab ? env.data.board : null)
        board = known ?? 'loading'
        if (known?.everyoneOpen !== undefined) everyoneOpen = known.everyoneOpen === true || tab === 'everyone'
        if (!known || knownBoardAge(userId, tab) > BOARD_FRESH_MS) {
          const asked = tab
          env.syncOwnTime?.()
          // The board the cards open on is asked for as such, so it shares the open's request.
          const fresh = tabOf(knownDefaultBoard(userId)) === asked
            ? loadDefaultBoard(env.session.token, userId).then(result => (result && tabOf(result) === asked ? result : loadBoard(env.session.token, userId, asked)))
            : loadBoard(env.session.token, userId, asked)
          void fresh.then(result => {
            if (asked !== tab) return
            if (!result) {
              // No Everyone board (any more): the Friends board. A failed refresh keeps the rows shown.
              if (asked === 'everyone') { tab = 'friends'; everyoneOpen = false; board = undefined }
              else if (!known) board = null
            } else {
              board = result
              if (result.everyoneOpen !== undefined) everyoneOpen = result.everyoneOpen === true || asked === 'everyone'
              // The board the cards open on gives the You card's rank.
              if (tabOf(knownDefaultBoard(userId)) === asked) {
                env.data.board = result
                const me = result.entries.find(entry => entry.me) ?? result.me
                env.data.rank = rankOf(me?.rank, result.total)
              }
            }
            if (!card.stack.isClosed) card.refresh()
          })
        }
      }
      const body = el('div', { className: 'tc-body is-tight' })
      if (everyoneOpen) {
        body.append(segmented(CARDS_COPY.leaderboard, [{ value: 'friends', label: CARDS_COPY.friends }, { value: 'everyone', label: CARDS_COPY.everyone }], tab, value => {
          tab = value
          rememberPickedBoard(userId, value)
          // The You card's rank, and the board the cards open on, follow the tab.
          env.data.rank = shownRank(env)
          env.data.board = knownBoard(userId, value) ?? env.data.board
          board = undefined
          expanded = false
          card.refresh()
        }, { wide: true, testid: 'board-tabs' }))
      }
      if (board && board !== 'loading') {
        const rows: BoardEntry[] = [...board.entries]
        // Your own row and rank always show.
        if (board.me && !rows.some(entry => entry.me)) rows.push(board.me)
        body.append(heading(CARDS_COPY.lastSevenDays, { marginBottom: '-16px' }))
        // Top five, then the viewer; readers with no time are left out (cardsRules boardRows, 17 Nov 2026).
        const view = boardRows(rows, expanded)
        const toggle = view.toggle && row({
          label: view.toggle === 'expand' ? CARDS_COPY.boardShowAll : CARDS_COPY.boardShowTop, className: 'is-center is-more', testid: 'board-toggle',
          onClick: () => { expanded = view.toggle === 'expand'; card.refresh() },
        })
        const list = group(...view.rows.map(item => item === 'gap'
          ? el('div', { className: 'tc-r is-gap', 'aria-hidden': 'true', text: '···', dataset: { testid: 'board-gap' } })
          : boardRow(env, card, item)), toggle)
        if (list) { list.dataset.testid = 'board-rows'; body.append(list) }
        const hidden = boardHiddenLine(board.meShown, env.data.profile)
        if (hidden) body.append(el('p', { className: 'tc-foot', text: hidden, dataset: { testid: 'board-hidden' } }))
      } else if (board === null) {
        body.append(el('p', { className: 'tc-foot', style: { margin: '0 16px' }, text: CARDS_COPY.boardUnavailable }))
      } else {
        body.append(heading(CARDS_COPY.lastSevenDays, { marginBottom: '-16px' }), boardSkeleton(expectedRows(env, tab)))
      }
      body.append(group(row({ label: CARDS_COPY.findReaders, chevron: true, onClick: () => card.stack.push(findCard(env)), testid: 'board-find' }))!)
      return [navBar(card, CARDS_COPY.leaderboard), body]
    },
  }
}

function boardRow(env: CardsEnv, card: CardHandle, entry: BoardEntry): HTMLElement {
  const handle = entry.handle
  // Yours: back to the You card when the board was opened from it, else the You card on top.
  const onClick = entry.me
    ? () => { const ids = card.stack.ids; if (ids[ids.length - 2] === 'you') card.stack.back(); else card.stack.push(youCard(env)) }
    : handle ? () => card.stack.push(profileCard(env, handle, entry.name, entry.picture)) : undefined
  const node = row({ label: entry.me ? CARDS_COPY.me : entry.name, value: durationShort(entry.seconds), className: `is-av${entry.me ? ' is-me' : ''}`, testid: entry.me ? 'board-me' : 'board-row', onClick })
  node.prepend(el('span', { className: 'tc-rank', text: String(entry.rank) }), avatar(entry.picture, entry.name, env.session.token))
  return node
}

/** 4 · Find readers */
export function findCard(env: CardsEnv): CardSpec {
  let query = ''
  let results: FindRow[] | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  const relations = new Map<string, Relation>()
  /** Requests removed here, hidden at once while Find readers is read again. */
  const removed = new Set<string>()
  let status = ''
  return {
    id: 'find',
    label: CARDS_COPY.findReaders,
    live: true,
    render: card => {
      const token = env.session.token
      const data = env.data.find
      const personRow = (person: FindRow, testid: string) => {
        const relation = relations.get(person.handle) ?? person.relation
        const spec = followButton(relation)
        const extra: Node[] = []
        if (spec) {
          const action = spec.action
          const btn = button(spec.label, spec.style, action ? async () => {
            btn.disabled = true
            relations.set(person.handle, relationAfter(relation, action === 'follow'))
            card.refresh()
            const result = await socialAction(token, action, person.handle)
            if (result.ok) {
              if (result.relation) relations.set(person.handle, result.relation)
              env.reloadFind()
            } else {
              relations.set(person.handle, relation)
              status = CARDS_COPY.actionFailed
            }
            card.refresh()
          } : null, `${testid}-button`)
          extra.push(btn)
        }
        // A request can also be declined: Remove (the profile page's Remove follower; they are not told).
        if (relation === 'followed' && testid === 'following-you-row') {
          const remove = el('button', {
            type: 'button', className: 'tc-disc', html: ICONS.x, 'aria-label': CARDS_COPY.removeRequest, title: CARDS_COPY.removeRequest,
            dataset: { testid: `${testid}-remove` }, style: { flex: 'none', marginLeft: '8px' },
          }) as HTMLButtonElement
          remove.addEventListener('click', async event => {
            event.stopPropagation()
            // Gone at once; back with a line if the Worker says no.
            removed.add(person.handle)
            card.refresh()
            const result = await socialAction(token, 'remove-follower', person.handle)
            if (result.ok) env.reloadFind()
            else { removed.delete(person.handle); status = CARDS_COPY.actionFailed }
            if (!card.stack.isClosed) card.refresh()
          })
          extra.push(remove)
        }
        const node = row({ label: person.name, className: 'is-av', testid, onClick: () => card.stack.push(profileCard(env, person.handle, person.name, person.picture)), extra })
        node.prepend(avatar(person.picture, person.name, token))
        return node
      }

      // A search, not a contact field: iOS offered "AutoFill Contact" on it (15 Oct 2026).
      const input = el('input', {
        type: 'search', name: 'tc-reader-search', id: 'tc-reader-search', inputmode: 'search', placeholder: CARDS_COPY.searchPlaceholder, 'aria-label': CARDS_COPY.searchPlaceholder,
        autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'search', 'data-1p-ignore': 'true', 'data-lpignore': 'true',
      }) as HTMLInputElement
      input.value = query
      const resultsBox = el('div', { dataset: { testid: 'find-results' }, style: { display: 'contents' } })
      const browse = el('div', { style: { display: 'contents' } })
      const renderResults = () => {
        resultsBox.replaceChildren()
        if (results === null) { browse.hidden = false; return }
        browse.hidden = true
        resultsBox.append(results.length ? group(...results.map(person => personRow(person, 'find-result')))! : el('p', { className: 'tc-foot', style: { margin: '0 16px' }, text: CARDS_COPY.noSearchResult }))
      }
      input.addEventListener('input', () => {
        query = input.value
        if (timer) clearTimeout(timer)
        const q = query.trim()
        if (q.length < 2) { results = null; renderResults(); return }
        timer = setTimeout(async () => {
          const found = await searchReaders(token, q)
          if (query.trim() !== q || card.stack.isClosed) return
          // Search lists Friends and Everyone readers by name and picture (the server's rule, 19 Oct 2026).
          results = found?.results ?? []
          renderResults()
        }, 250)
      })
      const search = el('label', { className: 'tc-search', dataset: { testid: 'find-search' } }, el('span', { html: ICONS.search, style: { display: 'contents' } }), input)

      const followingYou = followingYouRows(data?.followingYou).filter(person => !removed.has(person.handle))
      // Listed here, the requests count as seen on this device (the dot on the reader's picture clears).
      if (data) markRequestsSeen(env.session.userId, data.followingYou)
      if (followingYou.length) {
        // Following you is where a follow request is accepted (by following back); the count says how many wait.
        const waiting = followBackCount(followingYou.map(person => ({ relation: relations.get(person.handle) ?? person.relation })))
        const title = heading(CARDS_COPY.followingYou)
        if (waiting > 0) {
          title.append(el('span', {
            className: 'tc-badge', text: String(waiting), 'aria-label': CARDS_COPY.waitingRequests(waiting), dataset: { testid: 'following-you-count' },
            style: { display: 'inline-grid', verticalAlign: 'middle', minWidth: '18px', height: '18px', fontSize: '11px', padding: '0 5px', marginLeft: '6px' },
          }))
        }
        browse.append(title, group(...followingYou.map(person => personRow(person, 'following-you-row')))!)
      }
      if (data?.alsoReading.length) browse.append(heading(CARDS_COPY.readingYourBooks), group(...data.alsoReading.map(person => personRow(person, 'reader-row')))!)
      const link = data?.link ?? env.data.profile?.link ?? null
      if (link) {
        const say = (text: string) => { const line = card.element.querySelector('.tc-status'); if (line) line.textContent = text }
        const copy = button(CARDS_COPY.copy, 'line', async () => {
          const ok = env.clipboard ? await env.clipboard(`https://${link}`) : await copyText(`https://${link}`)
          say(ok ? CARDS_COPY.linkCopied : '')
        }, 'invite-copy')
        const share = row({
          label: CARDS_COPY.share, chevron: true, testid: 'invite-share', onClick: async () => {
            const outcome = await shareLink(`https://${link}`, env.clipboard)
            say(outcome === 'copied' ? CARDS_COPY.linkCopied : outcome === 'failed' ? CARDS_COPY.shareUnavailable : '')
          },
        })
        browse.append(heading(CARDS_COPY.inviteReader), group(row({ label: link, extra: [copy], testid: 'invite-link' }), share)!)
      }
      const body = el('div', { className: 'tc-body' }, search, resultsBox, browse, statusLine(status))
      status = ''
      renderResults()
      return [navBar(card, CARDS_COPY.findReaders), body]
    },
  }
}

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}

async function shareLink(url: string, clipboard?: (text: string) => Promise<boolean>): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> }
  if (nav.share) {
    try { await nav.share({ url, title: CARDS_COPY.shareTitle, text: CARDS_COPY.shareText }); return 'shared' } catch (error) { return (error as { name?: string })?.name === 'AbortError' ? 'cancelled' : 'failed' }
  }
  return (await (clipboard ?? copyText)(url)) ? 'copied' : 'failed'
}

/**
 * Readers' profiles this page has read, in memory only (like the boards: they
 * describe other readers, so they are never written to this device's storage;
 * sign-out forgets them). A profile opened again paints at once and refreshes
 * behind (21 Oct 2026: its figures took a round trip every time).
 */
const knownProfiles = new Map<string, ProfilePageData>()
const profileKey = (env: CardsEnv, handle: string) => `${env.session.userId ?? ''}:${handle}`

/** Sign-out, and tests. */
export function forgetProfiles(): void {
  knownProfiles.clear()
}

/** 5 · A reader's profile (from the Leaderboard or Find readers); Unblock for a reader the viewer blocked. */
export function profileCard(env: CardsEnv, handle: string, name: string, picture: CardPicture | null): CardSpec {
  const key = profileKey(env, handle)
  /** undefined: not known yet; null: not visible (missing, Only me, hidden, blocked). */
  let data: ProfilePageData | null | undefined = knownProfiles.get(key)
  let asked = false
  /** The relation while the profile cannot be seen (follow from a link still works). */
  let unseen: Relation | null = null
  /** A follow or unfollow on its way: the button already says what it leads to. */
  let pending: Relation | null = null
  let expanded = false
  let status = ''
  /** Set while the viewer has blocked this reader (their profile answers 404): the card offers Unblock. */
  let blockedId: string | null = null
  const read = async (card: CardHandle) => {
    const result = await fetchProfile(env.session.token, handle)
    data = result?.profile ?? null
    if (data) knownProfiles.set(key, data)
    else {
      knownProfiles.delete(key)
      blockedId = await blockedReaderId(env.session.token, handle)
    }
    if (!card.stack.isClosed) card.refresh()
  }
  return {
    id: 'profile',
    label: name,
    render: card => {
      const token = env.session.token
      if (!asked) { asked = true; void read(card) }
      const current = data ?? null
      // Not known yet: no guessed button and no figures, only their places (nothing moves when they come).
      const loading = data === undefined
      const bg = el('div', { className: 'tc-hero-bg' })
      paintBanner(bg, current?.banner ?? { src: LIBRARY_BACKGROUND }, token)
      const back = el('button', { type: 'button', className: 'tc-disc is-b', 'aria-label': 'Back', html: ICONS.back, dataset: { testid: 'card-back' }, onclick: () => card.stack.back() })
      const pic = el('span', { className: 'tc-av', 'aria-hidden': 'true' })
      paintPicture(pic, current?.picture ?? picture, current?.name ?? name, token)
      const relation: Relation | null = pending ?? (current ? current.relation : unseen ?? 'stranger')
      const who = el('div', { className: 'tc-who' }, pic,
        el('span', { className: 'tc-nm' }, el('b', { text: current?.name ?? name }), current?.followsYou ? el('span', { text: CARDS_COPY.followsYou }) : null))
      const spec = followButton(relation)
      if (blockedId) {
        const id = blockedId
        const unblock = button(CARDS_COPY.unblock, 'line', async () => {
          // At once: the card is no longer blocked; back to Unblock if the Worker says no.
          blockedId = null
          card.refresh()
          if (await unblockReader(token, id)) await read(card)
          else { blockedId = id; status = CARDS_COPY.actionFailed; card.refresh() }
        }, 'profile-unblock')
        who.append(unblock)
      } else if (loading) {
        // The button's place, kept for it: never "Follow" for a friend while their profile loads.
        const placeholder = button(followButton('stranger')!.label, 'line', null, 'profile-follow-pending')
        placeholder.style.visibility = 'hidden'
        placeholder.setAttribute('aria-hidden', 'true')
        who.append(placeholder)
      } else if (spec) {
        const action = spec.action
        const btn = button(spec.label, spec.style, action ? async () => {
          // At once: the button says what the tap leads to; the Worker's answer settles it.
          const before = relation
          pending = relationAfter(before, action === 'follow')
          card.refresh()
          const result = await socialAction(token, action, handle)
          if (!result.ok) {
            pending = null
            status = CARDS_COPY.actionFailed
          } else {
            unseen = result.relation ?? pending
            if (current) { current.relation = unseen; knownProfiles.set(key, current) }
            pending = null
            env.reloadFind()
            // Following may open a Friends profile, unfollowing may close it: read it again, behind.
            void read(card)
          }
          if (!card.stack.isClosed) card.refresh()
        } : null, 'profile-follow')
        if (pending) btn.setAttribute('aria-busy', 'true')
        who.append(btn)
      }
      const hero = el('div', { className: 'tc-hero' }, bg, back, heroClose(card), who)
      const body = el('div', { className: 'tc-body is-under-hero', dataset: { testid: 'profile-body' } })
      const view = current ? readerCardView(current) : null
      if (loading) {
        body.append(el('div', { className: 'tc-g', dataset: { testid: 'profile-facts-skeleton' }, 'aria-busy': 'true' },
          el('div', { className: 'tc-three' }, ...[0, 1, 2].map(() => el('div', {}, el('b', {}, el('i', { className: 'tc-skel', 'aria-hidden': 'true' })), el('span', { html: '&nbsp;' }))))))
      } else if (view && !view.limited) {
        const facts = factsRow(view.facts, false)
        if (facts) body.append(el('div', { className: 'tc-g' }, facts))
        if (view.readingNow) {
          body.append(heading(CARDS_COPY.readingNow), group(...view.readingNow.map(book => bookRow(book.title, chapterFraction(book.progress), book.progress ?? book.hours ?? '', 'profile-now-row')))!)
        }
        if (view.finished) {
          const shown = expanded ? view.finished : view.finished.slice(0, 2)
          const rest = view.finished.length - shown.length
          body.append(heading(CARDS_COPY.finishedHeading), group(
            ...shown.map(book => bookRow(book.title, null, book.hours ?? '', 'profile-finished-row')),
            rest > 0 ? row({ label: CARDS_COPY.more(rest), chevron: true, onClick: () => { expanded = true; card.refresh() }, testid: 'profile-more' }) : null,
          )!)
        }
      }
      body.append(statusLine(status))
      status = ''
      return [hero, body]
    },
  }
}

/** 6 · Settings */
export function settingsCard(env: CardsEnv): CardSpec {
  let status = ''
  /** Change password: sending, then the confirmation line under the row (kept while the card is open). */
  let sendingReset = false
  let resetStatus = ''
  return {
    id: 'settings',
    label: CARDS_COPY.settings,
    live: true,
    render: card => {
      const body = el('div', { className: 'tc-body', dataset: { testid: 'settings-body' } })
      const profile = env.data.profile
      const post = async (patch: Record<string, unknown>, undo: () => void) => {
        const saved = await saveProfile(env.session.token, patch)
        if (saved.ok) env.data.profile = saved.profile
        else { undo(); status = saved.message || CARDS_COPY.saveFailed }
        env.changed()
      }
      if (profile) {
        const setPrivacy = (change: Partial<PrivacyFields>) => {
          const before = env.data.profile
          if (!before) return
          const { next, patch } = privacyChange(before, change)
          if (!Object.keys(patch).length) return
          env.data.profile = { ...before, ...next }
          env.changed()
          // A choice of who can see you also marks the profile set up (as the You page did).
          void post('visibility' in patch ? { ...patch, setUp: true } : patch, () => { env.data.profile = before })
        }
        const withInfo = (text: string, tip: readonly [string, string], testid: string) => {
          const info = el('button', { type: 'button', className: 'tc-info', 'aria-label': `About ${text}`, text: 'i', dataset: { testid } })
          info.addEventListener('click', event => {
            event.stopPropagation()
            openTip(body, info.closest('.tc-r') as HTMLElement, info, tip)
          })
          return el('span', { className: 'tc-l' }, el('span', { className: 'tc-lt', text }), info)
        }
        const allowed = leaderboardAllowed(profile)
        // Who can see you, show reading and time, the leaderboard: a set-up profile's only (option B).
        if (socialEnabledFor(profile)) body.append(group(
          row({
            label: withInfo(CARDS_COPY.profile, CARDS_COPY.tipProfile, 'info-profile'), className: 'is-seg', testid: 'settings-visibility-row',
            extra: [segmented<Visibility>(CARDS_COPY.profile, [{ value: 'only_me', label: CARDS_COPY.onlyMe }, { value: 'friends', label: CARDS_COPY.friends }, { value: 'everyone', label: CARDS_COPY.everyone }], profile.visibility, value => setPrivacy({ visibility: value }), { testid: 'settings-visibility' })],
          }),
          row({ label: CARDS_COPY.showReading, className: 'is-seg', extra: [toggle(CARDS_COPY.showReading, profile.showReading, true, () => setPrivacy({ showReading: !profile.showReading }), 'settings-show-reading')] }),
          row({ label: CARDS_COPY.showTime, className: 'is-seg', extra: [toggle(CARDS_COPY.showTime, profile.showTime, true, () => setPrivacy({ showTime: !profile.showTime }), 'settings-show-time')] }),
          row({
            label: withInfo(CARDS_COPY.leaderboard, CARDS_COPY.tipLeaderboard, 'info-leaderboard'), className: `is-seg${allowed ? '' : ' tc-dim'}`, testid: 'settings-leaderboard-row',
            extra: [toggle(CARDS_COPY.leaderboard, allowed && profile.onLeaderboard, allowed, () => setPrivacy({ onLeaderboard: !profile.onLeaderboard }), 'settings-leaderboard')],
          }),
        )!)
        const languages = profile.readingLanguages ?? ['en']
        const chooseLanguage = (language: ReadingLanguage) => {
          const before = env.data.profile
          if (!before) return
          const next = toggleReadingLanguage(languages, language)
          if (next.join() === languages.join()) return
          env.data.profile = { ...before, readingLanguages: next }
          rememberReadingLanguages(next)
          env.changed()
          void post({ readingLanguages: next }, () => { env.data.profile = before; rememberReadingLanguages(before.readingLanguages ?? ['en']) })
        }
        // Labelled chips (onboarding v3): two bare switches read "I read in ◯ ◯" (scan 2 Nov 2026).
        body.append(group(row({ label: CARDS_COPY.languages, className: 'is-seg', extra: [el('span', { className: 'tc-chips', role: 'group', 'aria-label': CARDS_COPY.languages },
          chip('English', languages.includes('en'), () => chooseLanguage('en'), 'settings-language-en'),
          chip('Dansk', languages.includes('da'), () => chooseLanguage('da'), 'settings-language-da'))] }))!)
        // An unchosen 'modern' is the column default: for a reader who started after 16 Dec 2026 books open in
        // Original, so Settings shows Original (as effectiveNewBooksOpenIn).
        const shownNewBooks: NewBooksOpenIn = profile.newBooksOpenIn === 'modern' && !newBooksOpenInChosen() && !readerBeforeOriginalDefault() ? 'human' : profile.newBooksOpenIn
        const chooseNewBooks = (value: NewBooksOpenIn) => {
          const before = env.data.profile
          if (!before) return
          const chosenBefore = newBooksOpenInChosen()
          env.data.profile = { ...before, newBooksOpenIn: value }
          rememberNewBooksOpenIn(value)
          rememberNewBooksOpenInChosen(true)
          env.changed()
          void post({ newBooksOpenIn: value }, () => { env.data.profile = before; rememberNewBooksOpenIn(before.newBooksOpenIn); rememberNewBooksOpenInChosen(chosenBefore) })
        }
        body.append(group(row({ label: CARDS_COPY.newBooksOpenIn, className: 'is-seg', extra: [segmented<NewBooksOpenIn>(CARDS_COPY.newBooksOpenIn, [{ value: 'modern', label: CARDS_COPY.modern }, { value: 'human', label: CARDS_COPY.original }], shownNewBooks, chooseNewBooks, { testid: 'settings-new-books' })] }))!,
          el('p', { className: 'tc-foot', text: CARDS_COPY.newBooksFoot }))
        // Reading emails: asked here now, not on the sign-in sheet (onboarding v3). Never on by default.
        const chooseEmails = () => {
          const before = env.data.profile
          if (!before) return
          env.data.profile = { ...before, emailOptIn: !before.emailOptIn }
          env.changed()
          void post({ emailOptIn: !before.emailOptIn }, () => { env.data.profile = before })
        }
        body.append(group(row({ label: CARDS_COPY.readingEmails, className: 'is-seg', extra: [toggle(CARDS_COPY.readingEmails, profile.emailOptIn === true, true, chooseEmails, 'settings-reading-emails')] }))!,
          el('p', { className: 'tc-foot', text: EMAIL_CONSENT_TEXT }))
      }
      const password = env.session.email ? row({
        label: CARDS_COPY.password, chevron: true, testid: 'settings-password', onClick: async () => {
          if (sendingReset) return
          sendingReset = true
          resetStatus = ''
          card.refresh()
          try { resetStatus = await env.resetPassword() } catch { resetStatus = CARDS_COPY.actionFailed }
          sendingReset = false
          if (card.stack.isClosed) return
          card.refresh()
          // The line sits under the row, in view, not at the foot of a card taller than the screen.
          card.element.querySelector<HTMLElement>('[data-testid="settings-password-status"]')?.scrollIntoView?.({ block: 'nearest' })
        },
      }) as HTMLButtonElement : null
      if (password && sendingReset) { password.disabled = true; password.setAttribute('aria-busy', 'true') }
      body.append(group(
        row({ label: CARDS_COPY.account, value: planWord(env).replace('first month free', 'first\u00a0month\u00a0free'), className: 'is-plan', chevron: true, onClick: () => card.stack.push(accountCard(env)), testid: 'settings-account' }),
        env.session.email ? row({ label: CARDS_COPY.email, value: shortEmail(env.session.email), testid: 'settings-email' }) : null,
        password,
      )!)
      if (password) {
        const line = statusLine(resetStatus)
        line.dataset.testid = 'settings-password-status'
        body.append(line)
      }
      body.append(group(row({ label: CARDS_COPY.signOut, className: 'is-center', onClick: () => void flushBeforeSignOut().then(() => env.signOut()), testid: 'settings-sign-out' }))!)
      body.append(statusLine(status))
      status = ''
      return [navBar(card, CARDS_COPY.settings), body]
    },
  }
}

/** Where a store build would have sold something: the words alone, not a button (src/utils/storeBuild.ts). */
function notIncludedRow(testid: string): HTMLElement {
  return row({ label: NOT_INCLUDED_IN_ACCOUNT, testid })
}

/** Behind Settings → Account: the plan, changing it, and deleting the account. */
export function accountCard(env: CardsEnv): CardSpec {
  let confirming = false
  let deleting = false
  let status = ''
  return {
    id: 'account',
    label: CARDS_COPY.account,
    live: true,
    render: card => {
      const token = env.session.token
      const premium = env.data.plan === 'premium'
      const body = el('div', { className: 'tc-body' })
      // Manage (Stripe's portal) only with a Stripe subscription to manage; Premium by
      // grant has none, and its portal would say "No payment method": the plan row alone.
      const freeMonth = !env.data.lifetime && inFreeMonth(env)
      const offered = premium && !freeMonth
        ? (env.data.billing ? [row({
          label: CARDS_COPY.manage, chevron: true, testid: 'account-manage', onClick: async () => {
            const url = await openBillingPortal(token)
            if (url) env.navigate(url)
            else { status = CARDS_COPY.actionFailed; card.refresh() }
          },
        })] : [])
        : env.data.intervals.map(interval => row({
          label: interval === 'year' ? CARDS_COPY.yearly : CARDS_COPY.monthly,
          value: interval === 'year' ? CARDS_COPY.yearlyPrice : CARDS_COPY.monthlyPrice,
          chevron: true,
          testid: `account-plan-${interval}`,
          onClick: async () => {
            try { env.navigate(await startPremiumCheckout(token, interval)) } catch { status = CARDS_COPY.paymentFailed; card.refresh() }
          },
        }))
      // A store build shows no plan, price or billing link (src/utils/storeBuild.ts): a plan on sale becomes one
      // "Not included in your account" row; a paid plan keeps its plan row without Stripe's Manage.
      const plans = !STORE_BUILD ? offered : premium && !freeMonth ? [] : offered.length ? [notIncludedRow('account-not-included')] : []
      const lifetime = premium && env.data.lifetime === true
      body.append(group(row({ label: lifetime || freeMonth ? planWord(env) : premium ? CARDS_COPY.premiumAccount : CARDS_COPY.freeAccount, testid: 'account-plan' }), ...plans)!)
      const billing = !STORE_BUILD && freeMonth && plans.length ? billingStartLine(env) : ''
      if (billing) body.append(el('p', { className: 'tc-foot', text: billing, dataset: { testid: 'account-billing-start' } }))
      const returned = paymentLine(env, 'account')
      if (returned) {
        const line = statusLine(returned)
        line.dataset.testid = 'payment-return'
        body.append(line)
      }
      if (confirming) {
        body.append(
          el('p', { className: 'tc-foot', style: { margin: '0 16px -16px' }, text: CARDS_COPY.deleteConfirm }),
          group(
            row({ label: CARDS_COPY.cancel, className: 'is-center', onClick: () => { if (deleting) return; confirming = false; card.refresh() }, testid: 'account-delete-cancel' }),
            // Deleted at once (privacy notice, "Data retention and deletion"), then signed out to the front page.
            // The deletion takes several seconds: the row says so at once, and nothing can be tapped twice
            // (Anders, 2 Nov 2026: "nothing happened when I clicked it").
            row({
              label: deleting ? CARDS_COPY.deletingAccount : CARDS_COPY.deleteAccount, className: 'is-center', testid: 'account-delete-confirm', onClick: async () => {
                if (deleting || !env.session.userId) return
                deleting = true
                card.refresh()
                const deleted = await deleteOwnAccount(token, env.session.userId)
                if (deleted) { await env.signOut('/'); return }
                deleting = false
                status = CARDS_COPY.actionFailed
                card.refresh()
              },
            }),
          )!,
        )
        if (deleting) body.querySelectorAll<HTMLButtonElement>('[data-testid="account-delete-confirm"], [data-testid="account-delete-cancel"]').forEach(button => { button.disabled = true; button.setAttribute('aria-busy', 'true') })
      } else {
        body.append(group(row({ label: CARDS_COPY.deleteAccount, className: 'is-center', onClick: () => { confirming = true; card.refresh() }, testid: 'account-delete' }))!)
      }
      body.append(statusLine(status))
      status = ''
      return [navBar(card, CARDS_COPY.account), body]
    },
  }
}

// ===== Pictures and backgrounds =====

export interface PictureChoice { kind: PictureKind; value: string; src: string; pos: string }

/** The 4 × 2 grid: details from the library's paintings (the picture sets, then more covers). */
export function pictureChoices(): PictureChoice[] {
  const sets = PICTURE_SETS.map(set => ({ kind: 'set' as PictureKind, value: set.id, src: set.cover, pos: set.pos }))
  const used = new Set(PICTURE_SETS.map(set => set.bookId))
  const preferred = ['frankenstein', 'iliad', 'notes-from-underground']
  const covers = [...preferred, ...COVER_BOOK_IDS.filter(id => !preferred.includes(id))]
    .filter(id => COVER_BOOK_IDS.includes(id) && !used.has(id))
    .map(id => {
      const view = pictureView('cover', id, '')
      return { kind: 'cover' as PictureKind, value: id, src: view.kind === 'image' ? view.src : '', pos: view.kind === 'image' ? view.pos : '50% 38%' }
    })
  return [...sets, ...covers].slice(0, 8)
}

export function pictureCard(env: CardsEnv): CardSpec {
  const current = env.data.profile?.picture
  let chosen = current && (current.kind === 'set' || current.kind === 'cover') ? `${current.kind}:${current.value}` : ''
  let status = ''
  return {
    id: 'picture',
    label: CARDS_COPY.choosePicture,
    render: card => {
      const grid = el('div', { className: 'tc-grid4', role: 'radiogroup', 'aria-label': CARDS_COPY.choosePicture, dataset: { testid: 'picture-grid' } })
      for (const choice of pictureChoices()) {
        const key = `${choice.kind}:${choice.value}`
        const option = el('button', { type: 'button', role: 'radio', 'aria-checked': String(key === chosen), 'aria-label': choice.value, onclick: () => { chosen = key; card.refresh() } })
        option.style.backgroundImage = `url("${choice.src}")`
        option.style.backgroundPosition = choice.pos
        grid.append(option)
      }
      const use = button(CARDS_COPY.useThisPicture, 'fill', async () => {
        if (!chosen) return
        const [kind, value] = chosen.split(':') as [PictureKind, string]
        use.disabled = true
        const saved = await saveProfile(env.session.token, { picture: { kind, value }, ...(socialProfile(env) ? { setUp: true } : {}) })
        if (saved.ok) {
          env.data.profile = saved.profile
          env.changed()
          card.stack.back()
        } else {
          status = saved.message || CARDS_COPY.saveFailed
          card.refresh()
        }
      }, 'picture-use')
      use.classList.add('is-wide')
      if (!chosen) use.disabled = true
      const body = el('div', { className: 'tc-body is-tight' }, el('div', { className: 'tc-g' }, grid), use, statusLine(status))
      status = ''
      return [navBar(card, CARDS_COPY.choosePicture), body]
    },
  }
}

export function backgroundCard(env: CardsEnv): CardSpec {
  let status = ''
  return {
    id: 'background',
    label: CARDS_COPY.chooseBackground,
    render: card => {
      const current = env.data.profile?.background
      const grid = el('div', { className: 'tc-grid4 is-scenes', role: 'radiogroup', 'aria-label': CARDS_COPY.chooseBackground, dataset: { testid: 'background-grid' } })
      const choices: Array<{ kind: BackgroundKind; value: string | null; src: string }> = [
        ...PICTURE_SETS.map(set => ({ kind: 'set' as BackgroundKind, value: set.id, src: set.room })),
        { kind: 'library', value: null, src: LIBRARY_BACKGROUND },
      ]
      for (const choice of choices) {
        const on = current ? current.kind === choice.kind && (choice.kind === 'library' || current.value === choice.value) : choice.kind === 'library'
        const option = el('button', {
          type: 'button', role: 'radio', 'aria-checked': String(on), 'aria-label': choice.value ?? 'library',
          onclick: async () => {
            const saved = await saveProfile(env.session.token, { background: { kind: choice.kind, value: choice.value }, setUp: true })
            if (saved.ok) { env.data.profile = saved.profile; env.changed(); card.stack.back() } else { status = saved.message || CARDS_COPY.saveFailed; card.refresh() }
          },
        })
        option.style.backgroundImage = `url("${choice.src}")`
        grid.append(option)
      }
      grid.style.gridTemplateColumns = 'repeat(3, 1fr)'
      const body = el('div', { className: 'tc-body is-tight' }, el('div', { className: 'tc-g' }, grid), statusLine(status))
      status = ''
      return [navBar(card, CARDS_COPY.chooseBackground), body]
    },
  }
}

export { followBackCount, CardStack }
