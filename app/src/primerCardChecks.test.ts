import { describe, expect, it } from 'vitest'
import { parseChapterNotesBeats } from './chapterNotes'
import { parsePrimerCardStrict, primerBannedVerbs, primerCardFaults, primerOtherScript } from './primerCardChecks'

const beats = (...pairs: Array<[string, string]>) => pairs.map(([title, text]) => ({ title, text }))
// The proposal's hand-written v5 cards (docs/primers-v5-proposal-2026-12-16.md): each must pass.
const galatians3Standard = beats(
  ["Why it's here", 'Other teachers had told the Galatians they must be circumcised, most likely pointing to Abraham, whose covenant with God was sealed by circumcision. After two chapters of his own story, Paul answers with Abraham too, from an earlier page: Abraham "believed God" and was counted righteous, before any law.'],
  ['In Galatians', 'The turn from story to argument, after the clash with Peter that ends chapter 2.'],
  ["How it's built", 'Verses 1–5: how did you receive the Spirit? Verses 6–14: Abraham\'s blessing against the law\'s curse. Verses 15–25: a promise made 430 years before the law. Verses 26–29: all one in Christ.'],
  ['Watch for', 'He argues first from what the Galatians themselves experienced, and only then from scripture.'],
  ['Words', '*bewitched* cast the evil eye on · *tutor* the slave who minded a boy · *seed* offspring'],
)
const manual1Standard = beats(
  ['Why it opens this way', 'A handbook for hard moments needs one test that works in seconds. Arrian puts it before anything else: some things are within our control, others are not. The other 51 sections apply it.'],
  ['In The Manual', 'The foundation. Section 2 applies it to desire and aversion; the practical exercises begin in section 3.'],
  ["How it's built", 'First, the two lists and what happens when you confuse them. Then the price: you cannot half-want freedom and also wealth and power. Last, the drill.'],
  ['Watch for', 'What sits on the list of things not ours: the body and reputation, not only possessions.'],
  ['Words', '*impression* what appears to the mind before you judge it · *nothing to me* not my concern'],
)
const warAndPeaceBrief = beats(
  ["Why it's here", 'Tolstoy opens the novel at one Petersburg party to gather the families it will follow; this chapter brings in two more of them.'],
  ["How it's built", 'An arrival in the drawing room, a departure, then a long private conversation in the entrance hall.'],
  ['Watch for', 'The narrator calling social influence "a form of capital".'],
)

describe('primer card checks: the proposal\'s own cards pass', () => {
  it.each([
    ['Galatians 3, Standard', galatians3Standard, 'standard'],
    ['The Manual 1, Standard (nouns "list" and "lists" are not verbs)', manual1Standard, 'standard'],
    ['War and Peace 1.4, Brief', warAndPeaceBrief, 'brief'],
  ] as const)('%s', (_name, card, length) => {
    expect(primerCardFaults(card, { version: 'v5', length })).toEqual([])
  })
})

