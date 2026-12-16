/**
 * The durable, global store for AI cards every reader shares (Anders, 9 Dec 2026: "Better store them and load
 * them"). A chapter's notes (Summarize's "so far", "in brief", Primer), a Catch me up / Summary entry and a library
 * recap depend only on the book's text, the place in it, the prompt version, the shared length and the language, so
 * one written card serves every reader in every datacenter, for good.
 *
 * Lookup order in each route: the edge cache (`caches.default`, per datacenter, evictable) → this store → the
 * model. After a generation the card goes to both; an R2 hit refills the edge cache.
 *
 * Keys are `ai-cards/<route>/<the route's cache key>.json`: exactly the edge cache key, so a prompt-version bump
 * (the key's first segment) retires every stored card of that kind. Old versions are left as dead objects.
 *
 * Never per-reader data: a card written with a reader's own instructions (aiSettings.ts, the key's `p…` hash) is
 * never stored here (`chapterNotesShareable`); the key holds no account, device or IP. The cards are kept in the
 * Worker's existing AUDIO_BUCKET (tinct-audio), whose public route (`/api/audio`) serves at most four path segments
 * and so never these keys (six or more).
 */
import type { AiRequestPrefs } from '../../aiSettings'

export const SHARED_AI_CARDS_PREFIX = 'ai-cards'

/**
 * Which route wrote the card: one folder each. `catch-up-book` is one file per book, edition, language and prompt
 * version holding every whole-unit Catch me up entry written so far, so the whole book's Summary of the Bible is one
 * read, not hundreds (labCatchUp.ts).
 */
export type SharedCardRoute = 'chapter-notes' | 'catch-up' | 'catch-up-book' | 'recap'
  /** A whole book's card being written (bookNotes.ts): a short-lived marker, never a card. */
  | 'chapter-notes-pending'

/** The subset of R2 the store needs; injectable for tests. */
export interface SharedCardStore {
  get(path: string): Promise<unknown | null>
  put(path: string, value: unknown): Promise<void>
  /**
   * Read, change, write back, retrying when another writer got there first (R2's etag condition). `change` returns
   * null to leave the object as it is.
   */
  update(path: string, change: (current: unknown | null) => unknown | null): Promise<void>
  /** Removes the object (a book card's pending marker); absent where the store cannot. */
  delete?(path: string): Promise<void>
}

/** Tries of one update before giving up: a lost entry is put back by the next reader who is served it. */
export const SHARED_CARD_UPDATE_TRIES = 4

export function sharedCardPath(route: SharedCardRoute, cacheKey: string): string {
  return `${SHARED_AI_CARDS_PREFIX}/${route}/${cacheKey}.json`
}

type BucketLike = Pick<R2Bucket, 'get' | 'put'> & Partial<Pick<R2Bucket, 'delete'>>

export function r2SharedCardStore(bucket: BucketLike): SharedCardStore {
  return {
    async get(path) {
      const object = await bucket.get(path)
      if (!object) return null
      return await (object as R2ObjectBody).json()
    },
    async put(path, value) {
      await bucket.put(path, JSON.stringify(value), { httpMetadata: { contentType: 'application/json' } })
    },
    async update(path, change) {
      for (let attempt = 0; attempt < SHARED_CARD_UPDATE_TRIES; attempt++) {
        const object = await bucket.get(path) as R2ObjectBody | null
        const next = change(object ? await object.json() : null)
        if (next === null) return
        // Only over the version read; a new file has no version to hold to.
        const written = await bucket.put(path, JSON.stringify(next), {
          httpMetadata: { contentType: 'application/json' },
          ...(object ? { onlyIf: { etagMatches: object.etag } } : {}),
        })
        if (written) return
        await new Promise(resolve => setTimeout(resolve, 20 + Math.floor(Math.random() * 80)))
      }
    },
    ...(bucket.delete ? { async delete(path: string) { await bucket.delete!(path) } } : {}),
  }
}

/** The Worker's store: AUDIO_BUCKET, always bound in production. Null without it (tests, local dev). */
export function sharedCardStore(env: { AUDIO_BUCKET?: BucketLike }): SharedCardStore | null {
  return env.AUDIO_BUCKET ? r2SharedCardStore(env.AUDIO_BUCKET) : null
}

/** A stored card, or null on a miss or any failure: the store is never a user-facing failure. */
export async function readSharedCard(store: SharedCardStore | null, path: string): Promise<unknown | null> {
  if (!store) return null
  try { return await store.get(path) } catch { return null }
}

/** Writes in the background; a failure only means the next reader generates it again. */
export function writeSharedCard(store: SharedCardStore | null, ctx: ExecutionContext, path: string, value: unknown | Promise<unknown>): void {
  if (!store) return
  ctx.waitUntil(Promise.resolve(value).then(settled => store.put(path, settled)).catch(() => {}))
}

/** Changes in the background, as writeSharedCard. */
export function updateSharedCard(store: SharedCardStore | null, ctx: ExecutionContext, path: string, change: (current: unknown | null) => unknown | null): void {
  if (!store) return
  ctx.waitUntil(store.update(path, change).catch(() => {}))
}

/**
 * A chapter-notes card may be shared only when nothing in it is the reader's own: a shared length (Standard, Brief)
 * and the reply language are settings every reader can pick; written instructions are personal and keep their
 * own key in the edge cache only.
 */
export function chapterNotesShareable(ai: AiRequestPrefs | undefined): boolean {
  return !ai?.instructions?.some(text => text.trim())
}
