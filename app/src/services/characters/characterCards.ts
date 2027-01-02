import { EDITION_CONTENT_TAG, editionWholeUrl } from '../../data/editionUrls'
import { loadEditionVersions } from '../../data/editionVersions'
import { CHAPTER_SHARDED_EDITION_IDS } from '../../data/editionShardRegistry'
import { sha256Hex } from './sha256'
export interface PassagePoint { chapterNumber: number; paragraphIndex: number; offset: number }
interface Snapshot { availableAt: PassagePoint; name: string; subtitle: string; body: string }
interface Character { id: string; kind: string; storyRole: string; roleVisibleAt: PassagePoint; firstMention: PassagePoint; snapshots: Snapshot[] }
interface Mention { characterId: string; chapterNumber: number; paragraphIndex: number; startOffset: number; endOffset: number; text: string }
export interface CharacterEdition { sourceSha256: string; paragraphHashes: Record<string, string[]>; characters: Character[]; mentions: Mention[] }
export interface CharacterAsset { schemaVersion: number; bookId: string; language: string; normalization: string; offsetUnit: string; editions: Record<string, CharacterEdition> }
export interface ReleasedCard { id: string; kind: string; role: string | null; name: string; subtitle: string; body: string }
export interface CharacterSelection { card: ReleasedCard; cutoff: PassagePoint; gallery: { card: ReleasedCard; inPassage: boolean }[] }
/**
 * `paragraphs`: the reviewed text, normalised, when the check ran here. `vouched`: the build ran it instead
 * (characterPackageKey), so no text was fetched and `paragraphs` is empty; the paragraph a reader presses is then
 * compared with the package's own hash of it (isReviewedParagraph).
 */
export interface VerifiedCharacters { edition: CharacterEdition; paragraphs: Record<string, string[]>; vouched?: true }
export const normalizeParagraph = (text: string) => text.replace(/\n/g, ' ').replace(/ {2,}/g, ' ')
export const comparePoint = (a: PassagePoint, b: PassagePoint) => a.chapterNumber - b.chapterNumber || a.paragraphIndex - b.paragraphIndex || a.offset - b.offset
/** Every byte's two hex digits. A long novel is checked in thousands of digests; formatting each byte afresh was most of that work. */
const HEX = Array.from({ length: 256 }, (_, byte) => byte.toString(16).padStart(2, '0'))
export async function sha256(data: string | ArrayBuffer): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
  let hex = ''
  for (const byte of new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))) hex += HEX[byte]
  return hex
}
/** Whether the text on the page is, character for character, the paragraph the package was reviewed against. */
function isReviewedParagraph(data: VerifiedCharacters, chapterNumber: number, paragraphIndex: number, text: string): boolean {
  const shown = normalizeParagraph(text)
  if (!data.vouched) return shown === data.paragraphs[chapterNumber]?.[paragraphIndex]
  const reviewed = data.edition.paragraphHashes[chapterNumber]?.[paragraphIndex]
  return !!reviewed && sha256Hex(shown) === reviewed
}
const EN = ['original-en', 'modern-en']
/**
 * Released character packages: the editions each package was reviewed against,
 * and the release revision that versions its sidecar URL. Bump the revision when
 * a package is re-published so readers stop hitting the immutable old URL.
 */
