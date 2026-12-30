import { useEffect, useRef } from 'react'
import { apiUrl } from '../utils/apiUrl'
import { ensureNarration, type NarrationParagraphResult } from './labNarration'
import { NARRATION_SYNTHESIS_WIDTH } from './useLabListen'

/** Paragraphs kept ready at a chapter's opening so pressing Play is immediate. */
export const NARRATION_PREFETCH_PARAGRAPHS = 3
/** How close to the end of a chapter (in paragraphs) the next chapter starts warming. */
export const NARRATION_PREFETCH_TAIL = 3
const MAX_ROUNDS = 12
export const NARRATION_PREFETCH_TARGET_SECONDS = 45
/**
 * After that opening the next chapter is made on, group by group, as the one
 * heard runs out: what is left of it and what is ready of the next together
 * never pass the player's own window (NARRATION_BUFFER_TARGET_SECONDS).
 * Until 28 Dec 2026 it stopped at three paragraphs, 25 seconds of dialogue
 * in Pinocchio, and the voice stood still soon after a chapter began.
 */
export const NARRATION_PREFETCH_WINDOW_SECONDS = 90
const WINDOW_CHECK_MS = 2_000
const SLOT_CHECK_MS = 250
const MAX_WINDOW_ROUNDS = 40
/** Start early enough for several synthesis rounds plus mobile-network downloads. */
export const NARRATION_PREFETCH_LEAD_SECONDS = 150

export interface NarrationPrefetchInput {
  active: boolean
  voice: string | null
  bookId: string
  editionKey: string
  chapter: number
  nextChapter: number | null
  paragraphCount: number
  /** The paragraph the reader is at: the one being narrated, else the page's first paragraph. */
  currentParagraph: number
  /** Listening time left; complements paragraph counts for short paragraphs. */
  remainingSeconds?: number
  /** Pass warmed metadata to the player instead of throwing it away. */
  onPrepared?: (chapter: number, results: NarrationParagraphResult[]) => void
  /** Playback speed: faster listening reaches the end sooner, so the next chapter warms earlier. */
  speed?: number
  authToken?: string | null
  readToken?: () => Promise<string | null>
  /** The player's own requests under way: together with this one never more than NARRATION_SYNTHESIS_WIDTH. */
  requestsOut?: () => number
  /** Set to 1 while this one's request is out, for the player to count. */
  requestRef?: { current: number }
  /** Test seam. */
  ensureImpl?: typeof ensureNarration
  /**
   * The next chapter's spoken announcement ("Chapter 2. The Carpet-Bag."), asked for once, right after its first
   * sentences' first answer, in the same request slot. A failure is not asked again; the chapter starts without it.
   */
  announce?: (chapter: number, signal: AbortSignal, token: string) => Promise<NarrationParagraphResult[]>
  onAnnouncement?: (chapter: number, results: NarrationParagraphResult[]) => void
}

function readySecondsOf(results: Iterable<NarrationParagraphResult>): number {
  let total = 0
  for (const result of results) {
    if (result.status !== 'ready' && result.status !== 'partial' && result.status !== 'pending') continue
    total += result.chunks.reduce((sum, chunk) => sum + (chunk.ready && typeof chunk.duration === 'number' ? chunk.duration : 0), 0)
  }
  return total
}

function complete(results: NarrationParagraphResult[], indexes: number[]): boolean {
  if (readySecondsOf(results) >= NARRATION_PREFETCH_TARGET_SECONDS) return true
  return indexes.every((index) => {
    const result = results.find(item => item.paragraph === index)
    return result?.status === 'ready' || result?.status === 'failed' || result?.status === 'text_mismatch'
  })
}

/**
 * Warms narration ahead of the reader, one sentence group per round:
 * the first paragraphs of the chapter on open, and the first paragraphs of
 * the next chapter once the reader is within the last few paragraphs. Each
 * (chapter, voice) is warmed once per mount; rounds stop on any failure and
 * when the tuple changes. The listen hook's own look-ahead and the Worker's
 * per-chunk lock keep this from generating anything twice.
 */
