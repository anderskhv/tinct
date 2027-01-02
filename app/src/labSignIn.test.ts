// @vitest-environment jsdom

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const navigation = vi.hoisted(() => vi.fn())
vi.mock('./lab/labAuthCompletion', async () => ({
  ...await vi.importActual<typeof import('./lab/labAuthCompletion')>('./lab/labAuthCompletion'),
  navigateAfterAuth: navigation,
}))
const auth = {
  signInWithPassword: vi.fn(),
  signInWithOtp: vi.fn(async (_options: unknown) => ({ data: {}, error: null as unknown })),
  verifyOtp: vi.fn(async (_options: unknown) => ({ data: { session: null as unknown }, error: null as unknown })),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  getSession: vi.fn(async () => ({ data: { session: { user: { id: 'user-a', email: 'reader@example.com' } } } })),
  signInWithOAuth: vi.fn(async (_options: unknown) => ({ data: { url: null, provider: 'google' }, error: null as { message: string } | null })),
  signInWithIdToken: vi.fn(async (_options: unknown) => ({ data: { session: null as unknown }, error: null as { message: string } | null })),
}
vi.mock('./services/supabase', () => ({ supabase: { auth }, isSupabaseConfigured: () => true }))

/** public/lab/sign-in/first-paint.js, the classic head script that runs before the body paints. */
function runFirstPaint() {
  new Function(readFileSync(resolve(__dirname, '../public/lab/sign-in/first-paint.js'), 'utf8'))()
}

function mountSignInShell() {
  const html = readFileSync(resolve(__dirname, '../public/lab/sign-in/index.html'), 'utf8')
  const shell = new DOMParser().parseFromString(html, 'text/html')
  shell.querySelectorAll('script').forEach(script => script.remove())
  document.body.innerHTML = shell.body.innerHTML
}

async function flush() {
  for (let i = 0; i < 4; i++) await Promise.resolve()
}

/** The Worker's Google switch is off unless a test turns it on (lab/googleSignIn.ts). */
const switchedOff = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ clientId: null }) } as unknown as Response)
const workerFetch = vi.fn((_url: string, _init?: RequestInit): Promise<Response> => switchedOff())

/**
 * The sign-in page's module and all it imports are read and transformed once, here, and not inside the first test that
 * imports them: on a loaded machine that alone took longer than a test's 5 s (1 to 2 Jan 2027: "is not ready until the
 * e-ink stylesheet has loaded" timed out in 3 of 10 runs at load 30, in 22 of 50 at load 13 to 64). A test then measures
 * only itself. The hook's own limit is the time that one reading may take on such a machine, not a test's: every test
 * keeps the default. `beforeEach` gives each test the module anew (resetModules) and clears what this run left.
 */
const WARM_UP_MS = 120_000
beforeAll(async () => {
  vi.stubGlobal('fetch', workerFetch)
  mountSignInShell()
  try { await import('./labSignIn'); await flush() } finally { document.body.innerHTML = ''; document.documentElement.removeAttribute('data-sign-in-busy'); vi.unstubAllGlobals(); localStorage.clear(); sessionStorage.clear(); history.replaceState(null, '', '/') }
}, WARM_UP_MS)