export const characterReleases: Record<string, { editions: string[]; revision: string; perEdition?: boolean }> = {
  'to-the-lighthouse': { editions: EN, revision: '2026-09-25.1' },
  // 2026-10-02.1 — independently accepted packages, published 2026-10-03
  'alice-in-wonderland': { editions: EN, revision: '2026-10-02.1' },
  'wuthering-heights': { editions: EN, revision: '2026-10-02.1' },
  middlemarch: { editions: EN, revision: 'text-2026-11-18.1' },
  'sense-and-sensibility': { editions: EN, revision: '2026-10-02.1' },
  // 2026-09-09.2 — pilots
  'the-awakening': { editions: EN, revision: '2026-09-09.2' },
  // 2026-09-30.1 — every appearance linked in four editions. The 16.5 MB package
  // is served as one sidecar per edition (see characterAssetPath) so a reader
  // downloads only the edition that is open.
  // 2026-10-21.1 — own cards for the sons of Absalom (1 Macc 11:70, 13:11), whose
  // unlinked names drew a confident namesake from the contextual lookup.
  // 2026-11-27.1 — WEB Romans 14: the doxology's verse numbers 24-26 are verse numbers,
  // not "(14:24)" text; six links after them re-anchored by exact projection
  // (scripts/reanchor-bible-web-romans-14.py). Card prose unchanged.
  bible: { editions: ['kjv-en', 'web-en', 'bsb-en', 'webc-en'], revision: '2026-11-27.1', perEdition: true },
  // text-2026-11-18.1 (danish-recovered-batch-02) — Hamlet, King Lear, Othello, Romeo and Juliet,
  // Midsummer, Twelfth Night, The Tempest, Comedy of Errors, Coriolanus and Beyond Good and Evil:
  // modern-en mentions re-anchored by exact text after the English repairs published with the
  // recovered Danish; card prose unchanged.
  // 2026-09-10.1 — Hamlet, Macbeth, four philosophy/reference, nine plays
  hamlet: { editions: EN, revision: 'text-2026-11-18.1' },
  macbeth: { editions: EN, revision: '2026-09-30.1' },
  crito: { editions: EN, revision: '2026-09-10.1' },
  apology: { editions: EN, revision: '2026-09-10.1' },
  'the-manual': { editions: EN, revision: '2026-09-10.1' },
  'measure-for-measure': { editions: EN, revision: '2026-09-10.1' },
  'henry-v': { editions: EN, revision: '2026-09-10.1' },
  'winters-tale': { editions: EN, revision: '2026-09-10.1' },
  cymbeline: { editions: EN, revision: '2026-09-10.1' },
  coriolanus: { editions: EN, revision: 'text-2026-11-18.1' },
  'antony-and-cleopatra': { editions: EN, revision: '2026-09-10.1' },
  'richard-iii': { editions: EN, revision: '2026-09-10.1' },
  'henry-iv-part-2': { editions: EN, revision: '2026-09-10.1' },
  'merry-wives-of-windsor': { editions: EN, revision: '2026-09-10.1' },
  // 2026-09-11.1 — three reference packages
  'us-founding-documents': { editions: EN, revision: '2026-09-11.1' },
  'kant-groundwork': { editions: EN, revision: 'text-2026-11-18.1' },
  'descartes-meditations': { editions: EN, revision: '2026-09-11.1' },
  // 2026-09-11.2 — bulk release of the validated queue
  // text-2026-11-18.1 — modern-en mentions re-anchored by exact text after the English repairs
  // published with the recovered Danish (Antigone, Candide, Frankenstein, Frederick Douglass,
  // Genealogy of Morals, Heart of Darkness, both Oedipus plays); card prose unchanged.
  'a-little-princess': { editions: EN, revision: 'text-2026-11-18.1' },
  antigone: { editions: EN, revision: 'text-2026-11-18.1' },
  'around-the-world-80-days': { editions: EN, revision: 'text-2026-11-18.1' },
  bacchae: { editions: EN, revision: '2026-10-01.2' },
  beowulf: { editions: EN, revision: '2026-09-11.2' },
  candide: { editions: EN, revision: 'text-2026-11-18.1' },
  'comedy-of-errors': { editions: EN, revision: 'text-2026-11-18.1' },
  'communist-manifesto': { editions: EN, revision: 'text-2026-11-18.1' },
  'discourse-on-inequality': { editions: EN, revision: '2026-09-11.2' },
  'frederick-douglass': { editions: EN, revision: 'text-2026-11-18.1' },
  gilgamesh: { editions: EN, revision: '2026-09-11.2' },
  'heart-of-darkness': { editions: EN, revision: 'text-2026-11-18.1' },
  'frederick-douglass': { editions: EN, revision: '2026-09-11.2' },
  gilgamesh: { editions: EN, revision: 'text-2026-11-18.gilgamesh.1' },
  'heart-of-darkness': { editions: EN, revision: '2026-10-01.1' },
  'hume-enquiry': { editions: EN, revision: 'text-2026-11-18.1' },
  'ivan-ilyich': { editions: EN, revision: 'text-2026-11-18.1' },
  'jekyll-and-hyde': { editions: EN, revision: 'text-2026-10-21.2' },
  'julius-caesar': { editions: EN, revision: '2026-09-24.1' },
  'jungle-book': { editions: EN, revision: 'text-2026-11-18.1' },
  'king-lear': { editions: EN, revision: 'text-2026-11-18.1' },
  medea: { editions: EN, revision: '2026-10-01.2' },
  'merchant-of-venice': { editions: EN, revision: '2026-09-11.2' },
  midsummer: { editions: EN, revision: 'text-2026-11-18.1' },
  'much-ado-about-nothing': { editions: EN, revision: 'text-2026-10-21.1' },
  'notes-from-underground': { editions: EN, revision: '2026-10-01.1' },
  'oedipus-at-colonus': { editions: EN, revision: 'text-2026-11-18.1' },
  'oedipus-rex': { editions: EN, revision: 'text-2026-11-18.1' },
  'on-liberty': { editions: EN, revision: 'text-2026-10-01.1' },
  // text-2026-11-18.1 (danish-recovered-batch-03) — Oresteia, Aeneid, Republic, Walden, War and Peace:
  // modern-en mentions re-anchored after the paired English repairs; card prose unchanged.
  oresteia: { editions: EN, revision: 'text-2026-11-18.1' },
  othello: { editions: EN, revision: 'text-2026-11-18.1' },
  phaedo: { editions: EN, revision: '2026-09-11.2' },
  phaedrus: { editions: EN, revision: 'text-2026-11-18.1' },
  poetics: { editions: EN, revision: 'text-2026-11-18.1' },
  'romeo-and-juliet': { editions: EN, revision: 'text-2026-11-18.1' },
  'social-contract': { editions: EN, revision: '2026-09-11.2' },
  symposium: { editions: EN, revision: '2026-09-25.1' },
  'the-prince': { editions: EN, revision: '2026-09-24.1' },
  'twelfth-night': { editions: EN, revision: 'text-2026-11-18.1' },
  utilitarianism: { editions: EN, revision: 'text-2026-11-18.1' },
  werther: { editions: EN, revision: 'text-2026-11-18.1' },
  // 2026-09-12.1 — novels and prose works
  frankenstein: { editions: EN, revision: 'text-2026-11-18.1' },
  'pride-and-prejudice': { editions: EN, revision: '2026-09-25.1' },
  'jane-eyre': { editions: EN, revision: '2026-09-25.1' },
  'great-expectations': { editions: EN, revision: '2026-09-12.1' },
  'treasure-island': { editions: EN, revision: '2026-09-12.1' },
  'moby-dick': { editions: EN, revision: '2026-09-30.1' },
  'crime-and-punishment': { editions: EN, revision: '2026-09-24.1' },
  'anna-karenina': { editions: EN, revision: '2026-09-12.1' },
  'brothers-karamazov': { editions: EN, revision: 'text-2026-10-21.4' },
  'don-quixote': { editions: EN, revision: '2026-09-12.1' },
  'war-and-peace': { editions: EN, revision: 'text-2026-11-18.1' },
  ulysses: { editions: EN, revision: '2026-09-12.1' },
  'niels-lyhne': { editions: EN, revision: '2026-10-01.1' },
  walden: { editions: EN, revision: 'text-2026-11-18.1' },
  // 2026-09-12.1 — epics, plays, histories and ancient works
  iliad: { editions: EN, revision: 'text-2026-10-21.3' },
  odyssey: { editions: EN, revision: '2026-09-12.1' },
  'the-aeneid': { editions: EN, revision: 'text-2026-11-18.1' },
  'divine-comedy': { editions: EN, revision: '2026-09-12.1' },
  'paradise-lost': { editions: EN, revision: '2026-09-12.1' },
  'faust-part-1': { editions: EN, revision: '2026-09-30.1' },
  'the-histories': { editions: EN, revision: '2026-09-12.1' },
  'peloponnesian-war': { editions: EN, revision: 'text-2026-10-22.1' },
  'the-republic': { editions: EN, revision: 'text-2026-11-18.1' },
  // 2026-09-12.2 — re-anchored onto the re-based Meditations text (Long 1862,
  // 487 paragraphs). Figures and descriptions unchanged; hashes, offsets and
  // two spellings recomputed by scripts/reanchor-meditations-characters.py.
  meditations: { editions: EN, revision: 'text-2026-11-18.1' },
  confessions: { editions: EN, revision: 'text-2026-11-18.1' },
  'as-you-like-it': { editions: EN, revision: '2026-09-30.1' },
  'taming-of-the-shrew': { editions: EN, revision: '2026-09-12.1' },
  'the-tempest': { editions: EN, revision: 'text-2026-11-18.1' },
  // 2026-09-12.1 — philosophy, political theory and religious works
  'nicomachean-ethics': { editions: EN, revision: '2026-09-12.1' },
  'aristotle-politics': { editions: EN, revision: 'text-2026-11-18.1' },
  leviathan: { editions: EN, revision: '2026-09-12.1' },
  'second-treatise': { editions: EN, revision: '2026-09-30.1' },
  'beyond-good-and-evil': { editions: EN, revision: 'text-2026-11-18.1' },
  'genealogy-of-morals': { editions: EN, revision: 'text-2026-11-18.1' },
  'democracy-in-america': { editions: EN, revision: 'text-2026-10-21.6' },
  'essays-montaigne': { editions: EN, revision: '2026-09-12.1' },
  'federalist-papers': { editions: EN, revision: 'text-2026-10-21.3' },
  'wealth-of-nations': { editions: EN, revision: '2026-09-12.1' },
  'vindication-rights-of-woman': { editions: EN, revision: '2026-09-30.2' },
  'imitation-of-christ': { editions: EN, revision: '2026-09-12.1' },
  jerusalem: { editions: EN, revision: '2026-09-30.1' },
  'fear-and-trembling': { editions: ['modern-en'], revision: '2026-09-30.1' },
  // 2026-11-05.1 — translated by Tinct from the Russian; no English original, so modern-en only.
  'master-and-margarita': { editions: ['modern-en'], revision: '2026-11-05.1' },
  // 2026-11-10.1 — translated by Tinct from the Italian; no English original, so modern-en only.
  pinocchio: { editions: ['modern-en'], revision: '2026-11-10.1' },
}
/** Public path of the character package a reader needs for one edition. */
export const characterAssetPath = (bookId: string, editionKey: string) =>
  characterReleases[bookId]?.perEdition ? `/data/characters/${bookId}.v1.${editionKey}.json` : `/data/characters/${bookId}.v1.json`
