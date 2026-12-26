/**
 * The reader's own name and picture in the new design (Anders, 26 Dec 2026: a new account showed a grey circle and no
 * name). They are every reader's, private, whether or not the account has friends and the leaderboard
 * (socialRules.socialEnabledFor). Off the new design nothing here is used: today's rule stands.
 */
import { NEUTRAL_NAME, pictureView, type PictureView } from './profileRules'
import type { OwnProfile } from './socialClient'

/** The library and the reader mark their page when they show the new design. */
export function newDesignPage(root: HTMLElement | null = typeof document === 'undefined' ? null : document.documentElement): boolean {
  return root?.dataset.nrLibrary === '1' || root?.dataset.newReader === '1'
}

/**
 * The new design is this device's, on a page that carries neither mark (sign-in). As newReaderFlag.ts reads it; read
 * here because importing that module would split it out of the reader's bundle.
 */
export function newDesignChosen(): boolean {
  try {
    const stored = localStorage.getItem('tinct:new-reader')
    return stored === '1' || (stored !== '0' && import.meta.env.VITE_NEW_READER_DEFAULT !== '0')
  } catch { return import.meta.env.VITE_NEW_READER_DEFAULT !== '0' }
}

/** The painting for a reader who has chosen nothing: the window from Frankenstein, which the first library opens on. */
export const FIRST_PICTURE = { kind: 'cover', value: 'frankenstein', url: null, review: 'none' } as const

type Named = Pick<OwnProfile, 'name' | 'setUp'>

/** Still the name Tinct gave an account that had none. */
export function unnamed(profile: Named): boolean {
  return !profile.setUp && profile.name === NEUTRAL_NAME
}

export function ownName(profile: Named): string {
  return unnamed(profile) ? '' : profile.name
}

/** The picture to draw: an initial needs a name, so without one it is the first painting. */
export function ownPicture(profile: Named & Pick<OwnProfile, 'picture'>): OwnProfile['picture'] {
  return profile.picture.kind === 'initial' && unnamed(profile) ? { ...FIRST_PICTURE } : profile.picture
}

export function ownPictureInNewDesign(profile: Named & Pick<OwnProfile, 'picture'>): PictureView {
  const picture = ownPicture(profile)
  return pictureView(picture.kind, picture.value, ownName(profile), picture.url)
}