beforeEach(() => {
  vi.stubGlobal('fetch', workerFetch)
  workerFetch.mockReset()
  workerFetch.mockImplementation(switchedOff)
  auth.signInWithIdToken.mockReset()
  localStorage.clear()
  sessionStorage.clear()
  vi.resetModules()
  navigation.mockClear()
  auth.signUp.mockReset()
  auth.signInWithPassword.mockReset()
  auth.signInWithOtp.mockReset(); auth.signInWithOtp.mockImplementation(async () => ({ data: {}, error: null }))
  auth.verifyOtp.mockReset()
  auth.updateUser.mockReset()
  auth.signOut.mockClear()
  auth.getSession.mockClear()
  auth.signInWithOAuth.mockClear()
  auth.signInWithOAuth.mockImplementation(async () => ({ data: { url: null, provider: 'google' }, error: null }))
  auth.getSession.mockImplementation(async () => ({ data: { session: { user: { id: 'user-a', email: 'reader@example.com' } } } }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-sign-in-busy')
  localStorage.clear()
  vi.restoreAllMocks()
  history.replaceState(null, '', '/')
})

describe('lab sign-in runtime', () => {
  it('is not ready until the e-ink stylesheet has loaded', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in?eink=1')
    mountSignInShell()
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/lab/display-profile.css'
    link.dataset.displayProfile = ''
    document.head.append(link)
    try {
      await import('./labSignIn')
      await flush()
      const root = document.querySelector<HTMLElement>('#tinct-lab-sign-in')!
      expect(root.dataset.mode).toBe('signin')
      expect(root.dataset.ready).toBe('false')
      link.dispatchEvent(new Event('load'))
      await flush()
      expect(root.dataset.ready).toBe('true')
    } finally {
      link.remove()
    }
  })

  it('sends a signed-in reader on the old account link to the Account card over the page they came from', async () => {
    history.replaceState(null, '', '/sign-in?mode=account&returnTo=%2Freader%3Fvoice%3Dv2')
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(navigation).toHaveBeenCalledWith('/reader?voice=v2&card=account', true)
  })

  it('sends a signed-in reader on a plain sign-in link to the You card', async () => {
    history.replaceState(null, '', '/sign-in?returnTo=%2Freader')
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(navigation).toHaveBeenCalledWith('/reader?card=you', true)
  })

  it('signs a signed-out reader in first, then returns to the Account card', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in?mode=account&returnTo=%2Freader%3Fvoice%3Dv2')
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    const root = document.querySelector<HTMLElement>('#tinct-lab-sign-in')!
    expect(root.dataset.ready).toBe('true')
    expect(root.dataset.mode).toBe('signin')
    expect(new URLSearchParams(location.search).get('returnTo')).toBe('/reader?voice=v2&card=account')
    expect(document.querySelector('[data-mode-copy="account"]')).toBeNull()
  })

  it.each([
    ['/library?sharedReader=1', '1', '/library?sharedReader=1'],
    ['/reader?sharedReader=1&card=account', '1', '/library?sharedReader=1'],
    ['/preparing?own=file&sharedReader=1', '1', '/byob?sharedReader=1'],
    ['/preparing?own=file', '1', '/library'],
    ['/library?sharedReader=1', '0', '/library'],
    ['/library?sharedReader=0', '1', '/library'],
    ['//elsewhere.invalid/library?sharedReader=1', '1', '/library'],
  ])('preserves the preview before the sign-in runtime arrives for %s flag %s', async (host, flag, expected) => {
    localStorage.setItem('tinct:new-reader', flag)
    history.replaceState(null, '', '/sign-in?returnTo=' + encodeURIComponent(host))
    document.body.replaceChildren()
    runFirstPaint()
    mountSignInShell()
    await flush()
    expect(document.querySelector('[data-auth-back]')?.getAttribute('href')).toBe(expected)
  })

  it.each([
    ['/library?sharedReader=1', '1', '/library?sharedReader=1'],
    ['/reader?view=two-page&sharedReader=1', '1', '/reader?view=two-page&sharedReader=1'],
    ['/library', '1', '/library?card=account'],
    ['/library?sharedReader=1', '0', '/library?sharedReader=1&card=account'],
  ])('only drops the protected card on preview cancellation from %s with newReader=%s', async (host, flag, back) => {
    localStorage.setItem('tinct:new-reader', flag)
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in?mode=account&returnTo=' + encodeURIComponent(host))
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(document.querySelector('[data-auth-back]')?.getAttribute('href')).toBe(back)
    expect(new URLSearchParams(location.search).get('returnTo')).toBe(host + (host.includes('?') ? '&' : '?') + 'card=account')
  })

  it('reopens the requested preview card when a sign-in tab is refreshed with a session', async () => {
    localStorage.setItem('tinct:new-reader', '1')
    const host = '/library?sharedReader=1&card=account'
    history.replaceState(null, '', '/sign-in?returnTo=' + encodeURIComponent(host))
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(navigation).toHaveBeenCalledWith(host, true)
  })

  it('falls back to the library for a foreign returnTo', async () => {
    history.replaceState(null, '', '/sign-in?returnTo=https%3A%2F%2Fevil.example%2Freader')
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(document.querySelector<HTMLAnchorElement>('[data-auth-back]')!.getAttribute('href')).toBe('/library')
  })
})

