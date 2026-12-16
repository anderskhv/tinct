/**
 * Stricter checks on a chapter Primer card (docs/primers-v5-proposal-2026-12-16.md, "Parser changes"): a card
 * in another script, with stray JSON brackets in its text, with a banned verb, or with its beats out of order.
 * NOT WIRED IN: production's parser (chapterNotes.ts parseChapterNotesBeats) is unchanged. The primer eval
 * (scripts/primer-eval.mjs) scores every card with these, and the v5 release can call parsePrimerCardStrict
 * from the route (reject, retry once) once Anders has read the eval.
 * Pure: no browser or Worker APIs.
 */
import { parseChapterNotesBeats, type ChapterNotesBeat } from './chapterNotes'

export type PrimerCardLength = 'brief' | 'standard' | 'detailed'
export type PrimerPromptVersion = 'v4' | 'v5'

export interface PrimerCardFault {
  code: 'script' | 'bracket' | 'banned_verb' | 'beat_order'
  /** The beat it was found in (0-based), when it is one beat's fault. */
  beat?: number
  detail: string
}

/** The verbs both prompts ban (v4 the first seven, v5 all nine). */
export const PRIMER_BANNED_VERBS = Object.freeze(['list', 'record', 'document', 'establish', 'detail', 'reveal', 'examine', 'explore', 'delve'] as const)

/**
 * Banned verbs, in the forms that are verbs. "reveal", "establish", "examine", "explore" and "delve" are verbs
 * in every form. "list", "record", "document" and "detail" are also everyday nouns ("on the list", "the
 * record"), so only their -ed and -ing forms count, and their -s forms (and "detailed") only straight after a
 * subject such as "the chapter" or "he".
 */
const ALWAYS_VERB = /\b(?:establish(?:es|ed|ing)?|reveal(?:s|ed|ing)?|examin(?:e|es|ed|ing)|explor(?:e|es|ed|ing)|delv(?:e|es|ed|ing))\b/gi
const NOUN_TOO_PAST = /\b(?:list(?:ed|ing)|record(?:ed|ing)|document(?:ed|ing)|detailing)\b/gi
const SUBJECT = String.raw`(?:it|he|she|they|chapter|section|scene|act|text|book|letter|narrator|author|passage|verses?|part|paul|psalm|speaker|writer)`
const NOUN_TOO_PRESENT = new RegExp(String.raw`\b${SUBJECT}\s+(?:also\s+|then\s+|first\s+|carefully\s+)?(lists|records|documents|details|detailed)\b`, 'gi')

export function primerBannedVerbs(text: string): string[] {
  const found = [
    ...Array.from(text.matchAll(ALWAYS_VERB), match => match[0]),
    ...Array.from(text.matchAll(NOUN_TOO_PAST), match => match[0]),
    ...Array.from(text.matchAll(NOUN_TOO_PRESENT), match => match[1]),
  ]
  return [...new Set(found.map(word => word.toLowerCase()))]
}

/** Letters outside the edition's script (Latin for English and Danish), e.g. "двойной" in an English card. */
export function primerOtherScript(text: string): string[] {
  return [...new Set(Array.from(text.matchAll(/[\p{L}\p{M}]+/gu), match => match[0]).filter(word => /[^\p{Script=Latin}\p{M}]/u.test(word)))]
}

const BRACKETS = /[{}[\]]/

const V5_WHY = /^Why it(?:'|’)s here$|^Why it opens this way$/
const V5_IN = /^In \S/
const BUILT = /^How it(?:'|’)s built$/
const WATCH = /^Watch for$/
const WORDS = /^Words$/

/** The titles a card must have, in order, for its prompt and length; Words (v5, Standard and Detailed) is optional. */
function orderFaults(beats: readonly ChapterNotesBeat[], version: PrimerPromptVersion, length: PrimerCardLength): PrimerCardFault[] {
  const titles = beats.map(beat => beat.title.trim())
  const expected: Array<{ name: string; re: RegExp }> = version === 'v4'
    ? [{ name: 'In <book>', re: V5_IN }, { name: "How it's built", re: BUILT }, { name: 'Watch for', re: WATCH }]
    : length === 'brief'
      ? [{ name: "Why it's here", re: V5_WHY }, { name: "How it's built", re: BUILT }, { name: 'Watch for', re: WATCH }]
      : [{ name: "Why it's here", re: V5_WHY }, { name: 'In <book>', re: V5_IN }, { name: "How it's built", re: BUILT }, { name: 'Watch for', re: WATCH }]
  const optionalWords = version === 'v5' && length !== 'brief'
  const faults: PrimerCardFault[] = []
  expected.forEach((want, at) => {
    const got = titles[at]
    if (got === undefined) faults.push({ code: 'beat_order', beat: at, detail: `missing "${want.name}"` })
    else if (!want.re.test(got)) faults.push({ code: 'beat_order', beat: at, detail: `"${got}" where "${want.name}" belongs` })
  })
  const extra = titles.slice(expected.length)
  if (optionalWords && extra.length === 1 && WORDS.test(extra[0])) return faults
  extra.forEach((title, at) => faults.push({ code: 'beat_order', beat: expected.length + at, detail: `unexpected beat "${title}"` }))
  return faults
}

/** Every fault in a parsed card: other scripts, stray brackets, banned verbs (titles and texts), then beat order. */
export function primerCardFaults(beats: readonly ChapterNotesBeat[], options: { version: PrimerPromptVersion; length: PrimerCardLength }): PrimerCardFault[] {
  const faults: PrimerCardFault[] = []
  beats.forEach((beat, at) => {
    const text = `${beat.title}\n${beat.text}`
    const other = primerOtherScript(text)
    if (other.length) faults.push({ code: 'script', beat: at, detail: other.join(', ') })
    if (BRACKETS.test(text)) faults.push({ code: 'bracket', beat: at, detail: (text.match(/[{}[\]]/g) ?? []).join('') })
    const verbs = primerBannedVerbs(text)
    if (verbs.length) faults.push({ code: 'banned_verb', beat: at, detail: verbs.join(', ') })
  })
  return [...faults, ...orderFaults(beats, options.version, options.length)]
}

/** A v5 card has up to five beats; production's parser keeps four (MAX_BEATS), which v5 will raise. */
export const PRIMER_V5_MAX_BEATS = 5

/**
 * The model's reply as a Primer card, held to the stricter checks: the route's JSON cut (first "{" to last "}"),
 * production's beat parser, then primerCardFaults. `beats` is null when the reply is not a card at all; `ok` only
 * when it is one with no fault. For the route later: reject a card that is not ok and retry once.
 */
export function parsePrimerCardStrict(reply: string, options: { version: PrimerPromptVersion; length: PrimerCardLength }): { ok: boolean; beats: ChapterNotesBeat[] | null; faults: PrimerCardFault[] } {
  const json = reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1)
  let beats: ChapterNotesBeat[] | null = null
  try { beats = parseChapterNotesBeats(JSON.parse(json), options.version === 'v5' ? PRIMER_V5_MAX_BEATS : undefined) } catch { beats = null }
  if (!beats) return { ok: false, beats: null, faults: [] }
  const faults = primerCardFaults(beats, options)
  return { ok: faults.length === 0, beats, faults }
}
