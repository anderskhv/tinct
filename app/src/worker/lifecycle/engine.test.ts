import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyLabPositionState, type LabPositionState } from '../../lab/labPosition'
import { isLifecycleTestRecipient, lifecycleTemplateAllowed } from '../routes/emails'
import { announcementRecipients, announceCampaignOpen, profileUnsubscribed, runAnnouncement, trialNoticeExcluded, runLifecycleSweep, runWelcomeSweep, type CatalogueEntry, type LifecycleDeps, type OutgoingEmail, type Profile } from './engine'
import { verifyLink } from './links'
import { DAY } from './rules'

const NOW = Date.parse('2026-10-14T08:00:00Z') // 10:00 in Copenhagen
const SECRET = 'test-secret'
const PUBLIC = path.resolve(__dirname, '../../../public')
const UID = '22222222-2222-4222-8222-222222222222'

const chapters = (n: number) => ({ chapters: Array.from({ length: n }, (_, i) => ({ number: i + 1 })) })
// Every chapter finished: the shared finished rule (preReader/bookFinished.ts), not the last chapter alone.
const allOf = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const CATALOGUE = new Map<string, CatalogueEntry>([
  ['frankenstein', { id: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', readingStructure: chapters(28) }],
  ['odyssey', { id: 'odyssey', title: 'The Odyssey', author: 'Homer', readingStructure: chapters(24) }],
  ['iliad', { id: 'iliad', title: 'The Iliad', author: 'Homer', readingStructure: chapters(24) }],
  ['hamlet', { id: 'hamlet', title: 'Hamlet', author: 'William Shakespeare', readingStructure: chapters(5) }],
  ['macbeth', { id: 'macbeth', title: 'Macbeth', author: 'William Shakespeare', readingStructure: chapters(5), discoveryAvailable: false }],
  ['king-lear', { id: 'king-lear', title: 'King Lear', author: 'William Shakespeare', readingStructure: chapters(5) }],
  ['beowulf', { id: 'beowulf', title: 'Beowulf', author: 'Anonymous', readingStructure: chapters(3) }],
  // Held as a whole book until 2026-11-18 (rights); published again with Thompson's 1928 text.
  ['gilgamesh', { id: 'gilgamesh', title: 'Gilgamesh', author: 'Anonymous', readingStructure: chapters(12) }],
  // As catalogue.json lists it: no reading structure; places are kept per biblical book.
  ['bible', { id: 'bible', title: 'The Bible', author: 'Various' }],
])

function json(file: string): unknown {
  try { return JSON.parse(fs.readFileSync(path.join(PUBLIC, file), 'utf8')) } catch { return null }
}

function place(bookId: string, updatedAt: number, sequentialChapter = 3, paragraphIndex = 10) {
  return { bookId, headerBook: bookId, chapterNumber: sequentialChapter, sequentialChapter, paragraphIndex, wordIndex: 0, updatedAt, deviceId: 'd', rev: 1 }
}

function positionWith(books: Record<string, number>, finished: Record<string, number[]> = {}): LabPositionState {
  const state = emptyLabPositionState('d')
  for (const [bookId, at] of Object.entries(books)) state.books[bookId] = place(bookId, at)
  state.finished = finished
  return state
}

/** A Bible pin as the reader keeps it: per biblical book, with the sequential chapter (Psalms 23 = 501). */
function biblePin(bookId: string, headerBook: string, chapterNumber: number, sequentialChapter: number, paragraphIndex: number, updatedAt: number) {
  return { bookId, headerBook, chapterNumber, sequentialChapter, paragraphIndex, wordIndex: 4, primaryEditionKey: 'kjv-en', updatedAt, deviceId: 'd', rev: 1 }
}

function biblePosition(settled: string | null, extra: Record<string, number> = {}): LabPositionState {
  const state = positionWith(extra)
  state.books.genesis = biblePin('genesis', 'Genesis', 1, 1, 13, NOW - 6 * DAY)
  state.books.psalms = biblePin('psalms', 'Psalms', 23, 501, 3, NOW - 5 * DAY)
  if (settled) { state.lastSettledBookId = settled; state.lastSettledAt = state.books[settled].updatedAt }
  return state
}

function profile(over: Partial<Profile> = {}): Profile {
  return {
    id: UID,
    email: 'tinct7@fastmail.com',
    created_at: new Date(NOW - 60 * DAY).toISOString(),
    email_opt_in: true,
    email_opt_in_at: new Date(NOW - 60 * DAY).toISOString(),
    email_confirmed_at: new Date(NOW - 59 * DAY).toISOString(),
    subscription_status: null,
    ...over,
  }
}

function harness(over: Partial<LifecycleDeps> & { positions?: Record<string, LabPositionState>; recap?: { summary: string; chapterNumber: number; paragraphIndex: number } | null; provider?: string } = {}) {
  const log: Array<{ user_id: string; template: string; book_id: string | null; dedupe_key: string; sent_at: string; meta: Record<string, unknown> }> = []
  const outbox: OutgoingEmail[] = []
  const deps: LifecycleDeps = {
    now: () => NOW,
    linkSecret: SECRET,
    replyTo: 'reply@example.com',
    trialNotices: false,
    isRecipientAllowed: isLifecycleTestRecipient,
    templateAllowed: () => true,
    catalogue: async () => CATALOGUE,
    hook: async id => (json(`lab/library_2/intro-data/${id}.json`) as { hook?: { text?: string } } | null)?.hook?.text ?? null,
    acclaim: async id => (json(`data/onboarding/${id}.json`) as { acclaim?: never[] } | null)?.acclaim ?? null,
    position: async id => over.positions?.[id] ?? null,
    preparedRecap: async () => over.recap === undefined ? { summary: 'Walton writes to his sister from the ice.', chapterNumber: 2, paragraphIndex: 4 } : over.recap,
    authUser: async () => ({ provider: over.provider ?? 'email', firstName: 'Ada' }),
    readingTime: async () => null,
    log: async id => log.filter(row => row.user_id === id),
    reserve: async (id, row) => {
      if (log.some(entry => entry.user_id === id && entry.dedupe_key === row.dedupe_key)) return false
      log.push({ user_id: id, sent_at: new Date(NOW).toISOString(), ...row })
      return true
    },
    release: async (id, key) => { const index = log.findIndex(row => row.user_id === id && row.dedupe_key === key); if (index >= 0) log.splice(index, 1) },
    send: async email => { outbox.push(email); return true },
    ...over,
  }
  return { deps, log, outbox }
}

describe('lifecycle sweep', () => {
  it('sends keep-reading with HTML, text, the art JPEG, one-click unsubscribe headers and a log row; never twice', async () => {
    const { deps, log, outbox } = harness({ positions: { [UID]: positionWith({ frankenstein: NOW - 4 * DAY }) } })
    const first = await runLifecycleSweep(deps, [profile()])
    expect(first.sent).toEqual([{ userId: UID, template: 'keep-reading', bookId: 'frankenstein' }])
    const email = outbox[0]
    expect(email.to).toBe('tinct7@fastmail.com')
    expect(email.subject).toBe('Frankenstein')
    expect(email.senderName).toBe('Anders at Tinct')
    expect(email.replyTo).toBe('reply@example.com')
    expect(email.html).toContain('https://tinct.app/email-art/frankenstein.jpg')
    expect(email.html).toContain('Walton writes to his sister')
    expect(email.text).toContain('Keep reading: https://tinct.app/reader?book=frankenstein')
    const unsubscribe = email.headers!['List-Unsubscribe'].match(/^<(https:\/\/tinct\.app\/unsubscribe\?t=[^>]+)>, <mailto:contact@tinct\.app\?subject=unsubscribe>$/)?.[1]
    expect(unsubscribe).toBeTruthy()
    expect(email.headers!['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
    expect(email.html).toContain(unsubscribe!.replace(/&/g, '&amp;'))
    expect(await verifyLink(SECRET, new URL(unsubscribe!).searchParams.get('t'), 'u')).toMatchObject({ p: 'u', u: UID })
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ template: 'keep-reading', book_id: 'frankenstein' })

    const again = await runLifecycleSweep(deps, [profile()])
    expect(again.sent).toEqual([])
    expect(outbox).toHaveLength(1)
  })

  it('never sends a recap from beyond the reader\'s place, and sends nothing without one', async () => {
    const spoiler = harness({ positions: { [UID]: positionWith({ frankenstein: NOW - 4 * DAY }) }, recap: { summary: 'Later events.', chapterNumber: 9, paragraphIndex: 0 } })
    expect((await runLifecycleSweep(spoiler.deps, [profile()])).skipped['no-recap']).toBe(1)
    const none = harness({ positions: { [UID]: positionWith({ frankenstein: NOW - 4 * DAY }) }, recap: null })
    await runLifecycleSweep(none.deps, [profile()])
    expect(none.outbox).toHaveLength(0)
    expect(none.log).toHaveLength(0)
  })

  it('suggests the next book after a finished book, with the verified lead card and the classic quote', async () => {
    const { deps, outbox, log } = harness({ positions: { [UID]: positionWith({ odyssey: NOW - 4 * DAY }, { odyssey: allOf(24) }) } })
    await runLifecycleSweep(deps, [profile()])
    expect(outbox).toHaveLength(1)
    const email = outbox[0]
    expect(email.subject).toBe('Helen Keller: "the Iliad made Greece my paradise"')
    expect(email.html).toContain('You finished <em>The Odyssey</em>.')
    expect(email.html).toContain('It was the Iliad that made Greece my paradise.')
    expect(email.html).toContain('Recommended by Helen Keller')
    expect(email.html).toContain('The true hero, the true subject, the center of the Iliad is force.')
    expect(email.html).toContain('https://tinct.app/email-art/iliad.jpg')
    expect(email.text).toContain('Start reading: https://tinct.app/reader?book=iliad')
    expect(email.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
    expect(log[0]).toMatchObject({ template: 'next-book', book_id: 'odyssey', dedupe_key: 'next-book:odyssey', meta: { target: 'iliad', opening: 'finished' } })
  })

  it('skips a held or already-opened target and leads with the classic quote when the card may not lead', async () => {
    // Hamlet → Macbeth (whole-book hold) → King Lear, whose card is a "second" card: classic lead.
    const { deps, outbox } = harness({ positions: { [UID]: positionWith({ hamlet: NOW - 4 * DAY }, { hamlet: allOf(5) }) } })
    await runLifecycleSweep(deps, [profile()])
    expect(outbox).toHaveLength(1)
    expect(outbox[0].html).toContain('King Lear')
    expect(outbox[0].html).not.toContain('Macbeth')
    expect(outbox[0].subject).toMatch(/^Hazlitt on King Lear: ".+"$/)
    expect(outbox[0].html).not.toContain('Recommended by')

    // Beowulf's only pairing is Gilgamesh: held from discovery, there is no next book.
    const withoutGilgamesh = new Map(CATALOGUE).set('gilgamesh', { ...CATALOGUE.get('gilgamesh')!, discoveryAvailable: false })
    const held = harness({ catalogue: async () => withoutGilgamesh, positions: { [UID]: positionWith({ beowulf: NOW - 4 * DAY }, { beowulf: allOf(3) }) } })
    expect((await runLifecycleSweep(held.deps, [profile()])).skipped['no-next-book']).toBe(1)
    expect(held.outbox).toHaveLength(0)
    // Published again (2026-11-18): Beowulf leads to Gilgamesh.
    const released = harness({ positions: { [UID]: positionWith({ beowulf: NOW - 4 * DAY }, { beowulf: allOf(3) }) } })
    await runLifecycleSweep(released.deps, [profile()])
    expect(released.outbox).toHaveLength(1)
    expect(released.outbox[0].html).toContain('Gilgamesh')

    const opened = harness({ positions: { [UID]: positionWith({ odyssey: NOW - 4 * DAY, iliad: NOW - 30 * DAY }, { odyssey: allOf(24) }) } })
    await runLifecycleSweep(opened.deps, [profile()])
    expect(opened.outbox.map(email => email.subject)).not.toContain('Helen Keller: "the Iliad made Greece my paradise"')
  })

  it('sends no opt-in email without consent, without a confirmed email, or after unsubscribing', async () => {
    const positions = { [UID]: positionWith({ frankenstein: NOW - 4 * DAY }) }
    for (const over of [
      { email_opt_in: false },
      { email_confirmed_at: null },
      { email_confirmed_at: undefined },
      { email_opt_out_at: new Date(NOW - DAY).toISOString() },
    ]) {
      const { deps, outbox } = harness({ positions })
      const row = profile(over as Partial<Profile>)
      if ('email_confirmed_at' in over && over.email_confirmed_at === undefined) delete row.email_confirmed_at
      await runLifecycleSweep(deps, [row])
      expect(outbox, JSON.stringify(over)).toHaveLength(0)
    }
    // Switched back on in settings after the unsubscribe: allowed again.
    const { deps, outbox } = harness({ positions })
    await runLifecycleSweep(deps, [profile({ email_opt_out_at: new Date(NOW - 10 * DAY).toISOString(), email_opt_in_at: new Date(NOW - 5 * DAY).toISOString() })])
    expect(outbox).toHaveLength(1)
  })

  it('keeps the trial notices off by switch; on, sends them to every account with the local end date', async () => {
    const trial = profile({ created_at: new Date(NOW - 27.5 * DAY).toISOString(), email_opt_in: false })
    const off = harness()
    await runLifecycleSweep(off.deps, [trial])
    expect(off.outbox).toHaveLength(0)
    const on = harness({ trialNotices: true, readingTime: async () => [{ book_id: 'frankenstein', read_seconds: 6 * 3600, listen_seconds: 3 * 3600 }, { book_id: 'odyssey', read_seconds: 1800, listen_seconds: 0 }] })
    await runLifecycleSweep(on.deps, [trial])
    expect(on.outbox).toHaveLength(1)
    expect(on.outbox[0].subject).toBe('Your free Premium ends on 16 October')
    expect(on.outbox[0].html).toContain('This month you read for 7 hours and listened for 3, across <em>Frankenstein</em> and <em>The Odyssey</em>.')
    expect(on.outbox[0].headers).toBeUndefined()
    expect(on.outbox[0].text).toContain("You're getting this because you have a Tinct account.")
  })

  it('sends no trial notice to an account with Premium for life (profiles.premium_grant)', async () => {
    const trial = profile({ created_at: new Date(NOW - 27.5 * DAY).toISOString(), email_opt_in: false })
    const control = harness({ trialNotices: true })
    await runLifecycleSweep(control.deps, [trial])
    expect(control.outbox.map(email => email.subject)).toEqual(['Your free Premium ends on 16 October'])
    const granted = harness({ trialNotices: true })
    const result = await runLifecycleSweep(granted.deps, [{ ...trial, premium_grant: 'launch-2026-11', premium_granted_at: new Date(NOW - 2 * DAY).toISOString() }])
    expect(granted.outbox).toHaveLength(0)
    expect(granted.log).toHaveLength(0)
    expect(result.sent).toEqual([])
  })

  it('tells the 5 January group once, from 2 January, with the real date, and never anyone who has bought Premium', async () => {
    const at = Date.parse('2027-01-02T10:00:00Z') // 11:00 in Copenhagen; the first moment of the notice
    const since: string[] = []
    const january = (over: Partial<Profile> = {}) => profile({ created_at: '2026-09-01T10:00:00Z', email_opt_in: false, ...over })
    const run = async (reader: Profile) => {
      const h = harness({ trialNotices: true, now: () => at, readingTime: async (_user, day) => { since.push(day); return [] } })
      await runLifecycleSweep(h.deps, [reader])
      await runLifecycleSweep(h.deps, [reader])
      return h.outbox
    }
    const mail = await run(january())
    expect(mail).toHaveLength(1)
    expect(mail[0].subject).toBe('Your free Premium ends on 5 January')
    // Two choices (Anders, 30 Dec 2026): Stay on Free (a signed personal link) and Keep Premium.
    expect(mail[0].text).toContain('Would you like to stay on Free or keep Premium? If you don\'t choose, you\'ll simply move to Free, and nothing is charged.')
    expect(mail[0].text).toContain('billing would start on 5 January.')
    expect(mail[0].text).toContain('If you like Premium but can\'t afford it right now, email me and we\'ll find a solution.')
    expect(mail[0].html).toContain('https://tinct.app/sign-in?mode=account')
    const stay = /https:\/\/tinct\.app\/stay-free\?t=([A-Za-z0-9_.-]+)/.exec(mail[0].text)
    expect(stay).not.toBeNull()
    expect((await verifyLink(SECRET, stay![1], 's', at))?.u).toBe(UID)
    expect(mail[0].html).toContain(`href="${stay![0]}"`)
    expect(mail[0].html.indexOf('>Stay on Free<')).toBeLessThan(mail[0].html.indexOf('>Keep Premium<'))
    expect(mail[0].replyTo).toBe('reply@example.com')
    // "This month" is the last 30 days, not everything since sign-up.
    expect(new Set(since)).toEqual(new Set(['2026-12-03']))
    // The October first-month grant left 'canceled' with a past end: still free Premium until 5 January.
    expect(await run(january({ subscription_status: 'canceled', subscription_period_end: '2026-11-25T12:00:00Z' }))).toHaveLength(1)
    for (const bought of [
      { subscription_status: 'active', subscription_period_end: '2027-01-04T00:00:00Z' }, // billing scheduled
      { subscription_status: 'trialing' }, { subscription_status: 'past_due' }, { subscription_status: 'unpaid' },
      { subscription_status: 'canceled', subscription_period_end: '2027-01-20T00:00:00Z' },
      { premium_grant: 'launch-2026-11', premium_granted_at: '2026-11-26T10:00:00Z' },
    ]) expect(await run(january(bought)), JSON.stringify(bought)).toHaveLength(0)
  })

  it('with the test gate off, test accounts get no trial notice (the announcement\'s rule); real readers do', async () => {
    const at = Date.parse('2027-01-02T10:00:00Z')
    const reader = (id: string, over: Partial<Profile>) => profile({ id: `22222222-2222-4222-8222-${id.padStart(12, '0')}`, created_at: '2026-09-01T10:00:00Z', email_opt_in: false, ...over })
    const tests = [
      reader('1', { email: 'someone@inbox.dk', is_test: true }), // profiles.is_test
      reader('2', { email: 'qa-trial-x1@test.tinct.app' }), // a reserved test domain
      reader('3', { email: 'Tinct3@Fastmail.com' }), // a numbered test alias
    ]
    const real = reader('4', { email: 'reader@inbox.dk', is_test: false })
    // The owner, as the single site admin, whatever their address (they get the owner test instead).
    const owner = reader('5', { email: 'admin@inbox.dk' })
    const off = harness({ trialNotices: true, now: () => at, testGate: false, isRecipientAllowed: () => true, ownerId: owner.id })
    const result = await runLifecycleSweep(off.deps, [...tests, owner, real])
    expect(off.outbox.map(email => email.to)).toEqual(['reader@inbox.dk'])
    expect(off.log.map(row => row.dedupe_key)).toEqual(['trial-ending:-'])
    expect(result.skipped['test-account']).toBe(4)
    expect(trialNoticeExcluded(owner, false, owner.id)).toBe(true)
    expect(trialNoticeExcluded(owner, false, null)).toBe(false)
    // While the gate is on, a test alias still gets the notice (that is how it is tested).
    const on = harness({ trialNotices: true, now: () => at, testGate: true })
    await runLifecycleSweep(on.deps, [tests[2]])
    expect(on.outbox.map(email => email.to)).toEqual(['Tinct3@Fastmail.com'])
    for (const test of tests) expect(trialNoticeExcluded(test, false)).toBe(true)
    for (const test of tests) expect(trialNoticeExcluded(test, true)).toBe(false)
    expect(trialNoticeExcluded(real, false)).toBe(false)
  })

  it('the test gate blocks every address that is not a test alias', async () => {
    const { deps, outbox, log } = harness({ positions: { [UID]: positionWith({ frankenstein: NOW - 4 * DAY }) }, trialNotices: true })
    const result = await runLifecycleSweep(deps, [profile({ email: 'reader@example.com' }), profile({ email: 'tinct7@fastmail.com.evil.com' })])
    expect(result.skipped['test-gate']).toBe(2)
    expect(outbox).toHaveLength(0)
    expect(log).toHaveLength(0)
    expect(isLifecycleTestRecipient('tinct12@fastmail.com')).toBe(true)
    expect(isLifecycleTestRecipient('TINCT3@Fastmail.com ')).toBe(true)
    expect(isLifecycleTestRecipient('tinct@fastmail.com')).toBe(false)
  })

  it('sends nothing when the send log table is missing', async () => {
    const { deps, outbox } = harness({ positions: { [UID]: positionWith({ frankenstein: NOW - 4 * DAY }) }, log: async () => null })
    expect((await runLifecycleSweep(deps, [profile()])).skipped['no-log-table']).toBe(1)
    expect(outbox).toHaveLength(0)
  })

  it('a Bible reader gets keep-reading for The Bible, with the book link that resumes their latest Bible place', async () => {
    const asked: string[] = []
    const { deps, outbox, log } = harness({
      positions: { [UID]: biblePosition('genesis') },
      preparedRecap: async (_user, bookId) => { asked.push(bookId); return { summary: 'The Lord is my shepherd.', chapterNumber: 1, paragraphIndex: 2 } },
    })
    const result = await runLifecycleSweep(deps, [profile()])
    expect(result.sent).toEqual([{ userId: UID, template: 'keep-reading', bookId: 'bible' }])
    expect(asked).toEqual(['bible'])
    const email = outbox[0]
    expect(email.subject).toBe('The Bible')
    // Book-only link: the reader resumes the account's latest Bible place, so an old email never sends them back.
    expect(email.text).toContain('Keep reading: https://tinct.app/reader?book=bible\n')
    expect(email.html).toContain('href="https://tinct.app/reader?book=bible"')
    expect(email.html).not.toContain('chapter=')
    expect(email.html).toContain('https://tinct.app/email-art/bible.jpg')
    expect(log[0]).toMatchObject({ template: 'keep-reading', book_id: 'bible', dedupe_key: `keep-reading:bible:${NOW - 5 * DAY}:1` })
  })

  it('without a settled Bible pin the Bible link goes to the newest biblical pin', async () => {
    const state = biblePosition(null, { frankenstein: NOW - 30 * DAY })
    state.lastSettledBookId = 'frankenstein'
    const { deps, outbox } = harness({ positions: { [UID]: state }, recap: { summary: 'David sings.', chapterNumber: 501, paragraphIndex: 1 } })
    await runLifecycleSweep(deps, [profile()])
    expect(outbox.map(email => email.subject)).toEqual(['The Bible'])
    expect(outbox[0].text).toContain('Keep reading: https://tinct.app/reader?book=bible\n')
  })

  it('a reader of the Bible and another book: keep-reading goes to whichever was read last', async () => {
    const recap = { summary: 'So far.', chapterNumber: 1, paragraphIndex: 0 }
    const bibleLast = harness({ positions: { [UID]: biblePosition('psalms', { frankenstein: NOW - 9 * DAY }) }, recap })
    expect((await runLifecycleSweep(bibleLast.deps, [profile()])).sent).toEqual([{ userId: UID, template: 'keep-reading', bookId: 'bible' }])
    expect(bibleLast.outbox[0].text).toContain('https://tinct.app/reader?book=bible')

    const otherLast = harness({ positions: { [UID]: biblePosition('psalms', { frankenstein: NOW - 4 * DAY }) }, recap })
    expect((await runLifecycleSweep(otherLast.deps, [profile()])).sent).toEqual([{ userId: UID, template: 'keep-reading', bookId: 'frankenstein' }])
    // Other books keep their book-only link, which resumes the reader's latest place.
    expect(otherLast.outbox[0].text).toContain('Keep reading: https://tinct.app/reader?book=frankenstein\n')
  })

  it('never takes an added (pd-) or own (userbook-) book\'s pin for a Bible pin', async () => {
    const state = positionWith({})
    state.books['pd-gut-the-time-machine'] = place('pd-gut-the-time-machine', NOW - 4 * DAY)
    state.books['userbook-0123456789abcdef01234567'] = place('userbook-0123456789abcdef01234567', NOW - 4 * DAY)
    state.lastSettledBookId = 'pd-gut-the-time-machine'
    const { deps, outbox } = harness({ positions: { [UID]: state } })
    expect((await runLifecycleSweep(deps, [profile()])).skipped['none-due']).toBe(1)
    expect(outbox).toHaveLength(0)
  })

  it('frees the reservation when Brevo refuses, so the email is tried again', async () => {
    const { deps, log } = harness({ positions: { [UID]: positionWith({ frankenstein: NOW - 4 * DAY }) }, send: async () => false })
    await runLifecycleSweep(deps, [profile()])
    expect(log).toHaveLength(0)
  })
})

describe('welcome', () => {
  const fresh = (over: Partial<Profile> = {}) => profile({ created_at: new Date(NOW - 30 * 60 * 1000).toISOString(), email_confirmed_at: null, email_opt_in: false, ...over })

  it('email sign-up: welcome with a signed one-click confirm link and the last book\'s art, once', async () => {
    const { deps, outbox } = harness({ positions: { [UID]: positionWith({ frankenstein: NOW - 20 * 60 * 1000 }) } })
    await runWelcomeSweep(deps, [fresh()])
    await runWelcomeSweep(deps, [fresh()])
    expect(outbox).toHaveLength(1)
    const email = outbox[0]
    expect(email.subject).toBe('Welcome to Tinct')
    expect(email.html).toContain('Welcome, Ada</h1>')
    expect(email.html).toContain('Your place in <em>Frankenstein</em> is saved')
    expect(email.html).toContain('https://tinct.app/email-art/frankenstein.jpg')
    const confirm = email.text.match(/Confirm my email: (\S+)/)?.[1]
    expect(await verifyLink(SECRET, new URL(confirm!).searchParams.get('t'), 'c', NOW)).toMatchObject({ u: UID })
    expect(email.headers).toBeUndefined()
  })

  it('the last book can be the Bible, with its link to the Bible place', async () => {
    const state = positionWith({ frankenstein: NOW - 40 * 60 * 1000 })
    state.books.psalms = biblePin('psalms', 'Psalms', 23, 501, 3, NOW - 20 * 60 * 1000)
    state.lastSettledBookId = 'psalms'
    const { deps, outbox, log } = harness({ positions: { [UID]: state }, provider: 'google' })
    const row = fresh()
    delete row.email_confirmed_at
    await runWelcomeSweep(deps, [row])
    expect(outbox).toHaveLength(1)
    expect(outbox[0].html).toContain('Your place in <em>The Bible</em> is saved')
    expect(outbox[0].text).toContain('Continue The Bible: https://tinct.app/reader?book=bible\n')
    expect(outbox[0].html).toContain('https://tinct.app/email-art/bible.jpg')
    expect(log[0]).toMatchObject({ template: 'welcome-google', book_id: 'bible' })
  })

  it('confirmed or Google sign-up: welcome-google; without a book: the library hero and no book lines', async () => {
    const { deps, outbox } = harness({ provider: 'google' })
    const row = fresh()
    delete row.email_confirmed_at
    await runWelcomeSweep(deps, [row])
    expect(outbox).toHaveLength(1)
    expect(outbox[0].html).not.toContain('Confirm my email')
    expect(outbox[0].html).toContain('https://tinct.app/email-art/library.jpg')
    expect(outbox[0].html).not.toContain('Your place in')
    expect(outbox[0].html).not.toMatch(/\{\{/)
  })

  it('an email sign-up waits while ship 2\'s confirmed column is missing; too new or too old is skipped', async () => {
    const { deps, outbox } = harness()
    const row = fresh()
    delete row.email_confirmed_at
    expect((await runWelcomeSweep(deps, [row])).skipped['awaiting-confirmed-column']).toBe(1)
    await runWelcomeSweep(deps, [fresh({ created_at: new Date(NOW - 60 * 1000).toISOString() }), fresh({ created_at: new Date(NOW - 3 * DAY).toISOString() })])
    expect(outbox).toHaveLength(0)
  })

  it('is exempt from quiet hours (it answers the sign-up) but not from the test gate', async () => {
    const { deps, outbox } = harness({ now: () => Date.parse('2026-10-14T21:30:00Z'), provider: 'google' })
    const at = Date.parse('2026-10-14T21:00:00Z')
    await runWelcomeSweep(deps, [fresh({ created_at: new Date(at).toISOString(), email_confirmed_at: new Date(at).toISOString() }), fresh({ id: '33333333-3333-4333-8333-333333333333', email: 'someone@gmail.com', created_at: new Date(at).toISOString() })])
    expect(outbox.map(email => email.to)).toEqual(['tinct7@fastmail.com'])
  })
})

describe('announcement', () => {
  it('goes once per campaign to test aliases only, logged, with features dropped on request', async () => {
    const { deps, outbox, log } = harness()
    const people = [profile(), profile({ id: '44444444-4444-4444-8444-444444444444', email: 'reader@example.com' })]
    const first = await runAnnouncement(deps, people, 'add-any-book-2026-10', ['librarian'])
    const second = await runAnnouncement(deps, people, 'add-any-book-2026-10', ['librarian'])
    expect(first.sent).toHaveLength(1)
    expect(second.sent).toHaveLength(0)
    expect(second.skipped['already-sent']).toBe(1)
    expect(outbox).toHaveLength(1)
    expect(outbox[0].subject).toBe('Add any book to Tinct, plus a privacy update')
    expect(outbox[0].html).not.toContain('A librarian')
    expect(outbox[0].text).toContain('Open the library: https://tinct.app/library')
    expect(outbox[0].html).toContain('https://tinct.app/email-art/library.jpg')
    expect(log).toEqual([expect.objectContaining({ template: 'announce', dedupe_key: 'announce:add-any-book-2026-10', meta: { campaign: 'add-any-book-2026-10', omitted: ['librarian'] } })])
  })

  it('a campaign carries its month and is sent only from a month before it to 12 months after, so its log rows (kept 24 months) always prove a send', async () => {
    expect(announceCampaignOpen('add-any-book-2026-10', NOW)).toBe(true)
    expect(announceCampaignOpen('add-any-book-2026-11', NOW)).toBe(true) // a month early
    expect(announceCampaignOpen('add-any-book-2026-12', NOW)).toBe(false)
    expect(announceCampaignOpen('add-any-book-2025-11', NOW)).toBe(true)
    expect(announceCampaignOpen('add-any-book-2025-10', NOW)).toBe(false) // 12 months on
    expect(announceCampaignOpen('add-any-book', NOW)).toBe(false)
    expect(announceCampaignOpen('add-any-book-2026-13', NOW)).toBe(false)
    const { deps, outbox, log } = harness()
    const closed = await runAnnouncement(deps, [profile()], 'add-any-book-2024-09', [])
    expect(closed.sent).toEqual([])
    expect(closed.skipped['campaign-closed']).toBe(1)
    expect(outbox).toEqual([])
    expect(log).toEqual([])
  })
})

describe('new-design announcement (new-design-2026-12)', () => {
  const NOW_DEC = Date.parse('2026-12-30T14:00:00Z')
  const id = (n: number) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`
  const reader = (n: number, over: Partial<Profile> = {}) => profile({ id: id(n), email: `reader${n}@inbox.dk`, email_opt_in: false, email_opt_in_at: undefined, email_confirmed_at: undefined, ...over })

  it('goes to every account, without test accounts, the unsubscribed and duplicate addresses', () => {
    const optOut = new Date(NOW_DEC - 5 * DAY).toISOString()
    const people = [
      reader(1), // never ticked the box: still an account holder, gets it
      reader(2, { email_opt_in: true, email_opt_in_at: new Date(NOW_DEC - 9 * DAY).toISOString() }),
      reader(3, { email_opt_out_at: optOut }), // unsubscribed
      reader(4, { email_opt_in: true, email_opt_in_at: new Date(NOW_DEC - 9 * DAY).toISOString(), email_opt_out_at: optOut }), // opted in, then out
      reader(5, { email_opt_in: true, email_opt_in_at: new Date(NOW_DEC - 1 * DAY).toISOString(), email_opt_out_at: optOut }), // out, then in again
      reader(6, { email: 'qa-flow-abc123@test.tinct.app' }),
      reader(7, { is_test: true }),
      reader(8, { email: 'someone@example.com' }),
      reader(9, { email: ' Reader1@Inbox.DK ' }), // the same address as reader 1
      reader(10, { email: null }),
      reader(11, { email: 'not an address' }),
      reader(12, { email: 'tinct4@fastmail.com' }), // a test alias
      reader(13, { email: 'shared@inbox.dk' }),
      reader(14, { email: 'Shared@Inbox.dk', email_opt_out_at: optOut }), // the same address unsubscribed on another account
    ]
    const { recipients, excluded } = announcementRecipients(people)
    expect(recipients.map(p => p.id)).toEqual([id(1), id(2), id(5)])
    expect(excluded).toEqual({ 'unsubscribed': 4, 'test-account': 4, 'duplicate-email': 1, 'no-email': 1, 'invalid-email': 1 })
    expect(profileUnsubscribed(reader(3, { email_opt_out_at: optOut }))).toBe(true)
    expect(profileUnsubscribed(reader(1))).toBe(false)
  })

  it('is from Anders with Reply-To, a personal working unsubscribe link and the one-click headers; once per reader', async () => {
    const { deps, outbox, log } = harness({ now: () => NOW_DEC, isRecipientAllowed: () => true })
    const people = [reader(1), reader(3, { email_opt_out_at: new Date(NOW_DEC - DAY).toISOString() })]
    const first = await runAnnouncement(deps, people, 'new-design-2026-12', [])
    const again = await runAnnouncement(deps, people, 'new-design-2026-12', [])
    expect(first.sent).toHaveLength(1)
    expect(first.skipped.unsubscribed).toBe(1)
    expect(again.sent).toHaveLength(0)
    expect(again.skipped['already-sent']).toBe(1)
    expect(outbox).toHaveLength(1)
    const email = outbox[0]
    expect(email.to).toBe('reader1@inbox.dk')
    expect(email.subject).toBe('Tinct has a brand new design')
    expect(email.senderName).toBe('Anders Hvelplund')
    expect(email.replyTo).toBe('reply@example.com')
    const link = /https:\/\/tinct\.app\/unsubscribe\?t=([A-Za-z0-9_.-]+)/.exec(email.text)
    expect(link).not.toBeNull()
    expect(await verifyLink(SECRET, link![1], 'u')).toEqual({ p: 'u', u: id(1) })
    expect(email.html).toContain(`href="${link![0]}"`)
    expect(email.headers).toEqual({
      'List-Unsubscribe': `<${link![0]}>, <mailto:contact@tinct.app?subject=unsubscribe>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    })
    expect(log).toEqual([expect.objectContaining({ user_id: id(1), template: 'new-design-2026-12', dedupe_key: 'announce:new-design-2026-12' })])
  })

  it('sends nothing without the link secret (no email without a working unsubscribe link)', async () => {
    const { deps, outbox, log } = harness({ now: () => NOW_DEC, isRecipientAllowed: () => true, linkSecret: null })
    const result = await runAnnouncement(deps, [reader(1)], 'new-design-2026-12', [])
    expect(result.skipped['no-link-secret']).toBe(1)
    expect(outbox).toEqual([])
    expect(log).toEqual([])
  })

  it('reaches a reader only when the allowlist names the template; test addresses always', async () => {
    for (const [list, expected] of [['', []], ['trial-ending', []], ['trial-ending, new-design-2026-12', ['reader1@inbox.dk']]] as const) {
      const env = { LIFECYCLE_ALLOWED_TEMPLATES: list }
      const { deps, outbox } = harness({ now: () => NOW_DEC, isRecipientAllowed: () => true, templateAllowed: (template, email) => lifecycleTemplateAllowed(env, template, email) })
      const result = await runAnnouncement(deps, [reader(1), profile({ id: id(2) })], 'new-design-2026-12', [])
      expect(outbox.map(email => email.to)).toEqual(expected)
      // The test alias is a test account: never in the real send.
      expect(result.skipped['test-account']).toBe(1)
      if (expected.length === 0) expect(result.skipped['template-off']).toBe(1)
    }
  })

  it('a run sends at most `limit`; the next run continues and never repeats', async () => {
    const { deps, outbox } = harness({ now: () => NOW_DEC, isRecipientAllowed: () => true })
    const people = [1, 2, 3, 4, 5].map(n => reader(n))
    expect((await runAnnouncement(deps, people, 'new-design-2026-12', [], { limit: 2 })).sent).toHaveLength(2)
    expect((await runAnnouncement(deps, people, 'new-design-2026-12', [], { limit: 2 })).sent).toHaveLength(2)
    expect((await runAnnouncement(deps, people, 'new-design-2026-12', [], { limit: 2 })).sent).toHaveLength(1)
    expect(outbox.map(email => email.to)).toEqual([1, 2, 3, 4, 5].map(n => `reader${n}@inbox.dk`))
  })

  it('the old announce service notice (a privacy update) keeps its rule: it is not held back by unsubscribing', async () => {
    const { deps, outbox } = harness()
    await runAnnouncement(deps, [profile({ email_opt_in: false, email_opt_out_at: new Date(NOW - DAY).toISOString() })], 'add-any-book-2026-10', [])
    expect(outbox).toHaveLength(1)
    expect(outbox[0].headers).toBeUndefined()
  })

  it('the owner test goes to the given owner even if they are a test address or unsubscribed', async () => {
    const { deps, outbox } = harness({ now: () => NOW_DEC })
    const result = await runAnnouncement(deps, [profile({ email_opt_out_at: new Date(NOW_DEC - DAY).toISOString(), email_opt_in: false })], 'new-design-2026-12', [], { ownerTest: true })
    expect(result.sent).toHaveLength(1)
    expect(outbox[0].to).toBe('tinct7@fastmail.com')
  })

  it('reads who already has it once (sentKey) instead of every reader\'s log, and stops after 3 failed sends in a row', async () => {
    const logRead = vi.fn(async () => [])
    let attempts = 0
    const { deps, outbox } = harness({
      now: () => NOW_DEC,
      isRecipientAllowed: () => true,
      sentKey: async key => key === 'announce:new-design-2026-12' ? new Set([id(1)]) : new Set(),
      log: logRead,
      send: async () => { attempts++; return false },
    })
    const result = await runAnnouncement(deps, [1, 2, 3, 4, 5, 6].map(n => reader(n)), 'new-design-2026-12', [], { limit: 60 })
    expect(logRead).not.toHaveBeenCalled()
    expect(result.skipped['already-sent']).toBe(1)
    expect(attempts).toBe(3)
    expect(result.skipped['send-failed']).toBe(3)
    expect(result.skipped['stopped-after-failures']).toBe(2)
    expect(outbox).toEqual([])
    const unreadable = harness({ now: () => NOW_DEC, isRecipientAllowed: () => true, sentKey: async () => null })
    expect((await runAnnouncement(unreadable.deps, [reader(1)], 'new-design-2026-12', [])).skipped['no-log-table']).toBe(1)
    expect(unreadable.outbox).toEqual([])
  })

  it('the template allowlist also holds back the sweeps\' emails (welcome) for a real reader', async () => {
    const env = { LIFECYCLE_ALLOWED_TEMPLATES: 'new-design-2026-12,trial-ending' }
    const { deps, outbox } = harness({
      now: () => NOW_DEC,
      isRecipientAllowed: () => true,
      templateAllowed: (template, email) => lifecycleTemplateAllowed(env, template, email),
      authUser: async () => ({ provider: 'google', firstName: 'Ada' }),
    })
    const fresh = reader(1, { created_at: new Date(NOW_DEC - 3600 * 1000).toISOString() })
    const result = await runWelcomeSweep(deps, [fresh])
    expect(outbox).toEqual([])
    expect(result.skipped['template-off']).toBe(1)
  })
})

afterEach(() => { vi.unstubAllGlobals() })