/**
 * A package's name in the build's content-tag map (scripts/edition-versions.ts, src/data/editionVersions.ts). The build
 * names a package there only when every edition it was released for passes verifyCharacters against the text shipped
 * beside it, so a named package needs neither the edition's text nor the check in the browser.
 */
export const characterPackageKey = (bookId: string, editionKey: string) => characterAssetPath(bookId, editionKey).slice('/data/'.length)
const supportedEditions = (bookId: string): string[] | undefined => characterReleases[bookId]?.editions
/**
 * The verdict a full check reached for one text version, kept on this device (the new reader only, loadCharacters'
 * `remember`): `${bookId}|${editionKey}|${package revision}|${sourceSha256}` → 1 (it passed) or 0 (it failed). The
 * package and the text are pinned by the revision and by the source's own SHA-256, which is still checked on every
 * load, so a kept verdict only ever stands for the very bytes it was reached on.
 */
export const CHARACTER_VERDICTS_KEY = 'tinct:character-verdicts:v1'
const VERDICTS_KEPT = 64
type Verdicts = Record<string, 0 | 1>
const verdictKey = (bookId: string, editionKey: string, edition: CharacterEdition) =>
  `${bookId}|${editionKey}|${characterReleases[bookId]?.revision ?? ''}|${edition.sourceSha256}|${edition.characters.length}.${edition.mentions.length}`