describe('lab sign-in providers', () => {
  const providerButtons = () => [...document.querySelectorAll<HTMLButtonElement>('[data-oauth]')]

  async function mount(search = '') {
    history.replaceState(null, '', `/sign-in${search}`)
    mountSignInShell()
    await import('./labSignIn')
    await flush()
  }

  it('renders Google above the email form, in that order, in sign-in mode', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    await mount('?returnTo=%2Flibrary')
    const root = document.querySelector<HTMLElement>('#tinct-lab-sign-in')!
    expect(root.dataset.mode).toBe('signin')
    expect(providerButtons().filter(button => !button.hidden).map(button => button.dataset.oauth)).toEqual(['google'])
    expect(providerButtons().filter(button => !button.hidden).map(button => button.textContent?.trim())).toEqual([
      'Continue with Google',
    ])
    // The GitHub button keeps its markup but is hidden by the capability list.
    expect(providerButtons().filter(button => button.hidden).map(button => button.dataset.oauth)).toEqual(['apple', 'github'])
    // Above the email form: the provider block precedes the email field.
    const block = document.querySelector('[data-auth-providers]')!
    const email = document.querySelector('[data-email-field]')!
    expect(block.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('an old create-account link opens the same sheet: Google, or an email code (onboarding v3)', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    await mount('?mode=create&returnTo=%2Flibrary')
    expect(document.querySelector<HTMLElement>('#tinct-lab-sign-in')!.dataset.mode).toBe('signin')
    expect(providerButtons().filter(button => !button.hidden).map(button => button.dataset.oauth)).toEqual(['google'])
    expect(document.querySelector<HTMLElement>('[data-password-field]')!.hidden).toBe(true)
    expect(document.querySelector('[data-auth-submit] [data-mode-copy="signin"]')!.textContent).toBe('Continue with email')
  })

  it('names the Terms and the Privacy notice for every way in, Google included (scan 2 Nov 2026)', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    await mount('?returnTo=%2Flibrary')
    const legal = document.querySelector<HTMLElement>('[data-auth-legal]')!
    expect(legal.hidden).toBe(false)
    expect(legal.textContent).toBe('By continuing you accept the Terms and confirm you’ve read the Privacy notice.')
    expect([...legal.querySelectorAll('a')].map(a => [a.textContent, a.getAttribute('href')])).toEqual([['Terms', '/terms'], ['Privacy notice', '/privacy']])
    expect(legal.querySelector('input')).toBeNull()
    expect(document.querySelector('[data-auth-providers]')!.compareDocumentPosition(legal) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Changed 2 Dec 2026 (Anders): the reading-email box is back on the sheet; just above Continue with email since 24 Dec 2026.
    expect(legal.contains(document.querySelector('[name=emailOptIn]'))).toBe(false)
  })

  it('sends each provider through Supabase OAuth with the reader\'s returnTo', async () => {
    // One mount per provider: a started round-trip leaves the page busy (it
    // is about to navigate), so the other buttons are correctly disabled.
    for (const provider of ['google']) {
      vi.resetModules()
      document.body.innerHTML = ''
      auth.signInWithOAuth.mockClear()
      auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
      await mount('?returnTo=%2Freader%3Fvoice%3Dv2')
      document.querySelector<HTMLButtonElement>(`[data-oauth="${provider}"]`)!.click()
      await flush()
      expect(auth.signInWithOAuth).toHaveBeenCalledTimes(1)
      expect(auth.signInWithOAuth).toHaveBeenCalledWith({
        provider,
        options: { redirectTo: `${location.origin}/sign-in?callback=oauth&returnTo=%2Freader%3Fvoice%3Dv2` },
      })
    }
  })

  it('falls back to the library for a foreign returnTo on the provider round-trip too', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    await mount('?returnTo=https%3A%2F%2Fevil.example%2Fsteal')
    document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.click()
    await flush()
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${location.origin}/sign-in?callback=oauth&returnTo=%2Flibrary` },
    })
  })

  it('hides a provider that is taken out of the capability list', async () => {
    vi.resetModules()
    document.body.innerHTML = ''
    vi.doMock('./lab/labSignInProviders', async () => {
      const actual = await vi.importActual<typeof import('./lab/labSignInProviders')>('./lab/labSignInProviders')
      return { ...actual, LAB_SIGN_IN_PROVIDERS: ['google', 'github'] as const }
    })
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    await mount('?returnTo=%2Flibrary')
    expect(providerButtons().filter(button => !button.hidden).map(button => button.dataset.oauth)).toEqual(['google', 'github'])
    document.querySelector<HTMLButtonElement>('[data-oauth="apple"]')!.click()
    await flush()
    expect(auth.signInWithOAuth).not.toHaveBeenCalled()
    vi.doUnmock('./lab/labSignInProviders')
  })

  it('reports a provider that is not enabled when the round-trip comes back, and cleans the URL', async () => {
    const description = 'Unsupported provider: provider is not enabled'
    sessionStorage.setItem('tinct:lab-oauth-provider', 'apple')
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    await mount(`?returnTo=%2Flibrary#error=server_error&error_code=validation_failed&error_description=${encodeURIComponent(description)}`)
    const status = document.querySelector<HTMLElement>('[data-auth-status]')!
    expect(status.hidden).toBe(false)
    expect(status.dataset.tone).toBe('error')
    expect(status.textContent).toBe('Apple sign-in isn’t available yet. Use your email below, or another provider.')
    expect(location.hash).toBe('')
    expect(sessionStorage.getItem('tinct:lab-oauth-provider')).toBeNull()
    // Still a usable sign-in form, not a blank redirect.
    expect(document.querySelector<HTMLElement>('#tinct-lab-sign-in')!.dataset.mode).toBe('signin')
    expect(providerButtons().every(button => button.disabled === false)).toBe(true)
  })

  it('passes the raw description through when it does not know which provider was tried', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    await mount('?returnTo=%2Flibrary&error=access_denied')
    expect(document.querySelector<HTMLElement>('[data-auth-status]')!.textContent).toBe('access_denied')
    expect(new URLSearchParams(location.search).has('error')).toBe(false)
    expect(new URLSearchParams(location.search).get('returnTo')).toBe('/library')
  })

  it('shows the error notice when signInWithOAuth itself fails, and stays usable', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    await mount('?returnTo=%2Flibrary')
    auth.signInWithOAuth.mockImplementationOnce(async () => ({
      data: { url: null, provider: 'apple' },
      error: { message: 'Unsupported provider: provider is not enabled' },
    }))
    document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.click()
    await flush()
    const status = document.querySelector<HTMLElement>('[data-auth-status]')!
    expect(status.hidden).toBe(false)
    expect(status.dataset.tone).toBe('error')
    expect(status.textContent).toBe('Google sign-in isn’t available yet. Use your email below, or another provider.')
    expect(providerButtons().every(button => button.disabled === false)).toBe(true)
  })
})

/**
 * Signing in with a second provider makes a second account. Every lab
 * sign-in — email and each provider round-trip — comes back through this
 * page, so it is where a changed identity is caught before the new account
 * reads anything (2026-09-07).
 */
describe('lab sign-in: device identity', () => {
  it('wipes the device when a different account signs in without a sign-out', async () => {
    localStorage.setItem('tinct:lab-device-user', 'user-a')
    localStorage.setItem('tinct-lab-position', 'user a place')
    localStorage.setItem('tinct:chat-history:lab', 'user a chat')
    auth.getSession.mockImplementation(async () => ({ data: { session: { user: { id: 'user-github', email: 'reader@example.com' } } } }))
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(localStorage.getItem('tinct-lab-position')).toBeNull()
    expect(localStorage.getItem('tinct:chat-history:lab')).toBeNull()
    expect(localStorage.getItem('tinct:lab-device-user')).toBe('user-github')
  })

  it('a first sign-in keeps what the reader read signed out', async () => {
    localStorage.setItem('tinct-lab-position', 'guest place')
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(localStorage.getItem('tinct-lab-position')).toBe('guest place')
    expect(localStorage.getItem('tinct:lab-device-user')).toBe('user-a')
  })

  it('the same account returning is left alone', async () => {
    localStorage.setItem('tinct:lab-device-user', 'user-a')
    localStorage.setItem('tinct-lab-position', 'their place')
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(localStorage.getItem('tinct-lab-position')).toBe('their place')
  })
})

