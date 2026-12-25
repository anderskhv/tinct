/**
 * People and Map: what the book has told the reader so far. The data (books/people, scripts/build-people.mjs) dates every
 * entry to the chapter at whose end it is true, so it is shown from the next chapter on. The one exception is a person's
 * first description, shown as soon as they are named.
 */
export type State = [chapter: number, who: string, card: string, now: string]
/** '' stays, 'v' passes through, 'r' is only reported to be there. */
export type Stop = [chapter: number, place: string, text: string, kind: '' | 'v' | 'r', note?: string, then?: [chapter: number, text: string][]]
export interface Person {
  name: string; short: string; weight: 0 | 1 | 2; parent?: string; spouse?: string; died?: number
  first: Record<string, [number, number] | null>; seen: number[]
  states: State[]; story: [chapter: number, text: string][]; trips: Stop[]
}
export interface Place { name: string; at: [number, number]; what: string; in: string; rough?: boolean; notes: [number, string][]; area?: Area }
/** Somewhere without one spot: a stretch of land, or a mountain range along a line. */
export interface Area { kind: 'land' | 'range'; at: [number, number][] }
/** Someone the book names without following them: one line, true when they are first named. */
export interface Other { name: string; who: string; weight: 0 | -1 }
export interface PeopleData {
  schemaVersion: 1; bookId: string; map: string; books: [number, string][]; houses: string[][]
  people: Record<string, Person>; ties: [string, string, number, string, string][]
  others: Record<string, Other>
  places: Record<string, Place>; cities: [string, number, number][]; seas: [string, number, number][]; names: [pattern: string, id: string, from?: number, to?: number][]
}
export interface MapShapes { land: string; lake: string; river: string }
/** Where the reader is. `paragraph` is the last one they have read into. */
export interface Here { chapter: number; paragraph: number; edition: string }

export const isPlace = (id: string) => id[0] === '@'
export const isOther = (id: string) => id[0] === '~'
export const otherOf = (data: PeopleData, id: string) => data.others[id.slice(1)]
export const placeOf = (data: PeopleData, id: string) => data.places[id.slice(1)]
const last = <T,>(list: T[]): T | undefined => list[list.length - 1]

/** Without accents, letter for letter, so offsets hold: the original edition writes Natásha (as scripts/build-people.mjs). */
export const plain = (text: string) => text.normalize('NFC').replace(/[À-ɏ]/g, letter => letter.normalize('NFD')[0])

export function met(data: PeopleData, id: string, here: Here): boolean {
  const person = data.people[id]
  if (!person) return false
  const first = person.first[here.edition] ?? Object.values(person.first)[0]
  return !!first && (first[0] < here.chapter || (first[0] === here.chapter && first[1] <= here.paragraph))
}

/** Who they are, what has happened to them, and the short line for the list. */
export function stateOf(person: Person, here: Here): { who: string; card: string; now: string } {
  const past = person.states.filter(state => state[0] < here.chapter)
  const state = last(past) ?? person.states[0]
  return { who: last(past.filter(entry => entry[1]))?.[1] ?? person.states[0][1], card: state[2], now: state[3] }
}

/** How they got to where they are, by book. What the card says now is left out: a step comes when a newer card has replaced it. */
export function storyOf(data: PeopleData, id: string, here: Here): { book: string; text: string }[] {
  const person = data.people[id], now = last(person.states.filter(state => state[0] < here.chapter))?.[0] ?? 0
  const steps: { book: string; text: string }[] = []
  for (const [chapter, text] of person.story) if (chapter < now) {
    const book = bookOf(data, chapter), before = last(steps)
    if (before?.book === book) before.text += ` ${text}`; else steps.push({ book, text })
  }
  return steps
}

export const bookOf = (data: PeopleData, chapter: number) => last(data.books.filter(book => book[0] <= chapter))?.[1] ?? ''

/** What each other person is to this one, said from this one's side. The newest entry wins. */
export function tiesOf(data: PeopleData, id: string, here: Here): Record<string, string> {
  const ties: Record<string, string> = {}
  for (const [a, b, chapter, ab, ba] of data.ties) {
    if (chapter >= here.chapter && chapter > 0) continue
    if (a === id && met(data, b, here)) ties[b] = ab
    else if (b === id && met(data, a, here)) ties[a] = ba
  }
  return ties
}

/** The people who matter to someone just now: the bigger parts first, and of those the ones something last happened with. */
export function circleOf(data: PeopleData, id: string, here: Here): [id: string, tie: string][] {
  const latest: Record<string, number> = {}
  data.ties.forEach(([a, b, chapter], index) => { if (chapter < here.chapter) { if (a === id) latest[b] = index; else if (b === id) latest[a] = index } })
  return Object.entries(tiesOf(data, id, here)).sort(([a], [b]) => data.people[b].weight - data.people[a].weight || latest[b] - latest[a]).slice(0, CIRCLE)
}
const CIRCLE = 7

/** Where they have been. What happened at a stop later on is added once the reader has got there. */
export const tripOf = (data: PeopleData, id: string, here: Here): Stop[] => (data.people[id]?.trips ?? []).filter(stop => stop[0] < here.chapter)
  .map(stop => { const more = stop[5]?.filter(entry => entry[0] < here.chapter); return more?.length ? [stop[0], stop[1], [stop[2], ...more.map(entry => entry[1])].join(' '), stop[3], stop[4]] : stop })
