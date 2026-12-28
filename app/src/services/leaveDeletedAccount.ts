import { LAB_DEVICE_USER_KEY } from '../lab/labDeviceIdentity'
import { wipeLabDeviceUserData } from '../lab/labSignOut'
import { clearSignedInCookie } from '../utils/authCookie'
import { nativeAuthStorage } from '../utils/nativeAuthStorage'
import { isNativeCapacitor } from '../utils/nativePlatform'
import { sealReaderDataForSignOut, signOutSealed } from './signOutSeal'
import { supabase } from './supabase'

function sessionAccount(raw: string | null): string | null {
  try {
    const id = (JSON.parse(raw ?? 'null') as { user?: { id?: unknown } } | null)?.user?.id
    return typeof id === 'string' ? id : null
  } catch { return null }
}

/**
 * Signs this device out of an account that no longer exists and keeps nothing of it, as the Sign out button does, but
 * sends nothing first: there is no account to send to. Only while the device is that account's: an answer that comes
 * after someone else has signed in here touches nothing.
 *
 * It asks no server. Supabase's own signOut keeps the session when its server cannot be reached, whatever the scope, and
 * the library then found the same account again on every load. In a browser nothing here waits, so no other sign-in can
 * come between looking whose session it is and removing it.
 */
export async function leaveDeletedAccount(account: string, go: (url: string) => void = url => window.location.replace(url)): Promise<boolean> {
  const key = (supabase?.auth as unknown as { storageKey?: string } | undefined)?.storageKey
  const native = isNativeCapacitor()
  const raw = !key ? null : native ? await nativeAuthStorage.getItem(key) : localStorage.getItem(key)
  const current = raw === null ? localStorage.getItem(LAB_DEVICE_USER_KEY) : sessionAccount(raw)
  // Sealed: this page is already signing out.
  if (current !== account || signOutSealed()) return false
  if (key && native) await nativeAuthStorage.removeItem(key)
  else if (key) localStorage.removeItem(key)
  sealReaderDataForSignOut()
  clearSignedInCookie()
  wipeLabDeviceUserData()
  // Supabase's own word to the other open tabs.
  try { const tabs = new BroadcastChannel(key!); tabs.postMessage({ event: 'SIGNED_OUT', session: null }); tabs.close() } catch { /* they find no session at their next request */ }
  go('/library')
  return true
}
