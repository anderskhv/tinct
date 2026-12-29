/**
 * A new reader's one screen (Anders, 26 Dec 2026): what to call them, their picture, and the languages they read in.
 * It comes straight after sign-up, on the sign-in page, and then they go on to their book or the library; someone who
 * closed the page before answering is asked in the library. Skip and Escape leave it, and it is asked once.
 *
 * - Only accounts made since sign-up became one step (the Worker's `askNewReader`), in the new design.
 * - Name and picture are private. Nothing here sets a profile up (friends, the leaderboard).
 * - Which version a book opens in is not asked: books open in Original, and each book has its versions.
 */
import {
  chooseGooglePhoto, photoInMemory, photoUploadMessage, preparePhoto, privateImageUrl, rememberReadingLanguages, saveProfile, uploadProfileImage, type OwnProfile, type ProfileResult,
} from './socialClient'
import { PICTURE_SETS, initialOf, pictureView, type PictureKind, type PictureView } from './profileRules'
import { croppedPicture } from './avatarCrops'
import { FIRST_PICTURE, ownName, ownPicture } from './ownProfileView'
import { PHOTO_COPY } from './photoFile'
import { photoAccept } from './photoAccept'
import { trackFunnelNow } from '../utils/funnel'
import { REQUESTABLE_LANGUAGES, initialReadingLanguages, toggleReadingLanguage, type ReadingLanguage } from './readingLanguages'

export const NEW_READER_COPY = {
  skip: 'Skip', title: 'What should we call you?', namePlaceholder: 'Your name', nameLabel: 'Your name', picture: 'Picture',
  languages: 'Languages you read',
  missing: 'Don’t see yours? Tell us which', pick: 'Choose a language', other: 'Another language', noted: 'Thanks, noted.',
  note: 'Your name and picture are private. You see them in your library and on your profile.',
  saving: 'Saving…', toLibrary: 'Go to the library', toBook: 'Back to your book',
  failed: 'That could not be saved. Please try again.',
  upload: 'Upload a picture', google: 'Your Google photo', initial: 'Your initial',
} as const

const LANGUAGES: ReadonlyArray<[ReadingLanguage, string]> = [['en', 'English'], ['da', 'Dansk']]

export interface NewReaderQuestions {
  token: () => string
  profile: OwnProfile
  /** Still this reader's browser. */
  signedIn: () => boolean
  /** The name or picture was saved. */
  changed?: (profile: OwnProfile) => void
  /** Closed, answered or skipped. */
  done?: () => void
  /** They signed up from inside a book and go back to it. */
  toBook?: boolean
}