export const dead = (person: Person, here: Here) => person.died !== undefined && person.died < here.chapter

/** Where someone is now. A passing visit goes stale after a few chapters unheard of, a home after many. */
export function whereIs(data: PeopleData, id: string, here: Here): { stop: Stop; place: string; stale: string } | null {
  const stop = last(tripOf(data, id, here))
  if (!stop) return null
  const heard = last(data.people[id].seen.filter(chapter => chapter < here.chapter)) ?? 0
  const age = here.chapter - 1 - (stop[3] === 'v' ? stop[0] : Math.max(stop[0], heard))
  return { stop, place: stop[1], stale: stop[3] === 'r' ? 'last heard from in' : age > (stop[3] === 'v' ? 6 : 45) ? 'last seen in' : '' }
}

/** The people the map shows, by place, main characters first. */
export function crowdOf(data: PeopleData, here: Here, everyone: boolean, also?: string): Record<string, { id: string; stale: string; since: number }[]> {
  const crowd: Record<string, { id: string; stale: string; since: number }[]> = {}
  for (const [id, person] of Object.entries(data.people).sort((a, b) => b[1].weight - a[1].weight)) {
    if (!met(data, id, here) || dead(person, here) || !(everyone || person.weight === 2 || id === also)) continue
    const where = whereIs(data, id, here)
    if (where) (crowd[where.place] ??= []).push({ id, stale: where.stale, since: where.stop[0] })
  }
  return crowd
}

/** The line under a person's name on the map. */
export function statusOf(data: PeopleData, id: string, here: Here): string {
  const person = data.people[id], where = whereIs(data, id, here)
  if (dead(person, here)) return `${stateOf(person, here).now}.`
  if (!where) return ''
  if (where.stop[4] && where.stop[0] >= here.chapter - 6) return where.stop[4]
  if (where.stale) return `${where.stale[0].toUpperCase()}${where.stale.slice(1)} ${bookOf(data, where.stop[0])}.`
  const place = data.places[where.place]
  return place.in.includes('. ') ? `${place.in}.` : `${place.in} now.`
}

export function toldOf(place: Place, here: Here): string {
  return last(place.notes.filter(note => note[0] < here.chapter))?.[1] ?? ''
}

/** What to call someone in a sentence. */
export const shortOf = (data: PeopleData, id: string) => isPlace(id) ? placeOf(data, id).name : isOther(id) ? otherOf(data, id).name : data.people[id].short

export type Rank = 'main' | 'important' | 'small' | 'passing'
/** How much someone matters to the story, by the whole book. Places have none. */
export function rankOf(data: PeopleData, id: string): Rank | null {
  if (isPlace(id)) return null
  return (['passing', 'small', 'important', 'main'] as const)[(isOther(id) ? otherOf(data, id) : data.people[id]).weight + 1]
}

type Name = [pattern: RegExp, id: string, from: number, to: number]
const patterns = new WeakMap<PeopleData, Name[]>()
function namesOf(data: PeopleData): Name[] {
  let list = patterns.get(data)
  if (!list) patterns.set(data, list = data.names.map(([pattern, id, from = 1, to = Infinity]): Name => [new RegExp(`(?<![\\p{L}])(?:${pattern})(?![\\p{L}])`, 'gu'), id, from, to]))
  return list
}

/** The names in a text, in order and never overlapping: the longest wins. */
export function findNames(data: PeopleData, text: string, chapter: number): { from: number; to: number; id: string }[] {
  const flat = plain(text), found: { from: number; to: number; id: string }[] = []
  for (const [pattern, id, from, to] of namesOf(data)) if (chapter >= from && chapter <= to) for (const match of flat.matchAll(pattern)) found.push({ from: match.index, to: match.index + match[0].length, id })
  found.sort((a, b) => a.from - b.from || b.to - a.to)
  return found.filter((name, index) => !found.slice(0, index).some(other => other.to > name.from))
}

/** Whose or what name the reader pressed. `known` is the person the reviewed mentions already found there. */
export function whoIsAt(data: PeopleData, paragraph: string, start: number, end: number, chapter: number, known?: string): string | null {
  if (known) return data.people[known] ? known : null
  const text = paragraph.normalize('NFC')
  return findNames(data, text, chapter).find(name => name.from <= start && name.to >= end || (name.from < end && name.to > start && /[—–-]/.test(text.slice(start, end))))?.id ?? null
}

/** A card's own words, cut at the names that open another card: people the reader has met, once each, never `self`. */
export function linkNames(data: PeopleData, text: string, here: Here, self: string): (string | { id: string; text: string })[] {
  const parts: (string | { id: string; text: string })[] = [], used = new Set([self])
  let at = 0
  for (const name of findNames(data, text, here.chapter)) {
    if (isPlace(name.id) || isOther(name.id) || used.has(name.id) || !met(data, name.id, here)) continue
    used.add(name.id)
    if (name.from > at) parts.push(text.slice(at, name.from))
    parts.push({ id: name.id, text: text.slice(name.from, name.to) })
    at = name.to
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}

/** The letter drawn beside a name: the name itself, not its title. */
export function letterOf(name: string): string {
  const words = plain(name).replace(/^The /, '').split(' ')
  return (words.find(word => !/^(Old|Prince|Princess|Count|Countess|Mademoiselle)$/.test(word)) ?? words[words.length - 1])[0].toUpperCase()
}
