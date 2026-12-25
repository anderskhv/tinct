import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { crowdOf, dead, met, plain, rankOf, stateOf, storyOf, tiesOf, tripOf, whoIsAt, type Here, type PeopleData } from './model'

const data = JSON.parse(readFileSync('public/data/people/war-and-peace.v1.json', 'utf8')) as PeopleData
const at = (chapter: number, paragraph = 0, edition = 'modern-en'): Here => ({ chapter, paragraph, edition })
const who = (text: string, word: string, chapter = 153) => { const start = text.indexOf(word); return whoIsAt(data, text, start, start + word.length, chapter) }

describe('People and Map', () => {
  it('is built from books/people, every quote found in its chapter', () => {
    expect(() => execFileSync(process.execPath, ['scripts/build-people.mjs', '--check'], { stdio: 'pipe' })).not.toThrow()
  })

  it('never shows what the reader has not reached', () => {
    for (const [id, person] of Object.entries(data.people)) for (const chapter of [1, 30, 68, 153, 230, 281, 340]) {
      const here = at(chapter, 9999), state = stateOf(person, here)
      const later = person.states.filter((entry, index) => index > 0 && entry[0] >= chapter)
      for (const entry of later) if (entry[2]) expect([id, state.card]).not.toEqual([id, entry[2]])
      for (const stop of tripOf(data, id, here)) expect(stop[0]).toBeLessThan(chapter)
      const story = storyOf(data, id, here).map(part => part[1]).join(' ')
      for (const [when, text] of person.story) expect(story.includes(text)).toBe(when < chapter)
      if (person.died !== undefined && person.died >= chapter) expect(dead(person, here)).toBe(false)
      for (const other of Object.keys(tiesOf(data, id, here))) expect(met(data, other, here)).toBe(true)
    }
  })

  it('lists a person once they are named, and not a paragraph before', () => {
    for (const edition of ['modern-en', 'original-en']) for (const id of Object.keys(data.people)) {
      const first = data.people[id].first[edition]!
      expect(met(data, id, at(first[0], first[1], edition))).toBe(true)
      expect(met(data, id, at(first[0], first[1] - 1, edition))).toBe(false)
    }
  })

  it('puts nobody on the map who is dead or unmet', () => {
    for (const chapter of [1, 90, 200, 300, 345]) for (const crowd of Object.values(crowdOf(data, at(chapter), true))) for (const { id } of crowd) {
      expect(met(data, id, at(chapter))).toBe(true)
      expect(dead(data.people[id], at(chapter))).toBe(false)
    }
  })

  it('knows a pressed name or place in either edition, and leaves other words alone', () => {
    expect(who('It was Dolokhov the Persian.', 'Dolokhov')).toBe('dolokhov')
    expect(who('She looked at Natásha again.', 'Natásha')).toBe('natasha')
    expect(who('They drove to Moscow.', 'Moscow')).toBe('@moscow')
    expect(who('They drove to Moscow.', 'drove')).toBeNull()
    expect(who('They say Semënova acts marvelously.', 'Semënova')).toBe('~semenova')
    expect(who('Old Tikhon poked his head out.', 'Tikhon', 26)).toBe('~tikhon')
    expect(who('It was Tikhon.', 'Tikhon', 304)).toBe('~tikhon-shcherbaty')
  })

  it('says how much someone matters', () => {
    expect(['natasha', 'dolokhov', 'shinshin', '~prince-bagration', '~semenova', '@moscow'].map(id => rankOf(data, id))).toEqual(['main', 'important', 'small', 'small', 'passing', null])
  })

  it('folds accents without moving a letter', () => {
    expect(plain('Natásha, Hélène')).toBe('Natasha, Helene')
    expect(plain('Natásha')).toHaveLength(7)
  })
})
