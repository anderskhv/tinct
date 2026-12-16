/**
 * Automatic scores for the primer eval (scripts/primer-eval.mjs): per card, word counts against the length's
 * limits and names not introduced on first mention; per run of consecutive chapters, repeated openings,
 * trigram overlap between neighbouring "Why" beats and the book's premise restated after its first chapter.
 * Heuristics that flag, never fail: reading the cards is still the test. Pure; used only by the eval.
 */
import type { ChapterNotesBeat } from './chapterNotes'
import type { PrimerCardLength, PrimerPromptVersion } from './primerCardChecks'

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length
}

/** A beat's role, from its title. */
export type PrimerBeatRole = 'why' | 'in' | 'built' | 'watch' | 'words' | 'other'
export function beatRole(title: string): PrimerBeatRole {
  const t = title.trim()
  if (/^Why\b/i.test(t)) return 'why'
  if (/^In\s/i.test(t)) return 'in'
  if (/^How it['’]s built$/i.test(t)) return 'built'
  if (/^Watch for$/i.test(t)) return 'watch'
  if (/^Words$/i.test(t)) return 'words'
  return 'other'
}

/** Word limits per beat, from each prompt's own length lines (v4: CHAPTER_NOTES_SYSTEM and LENGTH_LINES; v5: the proposal's table). */
export const PRIMER_WORD_LIMITS: Readonly<Record<PrimerPromptVersion, Readonly<Record<PrimerCardLength, Partial<Record<PrimerBeatRole, number>>>>>> = Object.freeze({
  v4: Object.freeze({
    brief: { in: 20, built: 20, watch: 20 },
    standard: { in: 35, built: 42, watch: 25 },
    detailed: { in: 50, built: 60, watch: 35 },
  }),
  v5: Object.freeze({
    brief: { why: 25, built: 20, watch: 15 },
    standard: { why: 45, in: 25, built: 30, watch: 25 },
    detailed: { why: 65, in: 40, built: 50, watch: 40 },
  }),
})
/** Terms in v5's Words beat: [min, max]. Standard asks for two or three; Detailed up to five. */
export const PRIMER_WORDS_TERMS: Readonly<Record<PrimerCardLength, readonly [number, number] | null>> = Object.freeze({ brief: null, standard: [2, 3], detailed: [1, 5] })
/** The proposal's target for the whole card (about 50, 115 and 200 words). */
export const PRIMER_V5_TARGET_WORDS: Readonly<Record<PrimerCardLength, number>> = Object.freeze({ brief: 50, standard: 115, detailed: 200 })

export interface PrimerLengthScore {
  total: number
  beats: Array<{ title: string; role: PrimerBeatRole; words: number; limit: number | null; over: boolean }>
  /** v5 Words beat: its term count, and whether it is outside the length's range. */
  terms: { count: number; outside: boolean } | null
  over: string[]
}

export function lengthScore(beats: readonly ChapterNotesBeat[], version: PrimerPromptVersion, length: PrimerCardLength): PrimerLengthScore {
  const limits = PRIMER_WORD_LIMITS[version][length]
  const rows = beats.map(beat => {
    const role = beatRole(beat.title)
    const words = wordCount(beat.text)
    const limit = limits[role] ?? null
    return { title: beat.title, role, words, limit, over: limit !== null && words > limit }
  })
  const wordsBeat = beats.find(beat => beatRole(beat.title) === 'words')
  const range = PRIMER_WORDS_TERMS[length]
  const count = wordsBeat ? wordsBeat.text.split(/\s+·\s+/).filter(part => part.trim()).length : 0
  const terms = version === 'v5' && range && wordsBeat ? { count, outside: count < range[0] || count > range[1] } : null
  return {
    total: rows.reduce((sum, row) => sum + row.words, 0),
    beats: rows,
    terms,
    over: [
      ...rows.filter(row => row.over).map(row => `${row.title}: ${row.words} words, limit ${row.limit}`),
      ...(terms?.outside && range ? [`Words: ${terms.count} terms, asked ${range[0]}–${range[1]}`] : []),
    ],
  }
}

/** Capitalised words that open sentences and are not names. */
const NOT_NAMES = new Set(`a an the this that these those his her its their our my your he she it they we you i
how what where when why who which watch in at on of by for from with without into onto to as and but or nor so yet
one two three four five six seven eight nine ten first second third last next then each every both all some most no
after before during while until since once later earlier now here still there
chapter chapters section sections verse verses book books part parts act scene scenes letter words word note
how's it's why's
monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december
god lord english french german russian latin greek`.split(/\s+/))

/** Titles shared by many people: "Prince Andrei" does not make "Prince Vasili" seen. */
const TITLE_WORDS = new Set('prince princess count countess baron baroness general colonel captain major lieutenant king queen lord lady sir saint st mr mrs miss madame monsieur mademoiselle uncle aunt father mother brother sister'.split(' '))

const INTRO_AFTER = /^\s*(?:,|\(|—|–)\s*(?:a|an|the|his|her|their|its|who|whose|one|another|now|once|later|known|called|here|both|two|three|young|old)\b|^\s*\(/i
const INTRO_BEFORE = /\b(?:named|called|known as)\s*$/i

/**
 * Names (runs of capitalised words) whose first mention in the card is not followed by an identifying phrase
 * (", a young officer"; "(…)") or preceded by "named"/"called". `known` are names the reader is given (the book's
 * title and author). For stories only; a heuristic, so it flags.
 */
export function namesWithoutIntroduction(beats: readonly ChapterNotesBeat[], known: readonly string[] = []): string[] {
  const knownWords = new Set(known.flatMap(name => name.toLowerCase().split(/\s+/)))
  const seen = new Set<string>()
  const flagged: string[] = []
  for (const beat of beats) {
    if (beatRole(beat.title) === 'words') continue
    const text = beat.text
    for (const match of text.matchAll(/\b[\p{Lu}][\p{L}'’-]*(?:\s+(?:de|von|van|du|la|le)?\s*[\p{Lu}][\p{L}'’-]*)*/gu)) {
      const words = match[0].split(/\s+/).filter(word => !NOT_NAMES.has(word.toLowerCase().replace(/['’]s$/, '')))
      const name = words.join(' ').replace(/['’]s$/, '')
      if (!name || words.every(word => knownWords.has(word.toLowerCase().replace(/['’]s$/, '')))) continue
      const key = name.toLowerCase()
      // Any word of a name seen before counts as seen ("Prince Andrei" then "Andrei").
      const own = words.map(word => word.toLowerCase()).filter(word => !TITLE_WORDS.has(word))
      if (seen.has(key) || own.some(word => seen.has(word))) continue
      seen.add(key)
      for (const word of own) seen.add(word)
      const before = text.slice(0, match.index)
      const after = text.slice((match.index ?? 0) + match[0].length)
      if (!INTRO_AFTER.test(after) && !INTRO_BEFORE.test(before)) flagged.push(name)
    }
  }
  return flagged
}

/** The first three words of a beat, lower-cased, punctuation dropped. */
export function firstWords(text: string, n = 3): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s'’-]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, n).join(' ')
}

function trigrams(text: string): Set<string> {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}\s'’]/gu, ' ').split(/\s+/).filter(Boolean)
  const out = new Set<string>()
  for (let i = 0; i + 2 < words.length; i++) out.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`)
  return out
}

/** Share of the later beat's word trigrams already in the earlier one (0–1); 0 when the later beat has none. */
export function trigramOverlap(earlier: string, later: string): number {
  const a = trigrams(earlier)
  const b = trigrams(later)
  if (!b.size) return 0
  let shared = 0
  for (const gram of b) if (a.has(gram)) shared++
  return shared / b.size
}

export const TRIGRAM_OVERLAP_LIMIT = 0.15

export interface RunCard { chapterNumber: number; beats: readonly ChapterNotesBeat[] | null }
export interface PrimerRunScore {
  /** Pairs of chapters whose "Why" beats (v4: the "In" beat, its first) open with the same three words. */
  sameOpenings: Array<{ chapters: [number, number]; words: string }>
  /** Neighbouring chapters' first-beat overlap. */
  overlaps: Array<{ chapters: [number, number]; overlap: number; over: boolean }>
  /** The book's premise phrase in a card after the run's first chapter. */
  premise: Array<{ chapterNumber: number; phrase: string }>
}

/** The beat a run is compared on: v5's "Why", or v4's first beat (its "In <book>", which plays that part). */
function leadBeat(beats: readonly ChapterNotesBeat[] | null): string | null {
  if (!beats?.length) return null
  return (beats.find(beat => beatRole(beat.title) === 'why') ?? beats[0]).text
}

export function runScore(cards: readonly RunCard[], premisePhrases: readonly string[] = []): PrimerRunScore {
  const leads = cards.map(card => ({ chapterNumber: card.chapterNumber, text: leadBeat(card.beats), all: (card.beats ?? []).map(beat => beat.text).join(' ') }))
  const sameOpenings: PrimerRunScore['sameOpenings'] = []
  for (let i = 0; i < leads.length; i++) {
    for (let j = i + 1; j < leads.length; j++) {
      const a = leads[i].text, b = leads[j].text
      if (!a || !b) continue
      const words = firstWords(a)
      if (words && words === firstWords(b)) sameOpenings.push({ chapters: [leads[i].chapterNumber, leads[j].chapterNumber], words })
    }
  }
  const overlaps: PrimerRunScore['overlaps'] = []
  for (let i = 1; i < leads.length; i++) {
    const a = leads[i - 1].text, b = leads[i].text
    if (!a || !b) continue
    const overlap = trigramOverlap(a, b)
    overlaps.push({ chapters: [leads[i - 1].chapterNumber, leads[i].chapterNumber], overlap, over: overlap >= TRIGRAM_OVERLAP_LIMIT })
  }
  const premise: PrimerRunScore['premise'] = []
  for (const lead of leads.slice(1)) {
    for (const phrase of premisePhrases) if (lead.all.toLowerCase().includes(phrase.toLowerCase())) premise.push({ chapterNumber: lead.chapterNumber, phrase })
  }
  return { sameOpenings, overlaps, premise }
}
