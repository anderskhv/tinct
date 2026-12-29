// Audio URL resolver. Audio is served through the Tinct Worker so the R2
// bucket can stay private. The Worker reads from the AUDIO_BUCKET binding and
// applies the access/rate-limit policy at one origin.

import { apiUrl } from './apiUrl'

/**
 * Resolve a relative audio path (e.g. "antigone/original-en/ch1/p001.mp3") to a
 * fetchable URL. Use this in BottomBar.tsx
 * and other audio callers instead of building direct R2 URLs.
 *
 * `kind: 'file'` returns audio (audio/mpeg). `kind: 'manifest'` returns
 * JSON. Both endpoints are CORS-enabled so they work from any origin.
 */
export function resolveAudioUrl(path: string, kind: 'file' | 'manifest' = 'file'): string {
  // In the apps, apiUrl() sends it to tinct.app rather than the local app host.
  const endpoint = kind === 'manifest' ? apiUrl('/api/audio-manifest') : apiUrl('/api/audio-file')
  return `${endpoint}?path=${encodeURIComponent(path)}`
}
