/**
 * People and Map (books/people/README.md): checks books/people/<book>/content.json against the book, then writes
 * app/public/data/people/<book>.v1.json. Stops if any quoted words are not in the chapter they are said to be in.
 *   node scripts/build-people.mjs            write
 *   node scripts/build-people.mjs --check    only say whether the written files are up to date
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const flat = text => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
/** Without accents, letter for letter: the original edition writes Natásha. The reader does the same (people.ts). */
export const plain = text => text.normalize('NFC').replace(/[À-ɏ]/g, letter => letter.normalize('NFD')[0])
const has = (paragraphs, quote) => quote.split('|').some(part => paragraphs.some(paragraph => flat(paragraph).includes(flat(part))))

/** Named in no more chapters than this: a passing mention. */
const PASSING = 4

export function buildPeople(content, chapters, editions) {
  const problems = []
  // Every name is looked for in every paragraph: the accents come off once.
  const bare = new Map()
  const bareOf = paragraph => { let found = bare.get(paragraph); if (found === undefined) bare.set(paragraph, found = plain(paragraph)); return found }
  const text = Object.fromEntries(chapters.map(chapter => [chapter.number, chapter.paragraphs]))
  const { people, places } = content
  const rising = (list, where) => { if (list.some((entry, index) => index && entry.ch < list[index - 1].ch)) problems.push(`${where}: chapters out of order`) }
  const known = (chapter, where) => { if (!text[chapter]) problems.push(`${where}: no chapter ${chapter}`) }
  for (const id of content.houses.flat()) if (!people[id]) problems.push(`houses: no person ${id}`)
  for (const [a, b, chapter, ab, ba] of content.ties) {
    if (!people[a] || !people[b]) problems.push(`tie ${a}, ${b}: no such person`)
    if (!ab || !ba) problems.push(`tie ${a}, ${b}: empty`)
    if (chapter) known(chapter, `tie ${a}, ${b}`)
  }
  const out = {}
  for (const [id, person] of Object.entries(people)) {
    const pattern = new RegExp(person.named)
    for (const part of ['states', 'story', 'trips']) { rising(person[part], `${id} ${part}`); for (const entry of person[part]) known(entry.ch, `${id} ${part}`) }
    for (const stop of person.trips) {
      if (!places[stop.place]) problems.push(`${id} ${stop.ch}: no place ${stop.place}`)
      rising([stop, ...(stop.then ?? [])], `${id} ${stop.place}`); for (const more of stop.then ?? []) known(more.ch, `${id} ${stop.place}`)
      if (!has(text[stop.ch] ?? [], stop.quote)) problems.push(`${id} ${stop.ch}: journey not in the book: ${stop.quote}`)
    }
    // Each step of the story is checked in the chapters it covers: after the step before, up to its own.
    person.story.forEach((step, index) => {
      const from = index ? person.story[index - 1].ch : 0
      if (!chapters.some(chapter => chapter.number > from && chapter.number <= step.ch && has(chapter.paragraphs.map(bareOf), plain(step.quote)))) problems.push(`${id} ${step.ch}: story not in the book: ${step.quote}`)
    })
    if (!person.states[0]?.who) problems.push(`${id}: no first description`)
    const seen = chapters.filter(chapter => chapter.paragraphs.some(paragraph => pattern.test(bareOf(paragraph)))).map(chapter => chapter.number)
    // The first paragraph that names them, in every edition: no one is listed before the reader has met them.
    const first = Object.fromEntries(Object.entries(editions).map(([key, list]) => {
      for (const chapter of list) {
        if (chapter.number < (person.from ?? 1)) continue
        const at = chapter.paragraphs.findIndex(paragraph => pattern.test(bareOf(paragraph)))
        if (at >= 0) return [key, [chapter.number, at]]
      }
      problems.push(`${id}: never named in ${key}`)
      return [key, null]
    }))
    out[id] = { name: person.name, short: person.short ?? person.name, weight: person.weight,
      ...(person.parent && { parent: person.parent }), ...(person.spouse && { spouse: person.spouse }), ...(person.died && { died: person.died }),
      first, seen,
      states: person.states.map(state => [state.ch, state.who, state.card, state.now]),
      story: person.story.map(step => [step.ch, step.text]),
      trips: person.trips.map(stop => [stop.ch, stop.place, stop.text, stop.kind ?? '', ...(stop.note || stop.then ? [stop.note ?? ''] : []), ...(stop.then ? [stop.then.map(more => [more.ch, more.text])] : [])]) }
  }
  // Everyone else the book names: one line, and a rank by how many chapters name them.
  const others = {}, otherNames = []
  for (const [id, other] of Object.entries(content.others ?? {})) {
    if (!other.who) problems.push(`others ${id}: no line`)
    const pattern = new RegExp(`(?<![\\p{L}])(?:${other.named})(?![\\p{L}])`, 'u'), from = other.from ?? 1, to = other.to ?? Infinity
    const count = Object.entries(editions).map(([key, list]) => {
      const found = list.filter(chapter => chapter.number >= from && chapter.number <= to && chapter.paragraphs.some(paragraph => pattern.test(bareOf(paragraph)))).length
      if (!found) problems.push(`others ${id}: never named in ${key}`)
      return found
    })
    others[id] = { name: other.name, who: other.who, weight: other.mention || Math.max(...count) <= PASSING ? -1 : 0 }
    otherNames.push([other.named, `~${id}`, ...(other.from || other.to ? [from, ...(other.to ? [other.to] : [])] : [])])
  }
  for (const [key, place] of Object.entries(places)) { rising(place.notes, key); for (const note of place.notes) known(note.ch, key) }
  for (const [pattern, id] of content.names) { new RegExp(pattern); if (!(id[0] === '@' ? places[id.slice(1)] : people[id])) problems.push(`names: ${pattern}: no ${id}`) }
  const books = []
  let title = null
  for (const chapter of chapters) { const name = chapter.title.split(' — ')[0].replace(/ \(.*/, ''); if (name !== title) { title = name; books.push([chapter.number, name]) } }
  return { problems, data: { schemaVersion: 1, bookId: content.bookId, map: content.map, books, houses: content.houses, people: out, ties: content.ties,
    places: Object.fromEntries(Object.entries(places).map(([key, place]) => [key, { ...place, notes: place.notes.map(note => [note.ch, note.text]) }])), others, cities: content.cities, seas: content.seas, names: [...content.names, ...otherNames] } }
}

export function buildAll() {
  const dir = join(root, 'books/people')
  return readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory() && existsSync(join(dir, entry.name, 'content.json'))).map(({ name }) => {
    const content = JSON.parse(readFileSync(join(dir, name, 'content.json'), 'utf8'))
    const editions = Object.fromEntries(content.editions.map(key => [key, JSON.parse(readFileSync(join(root, `app/public/data/editions/${name}-${key}.json`), 'utf8')).chapters]))
    const { problems, data } = buildPeople(content, editions[content.quotedFrom], editions)
    return { name, problems, file: join(root, `app/public/data/people/${name}.v1.json`), text: JSON.stringify(data) + '\n', data }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  for (const { name, problems, file, text, data } of buildAll()) {
    if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; continue }
    if (check) { if (!existsSync(file) || readFileSync(file, 'utf8') !== text) { console.error(`${name}: run node scripts/build-people.mjs`); process.exitCode = 1 } else console.log(`${name}: up to date`); continue }
    mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text)
    const count = part => Object.values(data.people).reduce((sum, person) => sum + person[part].length, 0)
    console.log(`${name}: ${Object.keys(data.people).length} people, ${count('states')} cards, ${count('story')} steps, ${count('trips')} journey stops, ${Object.keys(data.places).length} places, ${Object.keys(data.others).length} others, ${Math.round(text.length / 1024)} KB`)
  }
}
