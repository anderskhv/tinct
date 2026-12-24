import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CHAPTER_NOTES_PROMPT_VERSIONS } from './chapterNotes'
import { CATCH_UP_PROMPT_VERSION } from './catchUp'

/** scripts/validate-summaries.cjs: pre-made summaries are checked against their editions before they ship. */
const SCRIPT = resolve(__dirname, '../scripts/validate-summaries.cjs')
const run = (...args: string[]) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: resolve(__dirname, '..'), encoding: 'utf8' })

const good = {
  format: 'tinct-summaries-v1', bookId: 'bible', editionKey: 'kjv-en', language: 'en', length: 'standard',
  promptVersions: { end: CHAPTER_NOTES_PROMPT_VERSIONS.end, primer: CHAPTER_NOTES_PROMPT_VERSIONS.primer, summary: CATCH_UP_PROMPT_VERSION },
  chapters: { 1: {
    end: { beats: [
      { title: 'Light Before the Sun', text: 'God speaks light into the dark on the first day. The sun and moon are not made until the fourth.' },
      { title: 'Waters Divided', text: 'A firmament parts the waters above from the waters below. Dry land and plants follow on the third day.' },
      { title: "Man in God's Image", text: 'On the sixth day God makes man, male and female, in his own image. Each day closes with evening and morning.' },
    ] },
    primer: { beats: [
      { title: 'In Genesis', text: 'This is the opening of Genesis and of the whole Bible. It sets the order of creation that the rest of the book assumes.' },
      { title: "How it's built", text: 'Verses 1–2 give the formless start. Verses 3–25 run through five days. Verses 26–31 make man and close the sixth day.' },
      { title: 'Watch for', text: 'Watch for the repeated refrain that God saw it was good.' },
    ] },
  } },
  summary: { 'chs-1-25': 'God makes the world and Adam and Eve, who are driven from Eden. Abraham follows God to Canaan, and Isaac is born.' },
}

describe('validate-summaries', () => {
  it('passes a file that matches the edition and the Standard rules, and fails one that does not', () => {
    const dir = mkdtempSync(join(tmpdir(), 'summaries-'))
    try {
      writeFileSync(join(dir, 'bible-kjv-en.json'), JSON.stringify(good))
      const ok = run(join(dir, 'bible-kjv-en.json'))
      expect(ok.stdout).toContain('0 error(s)')
      expect(ok.status).toBe(0)
      const bad = { ...good, promptVersions: { ...good.promptVersions, end: 'notes-v1' }, chapters: { ...good.chapters, 5000: { end: good.chapters[1].end }, 2: { primer: { beats: good.chapters[1].primer.beats.slice(0, 2) } } } }
      writeFileSync(join(dir, 'bible-kjv-en.json'), JSON.stringify(bad))
      const failed = run(join(dir, 'bible-kjv-en.json'))
      expect(failed.status).toBe(1)
      expect(failed.stdout).toContain('promptVersions.end is notes-v1')
      expect(failed.stdout).toContain('chapter 5000: the edition has no such chapter')
      expect(failed.stdout).toContain('primer: exactly three beats, has 2')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })

  it('a hand-written whole-book Summary: "whole" or a book of the Bible, one to four paragraphs a card can hold', () => {
    const dir = mkdtempSync(join(tmpdir(), 'summaries-'))
    const paragraph = 'Paul writes to the church at Colossae, which he has not visited, and sets Christ above every power they have been told to fear. '
    try {
      writeFileSync(join(dir, 'bible-kjv-en.json'), JSON.stringify({ ...good, bookSummary: { whole: [paragraph.repeat(3), paragraph.repeat(3)], 'book-colossians': [paragraph.repeat(3), paragraph.repeat(3)] } }))
      const ok = run(join(dir, 'bible-kjv-en.json'))
      expect(ok.stdout).toContain('0 error(s)')
      expect(ok.status).toBe(0)
      writeFileSync(join(dir, 'bible-kjv-en.json'), JSON.stringify({ ...good, bookSummary: { whole: [], 'Colossians': [paragraph], 'book-jude': [paragraph.repeat(9)] } }))
      const failed = run(join(dir, 'bible-kjv-en.json'))
      expect(failed.status).toBe(1)
      expect(failed.stdout).toContain('bookSummary whole: one to four non-empty paragraphs')
      expect(failed.stdout).toContain('bookSummary Colossians: the key is "whole" or "book-<name>"')
      expect(failed.stdout).toContain('bookSummary book-jude: a paragraph is longer than a card holds')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })

  it('every shipped summaries file passes', () => {
    const result = run()
    expect(result.stdout + result.stderr).not.toMatch(/^error /m)
    expect(result.status).toBe(0)
  })

  it('prints the whole book\'s Summary unit ids to write', () => {
    const plan = run('--plan', 'bible', 'kjv-en')
    expect(plan.status).toBe(0)
    expect(JSON.parse(plan.stdout.split('\n')[0])).toMatchObject({ unitId: 'chs-1-25', chapters: [1, 25], sentences: 2, words: 45 })
  })
})
