/**
 * The library this reader goes back to, kept by the service worker once the
 * first page is up (labLeaveForLibrary.ts warmLibrary): going back is instant
 * and works offline. Once per address per page.
 */
import { useEffect } from 'react'
import { isNativeCapacitor } from '../utils/nativePlatform'
import { warmLibrary } from './labLeaveForLibrary'

export function useLabLibraryWarm(url: string | null): void {
  useEffect(() => {
    if (!url || typeof window === 'undefined' || isNativeCapacitor()) return
    return warmLibrary(url)
  }, [url])
}
