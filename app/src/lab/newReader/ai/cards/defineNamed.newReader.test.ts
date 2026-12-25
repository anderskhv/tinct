import { describe, expect, it } from 'vitest'
import { nrDefineNamed } from './NrPassageCard'

// Anders, 25 Dec 2026: Define on "Nicolaitans" and "Pergamum" showed the word and nothing else.
describe('Define on a person or a place', () => {
  it('tells who a person is', () => {
    expect(nrDefineNamed(JSON.stringify({ kind: 'person', name: 'The Nicolaitans', importance: 'minor', subtitle: 'A group in Pergamum', body: 'The letter rejects their teaching.' })))
      .toEqual({ name: 'The Nicolaitans', role: 'A group in Pergamum', text: 'The letter rejects their teaching.' })
  })
  it('tells what a place is', () => {
    expect(nrDefineNamed(JSON.stringify({ kind: 'place', name: 'Pergamum', description: 'A city in Asia Minor.' })))
      .toEqual({ name: 'Pergamum', role: '', text: 'A city in Asia Minor.' })
  })
  it('leaves a word to its senses', () => {
    expect(nrDefineNamed('the waves seem to wish the sailors ill.')).toBeNull()
    expect(nrDefineNamed('')).toBeNull()
  })
})