describe('completed authentication', () => {
  const newUser = { id: 'new-reader', email: 'new@example.com', created_at: '2026-09-29T17:00:00Z', last_sign_in_at: '2026-09-29T17:00:01Z' }
  const session = (user = newUser) => ({ access_token: 'test-token', user })
  const ready = async (query: string, user = newUser) => {
    auth.getSession.mockResolvedValueOnce({ data: { session: session(user) } } as never)
    history.replaceState(null, '', '/sign-in' + query)
    mountSignInShell()
    await import('./labSignIn')
    await flush()
  }
  const mode = () => document.querySelector<HTMLElement>('#tinct-lab-sign-in')!.dataset.mode

  // Changed with one-step sign-up (Anders, 24 Nov 2026): a new reader goes straight back to their exact place,
  // with no welcome card (before: "Welcome to Tinct." and a Continue button first).
  it('returns a new Google reader straight to their exact book return, with no welcome or profile stop', async () => {
    await ready('?callback=oauth&returnTo=%2Freader%3Fbook%3Dbible%23p12')
    expect(navigation).toHaveBeenCalledExactlyOnceWith('/reader?book=bible#p12')
    expect(mode()).not.toBe('welcome')
    expect(location.search).not.toContain('callback')
  })

  it('returns an existing Google reader immediately without a welcome or account stop', async () => {
    await ready('?callback=oauth&returnTo=%2Freader%3Fbook%3Dbible', { ...newUser, created_at: '2026-01-01T00:00:00Z' })
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible')
    expect(mode()).not.toBe('welcome')
  })

  // Changed with one-step sign-up (Anders, 24 Nov 2026): before, the welcome card.
  it('an email confirmation confirmed days after signup goes straight back too', async () => {
    await ready('?callback=signup&returnTo=%2Flibrary', { ...newUser, created_at: '2026-09-20T00:00:00Z' })
    expect(mode()).not.toBe('welcome')
    expect(navigation).toHaveBeenCalledWith('/library')
  })

  it('leaves account settings and password recovery available', async () => {
    await ready('?mode=reset&callback=oauth&returnTo=%2Freader')
    expect(mode()).toBe('reset')
    expect(navigation).not.toHaveBeenCalled()
  })

  it('does not show a welcome to a signed-out reader who edits the URL', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in?mode=welcome')
    mountSignInShell()
    await import('./labSignIn')
    await flush()
    expect(mode()).toBe('signin')
  })

  it('reports a failed callback instead of silently continuing an old account', async () => {
    await ready('?callback=oauth&error=access_denied')
    expect(mode()).toBe('signin')
    expect(navigation).not.toHaveBeenCalled()
    expect(document.querySelector('[data-auth-status]')?.textContent).toBe('access_denied')
  })

  const submitEmail = async (address: string) => {
    document.querySelector<HTMLInputElement>('[name=email]')!.value = address
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
  }
  const typeCode = async (digits: string) => {
    const input = document.querySelector<HTMLInputElement>('[data-code-input]')!
    input.value = digits
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
  }
  const signedOut = async (query = '?returnTo=%2Freader%3Fbook%3Dbible') => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in' + query)
    mountSignInShell()
    await import('./labSignIn')
    await flush()
  }

  it('an email code: one field, then six boxes that sign in on the sixth digit (onboarding v3)', async () => {
    await signedOut()
    await submitEmail('new@example.com')
    expect(auth.signInWithOtp).toHaveBeenCalledExactlyOnceWith({ email: 'new@example.com', options: { shouldCreateUser: true } })
    expect(mode()).toBe('code')
    const input = document.querySelector<HTMLInputElement>('[data-code-input]')!
    // No maxlength (5 Nov 2026): it cut a pasted "123 456" or "Your code is 123456" before the digits were read.
    expect([input.autocomplete, input.inputMode, input.maxLength]).toEqual(['one-time-code', 'numeric', -1])
    expect(document.querySelector('[data-code-email]')!.textContent).toBe('new@example.com')
    expect(document.querySelector<HTMLElement>('[data-auth-legal]')!.hidden).toBe(false)
    auth.verifyOtp.mockResolvedValueOnce({ data: { session: { access_token: 't', user: { id: 'new-reader', created_at: '2026-11-02T10:00:00Z', last_sign_in_at: '2026-11-02T10:04:00Z' } } }, error: null })
    await typeCode('12345')
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    await typeCode('12 34 56')
    expect(auth.verifyOtp).toHaveBeenCalledExactlyOnceWith({ email: 'new@example.com', token: '123456', type: 'email' })
    // A new account (four minutes between sending and typing) goes straight back to the book: one step
    // (Anders, 24 Nov 2026; before, the welcome card).
    expect(mode()).not.toBe('welcome')
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible')
  })

  it('a pasted code signs in, whatever surrounds it (5 Nov 2026: a reader could not paste theirs)', async () => {
    await signedOut()
    await submitEmail('back@example.com')
    auth.verifyOtp.mockResolvedValue({ data: { session: { access_token: 't', user: { id: 'old-reader', created_at: '2026-01-01T00:00:00Z', last_sign_in_at: '2026-11-02T10:00:00Z' } } }, error: null })
    const input = document.querySelector<HTMLInputElement>('[data-code-input]')!
    const paste = new Event('paste', { bubbles: true, cancelable: true }) as Event & { clipboardData: { getData: () => string } }
    paste.clipboardData = { getData: () => 'Your Tinct code is 482 913\n' }
    input.dispatchEvent(paste)
    await flush()
    expect(paste.defaultPrevented).toBe(true)
    expect(auth.verifyOtp).toHaveBeenCalledExactlyOnceWith({ email: 'back@example.com', token: '482913', type: 'email' })
  })

  it('an address with a slip in it is not called missing', async () => {
    await signedOut()
    await submitEmail('not-an-email')
    expect(document.querySelector('[data-auth-status]')!.textContent).toBe('Please check your email address.')
    await submitEmail('')
    expect(document.querySelector('[data-auth-status]')!.textContent).toBe('Please enter your email address.')
    expect(auth.signInWithOtp).not.toHaveBeenCalled()
  })

  it('an existing reader signing in by code goes straight back to their place', async () => {
    await signedOut()
    await submitEmail('back@example.com')
    auth.verifyOtp.mockResolvedValueOnce({ data: { session: { access_token: 't', user: { id: 'old-reader', created_at: '2026-01-01T00:00:00Z', last_sign_in_at: '2026-11-02T10:00:00Z' } } }, error: null })
    await typeCode('654321')
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible')
  })

  it('a wrong code says so and clears the boxes; a second tap never sends twice', async () => {
    await signedOut()
    let release!: () => void
    auth.signInWithOtp.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ data: {}, error: null }) }))
    document.querySelector<HTMLInputElement>('[name=email]')!.value = 'a@example.com'
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(auth.signInWithOtp).toHaveBeenCalledTimes(1)
    expect(document.querySelector<HTMLButtonElement>('[data-auth-submit]')!.disabled).toBe(true)
    release(); await flush()
    auth.verifyOtp.mockResolvedValueOnce({ data: { session: null }, error: { message: 'Token has expired or is invalid', code: 'otp_expired', status: 403 } })
    await typeCode('111111')
    expect(document.querySelector('[data-auth-status]')!.textContent).toBe('That code did not work, or it has expired. Check it, or send a new one.')
    expect(document.querySelector<HTMLInputElement>('[data-code-input]')!.value).toBe('')
    expect(mode()).toBe('code')
  })

  it('Send a new code waits 30 seconds; the rate limit has a calm message', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout'] })
    try {
      await signedOut()
      await submitEmail('a@example.com')
      const resend = document.querySelector<HTMLButtonElement>('[data-code-resend]')!
      expect(resend.disabled).toBe(true)
      expect(document.querySelector('[data-code-wait]')!.textContent).toBe(' in 0:30')
      vi.advanceTimersByTime(30_000)
      expect(resend.disabled).toBe(false)
      auth.signInWithOtp.mockResolvedValueOnce({ data: {}, error: { message: 'email rate limit exceeded', status: 429, code: 'over_email_send_rate_limit' } })
      resend.click()
      await flush()
      expect(document.querySelector('[data-auth-status]')!.textContent).toBe('Too many codes for now. Wait a minute, then ask for a new one.')
    } finally {
      vi.useRealTimers()
    }
  })

  it('Open Gmail only for a Gmail address; Change goes back with the address kept', async () => {
    await signedOut()
    await submitEmail('sara@gmail.com')
    expect(document.querySelector<HTMLElement>('[data-open-gmail]')!.hidden).toBe(false)
    document.querySelector<HTMLButtonElement>('[data-code-change]')!.click()
    expect(mode()).toBe('signin')
    expect(document.querySelector<HTMLInputElement>('[name=email]')!.value).toBe('sara@gmail.com')
    await submitEmail('sara@example.com')
    expect(document.querySelector<HTMLElement>('[data-open-gmail]')!.hidden).toBe(true)
  })

  it('password accounts can still sign in with their password', async () => {
    await signedOut('?mode=password&returnTo=%2Flibrary')
    expect(mode()).toBe('password')
    expect(document.querySelector<HTMLElement>('[data-password-field]')!.hidden).toBe(false)
    auth.signInWithPassword.mockResolvedValueOnce({ data: { session: { access_token: 't', user: { id: 'old', created_at: '2026-01-01T00:00:00Z', last_sign_in_at: '2026-11-02T10:00:00Z' } } }, error: null })
    document.querySelector<HTMLInputElement>('[name=email]')!.value = 'old@example.com'
    document.querySelector<HTMLInputElement>('[name=password]')!.value = 'secret-pass'
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(navigation).toHaveBeenCalledWith('/library')
  })
})