export function useNarrationPrefetch(input: NarrationPrefetchInput): void {
  const doneRef = useRef<Set<string>>(new Set())
  /** Chapters whose announcement has been asked for (answered or failed). */
  const announcedRef = useRef<Set<string>>(new Set())
  /** The next chapter whose opening is ready, and what is made of it: a pause does not end the rest. */
  const openedRef = useRef<{ key: string; known: Map<number, NarrationParagraphResult> } | null>(null)
  const inputRef = useRef(input)
  inputRef.current = input
  const { active, voice, bookId, editionKey, chapter, nextChapter, paragraphCount, currentParagraph } = input
  const tail = Math.ceil(NARRATION_PREFETCH_TAIL * Math.max(1, Math.min(3, input.speed ?? 1)))
  const nearEnd = paragraphCount > 0 && (currentParagraph >= paragraphCount - tail
    || (input.remainingSeconds != null && Number.isFinite(input.remainingSeconds) && input.remainingSeconds <= NARRATION_PREFETCH_LEAD_SECONDS))

  const warmChapter = (target: number, key: string) => {
    const controller = new AbortController()
    let cancelled = false
    const run = async () => {
      const current = inputRef.current
      const token = current.authToken ?? (current.readToken ? await current.readToken() : null)
      // Preparation needs a signed-in reader; without a token every round would be a 401.
      if (cancelled || !token) return
      let indexes = Array.from({ length: NARRATION_PREFETCH_PARAGRAPHS }, (_, index) => index)
      let finished = false
      /** The opening is ready; the rest follows as far as the window reaches. */
      let further = openedRef.current?.key === key
      const known = (further && openedRef.current?.known) || new Map<number, NarrationParagraphResult>()
      const downloads = new Set<string>()
      let networkFailures = 0
      const delay = (ms: number) => new Promise<void>(resolve => {
        const done = () => { clearTimeout(timer); controller.signal.removeEventListener('abort', done); resolve() }
        const timer = setTimeout(done, ms)
        controller.signal.addEventListener('abort', done, { once: true })
        if (controller.signal.aborted) done()
      })
      for (let round = 0; round < (further ? MAX_WINDOW_ROUNDS : MAX_ROUNDS) && !cancelled; round += 1) {
        if (further) {
          const { remainingSeconds, speed = 1 } = inputRef.current
          if (remainingSeconds == null || !Number.isFinite(remainingSeconds)) return
          if (remainingSeconds + readySecondsOf(known.values()) / speed >= NARRATION_PREFETCH_WINDOW_SECONDS) {
            // Nothing left to run out: the window is full of the next chapter alone.
            if (remainingSeconds <= 0) { doneRef.current.add(key); return }
            round -= 1
            await delay(WINDOW_CHECK_MS)
            continue
          }
          let first = 0
          while (known.get(first)?.status === 'ready') first += 1
          indexes = Array.from({ length: NARRATION_PREFETCH_PARAGRAPHS }, (_, index) => first + index)
        }
        while (!cancelled && (inputRef.current.requestsOut?.() ?? 0) >= NARRATION_SYNTHESIS_WIDTH) await delay(SLOT_CHECK_MS)
        if (cancelled) return
        let results: NarrationParagraphResult[]
        const mark = current.requestRef
        if (mark) mark.current = 1
        try {
          results = await (current.ensureImpl ?? ensureNarration)({
            bookId, editionKey, chapter: target, voice: voice as string,
            paragraphs: indexes.map(index => ({ index })),
            mode: 'next',
          }, { signal: controller.signal, authToken: token })
        } catch {
          // A single interrupted mobile request must not disable preparation
          // for the rest of this chapter. Keep retries bounded and cancellable.
          if (cancelled || ++networkFailures >= 3) return
          if (mark) mark.current = 0
          await delay(1000 * networkFailures)
          continue
        } finally { if (mark && !cancelled) mark.current = 0 }
        networkFailures = 0
        if (cancelled) return
        for (const result of results) known.set(result.paragraph, result)
        current.onPrepared?.(target, [...known.values()])
        const announce = inputRef.current.announce
        if (announce && !announcedRef.current.has(key)) {
          announcedRef.current.add(key)
          if (mark) mark.current = 1
          try {
            const cue = await announce(target, controller.signal, token)
            if (!cancelled) inputRef.current.onAnnouncement?.(target, cue)
          } catch (error) {
            // Cut off by a tuple change: asked again with the chapter. Any other failure: the chapter starts without it.
            if (cancelled) announcedRef.current.delete(key)
            // Nothing to say for that chapter: known, so its start does not ask again.
            else if ((error as { status?: number })?.status === 404) inputRef.current.onAnnouncement?.(target, [])
          } finally { if (mark && !cancelled) mark.current = 0 }
          if (cancelled) return
        }
        // Generation alone does not warm the device's HTTP audio cache.
        // Download only the first two playable clips, without delaying rounds.
        const urls = results.flatMap(result => 'chunks' in result ? result.chunks : [])
          .filter(chunk => chunk.ready && chunk.url?.startsWith('/') && !chunk.url.startsWith('//'))
          .slice(0, 2).map(chunk => chunk.url!)
        for (const url of urls) {
          if (downloads.has(url)) continue
          downloads.add(url)
          void Promise.resolve().then(() => fetch(apiUrl(url), { cache: 'force-cache', credentials: 'same-origin', signal: controller.signal }))
            .then(response => response?.ok ? response.arrayBuffer() : Promise.reject(new Error('audio prefetch failed')))
            .catch(() => downloads.delete(url))
        }
        if (!further && results.length > 0 && complete(results, indexes) && !results.some(item => item.status === 'failed')) {
          openedRef.current = { key, known }
          further = true
          round = -1
          continue
        }
        if (results.length === 0) { finished = true; break }
        if (results.some(item => item.status === 'failed' || ('failure' in item && item.failure))) { finished = true; break }
        const retryAfterMs = Math.max(0, ...results.map(result => result.retryAfterMs ?? 0))
        if (retryAfterMs > 0) await delay(Math.min(5000, retryAfterMs))
      }
      // Marked done only once complete (or given up), so an aborted warm can resume.
      if (finished && !cancelled) doneRef.current.add(key)
    }
    void run()
    return () => {
      cancelled = true
      controller.abort()
      if (inputRef.current.requestRef) inputRef.current.requestRef.current = 0
    }
  }

  // Only active playback may warm the next chapter. Opening preparation is
  // owned by the library click and silent reading never schedules synthesis.
  useEffect(() => {
    if (!active || !voice || !nearEnd || nextChapter == null) return
    const key = `${bookId}/${editionKey}/${nextChapter}/${voice}`
    if (doneRef.current.has(key)) return
    return warmChapter(nextChapter, key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, voice, bookId, editionKey, chapter, nextChapter, nearEnd, input.authToken])
}
