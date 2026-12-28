import { endSession } from '../cards/endSession'
import { LAB_DEVICE_USER_KEY } from '../lab/labDeviceIdentity'
import { wipeLabDeviceUserData } from '../lab/labSignOut'
import { clearSignedInCookie } from '../utils/authCookie'
import { sealReaderDataForSignOut, signOutSealed } from './signOutSeal'
import { supabase } from './supabase'

/**
 * Signs this device out of an account that no longer exists and keeps nothing of it, as the Sign out button does, but
 * sends nothing first: there is no account to send to. Only while the device is that account's: an answer that comes
 * after someone else has signed in here touches nothing.
 */
export async function leaveDeletedAccount(account: string, go: (url: string) => void = url => window.location.replace(url)): Promise<boolean> {
  let current: string | null = null
  try { current = (await supabase?.auth.getSession())?.data.session?.user.id ?? null } catch { /* the device's own record below */ }
  if (!current) { try { current = localStorage.getItem(LAB_DEVICE_USER_KEY) } catch { /* storage blocked */ } }
  // Sealed: this page is already signing out.
  if (current !== account || signOutSealed()) return false
  sealReaderDataForSignOut()
  wipeLabDeviceUserData()
  await endSession(supabase?.auth)
  clearSignedInCookie()
  go('/library')
  return true
}