const STYLE = `
.nq{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:hidden;color:#14110d;color-scheme:light;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-text-size-adjust:100%}
.nq::backdrop{background:rgba(8,10,8,.55)}
.nq *{box-sizing:border-box}
.nq-sheet{position:absolute;left:0;right:0;bottom:var(--nq-kb,0px);max-height:calc(var(--nq-vh,100dvh) - 20px);display:flex;flex-direction:column;background:#f7f3ea;border-radius:20px 20px 0 0;box-shadow:0 -20px 60px rgba(0,0,0,.4);animation:nq-up .28s cubic-bezier(.2,.8,.2,1)}
.nq-scroll{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px 20px 0}
.nq-foot{flex:none;padding:18px 20px calc(24px + env(safe-area-inset-bottom,0px))}
.nq-top{display:flex;justify-content:flex-end;min-height:44px}
.nq button{font:inherit;color:inherit;letter-spacing:normal;text-transform:none;cursor:pointer}
.nq-link{min-width:44px;min-height:44px;margin:0 -8px;padding:0 8px;border:0;background:none;color:#1f4a5c;font-weight:500}
.nq .nq-link{color:#1f4a5c;font-weight:500}
.nq h2{margin:8px 0 18px;font:600 31px/1.15 "EB Garamond",Georgia,serif;letter-spacing:normal;color:inherit;text-wrap:balance}
.nq h2:focus{outline:none}
.nq-who{display:flex;align-items:center;gap:16px}
.nq-disc{display:inline-grid;place-items:center;flex:none;width:50px;height:50px;border-radius:50%;background:#d9d2c3 center/cover no-repeat;color:#ecdcab;font:600 25px/1 "EB Garamond",Georgia,serif;overflow:hidden}
.nq-disc.is-big{width:84px;height:84px;font-size:42px}
.nq-disc.is-init{background:linear-gradient(150deg,#345038,#18241a)}
.nq-name{flex:1;min-width:0;height:54px;margin:0;padding:0 16px;border:1px solid #8f8676;border-radius:12px;background:#fffdf8;color:#14110d;font:18px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-appearance:none;appearance:none}
.nq-name::placeholder{color:#756c5e;opacity:1}
.nq-name:focus{outline:2px solid #1f4a5c;outline-offset:-1px;border-color:#1f4a5c}
.nq-label{margin:20px 0 6px;font-size:15px;color:#574f42}
.nq-discs{display:flex;gap:9px;margin:0 -20px;padding:4px 20px;border:0;overflow-x:auto;scrollbar-width:none;min-width:0}
.nq-discs::-webkit-scrollbar{display:none}
.nq-discs label{position:relative;flex:none;border-radius:50%;line-height:0;cursor:pointer}
.nq input[type=radio],.nq input[type=file]{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
.nq-discs input:checked+.nq-disc{box-shadow:0 0 0 2px #f7f3ea,0 0 0 4px #14110d}
.nq-discs input:focus-visible+.nq-disc{outline:2px solid #1f4a5c;outline-offset:5px}
.nq-up{flex:none;width:50px;height:50px;padding:0;border:1.5px dashed #8f8676;border-radius:50%;background:none;display:grid;place-items:center}
.nq-up svg{width:20px;fill:none;stroke:#574f42;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.nq-fine{margin:16px 0 0;font-size:14px;line-height:1.45;color:#574f42;text-wrap:pretty}
.nq-fine i{font-style:italic}
.nq-status{margin:12px 0 0;font-size:14px;color:#8a2b1a}.nq-status:empty{display:none}
.nq .nq-go{display:block;width:100%;min-height:50px;border:0;border-radius:999px;background:#14110d;color:#f7f3ea;font-weight:600}
.nq .nq-go:disabled{opacity:.6;cursor:default}
.nq button:focus-visible{outline:2px solid #1f4a5c;outline-offset:3px}
.nq-langs{display:flex;gap:9px;margin:0;padding:0;border:0}
.nq .nq-lang{min-height:44px;padding:0 20px;border:1px solid #8f8676;border-radius:999px;background:#fffdf8;color:#14110d}
.nq .nq-lang[aria-pressed=true]{background:#14110d;border-color:#14110d;color:#f7f3ea;font-weight:600}
.nq-ask{position:relative;display:inline-flex;align-items:center;min-height:44px;color:#1f4a5c;font-size:15px;cursor:pointer}
.nq-ask>span:first-child{text-decoration:underline;text-underline-offset:3px}
.nq-ask select{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;font-size:16px;cursor:pointer}
.nq-ask:focus-within{outline:2px solid #1f4a5c;outline-offset:2px;border-radius:4px}
.nq-ask.is-noted{color:#574f42}.nq-ask.is-noted>span:first-child{text-decoration:none}
.nq.has-kb .nq-ask,.nq.has-kb .nq-label,.nq.has-kb .nq-discs,.nq.has-kb .nq-langs{display:none}
.nq.has-kb .nq-top{min-height:36px}.nq.has-kb h2{margin:4px 0 12px}.nq.has-kb .nq-fine{margin-top:12px}
.nq.has-kb .nq-foot{padding:14px 20px 16px}
@media(min-width:700px) and (min-height:500px){
.nq-sheet{left:50%;right:auto;bottom:auto;top:50%;translate:-50% -50%;width:520px;max-height:calc(100dvh - 48px);border-radius:18px;box-shadow:0 30px 80px rgba(0,0,0,.6);animation-name:nq-in}
.nq-scroll{padding:22px 36px 0}.nq-foot{padding:20px 36px 34px}
.nq h2{font-size:34px}.nq-discs{margin:0 -4px;padding:4px;gap:6px;flex-wrap:wrap}.nq-discs .nq-disc,.nq-up{width:44px;height:44px;font-size:22px}}
@media(max-height:499px) and (min-width:560px){.nq-sheet{left:max(0px,calc(50% - 360px));right:max(0px,calc(50% - 360px))}}
@keyframes nq-up{from{transform:translateY(40px);opacity:0}}
@keyframes nq-in{from{opacity:0}}
@media(prefers-reduced-motion:reduce){.nq-sheet{animation:none}}
html[data-eink="true"] .nq-sheet{background:#fff;box-shadow:0 0 0 1px #111;animation:none}
`

