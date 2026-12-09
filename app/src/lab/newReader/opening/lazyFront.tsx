/**
 * The title page as ./index.ts hands it to LabApp: a stand-in that draws NrFrontMatter, with the same props, once
 * ./front.ts is here. The module is asked for before the first paint of a first opening from the library
 * (newReaderSeam.ts), once the first page is up otherwise, and at once whenever the stand-in shows before then.
 */
import { useEffect, useState } from 'react'
import type { NrFrontMatterProps } from './NrFrontMatter'

type NrFrontModule = typeof import('./front')

let loaded: NrFrontModule | null = null
let loading: Promise<NrFrontModule | null> | null = null

/** Loads the title page and introduction once; a failed load is asked for again next time. */
export function loadFrontMatter(): Promise<NrFrontModule | null> {
  loading ??= import('./front')
    .then(module => { loaded = module; return module })
    .catch(() => { loading = null; return null })
  return loading
}

/** The front matter's data (NrFrontMatter.tsx `loadFrontData`), through the same module. */
export async function loadFrontData(bookId: string): Promise<Awaited<ReturnType<NrFrontModule['loadFrontData']>>> {
  const module = await loadFrontMatter()
  if (!module) throw new Error('the front matter did not load')
  return module.loadFrontData(bookId)
}

export function NrFrontMatter(props: NrFrontMatterProps) {
  const [, arrived] = useState(0)
  // Asked for while rendering, not a frame later in the effect (an idempotent cache).
  if (!loaded) void loadFrontMatter()
  useEffect(() => {
    if (loaded) return
    let live = true
    void loadFrontMatter().then(module => { if (live && module) arrived(n => n + 1) })
    return () => { live = false }
  }, [])
  return loaded ? <loaded.NrFrontMatter {...props} /> : null
}