/**
 * Google on tinct.app (lab/googleSignIn.ts, 9 Nov 2026): Google's screen names
 * tinct.app, the Worker swaps the code, Supabase gets the ID token. Off until
 * the Worker names a client id; then Supabase's own flow is used, as before.
 */
describe('Google sign-in on tinct.app', () => {
  const existing = { id: 'user-a', email: 'reader@example.com', created_at: '2026-01-01T00:00:00Z', last_sign_in_at: '2026-11-09T10:00:00Z' }
  const fresh = { id: 'new-reader', email: 'new@example.com', created_at: '2026-11-09T10:00:00Z', last_sign_in_at: '2026-11-09T10:00:01Z' }
  const kept = (extra: Record<string, unknown> = {}) => ({ state: 'state-1', verifier: 'v'.repeat(43), nonce: 'raw-nonce', returnTo: '/reader?book=bible#p12', redirectUri: `${location.origin}/auth/google/callback`, at: Date.now(), ...extra })
  const status = () => document.querySelector<HTMLElement>('[data-auth-status]')!
  const settle = async () => { for (let i = 0; i < 6; i++) { await flush(); await new Promise(resolve => setTimeout(resolve, 0)) } }
  // The way to Google hashes twice (crypto.subtle.digest), off the page's thread: no number of rounds of `settle`
  // says when that is done (CI, 1 Jan 2027: a loaded runner was still hashing, the test read a call that had not been
  // made, and the flow it stored afterwards failed the next test). A test waits for the hashes themselves (`hashed`); and whatever a
  // test has started is finished, and the flow it kept put away, before the next one begins.
  let hashing: Promise<unknown>[] = []
  let slowHash = 0
  beforeEach(() => {
    hashing = []; slowHash = 0
    const digest = crypto.subtle.digest.bind(crypto.subtle)
    vi.spyOn(crypto.subtle, 'digest').mockImplementation((...args: Parameters<SubtleCrypto['digest']>) => {
      const wait = slowHash, done = wait ? new Promise(resolve => setTimeout(resolve, wait)).then(() => digest(...args)) : digest(...args)
      hashing.push(done)
      return done
    })
  })
  /** Every hash asked for is done, and what waited for it has run: no clock is read, so no load can make it too short. */
  const hashed = async () => { await settle(); for (let n = -1; n !== hashing.length;) { n = hashing.length; await Promise.allSettled(hashing); await settle() } }
  afterEach(async () => { await hashed(); sessionStorage.clear() })
  async function back(hash: string, flow: Record<string, unknown> | null = kept()) {
    if (flow) sessionStorage.setItem('tinct:google-sign-in', JSON.stringify(flow))
    auth.getSession.mockResolvedValue({ data: { session: null } } as never)
    history.replaceState(null, '', `/sign-in?callback=google${hash}`)
    runFirstPaint()
    mountSignInShell()
    await import('./labSignIn')
    await settle()
  }
  const signingIn = () => document.documentElement.getAttribute('data-sign-in-busy')

  it('says "Signing you in…" from the first paint when Google sends the reader back, never the sign-in form (Anders, 9 Nov 2026)', () => {
    vi.useFakeTimers()
    try {
      for (const [search, expected] of [['?callback=google', 'google'], ['?returnTo=%2Flibrary&callback=google', 'google'], ['', null], ['?callback=oauth', null], ['?callback=googled', null], ['?mode=profile', null]] as const) {
        document.documentElement.removeAttribute('data-sign-in-busy')
        history.replaceState(null, '', `/sign-in${search}#code=c&state=s`)
        runFirstPaint()
        expect(signingIn(), search).toBe(expected)
      }
      // Never stuck on it: a runtime that never took over gives the form back.
      history.replaceState(null, '', '/sign-in?callback=google')
      document.documentElement.removeAttribute('data-sign-in-busy')
      runFirstPaint()
      vi.advanceTimersByTime(30_000)
      expect(signingIn()).toBeNull()
    } finally {
      vi.useRealTimers()
    }
    // The page's own CSS shows only the busy copy while the mark is on, before any module has run.
    const html = readFileSync(resolve(__dirname, '../public/lab/sign-in/index.html'), 'utf8')
    expect(html).toContain('html[data-sign-in-busy] .auth-card>:not([data-mode-copy=busy]){display:none!important}')
    const head = html.slice(0, html.indexOf('<body'))
    expect(head).toMatch(/<script src="\/lab\/sign-in\/first-paint\.js"><\/script>/)
    mountSignInShell()
    expect(document.querySelector('.auth-card > [data-mode-copy="busy"] h1')?.textContent).toBe('Signing you in…')
  })

  it('keeps "Signing you in…" through the exchange, without the form or a notice, until the next screen', async () => {
    let answer!: (response: Response) => void
    workerFetch.mockImplementation(() => new Promise<Response>(resolve => { answer = resolve }))
    auth.signInWithIdToken.mockResolvedValueOnce({ data: { session: { access_token: 't', user: fresh } }, error: null })
    await back('#code=c&state=state-1')
    expect(signingIn()).toBe('google')
    expect(document.querySelector<HTMLElement>('#tinct-lab-sign-in')!.dataset.mode).toBe('signin')
    expect(status().hidden).toBe(true)
    answer(Response.json({ idToken: 'id.token.value' }))
    await settle()
    // A new reader now goes straight back to the book (one step, 24 Nov 2026; before, the welcome took the
    // mark off): the page keeps "Signing you in…" as it leaves, never the form.
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible#p12')
    expect(signingIn()).toBe('google')
  })

  it('a returning reader goes back to the book still on "Signing you in…"; a failure gives the form back with the notice', async () => {
    workerFetch.mockImplementation(async () => Response.json({ idToken: 'id.token.value' }))
    auth.signInWithIdToken.mockResolvedValueOnce({ data: { session: { access_token: 't', user: existing } }, error: null })
    await back('#code=c&state=state-1')
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible#p12')
    expect(signingIn()).toBe('google')

    vi.resetModules(); document.body.innerHTML = ''; document.documentElement.removeAttribute('data-sign-in-busy')
    workerFetch.mockImplementation(async () => Response.json({ error: 'exchange_failed' }, { status: 400 }))
    await back('#code=c&state=state-1')
    expect(signingIn()).toBeNull()
    expect(document.querySelector<HTMLElement>('#tinct-lab-sign-in')!.dataset.mode).toBe('signin')
    expect(status().hidden).toBe(false)
    expect(status().dataset.tone).toBe('error')
  })

  it('goes to Google on this origin with S256 and a hashed nonce once the Worker is set up', async () => {
    workerFetch.mockImplementation(async () => Response.json({ clientId: 'client-1.apps.googleusercontent.com' }))
    const { googleNavigation } = await import('./lab/googleSignIn')
    const assign = vi.spyOn(googleNavigation, 'assign').mockImplementation(() => {})
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in?returnTo=%2Freader%3Fbook%3Dbible')
    mountSignInShell()
    await import('./labSignIn')
    await settle()
    document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.click()
    await hashed()
    expect(assign).toHaveBeenCalledTimes(1)
    expect(auth.signInWithOAuth).not.toHaveBeenCalled()
    const google = new URL(assign.mock.calls[0][0])
    const flow = JSON.parse(sessionStorage.getItem('tinct:google-sign-in')!)
    expect(google.hostname).toBe('accounts.google.com')
    expect(google.searchParams.get('redirect_uri')).toBe(`${location.origin}/auth/google/callback`)
    expect(google.searchParams.get('code_challenge_method')).toBe('S256')
    expect(google.searchParams.get('nonce')).toMatch(/^[0-9a-f]{64}$/)
    expect(google.searchParams.get('nonce')).not.toBe(flow.nonce)
    expect(flow.returnTo).toBe('/reader?book=bible')
    // Busy until the page is gone: a second tap starts nothing.
    expect(document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.disabled).toBe(true)
  })

  it('keeps Supabase OAuth when the Worker is not set up', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in?returnTo=%2Flibrary')
    mountSignInShell()
    await import('./labSignIn')
    await settle()
    document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.click()
    await hashed()
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${location.origin}/sign-in?callback=oauth&returnTo=%2Flibrary` } })
    expect(sessionStorage.getItem('tinct:google-sign-in')).toBeNull()
  })

  it('goes to Google however long the hashing takes, and leaves nothing for the next test', async () => {
    slowHash = 60 // (longer than six rounds of `settle`, which is what the test above once waited)
    workerFetch.mockImplementation(async () => Response.json({ clientId: 'client-1.apps.googleusercontent.com' }))
    const { googleNavigation } = await import('./lab/googleSignIn')
    const assign = vi.spyOn(googleNavigation, 'assign').mockImplementation(() => {})
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in?returnTo=%2Flibrary')
    mountSignInShell()
    await import('./labSignIn')
    await settle()
    document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.click()
    expect(assign).not.toHaveBeenCalled() // (not in the click's own task: it is hashing)
    await hashed()
    expect(assign).toHaveBeenCalledTimes(1)
    expect(JSON.parse(sessionStorage.getItem('tinct:google-sign-in')!).returnTo).toBe('/library')
  })
  it('starts with no flow kept, though the test before it went to Google', () => {
    expect(sessionStorage.getItem('tinct:google-sign-in')).toBeNull()
    expect(hashing).toEqual([])
  })

  it('finishes the return: exchange, signInWithIdToken with the raw nonce, then back to the exact place', async () => {
    workerFetch.mockImplementation(async () => Response.json({ idToken: 'id.token.value', accessToken: 'ya29.access' }))
    auth.signInWithIdToken.mockResolvedValueOnce({ data: { session: { access_token: 't', user: existing } }, error: null })
    await back('#code=4%2F0A-code&state=state-1')
    const [url, init] = workerFetch.mock.calls[0]
    expect(url).toBe(`${location.origin}/api/auth/google/exchange`)
    expect(JSON.parse(String(init?.body))).toMatchObject({ code: '4/0A-code', codeVerifier: 'v'.repeat(43) })
    expect(auth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'google', token: 'id.token.value', access_token: 'ya29.access', nonce: 'raw-nonce' })
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible#p12')
    expect(location.hash).toBe('')
    expect(location.search).not.toContain('callback')
    expect(sessionStorage.getItem('tinct:google-sign-in')).toBeNull()
  })

  // Changed with one-step sign-up (Anders, 24 Nov 2026): before, the welcome card first.
  it('returns a new reader who came in through Google straight to the book', async () => {
    workerFetch.mockImplementation(async () => Response.json({ idToken: 'id.token.value' }))
    auth.signInWithIdToken.mockResolvedValueOnce({ data: { session: { access_token: 't', user: fresh } }, error: null })
    await back('#code=c&state=state-1')
    expect(document.querySelector<HTMLElement>('#tinct-lab-sign-in')!.dataset.mode).not.toBe('welcome')
    expect(navigation).toHaveBeenCalledExactlyOnceWith('/reader?book=bible#p12')
  })

  it('a cancelled Google screen comes back to the sheet with a short notice', async () => {
    await back('#state=state-1&error=access_denied')
    expect(status().textContent).toBe('Google sign-in was cancelled. Try again, or use your email below.')
    expect(status().dataset.tone).toBe('error')
    expect(document.querySelector<HTMLElement>('#tinct-lab-sign-in')!.dataset.mode).toBe('signin')
    expect(document.querySelector<HTMLElement>('#tinct-lab-sign-in')!.dataset.ready).toBe('true')
    expect(document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.disabled).toBe(false)
    expect(new URLSearchParams(location.search).get('returnTo')).toBe('/reader?book=bible#p12')
    expect(workerFetch).not.toHaveBeenCalled()
    expect(auth.signInWithIdToken).not.toHaveBeenCalled()
  })

  it('a wrong state, a failed exchange or a refused token are the general notice', async () => {
    await back('#code=c&state=forged')
    expect(status().textContent).toBe('Google sign-in didn’t finish. Please try again, or use your email below.')
    expect(workerFetch).not.toHaveBeenCalled()

    vi.resetModules(); document.body.innerHTML = ''
    workerFetch.mockImplementation(async () => Response.json({ error: 'exchange_failed' }, { status: 400 }))
    await back('#code=c&state=state-1')
    expect(status().textContent).toBe('Google sign-in didn’t finish. Please try again, or use your email below.')
    expect(auth.signInWithIdToken).not.toHaveBeenCalled()

    vi.resetModules(); document.body.innerHTML = ''
    workerFetch.mockImplementation(async () => Response.json({ idToken: 'id.token.value' }))
    auth.signInWithIdToken.mockResolvedValueOnce({ data: { session: null }, error: { message: 'Nonces mismatch' } })
    await back('#code=c&state=state-1')
    expect(status().textContent).toBe('Google sign-in didn’t finish. Please try again, or use your email below.')
    expect(navigation).not.toHaveBeenCalled()
  })

  it('falls back to Supabase OAuth when the Worker was switched off meanwhile', async () => {
    workerFetch.mockImplementation(async () => Response.json({ error: 'not_configured' }, { status: 503 }))
    await back('#code=c&state=state-1')
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${location.origin}/sign-in?callback=oauth&returnTo=${encodeURIComponent('/reader?book=bible#p12')}` } })
    expect(auth.signInWithIdToken).not.toHaveBeenCalled()
  })
})