type Pick_ = { id: string; label: string; view: PictureView; blob?: string; save: () => Promise<ProfileResult> | null }

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag)
  if (className) made.className = className
  if (text) made.textContent = text
  return made
}

const PAINTINGS: Array<{ kind: PictureKind; value: string; label: string }> = [
  { kind: 'cover', value: FIRST_PICTURE.value, label: 'Frankenstein' },
  ...(['stoic', 'at-sea', 'florence', 'petersburg', 'longbourn'] as const)
    .map(id => PICTURE_SETS.find(set => set.id === id))
    .filter(set => set !== undefined)
    .map(set => ({ kind: 'set' as PictureKind, value: set.id, label: set.label })),
]

let shown = false

/** Seen in this tab: a save that failed or is still on its way does not bring the screen back on the next page. */
const SEEN_KEY = 'tinct:new-reader-asked'
function seenHere(): boolean {
  try { return sessionStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}
function answeredHere(): void {
  try { sessionStorage.setItem(SEEN_KEY, '1') } catch { /* private mode: the account's own mark holds */ }
}

/** Ask now, or when the reader is next at the library: not over an open book, a card or another dialog. */
export function askWhenLibraryIsFree(questions: NewReaderQuestions, wait = 400): void {
  const busy = () => document.documentElement.classList.contains('reader-open') || document.hidden
    || Boolean(document.querySelector('iframe[data-tinct-reader],dialog[open],.tcards,.social-prompt,.flybook,[data-screen-back]:not([hidden])'))
  const look = () => {
    if (shown || seenHere() || !questions.signedIn()) return
    if (busy()) { setTimeout(look, 700); return }
    openNewReaderQuestions(questions)
  }
  setTimeout(look, wait)
}

export function openNewReaderQuestions({ token, profile: first, signedIn, changed, done, toBook = false }: NewReaderQuestions): HTMLDialogElement | null {
  if (shown || typeof HTMLDialogElement !== 'function') return null
  shown = true
  let profile = first
  const style = node('style')
  style.textContent = STYLE
  document.head.append(style)
  const dialog = node('dialog', 'nq')
  dialog.dataset.testid = 'new-reader'
  dialog.setAttribute('aria-labelledby', 'nq-title')

  // ===== The keyboard: the sheet stands on it, its button in view =====
  const viewport = window.visualViewport
  const fit = () => {
    const typing = document.activeElement?.classList.contains('nq-name') === true
    const zoomed = (viewport?.scale ?? 1) > 1.01
    const inset = viewport && !zoomed ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)) : 0
    const up = typing && inset > 80
    dialog.classList.toggle('has-kb', up)
    dialog.style.setProperty('--nq-kb', `${up ? inset : 0}px`)
    if (up && viewport) dialog.style.setProperty('--nq-vh', `${Math.round(viewport.height)}px`)
    else dialog.style.removeProperty('--nq-vh')
  }
  viewport?.addEventListener('resize', fit)
  viewport?.addEventListener('scroll', fit)

  const blobs: string[] = []
  let wanted = ''
  const close = () => {
    answeredHere()
    if (wanted) trackFunnelNow('language_requested', { language: wanted })
    viewport?.removeEventListener('resize', fit)
    viewport?.removeEventListener('scroll', fit)
    dialog.close()
    dialog.remove()
    style.remove()
    for (const url of blobs) URL.revokeObjectURL(url)
  }

  let languages: ReadingLanguage[] = (profile.readingLanguages?.length ?? 0) > 1 ? [...profile.readingLanguages!] : initialReadingLanguages(navigator.languages ?? [])
  /** Asked, once. Not saved, it comes back at another visit. */
  const skip = () => {
    if (saving) return
    close()
    if (!signedIn()) { done?.(); return }
    // The next page reads the profile at once, and Safari drops a save the page leaves behind: wait for it, briefly.
    const saved = saveProfile(token(), { prompted: true }, (url, init) => fetch(url, { ...init, keepalive: true }))
    void Promise.race([saved, new Promise(resolve => setTimeout(resolve, 2000))]).then(() => done?.())
  }
  dialog.addEventListener('cancel', event => { event.preventDefault(); skip() })

  let saving = false
  let name = ownName(profile)
  let picked: string | null = null
  let uploaded: { view: PictureView; blob: string; image: Blob } | null = null

  const own = ownPicture(profile)
  const ownKey = `${own.kind}:${own.value ?? ''}`
  const savePicture = (kind: PictureKind, value?: string) => () => saveProfile(token(), { picture: { kind, ...(value ? { value } : {}) } })
  const choices = (): Pick_[] => {
    const list: Pick_[] = []
    if (uploaded) { const { view, image } = uploaded; list.push({ id: 'upload', label: NEW_READER_COPY.upload, view, blob: uploaded.blob, save: () => uploadProfileImage(token(), 'picture', image) }) }
    // A stored photo they already have (the questions came back after the first was answered).
    if (own.kind === 'upload' || own.kind === 'google') list.push({ id: 'own', label: NEW_READER_COPY.picture, view: pictureView(own.kind, own.value, name, own.url), save: () => null })
    // api-path-ok: a private image; privateImageUrl() fetches it through apiUrl().
    else if (profile.googlePhoto) list.push({ id: 'google', label: NEW_READER_COPY.google, view: { kind: 'image', src: '/api/profile/google-photo', pos: '50% 50%', cover: false, private: true }, save: () => chooseGooglePhoto(token()) })
    if (name.trim()) list.push({ id: 'initial:', label: NEW_READER_COPY.initial, view: { kind: 'initial', initial: initialOf(name) }, save: savePicture('initial') })
    // The painting of the book they signed up in, when it is not among these.
    const paintings = [...PAINTINGS]
    if (own.kind === 'cover' && own.value && own.value !== FIRST_PICTURE.value) paintings.unshift({ kind: 'cover', value: own.value, label: own.value.replace(/-/g, ' ') })
    for (const { kind, value, label } of paintings) list.push({ id: `${kind}:${value}`, label, view: pictureView(kind, value, ''), save: savePicture(kind, value) })
    return list
  }
  /** Until one is picked: their photo, else the initial once there is a name, else the painting they have. */
  const current = (list: Pick_[]): Pick_ => list.find(item => item.id === picked)
    ?? list.find(item => item.id === 'own' || item.id === 'google') ?? (name.trim() ? list.find(item => item.id === 'initial:') : undefined)
    ?? list.find(item => item.id === ownKey) ?? list[list.length - PAINTINGS.length]

  const paint = (disc: HTMLElement, item: Pick_, size: 's' | 'l') => {
    disc.className = `nq-disc${size === 'l' && disc.dataset.big ? ' is-big' : ''}`
    disc.textContent = ''
    disc.removeAttribute('style')
    if (item.view.kind === 'initial') { disc.classList.add('is-init'); disc.textContent = item.view.initial; return }
    const view = croppedPicture(item.view, size)
    if (view.cover) disc.style.backgroundSize = '260% auto'
    disc.style.backgroundPosition = view.pos
    if (item.blob) disc.style.backgroundImage = `url("${item.blob}")`
    else if (view.private) void privateImageUrl(token(), view.src).then(src => { if (src && disc.dataset.shows === item.id) disc.style.backgroundImage = `url("${src}")` })
    else disc.style.backgroundImage = `url("${view.src}")`
    disc.dataset.shows = item.id
  }

  const box = node('form', 'nq-sheet'), scroll = node('div', 'nq-scroll'), foot = node('div', 'nq-foot'), top = node('div', 'nq-top')
  box.noValidate = true
  const skipLink = node('button', 'nq-link', NEW_READER_COPY.skip)
  skipLink.type = 'button'
  skipLink.dataset.testid = 'nq-skip'
  skipLink.addEventListener('click', skip)
  top.append(skipLink)
  const heading = node('h2', '', NEW_READER_COPY.title), who = node('div', 'nq-who'), big = node('span', 'nq-disc is-big')
  heading.id = 'nq-title'
  heading.tabIndex = -1
  big.dataset.big = '1'
  big.setAttribute('aria-hidden', 'true')
  const field = node('input', 'nq-name')
  Object.assign(field, { type: 'text', name: 'name', placeholder: NEW_READER_COPY.namePlaceholder, value: name, maxLength: 40, autocomplete: 'given-name', enterKeyHint: 'done' })
  field.setAttribute('aria-label', NEW_READER_COPY.nameLabel)
  who.append(big, field)
  const label = node('div', 'nq-label', NEW_READER_COPY.picture)
  label.id = 'nq-pictures'
  const discs = node('div', 'nq-discs')
  discs.setAttribute('role', 'radiogroup')
  discs.setAttribute('aria-labelledby', label.id)
  const status = node('p', 'nq-status')
  status.setAttribute('role', 'status')
  const goes = toBook ? NEW_READER_COPY.toBook : NEW_READER_COPY.toLibrary
  const go = node('button', 'nq-go', goes)
  go.type = 'submit'
  go.dataset.testid = 'nq-go'
  const file = node('input')
  Object.assign(file, { type: 'file', accept: photoAccept(), tabIndex: -1 })
  file.setAttribute('aria-hidden', 'true')
  const drawn = new Map<string, HTMLLabelElement>()
  const draw = () => {
    const list = choices(), chosen = current(list)
    paint(big, chosen, 'l')
    const kept: HTMLElement[] = []
    if (profile.uploads === true) kept.push(upload, file)
    for (const item of list) {
      let option = drawn.get(item.id)
      if (!option) {
        option = node('label')
        const radio = node('input')
        Object.assign(radio, { type: 'radio', name: 'picture', value: item.id })
        radio.setAttribute('aria-label', item.label)
        radio.addEventListener('change', () => { picked = item.id; draw() })
        option.append(radio, node('span', 'nq-disc'))
        drawn.set(item.id, option)
        paint(option.lastElementChild as HTMLElement, item, 's')
      } else if (item.id === 'initial:') paint(option.lastElementChild as HTMLElement, item, 's')
      ;(option.firstElementChild as HTMLInputElement).checked = item.id === chosen.id
      kept.push(option)
    }
    // Only what changed is touched, so the picture row keeps its place and its focus.
    for (const child of [...discs.children]) if (!kept.includes(child as HTMLElement)) child.remove()
    kept.forEach((child, index) => { if (discs.children[index] !== child) discs.insertBefore(child, discs.children[index] ?? null) })
  }
  const upload = node('button', 'nq-up')
  upload.type = 'button'
  upload.setAttribute('aria-label', NEW_READER_COPY.upload)
  upload.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5M7.5 9.5 12 5l4.500 4.500M5 19h14"/></svg>'
  upload.addEventListener('click', () => file.click())
  file.addEventListener('change', async () => {
    const chosen = file.files?.[0]
    if (!chosen) return
    status.textContent = ''
    // Read before the field is cleared (iPadOS may let a converted HEIC go; socialClient photoInMemory).
    const photo = await photoInMemory(chosen)
    const prepared = photo ? await preparePhoto(photo, 'picture') : { ok: false as const, message: PHOTO_COPY.unreadable }
    file.value = ''
    if (!prepared.ok) { status.textContent = prepared.message; return }
    const blob = URL.createObjectURL(prepared.image)
    blobs.push(blob)
    uploaded = { image: prepared.image, blob, view: { kind: 'image', src: blob, pos: '50% 50%', cover: false } }
    drawn.delete('upload')
    picked = 'upload'
    draw()
  })
  field.addEventListener('input', () => { name = field.value; status.textContent = ''; draw() })
  field.addEventListener('focus', () => setTimeout(fit, 60))
  field.addEventListener('blur', () => setTimeout(fit, 60))
  box.addEventListener('submit', async event => {
    event.preventDefault()
    if (saving) return
    saving = true
    go.disabled = true
    go.textContent = NEW_READER_COPY.saving
    const fail = (message: string) => { status.textContent = message; field.focus() }
    try {
      const typed = name.trim(), chosen = current(choices())
      if (typed && typed !== ownName(profile)) {
        const saved = await saveProfile(token(), { name: typed })
        if (!saved.ok) { fail(saved.message ?? NEW_READER_COPY.failed); return }
        profile = saved.profile
        changed?.(profile)
      }
      const now = ownPicture(profile)
      // The picture they already have, or the painting nobody chose, needs no saving.
      if (chosen.id !== `${now.kind}:${now.value ?? ''}` || (picked !== null && chosen.id !== `${profile.picture.kind}:${profile.picture.value ?? ''}`)) {
        const saved = await chosen.save()
        if (saved && !saved.ok) { fail(chosen.id === 'upload' ? photoUploadMessage(saved, NEW_READER_COPY.failed) : saved.message ?? NEW_READER_COPY.failed); return }
        if (saved) { profile = saved.profile; changed?.(profile) }
      }
      const last = await saveProfile(token(), { readingLanguages: languages, prompted: true })
      if (!last.ok) { fail(last.message ?? NEW_READER_COPY.failed); return }
      rememberReadingLanguages(languages)
    } finally {
      saving = false
      go.disabled = false
      go.textContent = goes
    }
    close()
    done?.()
  })
  const spoken = node('div', 'nq-label', NEW_READER_COPY.languages), chips = node('div', 'nq-langs')
  spoken.id = 'nq-languages'
  chips.setAttribute('role', 'group')
  chips.setAttribute('aria-labelledby', spoken.id)
  for (const [code, label] of LANGUAGES) {
    const chip = node('button', 'nq-lang', label)
    chip.type = 'button'
    chip.lang = code
    chip.dataset.language = code
    const press = () => { for (const other of chips.children) other.setAttribute('aria-pressed', String(languages.includes((other as HTMLElement).dataset.language as ReadingLanguage))) }
    chip.addEventListener('click', () => { languages = toggleReadingLanguage(languages, code); press() })
    chips.append(chip)
    press()
  }
  // A language Tinct has no versions in: counted, nothing promised. The words are the select, so it is one tap.
  const ask = node('label', 'nq-ask'), asked = node('span', '', NEW_READER_COPY.missing), select = node('select')
  asked.setAttribute('role', 'status')
  select.setAttribute('aria-label', NEW_READER_COPY.missing)
  const names = new Intl.DisplayNames(['en'], { type: 'language' })
  select.append(new Option(NEW_READER_COPY.pick, ''), ...REQUESTABLE_LANGUAGES.map(code => ({ code, text: names.of(code) ?? code })).sort((a, b) => a.text.localeCompare(b.text)).map(({ code, text }) => new Option(text, code)), new Option(NEW_READER_COPY.other, 'other'))
  select.addEventListener('change', () => {
    wanted = select.value
    asked.textContent = wanted ? `${wanted === 'other' ? '' : `${select.selectedOptions[0].text}. `}${NEW_READER_COPY.noted}` : NEW_READER_COPY.missing
    ask.classList.toggle('is-noted', Boolean(wanted))
  })
  ask.append(asked, select)
  scroll.append(top, heading, who, label, discs, spoken, chips, ask, node('p', 'nq-fine', NEW_READER_COPY.note), status)
  foot.append(go)
  box.append(scroll, foot)
  draw()
  dialog.append(box)
  document.body.append(dialog)
  dialog.showModal()
  fit()
  // The keyboard comes when the reader taps the field, not over the pictures at once.
  heading.focus({ preventScroll: true })
  return dialog
}
