// API base URL — relative for web, absolute for Capacitor (Android/iOS).
// In Capacitor the app's pages are local (https://localhost), so a relative /api/ call
// would go to the local Capacitor server, not the production Worker. The apps use
// tinct.app itself, the same address the website and every link use.
// Every `/api/` call in app code goes through apiUrl(); src/utils/apiPaths.test.ts fails on a bare one.
import { isNativeCapacitor } from './nativePlatform'

/** The address the native apps send API calls to. */
export const APP_API_ORIGIN = 'https://tinct.app'

export const API_BASE = isNativeCapacitor() ? APP_API_ORIGIN : ''

/**
 * Build a full API URL — works in both web and Capacitor. Only a root-relative path is
 * prefixed, so an address that is already absolute (or a blob:/data: URL) passes through
 * and wrapping twice is harmless. On the website API_BASE is '' and this returns `path`.
 */
export function apiUrl(path: string): string {
  return path.startsWith('/') && !path.startsWith('//') ? `${API_BASE}${path}` : path
}
