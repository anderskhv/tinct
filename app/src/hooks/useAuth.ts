import { LAB_AUTH_CALLBACK_PATH, labOAuthRedirectTo } from '../lab/labSignInProviders'
import { safeLabReturnTo } from '../lab/labSignInReturn'
import { authRedirectTo, startNativeOAuth } from '../utils/nativeAuth'
import { startGoogleSignIn } from '../lab/googleSignIn'
import { useState, useEffect, useCallback } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '../services/supabase'
import { clearLocalUserData } from '../services/storage'
import { sealReaderDataForSignOut } from '../services/signOutSeal'
import type { UserProfile } from '../types'
import { getAttributionPayload } from '../utils/attribution'
import { trackEvent } from '../utils/analytics'
import { trackShareLinkSignup } from '../utils/shareAttribution'
import { clearSignedInCookie, hasSignedInCookie, setSignedInCookie } from '../utils/authCookie'
import { markReaderLoadTrace } from '../utils/readerLoadTrace'
import { flushBeforeSignOut } from '../lab/signOutFlush'

interface UseAuthReturn {
  user: User | null
  profile: UserProfile | null
  session: Session | null
  isLoading: boolean
  likelyAuthenticated: boolean
  isPasswordRecovery: boolean
  signUp: (email: string, password: string) => Promise<{ error?: string; confirmationRequired?: boolean }>
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error?: string }>
  updatePassword: (newPassword: string) => Promise<{ error?: string }>
  clearPasswordRecovery: () => void
}

export function hasLikelySupabaseSession(): boolean {
  if (typeof window === 'undefined') return false
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || !/^sb-.*-auth-token(\.\d+)?$/.test(key)) continue
      const raw = localStorage.getItem(key)
      if (raw && raw !== 'null' && raw !== '""') return true
    }
  } catch { /* ignore */ }
  try {
    return hasSignedInCookie()
  } catch {
    return false
  }
}

/**
 * One profile request per account, shared by every useAuth instance for a
 * short while. The reader mounts useAuth in about seven places and each one
 * fetched the row on mount and on every auth event (15 requests per reader
 * load, each queueing on the Supabase auth lock for its token).
 */
const PROFILE_SHARE_MS = 60_000
const profileRequests = new Map<string, { at: number; promise: Promise<UserProfile | null> }>()

function loadProfile(userId: string, force = false): Promise<UserProfile | null> {
  const client = supabase
  if (!client) return Promise.resolve(null)
  const shared = profileRequests.get(userId)
  if (!force && shared && Date.now() - shared.at < PROFILE_SHARE_MS) return shared.promise
  const promise = Promise.resolve(client.from('profiles').select('*').eq('id', userId).single())
    .then(({ data }) => (data as UserProfile | null) ?? null)
    .catch(() => null)
  const entry = { at: Date.now(), promise }
  profileRequests.set(userId, entry)
  // A failed or empty answer is not shared: the next caller asks again.
  void promise.then(profile => { if (!profile && profileRequests.get(userId) === entry) profileRequests.delete(userId) })
  return promise
}

/** Tests only. */
export function resetProfileRequestsForTest(): void {
  profileRequests.clear()
}

