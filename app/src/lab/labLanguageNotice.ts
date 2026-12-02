import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '../services/supabase'
import { isLanguageCode, languagePackage, OTHER_LANGUAGES, type LanguageCode } from '../i18n/languages'
import { validReadingLanguages } from '../social/readingLanguages'
import { READING_LANGUAGES_KEY } from '../social/socialClient'

/**
 * The languages a reader has opened an edition in, and the one-time line that says so (Danish step 1, Anders
 * 1 Dec 2026): the first time an edition in a language other than English opens, the chapter heading carries that
 * language's line ("Tinct taler nu dansk her. Skift under menuen → Sprog."). Never a pop-up, and once per reader.
 *
 * Kept as a list of language codes, never unset: on this device (`tinct:languages-opened`, wiped with the reader's
 * other data on sign-out) and, signed in, in the account's existing `preferences` row (user_data) as
 * `languagesOpened`, beside the AI settings and the selection-actions flag (labSelectionActions.ts). The two merge
 * on sign-in (the union). No schema change, and nothing new leaves the device: the list rides in the preferences
 * sync that already exists.
 *
 * The same list decides who sees the menu's Sprog (replyLanguageMenu below).
 */
export const LANGUAGES_OPENED_KEY = 'tinct:languages-opened'
export const LANGUAGES_OPENED_EVENT = 'tinct:languages-opened'
/** The account's `preferences` field. */
export const ACCOUNT_LANGUAGES_OPENED_FIELD = 'languagesOpened'

function local(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

function codes(value: unknown): LanguageCode[] {
  return Array.isArray(value) ? [...new Set(value.filter(isLanguageCode))] : []
}

export function readLanguagesOpened(storage: Storage | null = local()): LanguageCode[] {
  try { return codes(JSON.parse(storage?.getItem(LANGUAGES_OPENED_KEY) || 'null')) } catch { return [] }
}

/** Record that an edition in `languages` opened on this device. Returns whether any was new. */
export function markLanguagesOpened(languages: readonly LanguageCode[], storage: Storage | null = local()): boolean {
  const current = readLanguagesOpened(storage)
  const next = [...new Set([...current, ...languages])]
  if (next.length === current.length) return false
  try { storage?.setItem(LANGUAGES_OPENED_KEY, JSON.stringify(next)) } catch { /* private mode: this page still knows */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(LANGUAGES_OPENED_EVENT))
  return true
}

/** The account's side, from its `preferences` value. */
export function readAccountLanguagesOpened(value: unknown): LanguageCode[] {
  return value && typeof value === 'object' ? codes((value as Record<string, unknown>)[ACCOUNT_LANGUAGES_OPENED_FIELD]) : []
}

/** The reading languages the reader chose on their profile (social/socialClient.ts keeps the account's copy here). */
export function readReadingLanguages(storage: Storage | null = local()): LanguageCode[] {
  try {
    const value = JSON.parse(storage?.getItem(READING_LANGUAGES_KEY) || 'null')
    return validReadingLanguages(value) ? value : []
  } catch { return [] }
}

/**
 * Whether the line shows for this opening: an edition in a language other than English, a reader who has not
 * opened one in it before, and a known answer ('unknown' while a signed-in reader's account is read; then nothing
 * shows, so nothing can flash).
 */
export function languageNoticeDue(input: { language: LanguageCode | null; opened: readonly LanguageCode[] | 'unknown' }): boolean {
  if (!input.language || input.language === 'en' || input.opened === 'unknown') return false
  return !input.opened.includes(input.language) && !!languagePackage(input.language).notice
}

type Client = NonNullable<typeof supabase>
interface PreferencesRow { value: Record<string, unknown> | null; rev: number | null; applied?: boolean | null; conflict?: boolean | null }

/** Add `languages` to the account's `languagesOpened`, keeping every other field. */
export async function pushLanguagesOpened(userId: string, languages: readonly LanguageCode[], client: Client | null = supabase): Promise<void> {
  if (!client || !languages.length) return
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data, error: readError } = await client.from('user_data').select('value,rev').eq('user_id', userId).eq('key', 'preferences').maybeSingle()
    if (readError) return
    const current = (data || {}) as PreferencesRow
    const value = current.value && typeof current.value === 'object' ? current.value : {}
    const had = readAccountLanguagesOpened(value)
    const next = [...new Set([...had, ...languages])]
    if (next.length === had.length) return
    const { data: committed, error } = await client.rpc('commit_user_data', {
      p_user_id: userId,
      p_key: 'preferences',
      p_value: { ...value, [ACCOUNT_LANGUAGES_OPENED_FIELD]: next },
      p_expected_rev: typeof current.rev === 'number' ? current.rev : null,
    })
    if (error) return
    const row = (Array.isArray(committed) ? committed[0] : committed) as PreferencesRow | null
    if (row && row.applied !== false && row.conflict !== true) return
  }
}

async function readAccountLanguages(userId: string, client: Client | null = supabase): Promise<LanguageCode[]> {
  if (!client) throw new Error('no account')
  const { data, error } = await client.from('user_data').select('value').eq('user_id', userId).eq('key', 'preferences').maybeSingle()
  if (error) throw new Error('account unavailable')
  return readAccountLanguagesOpened((data as { value?: unknown } | null)?.value)
}

