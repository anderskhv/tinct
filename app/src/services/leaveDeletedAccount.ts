import { LAB_DEVICE_USER_KEY } from '../lab/labDeviceIdentity'
import { wipeLabDeviceUserData } from '../lab/labSignOut'
import { clearSignedInCookie } from '../utils/authCookie'
import { nativeAuthStorage } from '../utils/nativeAuthStorage'
import { isNativeCapacitor } from '../utils/nativePlatform'
import { tellOtherTabs } from './accountDeleted'
import { sealReaderDataForSignOut, signOutSealed } from './signOutSeal'
import { supabase } from './supabase'

function sessionAccount(raw: string | null): string | null {
  try {
    const id = (JSON.parse(raw ?? 'null') as { user?: { id?: unknown } } | null)?.user?.id
    return typeof id === 'string' ? id : null
  } catch { return null }
}

/**
 * Takes this page out of an account that no longer exists. The device keeps nothing of it, as after the Sign out button,
 * but nothing is sent first: there is no account to send to. If someone else has signed in on the device by now, what is
 * kept here is theirs and stays; only the page leaves, which would otherwise save the old account's place among it.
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
  if (signOutSealed()) return false
  const someoneElse = current !== null && current !== account
  if (key && !someoneElse) {
    if (native) await nativeAuthStorage.removeItem(key)
    else localStorage.removeItem(key)
  }
  tellOtherTabs(account)
  sealReaderDataForSignOut()
  if (!someoneElse) {
    clearSignedInCookie()
    wipeLabDeviceUserData()
  }
  go('/library')
  return true
}
