import { describe, expect, it } from 'vitest'
import { BOOKS } from './bookRegistry'
import manifest from './audioAvailability.json'
import { isAudioHeld, isBookDiscoverable, isEditionDiscoverable } from './audioAvailability'
import { PRE_READER_CATALOGUE, createReaderHandoffIntent } from '../preReader/catalogue'
import { listableBooks } from '../../public/lab/library-model.js'
import { LAB_AUDIO } from '../lab/labListen'
import census from '../../../artifacts/audio-highlight-census-2026-09-11/edition-summary.json'
describe('reversible edition discovery availability', () => {
  it('partitions every current English edition exactly once', () => {
    const actual = BOOKS.flatMap(book => book.editions.filter(e => e.language === 'en').map(e => `${book.id}/${e.key}`)).sort()
    const reviewed = [...manifest.eligible_editions, ...manifest.held_editions.map(e => e.key)].sort()
    expect(reviewed).toEqual(actual)
    // 200 after Bible modern-en was withdrawn on 2026-09-11 (NIV-derived text);
    // 201 with the Berean Standard Bible (streamed narration) on 2026-09-25;
    // 202 with the WEB Catholic Edition; 204 with both Lighthouse editions;
    // 212 with Alice, Wuthering Heights, Middlemarch and Sense and Sensibility
    // (streamed narration, 2026-10-03); 217 with the five Conjecture books
    // (2026-10-08: listed so they stay discoverable; no narration is offered
    // because their editions carry no hasAudio); 221 with Grimms' Fairy Tales and
    // The Arabian Nights (streamed narration, 2026-10-19); 222 with The Master and
    // Margarita (modern-en only, streamed narration, 2026-11-05).
    // 223 with Pinocchio (modern-en, streamed narration, 2026-11-10).
    // 224 with Pope's verse Odyssey (2026-11-11: listed so it stays discoverable; no hasAudio, so no narration).
    // 240 with the eight young-reader books (2026-11-20: listed so they stay discoverable; no hasAudio, so no narration);
    // 248 with four Shakespeare titles' English editions (2026-11-30).
    // 250 with The Adventures of Sherlock Holmes's English editions (2026-11-30).
    // 252 with Dead Souls's English editions (2026-12-30).
    expect(new Set(reviewed).size).toBe(252)
    // Art of War modern-en text changed on 2026-11-02; its old recording is held.
    // 174 with The Master and Margarita modern-en (2026-11-05).
    // 175 with Pinocchio modern-en (2026-11-10).
    // 176 with Pope's verse Odyssey (2026-11-11).
    // Medea modern-en text repaired 2026-11-13; its old recording is held.
    // 191 with the eight young-reader books' English editions (2026-11-20); 199 with four Shakespeare titles' (2026-11-30).
    // 201 with The Adventures of Sherlock Holmes (2026-11-30).
    // 203 with Dead Souls (2026-12-30).
    expect(manifest.eligible_editions).toHaveLength(203)
    expect(manifest.held_editions).toHaveLength(49)
    expect(BOOKS.filter(book => !book.editions.some(e => e.language === 'en' && !isAudioHeld(book.id, e.key))).map(b=>b.id).sort()).toEqual([...manifest.held_books].sort())
  })
  it('removes held books only from discovery, retaining direct text handoffs and exact places', () => {
    // 105 with the four books published 2026-10-03; 110 with the five
    // Conjecture books (2026-10-08); 112 with Grimm and the Arabian Nights (2026-10-19);
    // 113 with The Master and Margarita (2026-11-05).
    // 114 with Pinocchio (2026-11-10).
    // 122 with the eight young-reader books (2026-11-20); 126 with four Shakespeare titles (2026-11-30).
    // 127 with The Adventures of Sherlock Holmes (2026-11-30).
    // 128 with Dead Souls (2026-12-30).
    expect(PRE_READER_CATALOGUE.books).toHaveLength(128)
    // 2026-10-02 rights holds: gilgamesh, social-contract, discourse-on-inequality,
    // symposium and second-treatise leave discovery (94 -> 89); 93 with the
    // four books published 2026-10-03; 98 with the five Conjecture books;
    // 100 with Grimm and the Arabian Nights; 101 with The Master and Margarita.
    // 102 with Pinocchio. 103 with Gilgamesh back (Thompson's 1928 text, 2026-11-18).
    // 111 with the eight young-reader books (2026-11-20); 115 with four Shakespeare titles (2026-11-30).
    // 116 with The Adventures of Sherlock Holmes (2026-11-30).
    // 118 with the Symposium and Second Treatise holds lifted (2026-12-09).
    // 119 with Dead Souls (2026-12-30).
    expect(listableBooks(PRE_READER_CATALOGUE)).toHaveLength(119)
    for (const id of manifest.held_books) {
      expect(isBookDiscoverable(id)).toBe(id === 'faust-part-1')
      const book = PRE_READER_CATALOGUE.booksById.get(id)!
      const edition = book.editions.find(e=>e.language==='en')!
      const savedPlace = {bookId:id,chapterNumber:1,paragraphIndex:2,page:1}
      expect(createReaderHandoffIntent({bookId:id,primaryEditionKey:edition.key,savedPlace})?.savedPlace).toEqual(savedPlace)
    }
  })
  it('holds mismatched modern Apology audio while preserving original discovery and saved modern text', () => {
    expect(isAudioHeld('apology', 'modern-en')).toBe(true)
    expect(isAudioHeld('apology', 'original-en')).toBe(false)
    expect(isBookDiscoverable('apology')).toBe(true)
    const savedPlace = {bookId:'apology',chapterNumber:1,paragraphIndex:61,page:0}
    expect(createReaderHandoffIntent({bookId:'apology',primaryEditionKey:'modern-en',savedPlace})?.savedPlace).toEqual(savedPlace)
  })
  it('keeps the Bible selectable through KJV and WEB after the modern editions were withdrawn', () => {
    // modern-en (NIV-derived) and modern-da (its Danish rendering) left the
    // registry on 2026-09-11. KJV and WEB were released from the missing_audio
    // hold at the same time so the book does not become unpickable.
    const bible = BOOKS.find(b=>b.id==='bible')!
    expect(bible.editions.map(e=>e.key)).toEqual(['bsb-en', 'kjv-en', 'web-en', 'webc-en'])
    expect(bible.editions.filter(e=>isEditionDiscoverable(bible.id,e)).map(e=>e.key)).toEqual(['bsb-en', 'kjv-en', 'web-en', 'webc-en'])
    expect(isBookDiscoverable('bible')).toBe(true)
  })
  it('releases repaired Antigone audio while holding only the chapters whose recording no longer matches', () => {
    expect(isEditionDiscoverable('antigone', { key: 'modern-en', language: 'en' })).toBe(true)
    expect(isAudioHeld('antigone', 'modern-en')).toBe(false)
    // Chapter 10 lacks p12.mp3 (2026-09-22). The 2026-11-18 English repairs changed text in every
    // chapter but 8, so those recordings are held too; chapter 8 still plays its recording.
    for (let chapter = 1; chapter <= 11; chapter++) {
      expect(isAudioHeld('antigone', 'modern-en', chapter)).toBe(chapter !== 8)
      expect(isAudioHeld('antigone', 'original-en', chapter)).toBe(false)
    }
    expect(isAudioHeld('apology', 'modern-en', 1)).toBe(true)
  })
  it('never holds the lab default audio source', () => {
    // The lab's own hardcoded audio default (bible/kjv-en) was on the hold
    // list from 2026-09-10 to 2026-09-11 and every Bible play showed "Audio
    // is temporarily unavailable" while 1178 of 1189 chapters were timed.
    expect(isAudioHeld(LAB_AUDIO.bookId, LAB_AUDIO.editionKey)).toBe(false)
  })
  it('never holds an edition the production census measures as nearly complete', () => {
    // The hold list is hand-maintained; the census is measured. A hold on an
    // edition whose recordings cover ≥90% of its chapters is the KJV false
    // positive again (a partial edition is a legitimate hold, so the bar is
    // coverage, not any timing at all).
    const coverage = new Map(census.map(e => [`${e.bookId}/${e.edition}`, e.chapters > 0 ? e.timed / e.chapters : 0]))
    const nearlyComplete = manifest.held_editions.map(e => e.key).filter(key => (coverage.get(key) ?? 0) >= 0.9)
    expect(nearlyComplete).toEqual([])
    expect(coverage.get('bible/kjv-en')).toBeGreaterThan(0.99)
  })
})