export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [likelyAuthenticated, setLikelyAuthenticated] = useState(() => hasLikelySupabaseSession())
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)

  const fetchProfile = useCallback(async (userId: string, force = false) => {
    const data = await loadProfile(userId, force)
    if (data) {
      setProfile(data)
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (user) await fetchProfile(user.id, true)
  }, [user, fetchProfile])

  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase) {
      setIsLoading(false)
      return
    }

    // Mark-signed-in cookie is read by the Cloudflare Worker on GET / to
    // 302 signed-in users straight to /read before serving landing.html.
    // The client-side inline redirect in landing.html is belt-and-suspenders
    // for cookie-disabled browsers; the cookie makes the redirect
    // deterministic across mobile Safari, refreshed caches, and stale
    // localStorage edge cases that bit us before.
    // Get initial session. Race against a 3s timeout so the app can open
    // offline — `getSession()` reads from localStorage but may still hang on
    // a network-bound token refresh, leaving `isLoading=true` forever and
    // blocking the entire downstream init chain (storage, position, render).
    let resolved = false
    const finishLoading = () => {
      if (resolved) return
      resolved = true
      setIsLoading(false)
    }
    const likelyAtStart = hasLikelySupabaseSession()
    setLikelyAuthenticated(likelyAtStart)
    markReaderLoadTrace('auth_session_start', { startOf: 'auth_session' })
    const offlineTimeout = setTimeout(() => {
      console.warn('[useAuth] getSession() timed out — proceeding offline')
      markReaderLoadTrace('auth_session_timeout', { endOf: 'auth_session', outcome: 'timeout' })
      finishLoading()
    }, likelyAtStart ? 12000 : 3000)
    supabase.auth.getSession()
      .then(({ data: { session: s } }) => {
        clearTimeout(offlineTimeout)
        markReaderLoadTrace('auth_session_resolved', { endOf: 'auth_session', outcome: s ? 'session' : 'signed_out' })
        setSession(s)
        setUser(s?.user ?? null)
        if (s?.user) {
          setLikelyAuthenticated(true)
          setSignedInCookie()
          fetchProfile(s.user.id)
        } else if (!hasLikelySupabaseSession()) {
          setLikelyAuthenticated(false)
          clearSignedInCookie()
        }
        finishLoading()
      })
      .catch((e) => {
        clearTimeout(offlineTimeout)
        markReaderLoadTrace('auth_session_error', { endOf: 'auth_session', outcome: 'error' })
        console.warn('[useAuth] getSession() failed (likely offline):', e)
        finishLoading()
      })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, s) => {
        setSession(s)
        setUser(s?.user ?? null)
        if (s?.user) {
          setLikelyAuthenticated(true)
          setSignedInCookie()
          fetchProfile(s.user.id)
        } else {
          setLikelyAuthenticated(false)
          if (event === 'SIGNED_OUT') clearSignedInCookie()
          setProfile(null)
        }
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [fetchProfile])

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Auth not configured' }
    // Preserve the user's current page so the email-confirmation link returns
    // them to their book, not the landing page.
    const path = window.location.pathname === '/' || window.location.pathname === '/read' ? '/reader' : window.location.pathname
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: await authRedirectTo(supabase, safeLabReturnTo(path + window.location.search + window.location.hash), 'signup', `${window.location.origin}${LAB_AUTH_CALLBACK_PATH}?callback=signup&returnTo=${encodeURIComponent(safeLabReturnTo(path + window.location.search + window.location.hash))}`),
        data: { attribution: getAttributionPayload() },
      },
    })
    if (error) return { error: error.message }
    trackEvent('signup_completed', { method: 'email', path })
    trackShareLinkSignup()
    return { confirmationRequired: !data.session }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Auth not configured' }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: error.message }
    trackEvent('signin_completed', { method: 'email' })
    return {}
  }, [])

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return
    // Preserve the user's current location so OAuth doesn't bounce them to the
    // landing page. The SPA will process Supabase's OAuth URL fragment on
    // return, populate the session, and the user stays on their book.
    const path = window.location.pathname === '/' || window.location.pathname === '/read' ? '/reader' : window.location.pathname
    trackEvent('signup_started', { method: 'google', path })
    if (await startNativeOAuth(supabase, 'google', safeLabReturnTo(path + window.location.search + window.location.hash))) return
    // Google on tinct.app's own redirect when the Worker is set up for it (lab/googleSignIn.ts); the page
    // that finishes it is the sign-in page. Supabase's own flow otherwise.
    if (await startGoogleSignIn({ returnTo: safeLabReturnTo(path + window.location.search + window.location.hash) })) return
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: labOAuthRedirectTo(window.location.origin, safeLabReturnTo(path + window.location.search + window.location.hash)) },
    })
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    // Clear before signOut() and again after it. The Worker and landing.html
    // both 302 `/` to `/app` when `tinct_auth=1` is present, so a leftover
    // cookie after logout locks the marketing page.
    // Highlights and chat waiting for their debounce reach the account before the device copy is wiped.
    await flushBeforeSignOut()
    // Nothing on this page writes reader data after this (services/signOutSeal.ts).
    sealReaderDataForSignOut()
    clearSignedInCookie()
    await supabase.auth.signOut()
    clearLocalUserData()
    clearSignedInCookie()
    // Hard-redirect so React in-memory state (useLibrary, position, etc.)
    // can't re-persist wiped data on the next render. Lands on landing.html.
    window.location.href = '/'
  }, [])

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) return { error: 'Auth not configured' }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: await authRedirectTo(supabase, safeLabReturnTo(window.location.pathname + window.location.search + window.location.hash), 'reset', `${window.location.origin}${LAB_AUTH_CALLBACK_PATH}?mode=reset&returnTo=${encodeURIComponent(safeLabReturnTo(window.location.pathname + window.location.search + window.location.hash))}`),
    })
    if (error) return { error: error.message }
    return {}
  }, [])

  const updatePassword = useCallback(async (newPassword: string) => {
    if (!supabase) return { error: 'Auth not configured' }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) return { error: error.message }
    return {}
  }, [])

  const clearPasswordRecovery = useCallback(() => setIsPasswordRecovery(false), [])

  return {
    user,
    profile,
    session,
    isLoading,
    likelyAuthenticated,
    isPasswordRecovery,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
    refreshProfile,
    resetPassword,
    updatePassword,
    clearPasswordRecovery,
  }
}