describe('primer card checks: the v4 faults the proposal found', () => {
  it('a word in another script ("двойной" in The Manual 1, Detailed)', () => {
    expect(primerOtherScript('The section opens with a двойной division')).toEqual(['двойной'])
    expect(primerOtherScript('Greek λόγος and Chinese 道')).toEqual(['λόγος', '道'])
    // Latin letters with marks are the edition's script: glossed terms such as paidagōgos and eph' hēmin pass.
    expect(primerOtherScript('*tutor* (Greek *paidagōgos*) · *eph\' hēmin* · Hélène · Kutúzov')).toEqual([])
  })

  it('a stray bracket ("on her son\'s behalf.}")', () => {
    const card = beats(['In War and Peace', 'The party goes on.'], ["How it's built", 'A long private dialogue over a favor for her son.}'], ['Watch for', 'Prince Andrei.'])
    expect(primerCardFaults(card, { version: 'v4', length: 'detailed' })).toEqual([{ code: 'bracket', beat: 1, detail: '}' }])
    expect(primerCardFaults(beats(['In X', 'See [1].'], ["How it's built", 'a'], ['Watch for', 'b']), { version: 'v4', length: 'brief' })[0]).toMatchObject({ code: 'bracket', detail: '[]' })
  })

  it('banned verbs, in their verb forms only', () => {
    expect(primerBannedVerbs('This opening chapter launches Galatians, establishing Paul\'s authority')).toEqual(['establishing'])
    expect(primerBannedVerbs('The chapter reveals a plan; it examines grief, explores loss and delves into faith.')).toEqual(['reveals', 'examines', 'explores', 'delves'])
    expect(primerBannedVerbs('Paul listed his visits, recording each, and the text documented it; detailing them.')).toEqual(['listed', 'recording', 'documented', 'detailing'])
    expect(primerBannedVerbs('The chapter lists the guests; it records the date; he details his travels. The narrator detailed it.')).toEqual(['lists', 'records', 'details', 'detailed'])
    expect(primerBannedVerbs('The two lists, the list of things not ours, a record, a document, the details, a detailed map, the revelation.')).toEqual([])
  })

  it('beats out of order, missing or extra', () => {
    const v4 = beats(['In Galatians', 'a'], ["How it's built", 'b'], ['Watch for', 'c'])
    expect(primerCardFaults(v4, { version: 'v4', length: 'standard' })).toEqual([])
    expect(primerCardFaults(v4, { version: 'v5', length: 'brief' })).toEqual([{ code: 'beat_order', beat: 0, detail: '"In Galatians" where "Why it\'s here" belongs' }])
    const swapped = beats(["Why it's here", 'a'], ["How it's built", 'b'], ['In Galatians', 'c'], ['Watch for', 'd'])
    expect(primerCardFaults(swapped, { version: 'v5', length: 'standard' }).map(fault => fault.detail)).toEqual([
      '"How it\'s built" where "In <book>" belongs',
      '"In Galatians" where "How it\'s built" belongs',
    ])
    expect(primerCardFaults(beats(["Why it's here", 'a'], ['In Galatians', 'b'], ["How it's built", 'c']), { version: 'v5', length: 'detailed' }))
      .toEqual([{ code: 'beat_order', beat: 3, detail: 'missing "Watch for"' }])
    // Words is optional at Standard and Detailed, and not allowed on Brief.
    expect(primerCardFaults(galatians3Standard.slice(0, 4), { version: 'v5', length: 'standard' })).toEqual([])
    expect(primerCardFaults([...warAndPeaceBrief, { title: 'Words', text: '*aide-de-camp* a staff officer' }], { version: 'v5', length: 'brief' }))
      .toEqual([{ code: 'beat_order', beat: 3, detail: 'unexpected beat "Words"' }])
    expect(primerCardFaults([...galatians3Standard, { title: 'Also', text: 'x' }], { version: 'v5', length: 'standard' }))
      .toEqual([{ code: 'beat_order', beat: 4, detail: 'unexpected beat "Words"' }, { code: 'beat_order', beat: 5, detail: 'unexpected beat "Also"' }])
    // The curly apostrophe is the same title.
    expect(primerCardFaults(beats(['Why it’s here', 'a'], ['How it’s built', 'b'], ['Watch for', 'c']), { version: 'v5', length: 'brief' })).toEqual([])
  })
})

describe('parsePrimerCardStrict', () => {
  it('keeps all five v5 beats (production\'s parser keeps four) and is ok when nothing fails', () => {
    const reply = `Here it is:\n${JSON.stringify({ beats: galatians3Standard })}`
    expect(parseChapterNotesBeats(JSON.parse(reply.slice(reply.indexOf('{'))))).toHaveLength(4)
    const strict = parsePrimerCardStrict(reply, { version: 'v5', length: 'standard' })
    expect(strict).toMatchObject({ ok: true, faults: [] })
    expect(strict.beats).toHaveLength(5)
  })

  it('is not ok with a fault, and has no beats when the reply is not a card', () => {
    const bad = JSON.stringify({ beats: [...warAndPeaceBrief.slice(0, 2), { title: 'Watch for', text: 'A двойной exchange, establishing rank.' }] })
    expect(parsePrimerCardStrict(bad, { version: 'v5', length: 'brief' })).toMatchObject({
      ok: false,
      faults: [{ code: 'script', beat: 2, detail: 'двойной' }, { code: 'banned_verb', beat: 2, detail: 'establishing' }],
    })
    expect(parsePrimerCardStrict('no card', { version: 'v5', length: 'brief' })).toEqual({ ok: false, beats: null, faults: [] })
    expect(parsePrimerCardStrict('{"beats":[', { version: 'v4', length: 'brief' })).toEqual({ ok: false, beats: null, faults: [] })
  })
})