function readVerdicts(): Verdicts {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHARACTER_VERDICTS_KEY) || '{}') as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Verdicts : {}
  } catch { return {} }
}
function keepVerdict(key: string, passed: boolean): void {
  try {
    const verdicts = readVerdicts()
    delete verdicts[key]
    verdicts[key] = passed ? 1 : 0
    const keys = Object.keys(verdicts)
    for (const old of keys.slice(0, Math.max(0, keys.length - VERDICTS_KEPT))) delete verdicts[old]
    localStorage.setItem(CHARACTER_VERDICTS_KEY, JSON.stringify(verdicts))
  } catch { /* the full check runs again next time */ }
}
export async function verifyCharacters(asset: CharacterAsset, bookId: string, editionKey: string, raw: ArrayBuffer, remember = false): Promise<VerifiedCharacters | null> {
  if (!supportedEditions(bookId)?.includes(editionKey) || asset.bookId !== bookId || asset.schemaVersion !== 1 || asset.language !== 'en' || asset.normalization !== 'prose-reader-v1' || asset.offsetUnit !== 'utf16') return null
  const edition = asset.editions?.[editionKey]
  if (!edition || !Array.isArray(edition.characters) || !Array.isArray(edition.mentions) || !edition.paragraphHashes || await sha256(raw) !== edition.sourceSha256) return null
  const source = JSON.parse(new TextDecoder().decode(raw)) as { chapters: { number: number; paragraphs: string[] }[] }
  const key = remember ? verdictKey(bookId, editionKey, edition) : ''
  const kept = remember ? readVerdicts()[key] : undefined
  if (kept === 0) return null
  if (kept === 1) {
    // These bytes passed every check below before: only the normalised paragraphs are needed again.
    const paragraphs: Record<string, string[]> = {}
    for (const chapter of source.chapters) paragraphs[chapter.number] = chapter.paragraphs.map(normalizeParagraph)
    return { edition, paragraphs }
  }
  const verified = checkCharacters(edition, source)
  const result = verified ? await verified : null
  if (remember) keepVerdict(key, !!result)
  return result
}
async function checkCharacters(edition: CharacterEdition, source: { chapters: { number: number; paragraphs: string[] }[] }): Promise<VerifiedCharacters | null> {
  const paragraphs: Record<string, string[]> = {}
  for (const chapter of source.chapters) {
    const texts = chapter.paragraphs.map(normalizeParagraph)
    const hashes = await Promise.all(texts.map(sha256))
    if (JSON.stringify(hashes) !== JSON.stringify(edition.paragraphHashes[chapter.number])) return null
    paragraphs[chapter.number] = texts
  }
  const validPoint = (point: PassagePoint) => point && Number.isInteger(point.chapterNumber) && Number.isInteger(point.paragraphIndex) && Number.isInteger(point.offset) && point.offset >= 0 && paragraphs[point.chapterNumber]?.[point.paragraphIndex] !== undefined && point.offset <= paragraphs[point.chapterNumber][point.paragraphIndex].length
  const ids = new Set<string>()
  for (const character of edition.characters) {
    if (!character || typeof character.id !== 'string' || ids.has(character.id) || typeof character.kind !== 'string' || !['central', 'major', 'supporting', 'reference'].includes(character.storyRole) || !validPoint(character.firstMention) || !validPoint(character.roleVisibleAt) || !Array.isArray(character.snapshots) || !character.snapshots.length) return null
    ids.add(character.id)
    for (const snapshot of character.snapshots) if (!snapshot || !validPoint(snapshot.availableAt) || comparePoint(snapshot.availableAt, character.firstMention) < 0 || !['name', 'subtitle', 'body'].every(key => typeof snapshot[key as keyof Snapshot] === 'string')) return null
  }
  for (const mention of edition.mentions) {
    if (!mention || !ids.has(mention.characterId) || !Number.isInteger(mention.startOffset) || !Number.isInteger(mention.endOffset) || mention.startOffset < 0 || mention.endOffset <= mention.startOffset || paragraphs[mention.chapterNumber]?.[mention.paragraphIndex]?.slice(mention.startOffset, mention.endOffset) !== mention.text) return null
  }
  return { edition, paragraphs }
}
const loads = new Map<string, Promise<VerifiedCharacters | null>>()
/** One request per package URL: a book whose package covers both editions is asked for once, not once per edition. */
const assetLoads = new Map<string, Promise<CharacterAsset | null>>()
function loadAsset(url: string): Promise<CharacterAsset | null> {
  if (!assetLoads.has(url)) {
    const pending = fetch(url).then(response => (response.ok ? response.json() as Promise<CharacterAsset> : null)).catch(() => null)
    assetLoads.set(url, pending)
    // A failed request is asked again by the next reader of the package.
    void pending.then(asset => { if (!asset) assetLoads.delete(url) })
  }
  return assetLoads.get(url)!
}
/**
 * The whole edition the package is checked against. For an edition the reader
 * itself reads whole, this is the reader's own URL (editionUrls.ts, with the
 * build version the edition loader appends), so the copy it already
 * downloaded serves the check from the browser cache instead of a second
 * download under another tag. A chapter-sharded edition (the Bible, the long
 * novels) is read by chapter, so its whole file is fetched only here, under
 * the package's release revision, which stays cached across app releases.
 * Either tag changes when the text can, so neither is an immutable old copy.
 */
