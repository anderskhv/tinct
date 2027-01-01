import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

// tinct.app/terms: the Terms of Service Anders approved (docs/terms-draft-2026-10-05.md),
// published as public/terms.html in the privacy page's design.
const html = readFileSync('public/terms.html', 'utf8')
const privacy = readFileSync('public/privacy.html', 'utf8')
const draft = readFileSync('../docs/terms-draft-2026-10-05.md', 'utf8')

const decode = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
const text = (s: string) => decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
const approved = draft.split('\n---\n')[1]
  .split('\n')
  .filter(line => line.trim() && !line.startsWith('**Terms of Service**') && !line.startsWith('Last updated'))
  .map(line => line.replace(/^#{2,3} /, '').replace(/\*\*/g, '').trim())
const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
const published = [...main.matchAll(/<(h2|h3|p)\b[^>]*>([\s\S]*?)<\/\1>/g)]
  .filter(match => !/class="(eyebrow|updated)"/.test(match[0]))
  .map(match => text(match[2]))

describe('/terms', () => {
  it('publishes the approved text exactly, every heading and paragraph in order', () => {
    expect(approved.length).toBeGreaterThan(30)
    expect(published).toEqual(approved)
  })

  it('carries none of the draft-only notes', () => {
    // "draft" as a word: §6 says modern editions are "drafted with AI" (1 Dec 2026).
    expect(main).not.toMatch(/\bdraft\b|for Anders|Not live|\[date|mockup|Changes from the mockup/i)
    expect(main).toContain('Modern editions are drafted with AI and checked by a separate AI review, and narration is made with AI, so both may contain errors.')
    expect(html).toContain('Last updated: 7 December 2026')
  })

  it('numbers the sections 1-10 and anchors each one, so "Terms §4" can link to #section-4', () => {
    const ids = [...main.matchAll(/<section id="(section-\d+)">\s*<h2>(\d+)\./g)].map(match => [match[1], match[2]])
    expect(ids).toEqual(Array.from({ length: 10 }, (_, i) => [`section-${i + 1}`, String(i + 1)]))
    expect(main).toMatch(/<section id="section-4">\s*<h2>4\. Your content and your responsibility for it<\/h2>/)
    // Reporting and removal: a subsection of §4, anchored under it and linked from it.
    const section4 = main.slice(main.indexOf('<section id="section-4">'), main.indexOf('<section id="section-5">'))
    expect(section4).toContain('<h3 id="section-4-reporting">Reporting and removal</h3>')
    expect(section4).toContain('href="#section-4-reporting"')
  })

  it('uses the privacy page design: same stylesheet, fonts, header and footer', () => {
    const block = (page: string, start: string, end: string) => page.slice(page.indexOf(start), page.indexOf(end, page.indexOf(start)) + end.length)
    // The paper sheet of site.css since 26 Dec 2026; neither page carries styles of its own.
    for (const page of [html, privacy]) {
      expect(page).toMatch(/<link rel="stylesheet" href="\/lab\/site\/site\.css\?v=/)
      expect(page).not.toContain('<style>')
      // The contents list, beside the text and (on a phone) folded, names every section by its own heading.
      const sections = [...page.matchAll(/<section id="([^"]+)">\s*<h2>(.*?)<\/h2>/g)].map(match => match[1])
      for (const list of [block(page, '<nav class="site-toc', '</nav>'), block(page, '<details class="site-toc', '</details>')])
        expect([...list.matchAll(/href="#([^"]+)"/g)].map(match => match[1])).toEqual(sections)
    }
    expect(block(html, '<header', '</header>')).toBe(block(privacy, '<header', '</header>'))
    for (const tag of privacy.match(/<link rel="(?:preload|stylesheet|icon)"[^>]*>/g)!) expect(html).toContain(tag)
    expect(html).toContain('<meta name="theme-color" content="#0b0e0b">')
    const footer = block(html, '<footer', '</footer>')
    for (const href of ['/read/', '/about', '/privacy', 'mailto:contact@tinct.app']) expect(footer).toContain(`href="${href}"`)
  })

  it('is self-canonical and indexable, with one h1 and no script (CSP script-src self)', () => {
    expect(html).toContain('<link rel="canonical" href="https://tinct.app/terms">')
    expect(html).toContain('<meta name="robots" content="index, follow">')
    expect(html).toMatch(/<title>Terms of Service — Tinct<\/title>/)
    expect((html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? '').length).toBeGreaterThanOrEqual(80)
    expect(html.match(/<h1\b/g)).toHaveLength(1)
    expect(html).not.toMatch(/<script\b|\son[a-z]+=/i)
  })

  // Published on its own since 2026-10-08, whatever the AI allowance switch says.
  it('is in the sitemap, built and committed', () => {
    const { buildSitemaps } = require('../scripts/generate-sitemap.cjs') as { buildSitemaps(books: unknown[], state: object, next: object): Record<string, string> }
    expect(buildSitemaps([], {}, {})['sitemap-core.xml']).toContain('<loc>https://tinct.app/terms</loc>')
    expect(readFileSync('public/sitemap-core.xml', 'utf8')).toContain('<loc>https://tinct.app/terms</loc>')
  })
})

// Talk and Catch me up on a reader's own book (2026-10-08, after legal review).
describe('own books and the AI features', () => {
  const privacyText = text(privacy)
  it('privacy: pasted drafts become owned EPUBs only on Add, with the existing export listing and deletion path', () => {
    expect(privacyText).toContain('If you choose Paste text, the text you type or paste (including supported HTML or Markdown), and any title or author you enter are converted into an EPUB in your browser; the text box shows the result before you add it, and you can edit its display title and author later.')
    expect(privacyText).toContain('Only when you choose Add (or Continue, once you are signed in) is that EPUB saved to your account with Cloudflare (R2); the editable draft is not saved separately or sent to an AI provider for rewriting.')
    expect(privacyText).toContain('Apart from that one PDF, if you paste text or choose a file on the Your own books page before signing in, it is kept only in your browser (IndexedDB) for up to 30 minutes so it can be added once you sign in; nothing is sent until then, and it is removed from the browser once it is added.')
    // One PDF without an account (Anders, 25 Dec 2026): what stays in the browser, what signing in moves, what a question sends.
    expect(privacyText).toContain('You can add one PDF without an account: the file, your place, and your highlights, notes and saved answers in it then stay only in that browser until you remove the PDF from the Your own books page, clear the browser’s data or sign in on that browser. When you sign in, the PDF, your place and those notes are added to your account. If you ask about a passage, your question, the passage, the text of the page around it and the document’s title and author are sent to Tinct’s server and Anthropic to answer it, as in any book.')
    expect(privacyText).toContain('The resulting book follows the same private access, account export listing (its title, author, file type, size and date, not the file bytes) and deletion rules as an EPUB you chose as a file.')
    const accounts = readFileSync('src/worker/routes/adminAccounts.ts', 'utf8')
    expect(accounts).toContain('listUserBooks(env.USER_BOOKS!, account.userId)')
    expect(accounts).toContain('await purgeUserBooks(env.USER_BOOKS, userId)')
  })
  it('privacy: library search stays in this tab until dismissed, signed out or closed', () => {
    expect(privacyText).toContain('When you open a book from library search, Tinct temporarily keeps your search text and place in the results in this tab so you can return to them. Tinct clears this search when you dismiss it, sign out or close the tab.')
  })
  it('privacy: names what of an own book each AI feature sends, where the recap is kept, and no training', () => {
    expect(privacyText).not.toContain('Only the passages you ask about are sent to the AI companion, as with any question.')
    expect(privacyText).toContain('Your place in a PDF or EPUB you added (the chapter and paragraph in its source text, or the page of a PDF when you read its original pages, and how far through you are, never its title or text) is kept privately in your account too, so it opens where you left off on your other devices; it is deleted with the book.')
    expect(privacyText).toContain('When you use the AI features on a book you added, the relevant text is sent to the provider that powers the feature, as with any book: the passages you ask about, the text around a selection you ask to explain, the chapter being read aloud, the passage you are on while a Talk conversation is open, and, for Catch me up, the chapters you have read so far, one chapter per request (for the whole book\'s Summary, every chapter, several at a time). The recap, the Summary\'s notes on each chapter and the narration are kept privately in your account, only for you, and deleted when you remove the book. Nothing from your own books is used to train AI models.')
    // The rest of the own-books paragraph stays.
    expect(privacyText).toContain('If you choose Listen, the text being read is sent to xAI to make the audio')
    // Continue lists a book after three page turns (10 Dec 2026): an own book joining Currently reading is synced as a shelf choice.
    expect(privacyText).toContain('Your shelf choices for uploaded books (Read later, removal from Currently reading, and joining Currently reading once you have turned a few pages) are synced privately through Supabase using an opaque book identifier, the choice and its time, without the title or text.')
    expect(privacy).toContain('Last updated: 1 January 2027')
    // The PDF layout labeller (1 Jan 2027): page text in blocks with their place, once, to Anthropic; labels kept with the book, no text.
    expect(privacyText).toContain('the text on its pages (up to 600 pages), in blocks with where each block sits on the page and its type size, is sent to Anthropic once, so it can label the page layout')
    expect(privacyText).toContain('the file itself and images of its pages are not sent. The labels, without the text, are kept privately in your account with the book, so the same file is not sent again, and are deleted with the book; Tinct does not store the text that was sent.')
    // Explain a figure (9 Nov 2026): a box dragged on an own PDF's page goes to Anthropic as a picture, like a passage's.
    expect(privacyText).toContain('a picture of the passage, figure or page area you select for an action in the margin of a PDF you added (including a box you drag with Explain a figure), are sent to Anthropic')
    // Crops of an own PDF's formulas, figures and tables for its Tinct text (16 Oct 2026): made and kept on the device.
    expect(privacyText).toContain('When a PDF you added reads as Tinct text, pictures of its formulas, figures and tables are cut from its pages on your device and kept with it in your browser; they are not stored in your account or sent anywhere unless you ask about one.')
    // Uploaded profile photos (SOCIAL_PHOTO_UPLOADS on, 10 Oct 2026): stored, stripped, reviewed, replaced.
    expect(privacy).toContain('If you upload a picture or a background, we store it with Cloudflare, with its location and camera details removed.')
    // No review before others see them since 19 Oct 2026 (changed on request: it said a person looked at each first).
    expect(privacy).not.toContain('A person at Tinct looks at each uploaded photo before other readers can see it')
    expect(privacy).toContain('Uploaded photos are not reviewed before other readers see them: they show at once wherever your picture or background is shown, and Tinct can remove a photo that breaks our Terms.')
  })

  // Shared AI cards (9 Dec 2026): library summaries are kept in R2 for every reader; nothing about who asked; never personal ones.
  it('privacy: shared summaries of library books are stored for every reader, from the text alone, never with own instructions', () => {
    expect(privacyText).toContain('The summaries, recaps and chapter notes Tinct writes for the books in its library are made from the book’s text alone and are stored with Cloudflare so that every reader can be shown the same one; they hold nothing about who asked for them. A card written with your own AI instructions is never shared this way.')
    expect(privacyText).toContain('and for the summaries of library books that every reader shares, on a global network.')
  })

  // Live words while dictating (Anders, 11 Dec 2026: "live word - I approve the changes privacy note").
  it('privacy: signed-in dictation shows live words through the browser\'s own speech recognition', () => {
    expect(privacyText).toContain('While you dictate, the words also appear in the field as you speak, using your browser’s built-in speech recognition, which may process the audio on your device or send it to the browser maker (for example Apple in Safari or Google in Chrome) under their terms; Tinct does not receive or store that audio.')
    expect(privacyText).toContain('Dictation in the chat sends your recording to xAI to be turned into text, under Zero Data Retention; Tinct does not keep the audio.')
  })

  // AI settings (approved line, Anders, 10 Nov 2026): own instructions and reading angles go with the account and the AI requests.
  it('privacy: own AI instructions and reading angles are stored with the account and sent as context', () => {
    expect(privacyText).toContain('If you write your own instructions for Tinct’s AI or set a reading angle for a book, we store them with your account so they apply on every device, and send them with your AI requests as context. You can change or delete them at any time in AI settings.')
  })

  // Findable profiles and follow requests (Anders, 19 Oct 2026; an in-app notice instead of an email).
  it('privacy: Friends profiles are findable by name and picture; reading only to accepted friends; Only me unfindable', () => {
    expect(privacy).toContain('Last updated: 1 January 2027')
    expect(privacyText).toContain('A Friends or Everyone profile can be found by other signed-in readers in Find readers, by your name or link; the results show only your name and picture.')
    expect(privacyText).toContain('With Friends, what you read, your reading time and your place on the leaderboard are shown only to accepted friends: readers you follow who follow you back.')
    expect(privacyText).toContain('When someone follows you, it is a request: until you follow them back, they see only your name and picture.')
    expect(privacyText).toContain('Only me keeps you unfindable: nobody can find your profile or see your reading, and a reader you follow sees only your name and link.')
    // Follow requests already shown are remembered in the browser (src/social/followRequests.ts, 20 Oct 2026).
    expect(privacyText).toContain('and which follow requests this browser has already shown you.')
  })

  // Option B (Anders, 24 Nov 2026): new accounts Only me, social only for profiles set up before 24 Nov 2026. Since
  // 26 Dec 2026 (Anders) a new account is asked its name, picture and languages, private and skippable.
  it('privacy: new accounts start Only me, their name and picture private; social only for profiles set up before 24 November 2026', () => {
    expect(privacyText).toContain('A new account’s profile is set to Only me and is not on the leaderboard. When you sign up, or later on your profile, you can add your name, a picture and the languages you read; you can skip all of it.')
    expect(privacyText).toContain('Only you see your name and picture, unless you set up a profile before 24 November 2026.')
    expect(privacyText).toContain('Profile pages, followers, Find readers and the leaderboard are available only to readers who set up a profile before 24 November 2026.')
    expect(privacyText).toContain('Without one, nobody can find, follow or see your profile, and you do not see anyone else’s.')
    expect(privacyText).not.toMatch(/preselected|Pressing Continue with Public|Skip saves none/)
  })

  // The library header keeps a small copy of the reader's own picture on the device (src/cards/avatarCache.ts, 19 Oct 2026).
  it('privacy: names the small copy of the reader\'s own picture kept in the browser', () => {
    expect(privacyText).toContain('offline and cache data (including a small copy of your own profile picture, so the library can show it at once)')
    expect(privacyText).toContain('Signing out removes your reading data and the device identifier from the browser.')
  })

  // Own-book marks use private R2 records where the feature is available.
  it('privacy: says PDF and EPUB highlights and notes are privately kept with the book where available, and deleted with it', () => {
    expect(privacyText).toContain('Where the feature is available, the highlights and notes you make in a PDF or EPUB you added (the passage, its place in the source text or on a PDF page, its colour and your note) are kept in your browser and, if you are signed in and the book is in your account, privately with it in your account with Cloudflare (R2), so they can show on your other devices; they are deleted with the book.')
  })

  // Own-book margin answers use the same private account storage where available.
  it('privacy: says PDF and EPUB margin answers are privately kept with the book where available, and deleted with it', () => {
    expect(privacyText).toContain('Where the feature is available, the answers kept in the margin of a PDF or EPUB you added (the passage and its place in the source text or on a PDF page, your questions and the companion\'s answers, and a quiz\'s questions and how you answered) are kept the same way, in your browser and, if you are signed in and the book is in your account, privately with it in your account with Cloudflare (R2); they are deleted with the book.')
  })

  // A signed-out guest's Talk trial runs through Tinct's relay (Anders, 16 Oct 2026).
  it("privacy: says a guest's Talk passes through Tinct's server unstored, one a day of two minutes", () => {
    expect(privacyText).not.toContain('Your voice is streamed directly from your device to xAI')
    expect(privacyText).toContain("Your voice is streamed from your device to xAI (see below) to produce the spoken reply; if you are not signed in, it passes through Tinct's server on the way, which neither stores nor reads it, and the conversation is limited to one a day of two minutes. Tinct does not store the audio.")
  })

  // Own-book covers stored with the account copy (2026-10-09).
  it('privacy: says a small image of an own book\'s cover is kept privately with its account copy and deleted with it', () => {
    expect(privacyText).toContain('You can remove it from your books at any time, and it is deleted when your account is deleted. A small image of the book\'s cover is kept privately with that copy, so your other devices show it, and is deleted with the book.')
  })

  // Recognising the text of a scanned PDF (Premium; approved by Anders on 9 Oct 2026). True while
  // the switch is off too: the feature exists in code and is only used when a reader asks.
  it('privacy: recognising a scanned PDF’s text: what goes to xAI, where the text is kept, when it is deleted', () => {
    expect(privacyText).toContain('If you choose Listen, the text being read is sent to xAI to make the audio, which is stored privately in your account and deleted with the book. If you have Premium or the trial and open a scanned PDF you added (one whose pages are images, even if the scan carries text of its own), Tinct recognises its text by itself: images of its pages are sent to xAI to recognise the text; the text is stored privately in your account and deleted with the book, and the page images are deleted once their text is recognised.')
    expect(privacyText).toContain('When you read a PDF you added as Tinct text while you are signed in, the paragraphs that look like scanning errors (a symbol or digit inside a word, for example) are sent to Anthropic once, so it can fix those characters; the rest of the book is not sent, nothing else is rewritten, and Tinct does not store what was sent.')
    expect(privacyText).toContain('xAI also produces the narration voices, writes Modern English editions of public-domain books from book text only, and recognises the text of scanned PDFs Premium and trial readers add, from images of their pages.')
    expect(privacyText).not.toContain('xAI also produces the narration voices and writes Modern English editions of public-domain books, from book text only.')
    expect(privacyText).toContain('file storage (R2) for audio, for the PDF and EPUB files signed-in readers add and the text recognised from scanned ones and for a copy of your Google photo if you choose it')
    expect(privacyText).toContain('the PDF and EPUB files you added and any audio, recaps and recognised text made from them')
  })

  // Before you start on an own PDF (margin reader primer, 14 Oct 2026): what is sent, where the overview is kept, when it goes.
  it('privacy: Before you start sends the unit\'s text, keeps the overview with the book, and deletes it with the book and the account', () => {
    expect(privacyText).toContain('For Before you start on a PDF you added, the text of the chapter or section you are reading (or of the whole file if it has no contents list) is sent the same way: if you are signed in, automatically as soon as you open the PDF, so the overview is ready when you tap it, and otherwise when you open Before you start. The overview is kept with the book so it is not made again: in your browser and, if the book is in your account, privately in your account, only for you, until you redo it or remove the book.')
    expect(privacyText).toContain('the PDF and EPUB files you added and any audio, recaps and recognised text made from them, the Before you start overviews made of them, analytics and usage records')
  })

  it('terms §4: own books are processed on the reader’s instruction; the compensation follows Danish law (v3.1)', () => {
    const section4 = published.slice(published.indexOf('4. Your content and your responsibility for it'), published.indexOf('Reporting and removal'))
    expect(section4).toContain('If you add your own books, the AI features process their text on your instruction and only for you. Keep a lawful copy of any book you add.')
    expect(section4).not.toContain('You agree to compensate Tinct for losses caused by your breach of this section, as far as the law allows.')
    expect(section4).toContain('If someone makes a claim against Tinct because of your content or your breach of these terms, you compensate us for the loss and reasonable costs you are responsible for under the general rules of Danish law.')
    expect(published.join(' ')).not.toContain('arise from your content or from your breach of these terms')
  })
})

// In-app account deletion (Anders, 2026-10-09: "Ideally right away in the app").
describe('privacy: account deletion', () => {
  const privacyText = text(privacy)
  it('says the account is deleted at once in Settings → Account, what goes, and that email still works', () => {
    expect(privacyText).toContain('You can delete your account and all associated data yourself in Settings → Account → Delete account. Deletion happens immediately')
    expect(privacyText).toContain('an active subscription is cancelled at once')
    expect(privacyText).toContain('You can also ask for deletion by writing to contact@tinct.app; it is completed within 30 days of the request.')
    expect(privacyText).not.toContain('You may request deletion of your account and all associated data by writing to')
    expect(privacyText).toContain('Deletion: delete your account and all associated data in Settings → Account, or ask us to.')
  })
})

describe('privacy: retention', () => {
  const privacyText = text(privacy)
  // The change history is kept for one month since 22 Oct 2026 (Disk IO; routes/retention.ts AUDIT_RETENTION_MONTHS).
  it('says the email send record is deleted after 24 months like analytics, and the reader-data change history after one month', () => {
    expect(privacyText).toContain('Account and reading data are kept for as long as your account exists. Analytics events, usage records and the record of the emails we have sent you (with your answer to a notice, such as choosing to stay on Free) are kept for 24 months, and the history of changes to your reading data for one month; then they are deleted automatically.')
    expect(privacyText).not.toContain('Analytics events and usage records are kept for 24 months')
    expect(privacyText).not.toContain('the history of changes to your reading data are kept for 24 months')
  })
})

// Onboarding v3 (2 Nov 2026): sign-in codes, the consent in Settings, the edition words, Brevo delivering Supabase's emails.
describe('privacy: onboarding v3', () => {
  const text = readFileSync('public/privacy.html', 'utf8').replace(/<[^>]+>/g, '')
  it('names sign-in codes, where reading emails are agreed, and the two edition choices', () => {
    expect(text).toContain('You sign in with Google or with a 6-digit code we email you; entering the code also confirms that the address is yours.')
    // Changed 2 Dec 2026 (Anders): the unticked box at sign-up is back, beside the Settings switch.
    expect(text).toContain('you can choose, off by default, to receive emails about your reading: where you left off and suggestions of what to read next from Tinct\'s library, at most a few times a month. You can switch them on when you sign up, with a box that starts unticked, or later in Settings, and off at any time.')
    expect(text).not.toContain('you can choose in Settings, off by default, to receive emails about your reading')
    expect(text).toContain('whether new books open in a Modern translation (AI-generated, in today’s language) or the Original')
    expect(text).toContain('Supabase also sends sign-in codes and password-reset emails, delivered through Brevo.')
    expect(text).not.toContain('human originals and translations')
  })
})

// News emails to account holders (Anders, 30 Dec 2026: new-design-2026-12 goes to every account, minus the unsubscribed).
describe('privacy: news about Tinct', () => {
  const text = readFileSync('public/privacy.html', 'utf8').replace(/<[^>]+>/g, '')
  it('says account holders may get news, each with an unsubscribe link, never after unsubscribing, through Brevo', () => {
    expect(text).toContain('To tell you about Tinct: now and then, Anders may email account holders news about Tinct, such as a new design. Every such email has a personal unsubscribe link; unsubscribing, or switching emails off in Settings, stops this news and the reading emails at once. We never send it to anyone who has unsubscribed.')
    expect(text).toContain('occasional news about Tinct to account holders on our legitimate interest')
    expect(text).toContain('issue-report notices and replies, occasional news about Tinct, and the emails you agreed to.')
    expect(text).toContain('We send reading emails only to readers who agreed and confirmed their address.')
    expect(text).not.toContain('We email only readers who agreed')
  })
})

// Chat's web search moves to Anthropic (Anders, 1 Jan 2027: "switch to claude, update privacy policy"), behind a switch.
describe("privacy: Chat's web search", () => {
  const text = readFileSync('public/privacy.html', 'utf8').replace(/<[^>]+>/g, '')
  it('says Anthropic runs it, from the question, signed in only, and narrows OpenAI to what is left', () => {
    expect(text).toContain("When the companion in Chat searches the web for something outside the book, such as what a named person has said about a passage, Anthropic runs the search: the search words are drawn from your question and may name the book, passage or person it is about, and links to the pages used appear under the answer. Only signed-in readers' questions are searched.")
    expect(text).toContain('some source checks run a web search through OpenAI: those in Talk, Fact-check (the passage being checked and its book\'s title) and Ask on a PDF in the margin reader (search words drawn from your question).')
    expect(text).not.toContain('when you ask the companion to check sources, your recent questions are sent to OpenAI')
  })
})
