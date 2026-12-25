import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { afterClosing } from './NrPeopleView'
import { describe, expect, it } from 'vitest'
import { circleOf, crowdOf, dead, met, plain, rankOf, stateOf, storyOf, tiesOf, tripOf, whoIsAt, type Here, type PeopleData } from './model'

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
      const told = tripOf(data, id, here).map(stop => stop[2]).join(' ')
      for (const stop of person.trips) for (const [when, text] of stop[5] ?? []) if (when >= chapter) expect([id, told.includes(text)]).toEqual([id, false])
      const before = storyOf(data, id, here).map(step => step.text).join(' ')
      for (const [when, text] of person.story) if (when >= chapter) expect([id, before.includes(text)]).toEqual([id, false])
      if (person.died !== undefined && person.died >= chapter) expect(dead(person, here)).toBe(false)
      for (const other of Object.keys(tiesOf(data, id, here))) expect(met(data, other, here)).toBe(true)
    }
  })

  it('adds what happened at a stop once the reader has got there', () => {
    const petersburg = (chapter: number) => tripOf(data, 'natasha', at(chapter)).find(stop => stop[1] === 'petersburg')![2]
    expect(petersburg(118)).not.toContain('Andrew')
    expect(petersburg(131)).toContain('They get engaged')
  })

  it('shows only the people who matter to someone, the main ones first', () => {
    const circle = circleOf(data, 'helene', at(153))
    expect(circle[0]).toEqual(['pierre', 'her husband, though only in name'])
    expect(circle.length).toBeLessThanOrEqual(7)
    for (const id of Object.keys(data.people)) expect(circleOf(data, id, at(361)).length).toBeLessThanOrEqual(7)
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

  it('closes a map back to the person it was opened from', () => {
    expect(afterClosing({ view: 'map', pick: 'natasha', from: 'natasha' })).toEqual({ view: 'people', pick: 'natasha' })
    expect(afterClosing({ view: 'map', pick: 'sonya', from: 'natasha' })).toEqual({ view: 'people', pick: 'sonya' })
    for (const pick of [null, '@moscow']) expect(afterClosing({ view: 'map', pick, from: 'natasha' })).toEqual({ view: 'people', pick: 'natasha' })
    for (const page of [null, 'natasha']) {
      expect(afterClosing({ view: 'map', pick: 'sonya', from: 'sonya', page })).toEqual({ view: 'people', pick: page })
      expect(afterClosing({ view: 'map', pick: '@moscow', from: 'sonya', page })).toEqual({ view: 'people', pick: page })
      expect(afterClosing({ view: 'map', pick: 'pierre', from: 'sonya', page })).toEqual({ view: 'people', pick: 'pierre' })
    }
    expect(afterClosing({ view: 'map', pick: 'natasha' })).toBeNull()
    expect(afterClosing({ view: 'people', pick: 'natasha' })).toBeNull()
  })

  it('has something to say about everyone in the list, at every chapter they are known', () => {
    for (const chapter of [60, 153, 250, 340]) for (const id of Object.keys(data.people)) if (met(data, id, at(chapter)))
      for (const [other] of circleOf(data, id, at(chapter))) expect(stateOf(data.people[other], at(chapter)).card, `${other} ${chapter}`).not.toBe('')
  })

  it('tells how someone got there, a paragraph a book, without what the card says now', () => {
    const story = storyOf(data, 'sonya', at(153))
    expect(story.map(step => step.book)).toEqual(['Book One', 'Book Four'])
    expect(story[1].text).toContain('Dolokhov proposed to her')
    expect(storyOf(data, 'sonya', at(170)).map(step => step.text).join(' ')).toContain('by the barn')
    expect(storyOf(data, 'natasha', at(12))).toEqual([])
  })

  it('folds accents without moving a letter', () => {
    expect(plain('Natásha, Hélène')).toBe('Natasha, Helene')
    expect(plain('Natásha')).toHaveLength(7)
  })
})
