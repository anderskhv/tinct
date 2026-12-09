/**
 * Slice S5's parts as the core hands them to LabApp (core/index.ts re-exports this file), without their code on the
 * first page (V3). The ribbon, the speed tray and Audio settings are drawn by stand-ins that load ./index.ts the first
 * time one of them shows, and draw the real part, with the same props, once it is here; the module is also asked for
 * once the first page is up (newReaderSeam.ts), so the first play or panel normally finds it loaded. The chapter time
 * and the phone's page slide are needed on the first page and stay static.
 */
import { useEffect, useState, type ComponentProps, type ReactElement } from 'react'

export { formatChapterTime, chapterTimeText, chapterShare, speedSteps, speedLabel } from './time'
// The phone's page slide (MOTION.md M-07) is on every phone page; it is small and stays with the core.
export { NrPageSlide, type NrSlideTurn } from './NrPageSlide'
export type { NrRibbonProps, NrRibbonMessage, NrRibbonActionKind } from './NrRibbon'
export type { NrAudioSettingsProps, NrVoiceKey } from './NrAudioSettings'

type NrAudioModule = typeof import('./index')

let loaded: NrAudioModule | null = null
let loading: Promise<NrAudioModule | null> | null = null

/** Audio settings' voices, once the module is here (empty before): LabApp reads them only while a panel is drawn. */
export let NR_AUDIO_VOICES: NrAudioModule['NR_AUDIO_VOICES'] = []

/** Loads slice S5's components and their styles once; a failed load is asked for again next time. */
export function loadNewReaderAudio(): Promise<NrAudioModule | null> {
  loading ??= import('./index')
    .then(module => { loaded = module; NR_AUDIO_VOICES = module.NR_AUDIO_VOICES; return module })
    .catch(() => { loading = null; return null })
  return loading
}

type Part = 'NrRibbon' | 'NrSpeedTray' | 'NrAudioSettings' | 'NrSpeedList'

/** A stand-in for one of S5's components: nothing until the module is here, then the component itself. */
function standIn<K extends Part>(name: K) {
  function NrAudioPart(props: ComponentProps<NrAudioModule[K]>) {
    const [, arrived] = useState(0)
    // Asked for while rendering, not a frame later in the effect: the request is the slow part (an idempotent cache).
    if (!loaded) void loadNewReaderAudio()
    useEffect(() => {
      if (loaded) return
      let live = true
      void loadNewReaderAudio().then(module => { if (live && module) arrived(n => n + 1) })
      return () => { live = false }
    }, [])
    // The real component of the same name takes exactly these props (typed above).
    const Real = loaded?.[name] as ((props: object) => ReactElement | null) | undefined
    return Real ? <Real {...(props as object)} /> : null
  }
  NrAudioPart.displayName = name
  return NrAudioPart
}

export const NrRibbon = standIn('NrRibbon')
export const NrSpeedTray = standIn('NrSpeedTray')
export const NrAudioSettings = standIn('NrAudioSettings')
export const NrSpeedList = standIn('NrSpeedList')