const ACCOUNT_READ_TIMEOUT_MS = 6000

export interface LanguageNoticeState {
  /** The line under the chapter heading now, in its language, or null. */
  notice: LanguageNotice | null
  /** The languages this reader has opened an edition in (this device, and the account once read). */
  opened: LanguageCode[]
}

/**
 * The one-time line for the edition open now (`language`: its language, null while the reader is still resolving
 * which edition opens). Signed out: this device alone. Signed in: this device, then the account; until the account
 * answers (or after it fails), nothing shows. Once the line is due it stays for this page, in this language, so the
 * pages are laid out once with it and the first heading the reader meets carries it; the language is recorded as
 * opened at once, here and in the account.
 */
export function useLanguageNotice(userId: string | null, authPending: boolean, language: LanguageCode | null): LanguageNoticeState {
  const [localOpened, setLocalOpened] = useState(() => readLanguagesOpened())
  const [account, setAccount] = useState<{ userId: string; opened: LanguageCode[] | 'failed' } | null>(null)
  const [shown, setShown] = useState<LanguageCode | null>(null)
  const pushedRef = useRef<string | null>(null)
  useEffect(() => {
    const sync = () => setLocalOpened(readLanguagesOpened())
    window.addEventListener(LANGUAGES_OPENED_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener(LANGUAGES_OPENED_EVENT, sync); window.removeEventListener('storage', sync) }
  }, [])
  // Another account's data was wiped or adopted on sign-in or sign-out: read this device again.
  useEffect(() => { setLocalOpened(readLanguagesOpened()) }, [userId])
  useEffect(() => {
    if (!userId || !supabase) return
    let cancelled = false
    const timer = window.setTimeout(() => { if (!cancelled) setAccount(current => current?.userId === userId ? current : { userId, opened: 'failed' }) }, ACCOUNT_READ_TIMEOUT_MS)
    void readAccountLanguages(userId).then(remote => {
      if (cancelled) return
      const here = readLanguagesOpened()
      if (remote.some(code => !here.includes(code))) markLanguagesOpened(remote)
      // This device knew more than the account: tell it.
      if (here.some(code => !remote.includes(code))) void pushLanguagesOpened(userId, here).catch(() => {})
      setAccount({ userId, opened: remote })
    }, () => { if (!cancelled) setAccount({ userId, opened: 'failed' }) }).finally(() => window.clearTimeout(timer))
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [userId])

  const accountOpened = userId && account?.userId === userId ? account.opened : null
  // A known answer: signed out, the device; signed in, the device and the account (an unreadable account counts as
  // opened, so a returning reader is never shown the line again).
  const opened: readonly LanguageCode[] | 'unknown' = authPending ? 'unknown'
    : !userId ? localOpened
      : accountOpened === null ? (language && localOpened.includes(language) ? localOpened : 'unknown')
        : accountOpened === 'failed' ? [...new Set([...localOpened, ...(language ? [language] : [])])]
          : [...new Set([...localOpened, ...accountOpened])]
  const due = languageNoticeDue({ language, opened })
  useEffect(() => {
    if (!due || !language) return
    setShown(language)
    markLanguagesOpened([language])
    const key = `${userId ?? ''}/${language}`
    if (userId && pushedRef.current !== key) { pushedRef.current = key; void pushLanguagesOpened(userId, [language]).catch(() => {}) }
  }, [due, language, userId])
  // An edition in a language the account already knows (the line not due) is recorded on this device too.
  const known = opened !== 'unknown'
  useEffect(() => {
    if (known && language && language !== 'en' && !localOpened.includes(language)) markLanguagesOpened([language])
  }, [known, language, localOpened])
  const current = shown && shown === language ? shown : due ? language : null
  const text = current ? languagePackage(current).notice : null
  return {
    notice: current && text ? { lang: current, text } : null,
    opened: [...new Set([...localOpened, ...(Array.isArray(accountOpened) ? accountOpened : [])])],
  }
}

/**
 * The menu's Sprog, when it is offered (Anders, 1 Dec 2026): to a reader with a language other than English among
 * their reading languages, who has opened an edition in one, who is in one now, or who has already chosen one. Not
 * to readers who only read English. The choices: Følg bogen, those languages, English.
 */
export function replyLanguageMenuLanguages(input: {
  readingLanguages: readonly LanguageCode[]
  opened: readonly LanguageCode[]
  current: LanguageCode
  chosen: LanguageCode | 'book'
}): LanguageCode[] {
  return OTHER_LANGUAGES.map(language => language.code).filter(code =>
    input.readingLanguages.includes(code) || input.opened.includes(code) || input.current === code || input.chosen === code)
}

export interface LanguageNotice { lang: LanguageCode; text: string }

/** The line, as the chapter heading reads it: a context, so the measuring copies carry it as the painted pages do. */
export const LanguageNoticeContext = createContext<LanguageNotice | null>(null)

export function useLanguageNoticeLine(): LanguageNotice | null {
  return useContext(LanguageNoticeContext)
}