// The reading-email consent (Anders, 2 Dec 2026; above Continue with email since 24 Dec; lab/signUpConsent.ts). Recorded as before the
// one-step sheet: the new auth user's metadata for an email code, and POST /api/profile { consent } for a new
// account (Google round trip included). A returning reader's choice is never touched from here.
describe('sign-up email consent', () => {
  const box = () => document.querySelector<HTMLInputElement>('[name=emailOptIn]')!
  const label = () => document.querySelector<HTMLLabelElement>('[data-email-optin-field]')!
  const profilePosts = () => workerFetch.mock.calls
    .filter(([url, init]) => String(url).endsWith('/api/profile') && init?.method === 'POST')
    .map(([, init]) => JSON.parse(String(init!.body)))
  const fresh = { id: 'new-reader', email: 'new@example.com', created_at: '2026-11-02T10:00:00Z', last_sign_in_at: '2026-11-02T10:04:00Z' }
  const old = { ...fresh, id: 'old-reader', created_at: '2026-01-01T00:00:00Z' }
  let meta: HTMLMetaElement
  beforeEach(() => {
    // Profiles on, as the Worker marks the page in production (SOCIAL_PROFILES "1").
    meta = document.createElement('meta'); meta.name = 'tinct-social'; meta.content = '1'; document.head.append(meta)
    workerFetch.mockImplementation(async (url: string, init?: RequestInit) => String(url).endsWith('/api/profile') && init?.method === 'POST'
      ? Response.json({ enabled: true, available: true, profile: { handle: 'r', emailOptIn: true } })
      : switchedOff())
  })
  afterEach(() => { meta.remove() })

  const settle = async () => { for (let i = 0; i < 6; i++) await flush() }
  const signedOut = async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } } as never)
    history.replaceState(null, '', '/sign-in?returnTo=%2Freader%3Fbook%3Dbible')
    mountSignInShell()
    await import('./labSignIn')
    await flush()
  }
  const signInByCode = async (user: typeof fresh, tick: boolean) => {
    await signedOut()
    if (tick) label().click()
    document.querySelector<HTMLInputElement>('[name=email]')!.value = user.email
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    auth.verifyOtp.mockResolvedValueOnce({ data: { session: { access_token: 't', user } }, error: null })
    const input = document.querySelector<HTMLInputElement>('[data-code-input]')!
    input.value = '123456'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
  }
  const backFromGoogle = async (user: typeof fresh) => {
    vi.resetModules(); document.body.innerHTML = ''
    auth.getSession.mockResolvedValueOnce({ data: { session: { access_token: 't', user } } } as never)
    history.replaceState(null, '', '/sign-in?callback=oauth&returnTo=%2Freader%3Fbook%3Dbible')
    mountSignInShell()
    await import('./labSignIn')
    await settle()
  }

  it('is one unticked line just above Continue with email, and its words toggle it', async () => {
    await signedOut()
    expect(box().type).toBe('checkbox')
    expect(box().checked).toBe(false)
    expect(box().hasAttribute('checked')).toBe(false)
    expect(label().textContent).toBe('Email me about my reading and next books')
    expect(label().contains(box())).toBe(true)
    expect(label().nextElementSibling?.matches('[data-auth-submit]')).toBe(true)
    label().querySelector('span')!.click()
    expect(box().checked).toBe(true)
    label().querySelector('span')!.click()
    expect(box().checked).toBe(false)
  })

  it('an email code, ticked, for a new account: metadata with the code request, then the consent on the profile', async () => {
    await signInByCode(fresh, true)
    const call = auth.signInWithOtp.mock.calls[0][0] as { email: string; options: { shouldCreateUser: boolean; data: Record<string, unknown> } }
    expect(call.options.shouldCreateUser).toBe(true)
    expect(call.options.data).toMatchObject({ email_opt_in: true, email_consent_version: '2026-10-07' })
    expect(Number.isNaN(Date.parse(String(call.options.data.email_opt_in_at)))).toBe(false)
    expect(profilePosts()).toEqual([{ consent: { optIn: true, version: '2026-10-07' } }])
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible')
    expect(sessionStorage.getItem('tinct:signup-consent')).toBeNull()
  })

  it('an email code, unticked: no metadata and nothing written', async () => {
    await signInByCode(fresh, false)
    expect(auth.signInWithOtp).toHaveBeenCalledExactlyOnceWith({ email: 'new@example.com', options: { shouldCreateUser: true } })
    expect(profilePosts()).toEqual([])
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible')
  })

  it('a returning reader who ticks it at sign-in: their own choice stays as it is', async () => {
    await signInByCode(old, true)
    expect(profilePosts()).toEqual([])
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible')
  })

  it('Google, ticked: the choice crosses the round trip and is saved once the new account is back', async () => {
    await signedOut()
    label().click()
    document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.click()
    await settle()
    expect(auth.signInWithOAuth).toHaveBeenCalledTimes(1)
    expect(JSON.parse(sessionStorage.getItem('tinct:signup-consent')!)).toEqual({ optIn: true, version: '2026-10-07' })
    await backFromGoogle({ ...fresh, last_sign_in_at: '2026-11-02T10:00:01Z' })
    expect(profilePosts()).toEqual([{ consent: { optIn: true, version: '2026-10-07' } }])
    expect(sessionStorage.getItem('tinct:signup-consent')).toBeNull()
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible')
  })

  it('Google, ticked, an existing account: nothing written; unticked, a new account: nothing written', async () => {
    await signedOut()
    label().click()
    document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.click()
    await settle()
    await backFromGoogle({ ...old, last_sign_in_at: '2026-12-02T10:00:00Z' })
    expect(profilePosts()).toEqual([])

    vi.resetModules(); document.body.innerHTML = ''; navigation.mockClear()
    await signedOut()
    document.querySelector<HTMLButtonElement>('[data-oauth="google"]')!.click()
    await settle()
    expect(JSON.parse(sessionStorage.getItem('tinct:signup-consent')!)).toEqual({ optIn: false, version: '2026-10-07' })
    await backFromGoogle({ ...fresh, last_sign_in_at: '2026-11-02T10:00:01Z' })
    expect(profilePosts()).toEqual([])
    expect(navigation).toHaveBeenCalledWith('/reader?book=bible')
  })
})
