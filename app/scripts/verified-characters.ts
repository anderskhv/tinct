/**
 * Build step: which character packages (the name cards) match the text they ship beside.
 *
 * The new reader used to check this on every device: it fetched the whole edition, and hashed every paragraph of it, to
 * learn whether the package's offsets still named the right words. The answer is the same for everyone, so the build
 * reaches it once, with the reader's own check (characterCards.ts verifyCharacters), and names the packages that passed
 * in the content-tag map (scripts/edition-versions.ts). A package is named only when every edition it was released for
 * passes. One that is not named is checked in the browser as before, so a miss here can never show a wrong card.
 */
import fs from 'node:fs'
import path from 'node:path'
import { characterAssetPath, characterPackageKey, characterReleases, verifyCharacters, type CharacterAsset } from '../src/services/characters/characterCards'
import { contentTag } from './edition-versions'

/** Each package that passed: its path under /data/ to the content tag of the very bytes checked. */
export async function verifiedCharacterPackages(publicRoot: string, releases: Record<string, { editions: string[] }> = characterReleases): Promise<{ files: Record<string, string>; failed: string[] }> {
  const files: Record<string, string> = {}
  const failed = new Set<string>()
  for (const [bookId, release] of Object.entries(releases).sort(([a], [b]) => a.localeCompare(b))) {
    for (const editionKey of release.editions) {
      const key = characterPackageKey(bookId, editionKey)
      const packageFile = path.join(publicRoot, characterAssetPath(bookId, editionKey))
      const textFile = path.join(publicRoot, 'data', 'editions', `${bookId}-${editionKey}.json`)
      let passed = false
      if (fs.existsSync(packageFile) && fs.existsSync(textFile)) {
        const bytes = fs.readFileSync(packageFile)
        const text = Uint8Array.from(fs.readFileSync(textFile)).buffer
        passed = !!await verifyCharacters(JSON.parse(bytes.toString('utf8')) as CharacterAsset, bookId, editionKey, text)
        if (passed) files[key] = contentTag(bytes)
      }
      if (!passed) failed.add(key)
    }
  }
  for (const key of failed) delete files[key]
  return { files, failed: [...failed] }
}