const SHARDED = new Set<string>(CHAPTER_SHARDED_EDITION_IDS)
async function editionTextUrl(bookId: string, editionKey: string): Promise<string> {
  // Since 11 Dec 2026 the file's content tag (editionVersions.ts) where the build's map names it: the reader's own
  // address for a whole-book edition, and stable across releases for any edition while its text is unchanged.
  const fallback = bookId === 'bible' || SHARDED.has(`${bookId}-${editionKey}`)
    ? characterReleases[bookId].revision
    : typeof __BUILD_VERSION__ === 'string' ? __BUILD_VERSION__ : 'dev'
  return editionWholeUrl(bookId, editionKey, fallback, await loadEditionVersions())
}
const vouchedLoads = new Map<string, Promise<CharacterAsset | null>>()
/** The package under the tag the build gave it, asked for once for both its editions; null unless it is those very bytes. */
function loadTagged(url: string, tag: string): Promise<CharacterAsset | null> {
  if (!vouchedLoads.has(url)) {
    const pending = fetch(url).then(async response => {
      if (!response.ok) return null
      const raw = await response.arrayBuffer()
      return (await sha256(raw)).startsWith(tag) ? JSON.parse(new TextDecoder().decode(raw)) as CharacterAsset : null
    }).catch(() => null)
    vouchedLoads.set(url, pending)
    void pending.then(asset => { if (!asset) vouchedLoads.delete(url) })
  }
  return vouchedLoads.get(url)!
}
/** The package the build vouched for, or null when it named none or the bytes served are not the ones it checked. */
async function loadVouched(bookId: string, editionKey: string): Promise<VerifiedCharacters | null> {
  const tag = (await loadEditionVersions())?.[characterPackageKey(bookId, editionKey)]
  if (!tag || !EDITION_CONTENT_TAG.test(tag)) return null
  const edition = (await loadTagged(`${characterAssetPath(bookId, editionKey)}?v=${tag}`, tag))?.editions?.[editionKey]
  return edition ? { edition, paragraphs: {}, vouched: true } : null
}
/** `remember` (the new reader): a package the build vouched for is used as it is (loadVouched); for any other the check's verdict is kept per text version, so it runs once per version (verifyCharacters). */
export function loadCharacters(bookId?: string, editionKey?: string, remember = false): Promise<VerifiedCharacters | null> {
  if (!bookId || !editionKey || !supportedEditions(bookId)?.includes(editionKey)) return Promise.resolve(null)
  const key = `${bookId}:${editionKey}`
  if (!loads.has(key)) loads.set(key, (async () => {
    try {
      const vouched = remember ? await loadVouched(bookId, editionKey) : null
      if (vouched) return vouched
      const [asset, source] = await Promise.all([loadAsset(`${characterAssetPath(bookId, editionKey)}?v=${characterReleases[bookId].revision}`), editionTextUrl(bookId, editionKey).then(url => fetch(url))])
      if (!asset || !source.ok) return null
      return await verifyCharacters(asset, bookId, editionKey, await source.arrayBuffer(), remember)
    } catch { return null }
  })())
  return loads.get(key)!
}
export function releasedCard(edition: CharacterEdition, id: string, cutoff: PassagePoint): ReleasedCard | null {
  const character = edition.characters.find(c => c.id === id)
  if (!character || comparePoint(character.firstMention, cutoff) > 0) return null
  const snapshot = character.snapshots.filter(s => comparePoint(s.availableAt, cutoff) <= 0).sort((a, b) => comparePoint(b.availableAt, a.availableAt))[0]
  if (!snapshot) return null
  return { id, kind: character.kind, role: comparePoint(character.roleVisibleAt, cutoff) <= 0 ? character.storyRole : null, name: snapshot.name, subtitle: snapshot.subtitle, body: snapshot.body }
}
export function resolveCharacter(data: VerifiedCharacters | null, chapterNumber: number, paragraphIndex: number, start: number, end: number, text: string, existingHighlight = false): CharacterSelection | null {
  if (!data || existingHighlight || start < 0 || end <= start || !isReviewedParagraph(data, chapterNumber, paragraphIndex, text)) return null
  const mentions = data.edition.mentions.filter(m => m.chapterNumber === chapterNumber && m.paragraphIndex === paragraphIndex)
  let matches = mentions.filter(m => m.startOffset <= start && m.endOffset >= end && text !== '')
  // The reader selects whitespace tokens, so a dash can join a reviewed name
  // to another word (e.g. Poole—and). Accept only a complete reviewed span
  // bounded by a dash or the selection edge, never a substring/alias guess.
  const selected = normalizeParagraph(text).slice(start, end)
  if (!matches.length && !/\s/.test(selected) && /[—–]/.test(selected)) {
    const overlapping = mentions.filter(m => m.startOffset < end && m.endOffset > start)
    if (new Set(overlapping.map(m => m.characterId)).size !== 1) return null
    matches = overlapping.filter(m => m.startOffset >= start && m.endOffset <= end
      && (m.startOffset === start || /[—–]/.test(selected[m.startOffset - start - 1]))
      && (m.endOffset === end || /[—–]/.test(selected[m.endOffset - start])))
  }
  const width = Math.min(...matches.map(m => m.endOffset - m.startOffset))
  const closest = matches.filter(m => m.endOffset - m.startOffset === width)
  if (new Set(closest.map(m => m.characterId)).size !== 1) return null
  const mention = closest[0]
  const cutoff = { chapterNumber, paragraphIndex, offset: mention.endOffset }
  const card = releasedCard(data.edition, mention.characterId, cutoff)
  if (!card) return null
  const gallery = data.edition.characters.flatMap(c => {
    const entry = releasedCard(data.edition, c.id, cutoff)
    return entry ? [{ card: entry, inPassage: mentions.some(m => m.characterId === c.id && m.endOffset <= cutoff.offset) }] : []
  })
  return { card, cutoff, gallery }
}
/** Two reviewed people claim the same selected source span. */
export interface NamesakeNotice { name: string; candidates: ReleasedCard[] }
const mentionName = (text: string) => text.replace(/[’']s$/, '')
/**
 * Only a genuine collision at this passage may suppress contextual lookup.
 * A name shared elsewhere in a work does not identify an unlinked occurrence.
 * Keep the released-card cutoff so ambiguity notices reveal no later details.
 */
export function namesakesAt(data: VerifiedCharacters | null, chapterNumber: number, paragraphIndex: number, start: number, end: number, text: string): NamesakeNotice | null {
  if (!data || start < 0 || end <= start || !isReviewedParagraph(data, chapterNumber, paragraphIndex, text)) return null
  if (resolveCharacter(data, chapterNumber, paragraphIndex, start, end, text)) return null
  const name = mentionName(normalizeParagraph(text).slice(start, end))
  if (!/^\p{Lu}\p{Ll}/u.test(name)) return null
  const people = new Set(data.edition.characters.filter(c => ['person', 'spirit', 'deity'].includes(c.kind)).map(c => c.id))
  const ids = new Set(data.edition.mentions.filter(m => people.has(m.characterId)
    && m.chapterNumber === chapterNumber && m.paragraphIndex === paragraphIndex
    && m.startOffset <= start && m.endOffset >= end
    && mentionName(m.text) === name).map(m => m.characterId))
  if (ids.size < 2) return null
  const cutoff = { chapterNumber, paragraphIndex, offset: end }
  const candidates = data.edition.characters.flatMap(c => {
    const card = ids.has(c.id) ? releasedCard(data.edition, c.id, cutoff) : null
    return card ? [card] : []
  })
  return candidates.length >= 2 ? { name, candidates } : null
}
/** Word anchors in the current reader are exclusive at the end; punctuation is not part of a name. */
export function wordSelectionOffsets(text: string, from: number, to: number): [number, number] | null {
  const normalized = normalizeParagraph(text)
  const words = Array.from(normalized.matchAll(/\S+/g))
  if (from < 0 || to <= from || !words[from] || !words[to - 1]) return null
  let start = words[from].index!, end = words[to - 1].index! + words[to - 1][0].length
  while (start < end && /[“”"'([{_]/.test(normalized[start])) start++
  while (end > start && /[.,;:!?…”"')\]}_]/.test(normalized[end - 1])) end--
  // A possessive suffix is grammar outside the reviewed name, never an alias guess.
  if (/[’']s$/.test(normalized.slice(start, end))) end -= 2
  return [start, end]
}
