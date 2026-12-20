import { lazy, Suspense, useState } from 'react'
import type { NrAudioSettingsProps } from './NrAudioSettings'

export const NR_AUDIO_VOICES: NrAudioSettingsProps['voices'] = [
  { key: 'm', label: 'Helios', persona: 'male' },
  { key: 'f', label: 'Ara', persona: 'female' },
  { key: 'orion', label: 'Orion', persona: 'male' },
  { key: 'eve', label: 'Eve', persona: 'female' },
]

// Keep the panel, including its private styles, out of the first page.
let ready: typeof import('./NrAudioSettings').NrAudioSettings | undefined
export async function prepareAudioSettings() {
  ready ??= (await import('./NrAudioSettings')).NrAudioSettings
  return { default: ready }
}
const AudioPanel = lazy(prepareAudioSettings)

export function NrAudioSettings(props: NrAudioSettingsProps) {
  // Switching from the lazy wrapper to its resolved component remounts
  // the sheet and loses pointer capture in the middle of a swipe.
  const [Panel] = useState(() => ready ?? AudioPanel)
  return <Suspense fallback={null}><Panel {...props} /></Suspense>
}
