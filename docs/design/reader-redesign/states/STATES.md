# State map — every designed frame tied to the live code

What this file is: one block per frame, F001 to F351, saying what the frame shows, where that state lives in the production reader, the exact copy, what to change, and the fixture that makes the state page show it.
When to read it: before building a frame, and whenever you need the production file and line behind something a frame shows.
The same content, for scripts, is [`states.json`](states.json). The tour of the live reader is [`PRODUCTION-MAP.md`](PRODUCTION-MAP.md). Behaviour production does not have is in [`NEW-BEHAVIOUR.md`](NEW-BEHAVIOUR.md).

## What wins

1. [`../DESIGN-RULES.md`](../DESIGN-RULES.md), then [`../spec/INTERACTION.md`](../spec/INTERACTION.md) and [`../spec/MOTION.md`](../spec/MOTION.md), then the files in [`../tokens/`](../tokens/) for colours, sizes and positions, then this file, then the frame's picture ([`../README.md`](../README.md) § 4).
2. A frame listed in [`../ERRATA.md`](../ERRATA.md) carries the line **Erratum** in its block. Build the ruling, not the picture.
3. All code references are repo-relative paths on `origin/main` at `19b8f1e`. Lines move: if a line no longer matches, search for the quoted name.

## How to read an entry

| Part | In `states.json` | Meaning |
|---|---|---|
| First line | `png`, `device`, `layout`, `theme`, `edition`, `production.status`, `slice`, `compare` | The picture, the device and layout, the theme, the edition shown, the status word (below), the slice that builds it, and how the compare script judges it. |
| Shows | `what_it_shows` | What is on the picture, read from the full-size picture. |
| Code | `production.components` | The production files and lines that draw this state today. |
| Condition in code | `production.condition` | The state or expression in production that makes it appear. |
| Reach it | `production.reach` | How to get there in the running app. "Needs a fixture" means it cannot be reached by hand reliably. |
| Change | `changes` | Exactly what to change from production. |
| Copy | `copy` | Every UI string in the frame, as shown on screen. `production` = the string exists in production (source given). `new` = add it as a new row of `READER_COPY` in `app/src/i18n/readerCopy.ts` ([`../build/TESTS.md`](../build/TESTS.md) § 5). |
| Wording rulings | `copy_rulings` | Where the picture and production disagree on words, which one wins. |
| Data | `data_needs` | Data the frame needs that the app does not have. Details in [`../build/DATA.md`](../build/DATA.md). |
| Fixture | `fixture` | The state page fixture, in the schema of [`../build/STATE-PAGE.md`](../build/STATE-PAGE.md) § 3. The bullets under it (`fixture_notes`) explain it and say what the canned files must hold. |
| — | `component_state` | (JSON only.) The same state in production's own names (hook and state variable names). A reading aid; the harness does not read it. |
| — | `content` | (JSON only.) Sample text in the frame that is not UI copy: book titles, questions, answers, notes. Put it in the canned files. |

"As F0nn" in a block means the list is the same as in that frame's block; only the additions are printed.

## Status words

| Word | Meaning | Frames |
|---|---|---|
| `restyle` | Production has this state with this behaviour. Change the look; change wording only where the Copy table says so. | 79 |
| `changed` | Production has the state, but its structure, placement or behaviour changes. The Change list says how. | 234 |
| `new` | Production has no such state. Build it. Each is explained in [`NEW-BEHAVIOUR.md`](NEW-BEHAVIOUR.md). | 38 |

## Slices

| Slice | Frames |
|---|---|
| S0 foundations | 0 (S0 builds the switch, the tokens and the state page; it has no frame of its own) |
| S1 core reading | 32 |
| S2 panels | 48 |
| S3 selecting, highlights, notes, cards, share | 30 |
| S4 AI | 87 |
| S5 audio | 49 |
| S6 title page, opening, returning, continue-from, The End | 41 |
| S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases | 64 |

`states.json` wins over the section table in [`../SLICES.md`](../SLICES.md) (that file says so).

## Copy rules that hold in every frame

| Subject | Rule |
|---|---|
| Case | A Copy table gives the string as the screen shows it. Where a production string is shown in another case (small caps, capitals), the row says "production spells it …": keep production's string and let CSS set the case. Text checks compare without regard to case (designer default). |
| Production wording | Where production has a string for the state, production's words are used (rule 12.1). A new string is used only where the row says `new`. |
| Edition names | One format: style, " · ", year: "original · 1851", "butler · 1900". Modern English is "modern english · ai". Bible translations use a short name in the header ("Berean Standard", "WEB Catholic") and the registry label in lists ("Berean Standard Bible"). |
| Header | "Moby-Dick · Chapter 1 — Loomings ∨ · original · 1851 ∨" on desktop (rule 9.1). The phone pill is "1 · Loomings ∨": the name is cut with "…", the number never. |
| Chapter head line | "⁂ primer · summary" under every chapter head. Never "primer for chapter 2". |
| Chapter end line | "summary · next chapter →". On the spread "next chapter →" is left out when the next chapter starts on the facing page (rule 8.4). |
| Foot | Desktop: "14% of chapter" (production `foot.chapterPercent`). Phone: "page 3 of 20 · 14% of chapter". Plays and letters use their unit word: "of scene", "of letter". |
| Notes list | "Notes & highlights". The words "Notebook" and "Highlights & notes" leave the UI. |
| Note card | "your note". After removal: "note removed · undo". |
| Narration label | "ai narration · {chapter title}", from production's "AI narration". |
| Guest lines | A quiet italic line with a small-caps link: "keep your place on every device · create a free account". No filled button, no "not now" (rule 12.2). |
| Premium | No frame shows a lock or the word "Premium" on a feature (rule 12.4). |

## Fixtures

1. Every `fixture` follows [`../build/STATE-PAGE.md`](../build/STATE-PAGE.md) § 3. `slice` and `compare` sit beside it.
2. `place.page` is the index of the screen within the chapter: 0 is the screen with the chapter head. On the spread one screen is two pages.
3. `from` and `to` in `marks` and in `select` steps are character offsets in the paragraph's text. The Moby-Dick offsets were taken from the original-en text of chapter 1. Add a unit test that the words at each offset are still the anchor words (table below).
4. Steps use only the test ids of STATE-PAGE.md § 6. Every fixture passes `node docs/design/reader-redesign/build/check/validate-fixtures.mjs`; run it after changing one.
5. A bullet under a fixture (`fixture_notes`) explains the fixture, or names something the canned files must hold. Where a bullet says "steps to write when the frame is built", write those steps with the ids it names, in the same PR as the frame.
6. `component_state` in `states.json` gives the same state in production's names where production has the state, and in plain new names (`frontMatter`, `firstOpening`, `opening`) where it does not. It is for whoever writes the harness.
7. A fixture with no `place` whose first step waits for `nr-title-page` is a first opening of the book: the state page opens the book with the first-opening mark in the hand-off, so the reader starts on the title page ([`NEW-BEHAVIOUR.md`](NEW-BEHAVIOUR.md) N-48, N-49). Every other fixture opens at its `place`, as a book already begun.

### Anchors in Moby-Dick, original-en, chapter 1

| Words | Paragraph | From | To |
|---|---|---|---|
| "Call me Ishmael." | 0 | 0 | 16 |
| "having little or no money in my purse" | 0 | 62 | 99 |
| "There now is your insular city of the Manhattoes" | 1 | 0 | 48 |
| "Circumambulate the city of a dreamy Sabbath afternoon." | 2 | 0 | 54 |
| "Corlears Hook to Coenties Slip" | 2 | 63 | 93 |
| "fixed in ocean reveries" | 2 | 249 | 272 |
| "But these are all landsmen; … clinched to desks." | 2 | 475 | 599 |
| "lath and plaster" | 2 | 527 | 543 |
| "Nothing will content them but the extremest limit of the land" | 3 | 105 | 166 |
| "magnetic virtue of the needles" | 3 | 504 | 534 |
| "There is magic in it." | 4 | 192 | 213 |
| "meditation and water are wedded for ever" | 4 | 585 | 625 |
| "Narcissus" | 5 | 1674 | 1683 |
| "grand hooded phantom" | 14 | 286 | 306 |

Chapter 1 has 15 paragraphs (0 to 14). Moby-Dick has 136 chapters; 136 is the Epilogue.

### Canned files the fixtures name

| File (under `app/scripts/reader-states/canned/`) | Content |
|---|---|
| `marks/moby-ch1-standard.json` | Six marks in chapter 1, in reading order: explain card on "Corlears Hook to Coenties Slip"; note "He makes running away to sea sound like a cure." on "fixed in ocean reveries"; explain card on "lath and plaster"; soft-ochre highlight on "Nothing will content them but the extremest limit of the land"; explain card on "magnetic virtue of the needles"; ask card "What magic does he mean?" on "There is magic in it.". The offsets are in `states.json` → `canned_marks`. |
| `marks/moby-7-entries.json` | Seven entries over chapters 1 to 4 (F134–F136): the six above plus one highlight in chapter 4. |
| `marks/moby-301-entries.json` | 301 entries over 10 chapters (F137, F138); chapter 3 holds at least 24. |
| `marks/moby-original-only-5.json` | Three highlights and two notes, all with `edition: "original-en"` (F139, F140). |
| `marks/moby-whole-book.json` | 41 highlights, 12 of them with notes, across the book (F301–F303). |
| `marks/own-symposium.json` | One highlight and one note in the uploaded PDF (F332, F333). |
| `chat/moby-ch1-N-turns.json` | N turns of chat about chapter 1, N = 1 to 6. The questions and answers are the `content` strings of the frames that use them. |
| `chat/moby-earlier-9-turns.json` | Nine turns, so that "4 earlier messages" shows (F178, F197). |
| `ai/define-reveries.json` | The define answer of F091–F093. |
| `own/field-notes-2026.json`, `own/survey-1911.json`, `own/symposium.json`, `own/moby-dick-pdf.json` | The four uploaded PDFs of section 22. The state of each is in the fixture note. |

### Keys the fixtures use beyond place, marks and steps

Every key below is defined in STATE-PAGE.md § 3. This table says which frames use it.

| Key | For | Frames |
|---|---|---|
| `progressMode` | Foot shows the chapter figure or the book figure | F028–F031 |
| `offlineBooks` | Books saved for offline reading | F145, F161, F162, F165 |
| `otherBooks` | Other books in progress, for "Reading now" | F144, F145 |
| `followRequests` | A follow request is due | F159, F160 |
| `ai.kind: "quiz"` with `quiz` | Quiz for uploaded PDFs | F335–F337 |
| `ai.mode: "interrupted"` | An answer that stops mid-stream | F254 |
| `audio.error`, `audio.unavailable` | Narration failures | F262–F267 |
| `talk.muted`, `talk.minimised` | Talk muted; Talk as the small bar | F201, F202, F207, F208 |
| `modernWait` | Modern English being written, or just ready | F298–F300 |
| `routes` for paths outside `/api/` | Edition files failing; the account write failing | F255, F272–F274 |
| `cloth` | A frame drawn with a cloth colour that is not the table's | The 14 frames listed in [`../build/DATA.md`](../build/DATA.md) § 2 |

## Sections

| Section | Frames | restyle | changed | new |
|---|---|---|---|---|
| [Opening a book](#open) | F001–F004 (4) | 0 | 2 | 2 |
| [Title & introduction](#title) | F005–F016 (12) | 0 | 1 | 11 |
| [Reading](#reading) | F017–F036 (20) | 3 | 16 | 1 |
| [Returning](#returning) | F037–F054 (18) | 2 | 14 | 2 |
| [Chapter start & end](#chapter) | F055–F062 (8) | 0 | 8 | 0 |
| [Selecting & marking](#marking) | F063–F101 (39) | 12 | 26 | 1 |
| [Ask about a passage](#ask) | F102–F110 (9) | 3 | 6 | 0 |
| [Top-bar panels](#panels) | F111–F177 (67) | 16 | 49 | 2 |
| [Chat, Talk & catch me up](#asking) | F178–F212 (35) | 10 | 24 | 1 |
| [Audio](#audio) | F213–F251 (39) | 7 | 26 | 6 |
| [When things go wrong](#wrong) | F252–F274 (23) | 5 | 17 | 1 |
| [Limits & accounts](#limits) | F275–F286 (12) | 0 | 12 | 0 |
| [The Bible](#bible) | F287–F294 (8) | 2 | 5 | 1 |
| [Changing edition](#edition) | F295–F300 (6) | 3 | 3 | 0 |
| [The end](#end) | F301–F303 (3) | 0 | 0 | 3 |
| [Accessibility](#access) | F304–F310 (7) | 5 | 2 | 0 |
| [Empty states](#empty) | F311–F315 (5) | 1 | 4 | 0 |
| [Themes](#themes) | F316–F322 (7) | 7 | 0 | 0 |
| [Compare](#compare) | F323–F326 (4) | 1 | 3 | 0 |
| [Free mode & your own books](#free) | F327–F337 (11) | 2 | 9 | 0 |
| [Edge cases](#edges) | F338–F345 (8) | 0 | 7 | 1 |
| [Each book its own](#own) | F346–F351 (6) | 0 | 0 | 6 |

<a id="open"></a>
## Opening a book (`open`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F001](#f001) | open-1000 | library-to-book opening motion | changed | S6 |
| [F002](#f002) | tp-d | two-page spread, full screen (no top bar) | new | S6 |
| [F003](#f003) | mob-cover | library-to-book opening motion | changed | S6 |
| [F004](#f004) | tp-p0 | phone, full screen (no top bar) | new | S6 |

<a id="f001"></a>
### F001 — open-1000

[picture](../frames/01-open/F001-open-1000.png) · desktop 1440x900 (motion still, captured 1240x742 at 2x) · library-to-book opening motion · theme Book (dark room) · edition not shown · **changed** · S6 title page, opening, returning, continue-from, The End · compare: manual

Caption on the board: "The book comes forward"

**Shows.** The Moby-Dick cover has lifted out of the library and is turning open on a plain dark room; the first paper page shows behind it at the right. No top bar, no library chrome.

**Code.**

- app/public/lab/library_2/app.js:406 openBook() -> openingBook() (cover opens into the Introduction overlay)
- app/public/lab/library_2/motion.js (library motion helpers)
- app/public/lab/library_2/app.js:214 openFeatured() (a book already being read skips the overlay and goes to readerDestination())
- ../spec/MOTION.md M-01 and M-02 (the opening motion with its timings); ../spec/motion-demo.html plays it

**Condition in code.** Library: click on a cover calls openBook(book, canvas); production then shows the library Introduction overlay (renderIntro, app.js:450). There is no title page in the reader.

**Reach it.** Open /library signed out, click the Moby Dick cover. First opening of a book only (no saved place for that book on the device or account).

**Change.**

1. Replace the library Introduction overlay as the landing of the opening motion: the cover comes forward, turns open, and the reader lands on the in-reader title page (F002).
2. Run the motion full screen on the plain dark room: no header, no play button, no t.
3. Use the timing and easing of ../spec/MOTION.md M-01 (this still is its t = 1000 ms frame).
4. With prefers-reduced-motion or the e-ink display profile, skip the motion and cross-fade to the title page (see F305).

**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Data.**

- First-opening test: no saved place for the book (labPositionStore has no entry and the account has none). Returning readers skip this sequence (see F037-F041).
- Cloth colour per book (see F350, F351).

**Fixture.** `{"id": "F001", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "library", "theme": "book", "viewport": {"width": 1240, "height": 742, "scale": 2}, "state": {"firstVisit": true, "motion": {"id": "M-01", "progress": 0.5}}}`

- Opening motion still. `progress` is a placeholder: the board picture shows several stills side by side. Compare by eye against ../spec/MOTION.md M-01.
- Address: /library -> /reader?book=moby-dick.
- Starts on the library page; the motion runs from the cover to the open book.

<a id="f002"></a>
### F002 — tp-d

[picture](../frames/01-open/F002-tp-d.png) · desktop 1440x900 · two-page spread, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "It opens on the title page, full screen"

**Shows.** End of the opening motion: the open book fills the screen with no top bar. Left page is the cover painting in a paper frame; right page is the title page (author, title, subtitle, edition pills with Modern English chosen, difficulty two dots of five, sample sentence, the author block, INTRODUCTION head and the first lines of the introduction, folio iii).

**Code.**

- app/public/lab/library_2/app.js:450 renderIntro(), :421 renderOpening(), :441 renderSlipEdition(), :419 primerRow() (production counterpart: the library Introduction overlay)
- app/public/lab/library_2/intro-data/<book>.json (author name, years, occupation, biography, preface)
- app/public/lab/library_2/primer-data/<book>.en.json (opening, structure[], people[])
- app/src/lab/LabContentsV2.tsx:425 Introduction row (onOpenIntroduction leaves the reader for /library?book=...&view=book-detail; LabApp.tsx:6491-6504)
- app/src/lab/editionDifficulty.ts:126 editionDifficulty() (Easy / Medium / Hard words)

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.**

1. Build the title page as real pages inside the reader, shown full screen: no header, no play button, no t, no chapter pill.
2. One page: author in spaced capitals, title, italic subtitle, edition pills, difficulty dots, sample sentence in the chosen edition, hairline, the author block (portrait 56 x 70 px, 48 x 60 px on the phone, with name and dates beside it, under a small "the author" label), then the "INTRODUCTION" head and the introduction text running on.
3. Edition pills: "original · 1851" and "modern english · ai". The chosen pill is filled ink; choosing sets prefs.primaryEdition. New anonymous readers start on Modern English (as production).
4. Quiet "←" in the top-left page corner goes back to the library. No "begin reading" button and no "add to shelf": the next page turn starts the book.
5. Never show the Danish edition here.
6. Desktop: left page carries the cover art inside a 1 px paper frame; right page carries the title page.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "modern english · ai" | new | Replaces production "Modern English" plus the tag "AI-generated" (readerCopy.ts:88). Design wins (../DESIGN-RULES.md 15.6). |
| "difficulty ●●○○○" | new | Replaces production's words Easy / Medium / Hard (editionDifficulty.ts:126; sheet.difficulty "Reading difficulty"). |

**Data.**

- Display title with hyphen ("Moby-Dick"); the registry title is "Moby Dick" (app/src/data/bookRegistry.ts:1561). Add a display title per book.
- Subtitle ("or, The Whale") is not in the registry or intro data. Add a subtitle field per book.
- Difficulty as 1-5 dots per edition. Production has only Easy / Medium / Hard for some editions (editionDifficulty.ts:8-124) and "Easy" for every modern-en. Map Easy=2, Medium=3, Hard=4 dots (designer default) and add ratings for editions that have none.
- The sample sentence: first sentence of chapter 1 in the chosen edition, cut at about 110 characters with an ellipsis.
- Author portrait: app/public/lab/library_2/author-images.json.
- Page numbers in roman numerals for front matter (i, ii, iii ...).

**Fixture.** `{"id": "F002", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

<a id="f003"></a>
### F003 — mob-cover

[picture](../frames/01-open/F003-mob-cover.png) · phone 390x844 (motion still) · library-to-book opening motion · theme Book · edition not shown · **changed** · S6 title page, opening, returning, continue-from, The End · compare: manual

Caption on the board: "The cover fills the screen"

**Shows.** Phone still of the opening motion: the Moby-Dick cover (painting above, pale title band with "Moby Dick" and "HERMAN MELVILLE") fills the whole screen with rounded device corners; no chrome.

**Code.** As [F001](#f001).

**Condition in code.** Library: click on a cover calls openBook(book, canvas); production then shows the library Introduction overlay (renderIntro, app.js:450). There is no title page in the reader.

**Reach it.** Open /library signed out, click the Moby Dick cover. First opening of a book only (no saved place for that book on the device or account).

**Change.**

1. Phone: the tapped cover grows to fill the screen, then the title page (F004) replaces it. No top bar during the sequence.
2. Reduced motion / e-ink: cross-fade straight to the title page.

**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Data.** As [F001](#f001).

**Fixture.** `{"id": "F003", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "library", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"firstVisit": true, "motion": {"id": "M-02", "progress": 0.5}}}`

- The picture is 753×1555 px (a phone screen captured inside the motion board); compare by eye.
- Opening motion still. `progress` is a placeholder: the board picture shows several stills side by side. Compare by eye against ../spec/MOTION.md M-02.
- Address: /library -> /reader?book=moby-dick.
- Starts on the library page; the motion runs from the cover to the open book.

<a id="f004"></a>
### F004 — tp-p0

[picture](../frames/01-open/F004-tp-p0.png) · phone 390x844 · phone, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Then the title page, full screen"

**Shows.** Phone landing of the opening motion: identical to F009 (title page, full screen, no top bar, Modern English chosen).

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.** Points 1–5 under Change in [F002](#f002).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F004", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

<a id="title"></a>
## Title & introduction (`title`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F005](#f005) | tp-d | two-page spread, full screen (no top bar) | new | S6 |
| [F006](#f006) | tp-d-hover | two-page spread, full screen (no top bar) | new | S6 |
| [F007](#f007) | tp-d1 | two-page spread, full screen (no top bar) | new | S6 |
| [F008](#f008) | tp-d-ch1 | two-page spread, full screen (no top bar) | new | S6 |
| [F009](#f009) | tp-p0 | phone, full screen (no top bar) | new | S6 |
| [F010](#f010) | tp-p1 | phone, full screen (no top bar) | new | S6 |
| [F011](#f011) | tp-p2 | phone, full screen (no top bar) | new | S6 |
| [F012](#f012) | tp-p3 | phone, full screen (no top bar) | new | S6 |
| [F013](#f013) | tp-book-d | two-page spread, full screen (no top bar) | changed | S6 |
| [F014](#f014) | tp-d-account | two-page spread, full screen (no top bar) | new | S6 |
| [F015](#f015) | tp-p-account | phone, full screen (no top bar) | new | S6 |
| [F016](#f016) | tp-p-offline | phone, full screen (no top bar) | new | S6 |

<a id="f005"></a>
### F005 — tp-d

[picture](../frames/01-open/F002-tp-d.png) · desktop 1440x900 · two-page spread, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Modern English chosen"

**Shows.** Same title spread as F002 at rest: Modern English pill filled, difficulty shows two dots of five, sample sentence is the Modern English first sentence.

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.** Points 1–5 under Change in [F002](#f002).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "modern english · ai" | new | Replaces production "Modern English" plus the tag "AI-generated" (readerCopy.ts:88). Design wins (../DESIGN-RULES.md 15.6). |
| "difficulty ●●○○○" | new | Replaces production's words Easy / Medium / Hard (editionDifficulty.ts:126; sheet.difficulty "Reading difficulty"). |

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F005", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

<a id="f006"></a>
### F006 — tp-d-hover

[picture](../frames/02-title/F006-tp-d-hover.png) · desktop 1440x900 · two-page spread, full screen (no top bar) · theme Book · edition modern-en chosen, pointer over original · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Pointing at a version shows its difficulty"

**Shows.** Pointer rests on the "original · 1851" pill: its outline darkens and the difficulty line shows four dots of five (the rating of the edition under the pointer). The Modern English pill stays filled.

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.** Points 1–5 under Change in [F002](#f002), then:

6. Hover (and keyboard focus) on an edition pill shows that edition's difficulty dots; leaving restores the chosen edition's dots. Touch devices show the chosen edition's dots only.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●●●○" | new | Replaces production's words Easy / Medium / Hard (editionDifficulty.ts:126; sheet.difficulty "Reading difficulty"). |

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F006", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}, {"do": "hover", "target": "[data-testid=\"nr-edition-pill\"]", "index": 0}]}}`

<a id="f007"></a>
### F007 — tp-d1

[picture](../frames/02-title/F007-tp-d1.png) · desktop 1440x900 · two-page spread, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "The author, then the introduction"

**Shows.** The spread after the title page: running head "introduction" on both pages, the end of the opening paragraph, then "STRUCTURE" with four run-in entries (Chapters 1-27, 28-47, 48-99, 100 - epilogue) and "PEOPLE & IDEAS" with Ishmael and Queequeg; folios iv and v.

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.**

1. Introduction follows production's structure only: opening text, Structure, People & ideas. No acclaim, no "why it still matters", no cast page, no reading-angle page.
2. Section heads in spaced capitals; each entry is a run-in: small-caps label, " · ", italic gloss, then the text.
3. Running head "introduction" in small caps at the top of each page; roman folios at the foot.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "STRUCTURE" | new |  |
| "People & ideas" | production | app/public/lab/library_2/app.js:430 (library introduction) |

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F007", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

- Then turn forward to the introduction (spread 1): the book opens at the title page on a first visit.

<a id="f008"></a>
### F008 — tp-d-ch1

[picture](../frames/02-title/F008-tp-d-ch1.png) · desktop 1440x900 · two-page spread, full screen (no top bar) · theme Book · edition original-en · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "The introduction ends; chapter 1 starts on the right"

**Shows.** The last introduction spread: the left page is blank except for the running head "introduction" and folio x; the right page is chapter 1 opening (book title in spaced capitals over a tapered rule, "CHAPTER 1.", "Loomings.", "⁂ primer · summary", engraved initial C, text, folio 1). Still no top bar.

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.**

1. Chapter 1 always opens on a right-hand page. When the introduction ends on a right page, insert a blank left page.
2. The top bar returns on the first page turn inside chapter 1 (designer default).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F008", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

- Then turn forward to the introduction (its last spread): the book opens at the title page on a first visit.

<a id="f009"></a>
### F009 — tp-p0

[picture](../frames/01-open/F004-tp-p0.png) · phone 390x844 · phone, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Title page"

**Shows.** Phone title page, full screen, no top bar: quiet ← top-left, author, title, subtitle, two edition pills (Modern English filled), difficulty two dots, sample sentence, hairline, author block with portrait at the left, "INTRODUCTION" and the first seven lines of the introduction, folio i.

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.** Points 1–5 under Change in [F002](#f002).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F009", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

<a id="f010"></a>
### F010 — tp-p1

[picture](../frames/02-title/F010-tp-p1.png) · phone 390x844 · phone, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Structure"

**Shows.** Phone introduction page ii: end of the opening paragraph, "STRUCTURE" head and three run-in entries (Chapters 1-27, 28-47, 48-99). Quiet ← stays top-left. No top bar.

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.**

1. Introduction pages on the phone are ordinary paged pages (swipe or tap to turn) with roman folios; ← stays in the corner on every front-matter page.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "STRUCTURE" | new |  |

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F010", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

- Then turn forward to the introduction (page 1): the book opens at the title page on a first visit.

<a id="f011"></a>
### F011 — tp-p2

[picture](../frames/02-title/F011-tp-p2.png) · phone 390x844 · phone, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "People and ideas"

**Shows.** Phone introduction page iii: the "Chapter 100 - epilogue" entry, then "PEOPLE & IDEAS" and the Ishmael entry.

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.**

1. Same page rules as F010.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "People & ideas" | production | app/public/lab/library_2/app.js:430 (library introduction) |

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F011", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

- Then turn forward to the introduction (page 2): the book opens at the title page on a first visit.

<a id="f012"></a>
### F012 — tp-p3

[picture](../frames/02-title/F012-tp-p3.png) · phone 390x844 · phone, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "People and ideas, continued"

**Shows.** Phone introduction page iv: Queequeg and "Ahab and Starbuck" entries; the lower half of the page is empty; folio iv. The next turn starts chapter 1.

**Code.** As [F002](#f002).

**Condition in code.** Does not exist in the reader. Production shows this content only in the library overlay before "Begin reading →".

**Reach it.** Needs a fixture with no saved place for the book (a first opening). After the build: open a book for the first time from the library, or choose "Title page & introduction" in contents.

**Change.**

1. The last introduction page may end short. The next page turn opens chapter 1 page 1 with the top bar (F024).

**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Data.** As [F002](#f002).

**Fixture.** `{"id": "F012", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

- Then turn forward to the introduction (page 3): the book opens at the title page on a first visit.

<a id="f013"></a>
### F013 — tp-book-d

[picture](../frames/02-title/F013-tp-book-d.png) · desktop 1440x900 · two-page spread, full screen (no top bar) · theme Book · edition modern-en chosen · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Primer and summary for the whole book"

**Shows.** Title spread with one extra line under the sample sentence: "⁂ the whole book · primer · summary" in teal small caps. Everything else as F005.

**Code.** As [F002](#f002), plus:

- app/src/lab/LabApp.tsx:7551-7558 "Before you start" start card: "The whole book" -> Primer, Summary (margin reader)
- app/src/lab/LabChapterHeading.tsx:48-54 bookSegments(), :92 StartPill kind="book" (phone)
- app/src/lab/LabBookPrimerSheet.tsx:23 bookPrimerUrl(), :60 useBookPrimerAvailable()
- app/src/lab/LabApp.tsx:1001 bookAction state, :8160 book action sheet

**Condition in code.** Production: margin reader shows start card `variant: "start"` with `first` true and `startCardOpen` (LabApp.tsx:7551); phone shows the book pill when `margin.book && !firstVisit` (LabChapterHeading.tsx:84). `bookPrimer` gates the Primer segment.

**Reach it.** Production: sign in (or use Explain once so selectionActions === "used"), open chapter 1 in the margin reader, expand "Before you start".

**Change.**

1. Move the whole-book Primer and Summary from the chapter-1 start card / phone book pill to this one line on the title page. Remove the "Before you start" card and the phone book pill.
2. Tapping "primer" or "summary" opens the same card as today (openDesktopBookCard / openBookAction), presented as an explain-style card under the line on the spread and as a bottom card on the phone.
3. Hide "primer" when the book has no primer (useBookPrimerAvailable false). The line is not shown to a first-visit reader who has never used an AI action (production rule, marginFirstHint.tsx:9).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |

**Data.** As [F002](#f002), plus:

- none beyond the title page data

**Fixture.** `{"id": "F013", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

<a id="f014"></a>
### F014 — tp-d-account

[picture](../frames/02-title/F014-tp-d-account.png) · desktop 1440x900 · two-page spread, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Not signed in"

**Shows.** Title spread, signed out: one quiet italic line under the sample sentence, "an account keeps your place on every device · create one", the link in teal small caps. No box, no button, no "not now".

**Code.**

- app/src/lab/LabSavePlaceBox.tsx:205-223 (production account lines live at the chapter end and as Welcome back, not on a title page)
- app/src/lab/labCopy.ts:94-101 savePlace* strings

**Condition in code.** Does not exist: production has no title page. The nearest production line is the save-your-place box (LabSavePlaceChapterEnd).

**Reach it.** Needs a fixture: title page with signedIn=false.

**Change.**

1. Show one quiet line on the title page for signed-out readers. Italic serif in meta grey, link "create one" in teal small caps; it opens /sign-in?...&from=save_place as production's save-place link does.
2. No dismiss control. The line is absent for signed-in readers.
3. When this line shows, the whole-book line of F013 sits above it (designer default).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |
| "an account keeps your place on every device · create one" | new |  |
| "create one" | new |  |

**Data.** None.

**Fixture.** `{"id": "F014", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

<a id="f015"></a>
### F015 — tp-p-account

[picture](../frames/02-title/F015-tp-p-account.png) · phone 390x844 · phone, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Not signed in, phone"

**Shows.** Phone title page, signed out: the same quiet line wraps to two centred lines under the sample sentence ("an account keeps your place on every device · CREATE ONE").

**Code.** As [F014](#f014).

**Condition in code.** Does not exist: production has no title page. The nearest production line is the save-your-place box (LabSavePlaceChapterEnd).

**Reach it.** Needs a fixture: title page with signedIn=false.

**Change.**

1. Same as F014; the line wraps centred on the phone.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |
| "an account keeps your place on every device · create one" | new |  |
| "create one" | new |  |

**Data.** None.

**Fixture.** `{"id": "F015", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"account": "guest", "firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

<a id="f016"></a>
### F016 — tp-p-offline

[picture](../frames/02-title/F016-tp-p-offline.png) · phone 390x844 · phone, full screen (no top bar) · theme Book · edition modern-en chosen · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Offline, phone"

**Shows.** Phone title page while offline and the book text is not on the device: quiet line "offline · this book opens when you're connected · your downloaded books", the last three words a teal small-caps link.

**Code.** As [F014](#f014), plus:

- app/src/lab/useLabAutoOffline.ts (every opened book is saved for offline in the background)
- app/src/lab/LabApp.tsx:2328 "Showing books saved on this device." (book switcher offline line)
- app/src/lab/LabOfflineRow.tsx (Available offline row in Book settings)

**Condition in code.** Does not exist as a line. Production offline: `readOnline()` false (LabApp.tsx:521); a book whose text is not cached fails to load and sets readerLoadError.

**Reach it.** Needs a fixture: online=false and the book text not cached. In a browser: DevTools offline, open a book never opened on this device.

**Change.**

1. When offline and the book is not cached, show the title page from cached intro data (or title and author only) with this quiet line in place of the account line.
2. Link "your downloaded books" opens Reading now filtered to books saved on this device (F145). Production has no such list: build it from the offline store (labOfflineBook.ts).
3. Page turn does nothing until the text is available; when the connection returns the line disappears.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |
| "offline · this book opens when you’re connected · your downloaded books" | new |  |
| "your downloaded books" | new |  |

**Data.**

- List of books fully saved on this device (labOfflineBook.ts offline store).

**Fixture.** `{"id": "F016", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"network": "offline", "firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

- The book's text is not stored on the device and the device is offline: the edition file request fails.

<a id="reading"></a>
## Reading (`reading`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F017](#f017) | mr-first | margin reader | changed | S1 |
| [F018](#f018) | mr-read | margin reader | changed | S1 |
| [F019](#f019) | mr-end | margin reader | changed | S1 |
| [F020](#f020) | rd-open | two-page spread | changed | S1 |
| [F021](#f021) | rd-show | two-page spread | changed | S1 |
| [F022](#f022) | rd-dim | two-page spread | restyle | S1 |
| [F023](#f023) | turn-plain | two-page spread | changed | S1 |
| [F024](#f024) | ph-first | phone | changed | S1 |
| [F025](#f025) | rd-phone2 | phone | changed | S1 |
| [F026](#f026) | ph-side | phone sideways (margin reader layout) | changed | S1 |
| [F027](#f027) | ph-side-note | phone sideways (margin reader layout) | changed | S1 |
| [F028](#f028) | pr-spread-ch | two-page spread | restyle | S1 |
| [F029](#f029) | pr-spread-bk | two-page spread | restyle | S1 |
| [F030](#f030) | pr-phone-ch | phone | changed | S1 |
| [F031](#f031) | pr-phone-bk | phone | changed | S1 |
| [F032](#f032) | eg-tablet | tablet upright (one tall page) | changed | S7 |
| [F033](#f033) | tab-card | tablet upright (one tall page) | changed | S7 |
| [F034](#f034) | tab-flat | two-page spread, scaled to the height | changed | S7 |
| [F035](#f035) | eg-narrow | one pane (single paged page) | new | S7 |
| [F036](#f036) | full-sp | two-page spread | changed | S1 |

<a id="f017"></a>
### F017 — mr-first

[picture](../frames/03-reading/F017-mr-first.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "First visit: one hint above the text"

**Shows.** Margin reader at the top of chapter 1 on a first visit: paper sheet with the cloth border on the left and top; a grey italic hint line at the top of the sheet above the book title; then title, "CHAPTER 1.", "Loomings.", "⁂ primer · summary", engraved initial C and the text. The notes column on the right is empty. Header fully visible.

**Code.**

- app/src/lab/LabApp.tsx:1187 continuousReader, :1200 bookScroll, :8290 <BookScrollReader>
- app/src/lab/sharedReader/BookScrollReader.tsx, sharedReader/bookScroll.css, sharedReader/continuousReader.css
- app/src/lab/sharedReader/SourceMarginRail.tsx + sourceMarginRail.css (the margin column)
- app/src/lab/sharedReader/SourceMinimap.tsx (left minimap, removed by the design)
- app/src/lab/marginFirstHint.tsx:9 marginStartCard(), :15 MarginFirstHint
- app/src/lab/LabApp.tsx:7545-7547 start card variant "hint"
- app/src/i18n/readerCopy.ts:243 start.firstHintDesktop

**Condition in code.** `firstVisit = selectionActions === "new"` (LabApp.tsx:886-887) -> marginStartCard() returns "hint"; production draws it as a margin card with "✧ Primer for Chapter 1".

**Reach it.** Fresh browser profile (localStorage key tinct:selection-actions-used absent), signed out, open chapter 1 in the margin reader.

**Change.**

1. Move the first-visit hint out of the margin card to one grey italic line at the top of the sheet, centred above the book title. Keep production's wording.
2. The chapter head shows "⁂ primer · summary" for every reader (also first-visit); remove "✧ Primer for Chapter 1" from the hint.
3. Hint disappears for good once the reader uses Ask, Explain or Simplify (production rule, labSelectionActions.ts:43 markSelectionActionsUsed).
4. Remove the left minimap (SourceMinimap) and the Whole-book scroll setting: the margin reader always scrolls the whole book.
5. Header: remove the notebook button; show "· original · 1851 ∨" (edition control) after the chapter line; title from the display title ("Moby-Dick"). See F021.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Highlight any passage to have it explained, simplified, or to ask about it." | production | app/src/i18n/readerCopy.ts:243 start.firstHintDesktop |
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F017", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "steps": [{"do": "scroll", "y": 0}]}}`

<a id="f018"></a>
### F018 — mr-read

[picture](../frames/03-reading/F018-mr-read.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Reading: the top bar fades"

**Erratum.** The top bar fades while reading and returns on upward scroll (rule 6.8, MOTION M-09). See ../ERRATA.md.

**Shows.** Margin reader mid-chapter while scrolling down: the header is drawn lit (the build quiets it, see the erratum); three passages are underlined; the notes column shows collapsed note lines level with their passages (1 explain, 2 "your note" in gold with its text in italic, 3 explain), each pale except the reader's own.

**Code.** As [F017](#f017), plus:

- app/src/lab/lab.css:7318-7327 (two-page only: header opacity .32 when data-reader-controls="hidden")
- app/src/lab/sharedReader/useReadingScrollActivity.ts
- app/src/lab/LabApp.tsx:7827-7829 data-reader-controls is "desktop" (never hidden) in the margin reader

**Condition in code.** Production margin reader keeps the header fully visible: `data-reader-controls="desktop"` when `continuousReader`.

**Reach it.** Margin reader, scroll down inside chapter 1 with notes present.

**Change.**

1. Quiet the margin reader header while the reader scrolls downward, as on the spread (F022; MOTION M-09): ←, the edition part, ▶, Aa and t go to opacity 0 and stay clickable; "Moby-Dick · Chapter 1 — Loomings" turns dim grey. Restore on upward scroll, pointer move over the header, keyboard focus in the header, or a panel opening.
2. Collapsed margin notes: number + small-caps label + first line, AI notes pale (#9fb0b6 number), the reader's notes with a gold number (#a67c12) and italic text.
3. Anchors in the text are thin underlines (AI: pale; yours: gold), not painted highlights, unless the passage is highlighted.
4. Header: remove the notebook button; show "· original · 1851 ∨" (edition control) after the chapter line; title from the display title ("Moby-Dick"). See F021.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "your note" | new |  |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F018", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-ch1-standard", "steps": [{"do": "scroll", "y": 600}]}}`

- The header has faded after scrolling down (../spec/MOTION.md M-09).

<a id="f019"></a>
### F019 — mr-end

[picture](../frames/03-reading/F019-mr-end.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Each chapter on its own sheet"

**Shows.** Margin reader at the end of chapter 1: last lines, a teal ⁂, "summary · next chapter →" in teal small caps, a short hairline, the quiet line "keep your place on every device · create a free account"; the sheet ends; 28 px of room; a new sheet begins with "CHAPTER 2.", "The Carpet-Bag.", "⁂ primer · summary" and an engraved initial I. No book title on chapter 2.

**Code.** As [F017](#f017), plus:

- app/src/lab/LabChapterEnd.tsx:6-51
- app/src/lab/LabSavePlaceBox.tsx (LabSavePlaceChapterEnd)
- app/src/lab/sharedReader/BookScrollReader.tsx (chapters painted in one scroll)
- app/src/lab/LabApp.tsx:8316 <LabChapterEnd>

**Condition in code.** `bookScroll` true: neighbouring chapters are painted in one column. Chapter end renders Summary, Quiz me, Next chapter and, signed out, the save-your-place box.

**Reach it.** Margin reader, scroll to the end of chapter 1, signed out.

**Change.**

1. Each chapter is its own sheet: paper ends after the chapter-end block, 28 px of room, new sheet with cloth top border.
2. Chapter end: ⁂ over "summary · next chapter →". Remove "Quiz me" (kept only for uploaded PDFs).
3. Signed out: replace the tinted save-your-place box by one quiet line, "keep your place on every device · create a free account" (link in teal small caps). No "not now".
4. Book title in spaced capitals only on chapter 1 (and part openings); later chapters start at "CHAPTER 2." + name.
5. Header: remove the notebook button; show "· original · 1851 ∨" (edition control) after the chapter line; title from the display title ("Moby-Dick"). See F021.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "next chapter" | production | app/src/i18n/readerCopy.ts:252 end.next. production spells it "Next chapter" |
| "keep your place on every device · create a free account" | new |  |
| "create a free account" | production | app/src/lab/labCopy.ts:97 savePlaceLink |
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F019", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"paragraph": 14}}}`

<a id="f020"></a>
### F020 — rd-open

[picture](../frames/03-reading/F020-rd-open.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "First visit: chapter 1 on the right page"

**Shows.** Two-page spread on a first visit: open book on the dark room with cloth edges; the left page is blank; the right page has the grey italic hint at the top, book title, "CHAPTER 1.", "Loomings.", "⁂ primer · summary", engraved initial C, text and folio 1. Foot under the book: "0% of chapter". Header fully visible.

**Code.**

- app/src/lab/LabApp.tsx:1214-1215 desktopPaging / desktopSpread, :8540 <LabDesktopPaginator>
- app/src/lab/LabDesktopPaginator.tsx
- app/src/lab/LabPassage.tsx
- app/src/lab/lab.css (desktop paging rules, [data-desktop-paging="true"])
- app/src/lab/LabChapterHeading.tsx:131-146 (two-page chapter head: chips "✧ Primer", "✧ Catch me up")
- app/src/i18n/readerCopy.ts:243

**Condition in code.** Two-page has no first-visit hint in production (LabChapterHeading draws `firstVisit` only when `margin.layout === "phone"`). Chapter 1 starts on the left page.

**Reach it.** Fresh profile, /reader?book=moby-dick&view=two-page, chapter 1.

**Change.**

1. Spread as a bound book: cloth board edges, fold shading (lamp from the left), running heads from page 2, folios, plain dark room.
2. Chapter 1 opens on the right page; the left page stays blank.
3. First-visit hint: same grey italic line as F017, at the top of the right page above the book title.
4. Chapter head: "⁂ primer · summary" replaces the chips "✧ Primer" / "✧ Catch me up".
5. Header: remove the notebook button; show "· original · 1851 ∨" (edition control) after the chapter line; title from the display title ("Moby-Dick"). See F021.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Highlight any passage to have it explained, simplified, or to ask about it." | production | app/src/i18n/readerCopy.ts:243 start.firstHintDesktop |
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F020", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "place": {"page": 0}}}`

<a id="f021"></a>
### F021 — rd-show

[picture](../frames/03-reading/F021-rd-show.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Header visible"

**Shows.** Two-page spread, pages 2-3 of chapter 1, header visible: ← at the left, centred "Moby-Dick · Chapter 1 — Loomings · original · 1851 ∨", and ▶, Aa, t at the right. Running heads "moby-dick" (left) and "loomings" (right), folios 2 and 3, small note numbers in the outer margins (pale for AI, gold for the reader's), thin underlines on anchored passages, "14% of chapter" under the book.

**Code.** As [F020](#f020), plus:

- app/src/lab/LabApp.tsx:7871-8031 header
- app/src/lab/LabApp.tsx:7996 notebook button (`lab-header-notebook`)
- app/src/lab/LabSuperButton.tsx

**Condition in code.** Header controls visible: `readerControlsVisible` true (LabApp.tsx:985).

**Reach it.** Two-page layout, move the pointer over the header or press any key that reveals controls.

**Change.**

1. Header: ←, book title (opens Reading now), chapter line (opens contents), edition control "· original · 1851 ∨" (opens the edition menu, F295), ▶, Aa, t. Remove the notebook button from every header.
2. Margin note numbers in the outer margins: AI pale #9fb0b6, yours gold #a67c12; click opens the card out of the number.
3. Foot: "14% of chapter" centred under the book (production string), click toggles to "% of book".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F021", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}}}`

- Top bar lit (two-page spread: it shows while the pointer is near the top; move the pointer to y = 10 px, or away).

<a id="f022"></a>
### F022 — rd-dim

[picture](../frames/03-reading/F022-rd-dim.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "Header dims while you read"

**Shows.** Same spread as F021 after a page turn: the header has dimmed; only "Moby-Dick · Chapter 1 — Loomings" remains in faint grey; the edition part and the ←, ▶, Aa, t controls are not visible. The foot "14% of chapter" is dimmed too.

**Code.** As [F020](#f020), plus:

- app/src/lab/lab.css:7318-7327 (.lab-header-work, .lab-header-chapter, .lab-header-controls opacity .32 when [data-desktop-paging="true"][data-reader-controls="hidden"]; hover restores)
- app/src/lab/LabApp.tsx:5240-5246 quietDesktopAfterTurn() sets readerControlsVisible(false) after a page turn
- app/src/lab/LabApp.tsx:7827-7829 data-reader-controls

**Condition in code.** `desktopPaging && !readerControlsVisible` -> `data-reader-controls="hidden"`.

**Reach it.** Two-page layout, turn a page with → or a click on the page edge.

**Change.**

1. Keep production's trigger: the header goes quiet after a page turn and returns on header hover or pointer down. The quiet state itself is MOTION M-09, not production's opacity .32.
2. While quiet, show only "Book · Chapter" in dim grey (`--nr-chrome-dim`, `#6f6a5c`); the edition part, the ∨, ←, ▶, Aa and t go to opacity 0 and stay clickable (MOTION M-09).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F022", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}}}`

- Top bar hidden (two-page spread: it shows while the pointer is near the top; move the pointer to y = 10 px, or away).

<a id="f023"></a>
### F023 — turn-plain

[picture](../frames/03-reading/F023-turn-plain.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S1 core reading · compare: structural

Caption on the board: "The leaf turns (audio uses the same turn)"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** The ordinary page turn caught mid-way on the spread: the right leaf is lifting across the gutter, its back showing compressed text in shadow; the new right page is already visible beneath. Header dimmed. No audio ribbon.

**Code.** As [F020](#f020), plus:

- app/src/lab/LabApp.tsx:1050-1061 pageTurn state (220 ms)
- app/src/lab/lab.css:627-646 .lab-hearing-stage[data-page-turn] (slide/fade)
- app/src/lab/LabApp.tsx:5248 goNext(), :5319 goPrev()

**Condition in code.** `pageTurn = { direction, nonce }` for 220 ms after goNext()/goPrev().

**Reach it.** Two-page layout, press → or click the right page edge.

**Change.**

1. Replace the 220 ms slide by a leaf turn: the right leaf rotates about the gutter over the left page (forward) or the reverse (back). The turn is specified in ../spec/MOTION.md M-06.
2. The same turn is used when narration crosses a page (F238).
3. Reduced motion / e-ink: cross-fade instead (F305).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "summary · next chapter →" | new | Made from production's "Summary" (readerCopy.ts:174 card.summary) and "Next chapter" (readerCopy.ts:252 end.next). |

**Data.** None.

**Fixture.** `{"id": "F023", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "motion": {"id": "M-06", "progress": 0.5}, "steps": [{"do": "key", "key": "ArrowRight"}]}}`

<a id="f024"></a>
### F024 — ph-first

[picture](../frames/03-reading/F024-ph-first.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "First visit: the hint under the primer"

**Shows.** Phone, first page of chapter 1 on a first visit: top bar "Moby-Dick · [1 · Loomings ∨]" with ▶ and t; book title in spaced capitals over a rule, "CHAPTER 1.", "Loomings.", "⁂ primer · summary", then one grey italic line "hold any passage to highlight or ask"; engraved initial C and justified text; foot "page 1 of 20 · 0% of chapter".

**Code.**

- app/src/lab/LabApp.tsx:637-641 isPhone / showPhoneChrome, :8523 <LabNativePaginator>
- app/src/lab/LabNativePaginator.tsx
- app/src/lab/labChrome.ts:141 isLabPhoneSurface()
- app/src/lab/LabApp.tsx:8676-8731 phone foot (lab-page-turn is-phone-rail, lab-chapter-progress)
- app/src/lab/LabChapterHeading.tsx:83-98 (phone book-opening block "Moby Dick / Herman Melville"), :114-130 (✧ Primer pill and `lab-first-hint-line`)
- app/src/i18n/readerCopy.ts:244 start.firstHint

**Condition in code.** `firstVisit && book` -> `<p class="lab-first-hint-line">` under the chapter's Primer pill (LabChapterHeading.tsx:130).

**Reach it.** Fresh profile on a phone, open chapter 1.

**Change.**

1. Phone pill reads number then name: "1 · Loomings ∨" (truncate the name only). Production reads "Chapter 1 — Loomings ∨".
2. Hint wording changes to "hold any passage to highlight or ask", one line, directly under "⁂ primer · summary". It replaces production's grey box text "Press and hold any passage to have it explained, simplified, or to ask about it."
3. Chapter head in the book style (title in spaced capitals, tapered rule, "CHAPTER 1.", italic name, "⁂ primer · summary"); remove the "Moby Dick / Herman Melville" block and the "✧ Primer" pill.
4. Foot wording: "page 1 of 20 · 0% of chapter" (production: "1 / 20 of chapter · 0%").
5. Text justified by default on the phone too.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "hold any passage to highlight or ask" | new | Replaces production's first-visit hint "Press and hold any passage to have it explained, simplified, or to ask about it." (readerCopy.ts:244 start.firstHint). |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Data.** None.

**Fixture.** `{"id": "F024", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"firstVisit": true, "place": {"page": 0}}}`

<a id="f025"></a>
### F025 — rd-phone2

[picture](../frames/03-reading/F025-rd-phone2.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "A page"

**Shows.** Phone page 3 of chapter 1: top bar visible, justified text, three anchored passages with thin underlines (one gold, two pale); no note numbers in the margin; foot "page 3 of 20 · 11% of chapter".

**Code.** As [F024](#f024), plus:

- app/src/i18n/readerCopy.ts:255 foot.chapterPages
- app/src/lab/labPrefs.ts:827 labReaderProgressLabel()

**Condition in code.** Phone paged reading, `readerProgressMode === "chapter"`.

**Reach it.** Phone, chapter 1, turn to page 3.

**Change.**

1. Phone upright shows NO margin note numbers. A passage with a note or AI card keeps its thin underline; tapping the underlined text opens the card as a bottom card.
2. Foot wording "page 3 of 20 · 11% of chapter".
3. Justified text.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Data.** None.

**Fixture.** `{"id": "F025", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "marks": "moby-ch1-standard"}}`

<a id="f026"></a>
### F026 — ph-side

[picture](../frames/03-reading/F026-ph-side.png) · phone sideways 844x390 · phone sideways (margin reader layout) · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Sideways"

**Shows.** Phone held sideways: the margin reader layout with no header and no progress foot; text column at the left with thin underlines on three passages, and a narrow margin at the right carrying note numbers 2 (gold) and 3 (pale) level with their passages. The cloth border shows at the far left edge.

**Code.**

- app/src/lab/labDesktopLayout.ts:82-99 HANDHELD_MARGIN_MIN_WIDTH / handheld margin rule (phone-landscape >= 740 px reads the margin reader)
- app/src/lab/LabApp.tsx:634-641 handheldMargin
- app/src/lab/sharedReader/SourceMarginRail.tsx

**Condition in code.** `readerDeviceClass() === "phone-landscape"` and width >= 740 -> `handheldMargin` true -> desktop margin reader with the full desktop header.

**Reach it.** Rotate a phone to landscape in the reader (or emulate 844x390 with a phone user agent).

**Change.**

1. Phone sideways keeps the margin reader layout but hides the header while reading (returns on upward scroll or a tap at the top edge).
2. No progress foot in this layout.
3. Margin shows note numbers only (no collapsed note text); numbers keep the pale / gold colours.

**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Data.** None.

**Fixture.** `{"id": "F026", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone-sideways", "theme": "book", "viewport": {"width": 844, "height": 390, "scale": 1}, "state": {"marks": "moby-ch1-standard", "steps": [{"do": "scroll", "y": 900}]}}`

<a id="f027"></a>
### F027 — ph-side-note

[picture](../frames/03-reading/F027-ph-side-note.png) · phone sideways 844x390 · phone sideways (margin reader layout) · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Sideways: the card sits beside its passage"

**Shows.** Phone sideways after tapping note number 3: the number is ringed; an "explain" card (label, ×, one-line answer, "Ask a follow-up" field with mic, talk and send) opens from the number, sitting below the anchored words "lath and plaster" and to their right so the passage stays readable.

**Code.** As [F026](#f026).

**Condition in code.** `readerDeviceClass() === "phone-landscape"` and width >= 740 -> `handheldMargin` true -> desktop margin reader with the full desktop header.

**Reach it.** Rotate a phone to landscape in the reader (or emulate 844x390 with a phone user agent).

**Change.**

1. Tapping a number opens its card out of the number; the card is placed beside or below the passage and never covers it.
2. Card: label "explain", ×, answer, ask field with mic / talk / send.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F027", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone-sideways", "theme": "book", "viewport": {"width": 844, "height": 390, "scale": 1}, "state": {"marks": "moby-ch1-standard", "ai": {"kind": "explain", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}, {"do": "scroll", "y": 900}]}}`

<a id="f028"></a>
### F028 — pr-spread-ch

[picture](../frames/03-reading/F028-pr-spread-ch.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "Spread foot: % of chapter"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Spread, pages 2-3, header visible; the foot "14% of chapter" under the book is underlined (pointer over it).

**Code.**

- app/src/lab/LabApp.tsx:719-721 readerProgressMode / toggleReaderProgressMode
- app/src/lab/LabApp.tsx:8696-8719 lab-chapter-progress button
- app/src/lab/labPrefs.ts:595 READER_PROGRESS_MODE_KEY "tinct:reader-progress-mode", :827 labReaderProgressLabel()
- app/src/i18n/readerCopy.ts:255-258 foot.*

**Condition in code.** `readerProgressMode` is "chapter" or "book" (per book, localStorage `tinct:reader-progress-mode`).

**Reach it.** Click or tap the foot line.

**Change.**

1. Keep production behaviour and string. Style: small meta-grey line centred under the book; underline on hover.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F028", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "hover", "target": "[data-testid=\"nr-progress\"]"}], "progressMode": "chapter"}}`

<a id="f029"></a>
### F029 — pr-spread-bk

[picture](../frames/03-reading/F029-pr-spread-bk.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "Tap: % of book"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Same spread after a click on the foot: it now reads "0% of book", underlined.

**Code.** As [F028](#f028).

**Condition in code.** `readerProgressMode` is "chapter" or "book" (per book, localStorage `tinct:reader-progress-mode`).

**Reach it.** Click or tap the foot line.

**Change.**

1. Keep production behaviour and string ("{percent}% of book").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of book" | production | app/src/i18n/readerCopy.ts:258 foot.bookPercent |

**Data.** None.

**Fixture.** `{"id": "F029", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "progressMode": "book"}}`

<a id="f030"></a>
### F030 — pr-phone-ch

[picture](../frames/03-reading/F030-pr-phone-ch.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Phone foot: page and chapter"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Phone page 3 of chapter 1; foot reads "page 3 of 20 · 11% of chapter". Top bar visible.

**Code.** As [F028](#f028).

**Condition in code.** `readerProgressMode` is "chapter" or "book" (per book, localStorage `tinct:reader-progress-mode`).

**Reach it.** Click or tap the foot line.

**Change.**

1. Foot wording changes from "3 / 20 of chapter · 11%" to "page 3 of 20 · 11% of chapter". Tap toggles to the book form (F031).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | As above. |

**Data.** None.

**Fixture.** `{"id": "F030", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "progressMode": "chapter"}}`

<a id="f031"></a>
### F031 — pr-phone-bk

[picture](../frames/03-reading/F031-pr-phone-bk.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Phone foot: book"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Same phone page after a tap on the foot: "page 3 of 1,314 · 0% of book".

**Code.** As [F028](#f028).

**Condition in code.** `readerProgressMode` is "chapter" or "book" (per book, localStorage `tinct:reader-progress-mode`).

**Reach it.** Click or tap the foot line.

**Change.**

1. Foot wording changes from "3 / 1,314 of book · 0%" to "page 3 of 1,314 · 0% of book". Thousands separator as production.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 1,314 · 0% of book" | new |  |

**Data.** None.

**Fixture.** `{"id": "F031", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "progressMode": "book"}}`

<a id="f032"></a>
### F032 — eg-tablet

[picture](../frames/03-reading/F032-eg-tablet.png) · tablet upright 1024x1366 · tablet upright (one tall page) · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Tablet upright: one tall page"

**Shows.** Tablet upright: full desktop header; one tall paper page with cloth edges, chapter 1 head with engraved initial, about 30 lines of justified text, folio 1, "0% of chapter" under the page. No margin column.

**Code.**

- app/src/lab/labDesktopLayout.ts:55-80 readerDeviceClass(), defaultDesktopReaderLayout() (iPad upright -> margin reader; iPad landscape -> two-page)
- app/src/lab/labDesktopLayout.ts:101-102 marginReaderRoom() "tablet-portrait"

**Condition in code.** Production: `readerDeviceClass() === "ipad-portrait"` and width >= 740 -> margin reader with `data-margin-room="tablet-portrait"`.

**Reach it.** iPad upright (or 1024x1366 emulation with an iPad user agent).

**Change.**

1. Tablet upright becomes one tall paged page (page turns as on the spread), not the scrolling margin reader.
2. Cards open as on the spread (F033).
3. Header: remove the notebook button; show "· original · 1851 ∨" (edition control) after the chapter line; title from the display title ("Moby-Dick"). See F021.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F032", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "tablet-upright", "theme": "book", "viewport": {"width": 1024, "height": 1366, "scale": 1}, "state": {"place": {"page": 0}}}`

<a id="f033"></a>
### F033 — tab-card

[picture](../frames/03-reading/F033-tab-card.png) · tablet upright 1024x1366 · tablet upright (one tall page) · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Tablet upright: a card"

**Shows.** Tablet upright with an explain card: the phrase "having little or no money in my purse" carries the thin first-pass marker; a card (label "explain", ×, two-line answer, "Ask a follow-up" field with mic / talk / send) sits directly under the line, over the following text.

**Code.**

- app/src/lab/labDesktopLayout.ts:55-80
- app/src/lab/sharedReader/LabDesktopCard.tsx

**Condition in code.** Production: Explain on an upright iPad opens a margin card in the margin reader.

**Reach it.** iPad upright, select "having little or no money in my purse", Explain.

**Change.**

1. Explain card opens under the selected line exactly as on the spread (F088); the text does not move.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F033", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "tablet-upright", "theme": "book", "viewport": {"width": 1024, "height": 1366, "scale": 1}, "state": {"place": {"page": 0}, "marks": "moby-ch1-standard", "ai": {"kind": "explain", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f034"></a>
### F034 — tab-flat

[picture](../frames/03-reading/F034-tab-flat.png) · tablet flat 1366x1024 · two-page spread, scaled to the height · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Tablet flat: the spread, scaled to the height"

**Shows.** Tablet lying flat: the two-page spread scaled to the screen height, so each page carries more lines (about 38) than at 1440x900; header visible; note numbers in the outer margins; "14% of chapter" under the book.

**Code.**

- app/src/lab/labDesktopLayout.ts:74-80 defaultDesktopReaderLayout() -> "two-page" for ipad-landscape
- app/src/lab/LabDesktopPaginator.tsx

**Condition in code.** `readerDeviceClass() === "ipad-landscape"` -> Two-page by default.

**Reach it.** iPad in landscape (or 1366x1024 emulation with an iPad user agent).

**Change.**

1. Scale the book to the available height (keep the page aspect ratio), then fill pages with more text; do not letterbox a 900 px-high book.
2. Header: remove the notebook button; show "· original · 1851 ∨" (edition control) after the chapter line; title from the display title ("Moby-Dick"). See F021.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F034", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "tablet-flat", "theme": "book", "viewport": {"width": 1366, "height": 1024, "scale": 1}, "state": {"place": {"page": 1}}}`

<a id="f035"></a>
### F035 — eg-narrow

[picture](../frames/03-reading/F035-eg-narrow.png) · narrow desktop window 1100x760 · one pane (single paged page) · theme Book · edition original-en · **new** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Narrow window: one page"

**Shows.** Narrow desktop window (1100x760): desktop header; one centred paper page with cloth edges showing chapter 1 (title, head, engraved initial, text, folio 1) and "0% of chapter" below. No second page, no margin column.

**Code.**

- app/src/lab/labChrome.ts:141-157 isLabPhoneSurface() (a desktop window is a phone surface only at innerWidth <= 430)
- app/src/lab/sharedReader/continuousReader.css (margin reader narrows; no one-page layout exists)

**Condition in code.** Does not exist. Production keeps the margin reader in any desktop window wider than 430 px.

**Reach it.** Needs the new layout. Fixture: desktop, viewport 1100x760.

**Change.**

1. When the desktop window is too narrow for the margin reader or the spread, show one paged page (the right-hand page of the spread, centred). Threshold: production's breakpoint, window width 1100 px or narrower (lab.css:4306; ../spec/INTERACTION.md R-006). The stored layout choice is kept and returns when the window widens.
2. Cards open as on the spread. Page turns as on the spread.
3. Header: remove the notebook button; show "· original · 1851 ∨" (edition control) after the chapter line; title from the display title ("Moby-Dick"). See F021.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F035", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "one-pane", "theme": "book", "viewport": {"width": 1100, "height": 760, "scale": 1}, "state": {"place": {"page": 0}}}`

<a id="f036"></a>
### F036 — full-sp

[picture](../frames/03-reading/F036-full-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Full screen; the keys shown once"

**Shows.** Full screen on the spread: no header; the book sits higher; under it a small dark pill reads "j · k turn the page · f leaves full screen · ? all keys".

**Code.** As [F020](#f020), plus:

- app/src/lab/LabApp.tsx:1433 toggleFullscreen(), :7860-7869 exit hotspot (lab-fullscreen-exit-hotspot)
- app/src/lab/LabApp.tsx:7062-7082 reader commands (j/k, [ ], c, t, p, i, e, o, m, x, b, l, s, v, a, f, undo)
- app/src/i18n/readerCopy.ts:140 bar.keyHint

**Condition in code.** `fullscreen` true (LabApp.tsx:984): header and rail are hidden; an exit hotspot sits in the corner.

**Reach it.** Desktop, press f.

**Change.**

1. On entering full screen show this key hint once per session under the book for 4 s, then fade (designer default). Keep production's exit hotspot.
2. "?" opens production's list of all commands (`openDesktopCommands()`, `app/src/desktopCommands.ts:27`; INTERACTION R-037). No new panel is built.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "j · k turn the page · f leaves full screen · ? all keys" | new |  |

**Data.** None.

**Fixture.** `{"id": "F036", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "key", "key": "f"}]}}`

- Full screen: press "f" (production command). The harness cannot enter real full screen; the reader's own full-screen state is what the frame shows.

<a id="returning"></a>
## Returning (`returning`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F037](#f037) | ret-find-sp | two-page spread | changed | S6 |
| [F038](#f038) | ret-place-sp | two-page spread | restyle | S6 |
| [F039](#f039) | ret-find-mr | margin reader | changed | S6 |
| [F040](#f040) | ret-find-p | phone | changed | S6 |
| [F041](#f041) | ret-place-p | phone | restyle | S6 |
| [F042](#f042) | ret-late-sp | two-page spread | new | S6 |
| [F043](#f043) | ret-late-p | phone | new | S6 |
| [F044](#f044) | cont-sp | two-page spread | changed | S6 |
| [F045](#f045) | cont-mr | margin reader | changed | S6 |
| [F046](#f046) | cont-p | phone | changed | S6 |
| [F047](#f047) | bib-cont-sp | two-page spread | changed | S6 |
| [F048](#f048) | back-toc-sp | two-page spread | changed | S6 |
| [F049](#f049) | back-toc-p | phone | changed | S6 |
| [F050](#f050) | back-nh-mr | margin reader | changed | S6 |
| [F051](#f051) | wb-sp | two-page spread | changed | S6 |
| [F052](#f052) | wb-mr | margin reader | changed | S6 |
| [F053](#f053) | wb-p | phone | changed | S6 |
| [F054](#f054) | link-sp | two-page spread | changed | S6 |

<a id="f037"></a>
### F037 — ret-find-sp

[picture](../frames/04-returning/F037-ret-find-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Finding your place"

**Shows.** Returning reader, spread, chapter 4 pages 43-44: header visible; both pages are painted but greyed out; under the book an italic line reads "finding your place…".

**Code.**

- app/src/main.tsx:108-115 continueLatestDestination() (desktop /reader with no book opens the latest book)
- app/src/lab/continueLatest.ts
- app/src/lab/readerBoot.ts, app/src/lab/readerBootEntry.ts (boot place)
- app/src/lab/useLabPositionSync.ts:252 useLabPositionSync(), :450 settleInitial after LAB_INITIAL_CLOUD_WAIT_MS
- app/src/lab/labPosition.ts:46 LAB_INITIAL_CLOUD_WAIT_MS = 3_000
- app/src/lab/LabApp.tsx:2109 initialResolving = !initialPositionResolved || remoteResumePending; :7820 data-position-resolving; :8228 .lab-page-wrap.is-resolving
- app/src/lab/lab.css:138-143 (.lab-page-wrap.is-resolving > * { visibility: hidden })
- app/public/lab/library_2/app.js:214 (a book already being read opens the reader directly)

**Condition in code.** `initialResolving` true: the local record is read and the account record is awaited for at most 3 s. Production paints nothing in the page while it is true.

**Reach it.** Signed in with a saved place on another device: open the book. For a fixture: hold `initialPositionResolved=false`.

**Change.**

1. Returning to a book opens directly at the reader's place: no opening motion to the title page, no title page, no introduction. The title page and introduction stay reachable from contents ("Title page & introduction" row).
2. While `initialResolving` is true, paint the locally known page with its text at opacity .32 and blur .4 px (../spec/MOTION.md M-04) instead of a blank page, and show "finding your place…" in the quiet-line position. Do not accept page turns or selections until resolved.
3. Do not write the position while resolving (unchanged production rule: positionWritesSuspended).
4. Quiet-line style: one line under the book (spread), at the foot of the sheet (margin reader) or in place of the foot (phone): italic serif in meta grey for the statement, the action in teal small caps. No pill, no box, no dismiss control.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "finding your place…" | new |  |

**Data.**

- none (place comes from labPositionStore and the account record, as today)

**Fixture.** `{"id": "F037", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "cloudPlace": {"chapter": 4, "paragraph": 6, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": "hang"}}}`

<a id="f038"></a>
### F038 — ret-place-sp

[picture](../frames/04-returning/F038-ret-place-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "There"

**Shows.** The same spread a moment later, resolved: text at full ink, running heads "moby-dick" / "the counterpane", folios 43 and 44, "34% of chapter" under the book.

**Code.** As [F037](#f037).

**Condition in code.** `initialResolving` false: the resolved place is painted.

**Reach it.** Signed in with a saved place on another device: open the book. For a fixture: hold `initialPositionResolved=false`.

**Change.**

1. When resolved, fade the text to full ink over 240 ms ease-out (../spec/MOTION.md M-04) and replace the line by the normal foot.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "34% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** As [F037](#f037).

**Fixture.** `{"id": "F038", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "cloudPlace": {"chapter": 4, "paragraph": 6, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": 0}}}`

<a id="f039"></a>
### F039 — ret-find-mr

[picture](../frames/04-returning/F039-ret-find-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Margin reader"

**Shows.** Returning reader, margin reader, chapter 4: header visible, the sheet's text greyed out, "finding your place…" in italic at the foot of the window.

**Code.** As [F037](#f037).

**Condition in code.** `initialResolving` true: the local record is read and the account record is awaited for at most 3 s. Production paints nothing in the page while it is true.

**Reach it.** Signed in with a saved place on another device: open the book. For a fixture: hold `initialPositionResolved=false`.

**Change.** Everything under Change in [F037](#f037).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "finding your place…" | new |  |

**Data.** As [F037](#f037).

**Fixture.** `{"id": "F039", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"cloudPlace": {"chapter": 4, "paragraph": 6, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": "hang"}}}`

<a id="f040"></a>
### F040 — ret-find-p

[picture](../frames/04-returning/F040-ret-find-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Phone"

**Shows.** Returning reader, phone, chapter 4: top bar "Moby-Dick · [4 · The Counterpane ∨]" ▶ t; page text greyed out; the foot reads "finding your place…" in italic in place of the progress line.

**Code.** As [F037](#f037).

**Condition in code.** `initialResolving` true: the local record is read and the account record is awaited for at most 3 s. Production paints nothing in the page while it is true.

**Reach it.** Signed in with a saved place on another device: open the book. For a fixture: hold `initialPositionResolved=false`.

**Change.** Everything under Change in [F037](#f037).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "finding your place…" | new |  |

**Data.** As [F037](#f037).

**Fixture.** `{"id": "F040", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "cloudPlace": {"chapter": 4, "paragraph": 6, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": "hang"}}}`

<a id="f041"></a>
### F041 — ret-place-p

[picture](../frames/04-returning/F041-ret-place-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Phone, there"

**Shows.** The same phone page resolved: text at full ink, foot "page 3 of 17 · 12% of chapter".

**Code.** As [F037](#f037).

**Condition in code.** `initialResolving` false.

**Reach it.** Signed in with a saved place on another device: open the book. For a fixture: hold `initialPositionResolved=false`.

**Change.**

1. When resolved, fade the text to full ink and show the normal foot.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 17 · 12% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Data.** As [F037](#f037).

**Fixture.** `{"id": "F041", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "cloudPlace": {"chapter": 4, "paragraph": 6, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": 0}}}`

<a id="f042"></a>
### F042 — ret-late-sp

[picture](../frames/04-returning/F042-ret-late-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "The page moves; the way back is offered"

**Shows.** Spread at chapter 4 pages 43-44 after the account's later place arrived: text at full ink; under the book "moved to your latest place · continue from chapter 1" (statement italic, action in small caps).

**Code.**

- app/src/lab/labPosition.ts:558-568 shouldFollowLateCloudResume() (forward only, same book, reader has not interacted)
- app/src/lab/useLabPositionSync.ts:575-592 (late account place applied after first paint)
- app/src/lab/LabApp.tsx:1920-1950 remote resume (loads the other chapter; error "Your saved chapter is temporarily unavailable. Please reload to try again.")

**Condition in code.** Production follows a late account place silently (`shouldFollowLateCloudResume` true) and offers no way back. The offer line is new.

**Reach it.** Needs a fixture: paint chapter 1 from the local record, then deliver an account place in chapter 4 after first paint and before any interaction.

**Change.**

1. After a late jump to the account's place, show the quiet line "moved to your latest place · continue from chapter 1": the action returns to the place this device first painted.
2. The offer is withdrawn by a page turn, a scroll onward, a chapter change, or after it is used (same rule as production's "Continue from chapter N", labFurtherPlace.ts:1-12).
3. Quiet-line style: one line under the book (spread), at the foot of the sheet (margin reader) or in place of the foot (phone): italic serif in meta grey for the statement, the action in teal small caps. No pill, no box, no dismiss control.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "moved to your latest place" | new |  |
| "continue from chapter 1" | new | Quiet line. |

**Data.**

- The place this device painted before the late jump (keep it in memory for the offer; production already has `hereBefore` in useLabPositionSync.ts:586).

**Fixture.** `{"id": "F042", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "cloudPlace": {"chapter": 4, "paragraph": 6, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": 3000}, "steps": [{"do": "wait", "for": "[data-testid=\"nr-notice\"][data-notice=\"late-place\"]"}]}}`

- The book opens at chapter 1 (this device's place); the cloud answer arrives 3000 ms later and names chapter 4.

<a id="f043"></a>
### F043 — ret-late-p

[picture](../frames/04-returning/F043-ret-late-p.png) · phone 390x844 · phone · theme Book · edition original-en · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone at chapter 4 after the late jump: the foot reads "moved to your latest place · chapter 1" (the action shortened to the chapter).

**Code.** As [F042](#f042).

**Condition in code.** Production follows a late account place silently (`shouldFollowLateCloudResume` true) and offers no way back. The offer line is new.

**Reach it.** Needs a fixture: paint chapter 1 from the local record, then deliver an account place in chapter 4 after first paint and before any interaction.

**Change.** Everything under Change in [F042](#f042), then:

4. Phone wording: "moved to your latest place · chapter 1" (the action is "chapter 1").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "moved to your latest place" | new |  |

**Data.** As [F042](#f042).

**Fixture.** `{"id": "F043", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "cloudPlace": {"chapter": 4, "paragraph": 6, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": 3000}, "steps": [{"do": "wait", "for": "[data-testid=\"nr-notice\"][data-notice=\"late-place\"]"}]}}`

- The book opens at chapter 1 (this device's place); the cloud answer arrives 3000 ms later and names chapter 4.

<a id="f044"></a>
### F044 — cont-sp

[picture](../frames/04-returning/F044-cont-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Further on another device"

**Shows.** Spread at chapter 4 pages 43-44; under the book: "further on this device · continue from chapter 5".

**Code.**

- app/src/lab/labFurtherPlace.ts:30 furtherPlaceHere(), :50 furtherPlaceLabel(), :67 furtherPlaceTarget()
- app/src/lab/LabApp.tsx:976 furtherPlace state, :6033 furtherPlaceShown, :8652-8658 button `lab-continue-further` (class lab-back-to-audio)
- app/src/lab/useLabPositionSync.ts:586-587 onMovedBack

**Condition in code.** `furtherPlaceShown && furtherPlace` (LabApp.tsx:6033): this device had read further; another device's newer place is in an earlier chapter of the same book.

**Reach it.** Read to chapter 5 on device A; open chapter 4 on device B (same account); reopen the book on device A.

**Change.**

1. Restyle production's floating pill as a quiet line: "further on this device · continue from chapter 5". The action text is production's furtherPlaceLabel() set in small caps.
2. Withdraw on page turn, scroll onward or chapter change (production rule).
3. Quiet-line style: one line under the book (spread), at the foot of the sheet (margin reader) or in place of the foot (phone): italic serif in meta grey for the statement, the action in teal small caps. No pill, no box, no dismiss control.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "further on this device" | new |  |
| "continue from chapter 5" | new | Quiet line. |

**Data.** None.

**Fixture.** `{"id": "F044", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "cloudPlace": {"chapter": 5, "paragraph": 0, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": 0}}}`

<a id="f045"></a>
### F045 — cont-mr

[picture](../frames/04-returning/F045-cont-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Margin reader"

**Shows.** Margin reader in chapter 4; at the foot of the sheet, centred: "further on this device · continue from chapter 5".

**Code.** As [F044](#f044).

**Condition in code.** `furtherPlaceShown && furtherPlace` (LabApp.tsx:6033): this device had read further; another device's newer place is in an earlier chapter of the same book.

**Reach it.** Read to chapter 5 on device A; open chapter 4 on device B (same account); reopen the book on device A.

**Change.** Everything under Change in [F044](#f044).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "further on this device" | new |  |
| "continue from chapter 5" | new | Quiet line. |

**Data.** None.

**Fixture.** `{"id": "F045", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"cloudPlace": {"chapter": 5, "paragraph": 0, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": 0}}}`

<a id="f046"></a>
### F046 — cont-p

[picture](../frames/04-returning/F046-cont-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone in chapter 4; the foot reads "continue from chapter 5" in teal small caps (no statement before it).

**Code.** As [F044](#f044).

**Condition in code.** `furtherPlaceShown && furtherPlace` (LabApp.tsx:6033): this device had read further; another device's newer place is in an earlier chapter of the same book.

**Reach it.** Read to chapter 5 on device A; open chapter 4 on device B (same account); reopen the book on device A.

**Change.** Everything under Change in [F044](#f044), then:

4. Phone: the action alone, "continue from chapter 5", replaces the progress foot while the offer stands.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "continue from chapter 5" | new | Quiet line. |

**Data.** None.

**Fixture.** `{"id": "F046", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "cloudPlace": {"chapter": 5, "paragraph": 0, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": 0}}}`

<a id="f047"></a>
### F047 — bib-cont-sp

[picture](../frames/04-returning/F047-bib-cont-sp.png) · desktop 1440x900 · two-page spread · theme Book (oxblood cloth) · edition bible bsb-en (Berean Standard) · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "The Bible"

**Erratum.** The cloth table wins (rule 2.7). Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `../build/DATA.md` § 1 (rule 2.8). See ../ERRATA.md.

**Shows.** The Bible on the spread, oxblood cloth: left page opens "PSALMS / PSALM 22." with "⁂ primer · summary", an engraved initial F and verse lines with small verse numbers; right page continues, running head "psalm 22", folios 709-710. Header "The Bible · Psalm 22 · Berean Standard ∨". Under the book: "further on this device · continue from Psalms 23".

**Code.** As [F044](#f044).

**Condition in code.** `furtherPlaceShown && furtherPlace` (LabApp.tsx:6033): this device had read further; another device's newer place is in an earlier chapter of the same book.

**Reach it.** Read to chapter 5 on device A; open chapter 4 on device B (same account); reopen the book on device A.

**Change.** Everything under Change in [F044](#f044), then:

4. Bible form uses production's label "Continue from {book} {chapter}" (labFurtherPlace.ts:52).
5. Bible text page rules: see F287-F292.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "Berean Standard" | new | Short translation name for the header (the registry has the long label). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "further on this device" | new |  |
| "continue from Psalms 23" | new | Quiet line. |

**Data.** None.

**Fixture.** `{"id": "F047", "book": "bible", "chapter": "Psalms 22", "edition": "bsb-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"cloudPlace": {"chapter": "Psalms 23", "paragraph": 0, "device": "phone", "at": "2026-12-07T08:30:00Z", "delay": 0}, "cloth": {"top": "#4c1a19", "bottom": "#3f1516"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f048"></a>
### F048 — back-toc-sp

[picture](../frames/04-returning/F048-back-toc-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "From contents"

**Shows.** Spread after opening chapter 7 from contents: left page ends chapter 6 with ⁂ and "summary"; right page opens "CHAPTER 7. The Chapel." with engraved initial I; under the book "continue from last position".

**Code.**

- app/src/lab/LabApp.tsx:973 recentChapterReturn, :8659-8667 button `lab-continue-chapter` "Continue from last position"
- app/src/lab/LabApp.tsx:982 notebookReturn, :8644-8651 button `lab-notebook-return` "Back to reading"
- app/src/lab/LabApp.tsx:5980 openContentsPassage()

**Condition in code.** "Continue from last position": `recentChapterReturn` matches this book and chapter, `readingPageIndex === 0`, not playing. "Back to reading": `notebookReturn` set for this book and edition, contents closed.

**Reach it.** Contents: open a chapter you have a saved place in (it opens at page 1). Notes & highlights: open an entry in another chapter.

**Change.**

1. Restyle the floating pill as a quiet action line in teal small caps (no statement, no pill).
2. Keep production's conditions for showing and withdrawing it.
3. Quiet-line style: one line under the book (spread), at the foot of the sheet (margin reader) or in place of the foot (phone): italic serif in meta grey for the statement, the action in teal small caps. No pill, no box, no dismiss control.
4. Left page shows the previous chapter's end without "next chapter →" because the next chapter faces it.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "continue from last position" | production | app/src/lab/LabApp.tsx:8329. production spells it "Continue from last position" |

**Data.** None.

**Fixture.** `{"id": "F048", "book": "moby-dick", "chapter": 7, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}}}`

- The reader jumped here from chapter 7 by the contents: open chapter 7 first (place it there), then choose chapter 1 in contents; the "continue from" line shows.

<a id="f049"></a>
### F049 — back-toc-p

[picture](../frames/04-returning/F049-back-toc-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone at the first page of chapter 7 ("7 · The Chapel ∨"); the foot reads "continue from last position".

**Code.** As [F048](#f048).

**Condition in code.** "Continue from last position": `recentChapterReturn` matches this book and chapter, `readingPageIndex === 0`, not playing. "Back to reading": `notebookReturn` set for this book and edition, contents closed.

**Reach it.** Contents: open a chapter you have a saved place in (it opens at page 1). Notes & highlights: open an entry in another chapter.

**Change.** Points 1–3 under Change in [F048](#f048).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "continue from last position" | production | app/src/lab/LabApp.tsx:8329. production spells it "Continue from last position" |

**Data.** None.

**Fixture.** `{"id": "F049", "book": "moby-dick", "chapter": 7, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}}}`

- The reader jumped here from chapter 7 by the contents: open chapter 7 first (place it there), then choose chapter 1 in contents; the "continue from" line shows.

<a id="f050"></a>
### F050 — back-nh-mr

[picture](../frames/04-returning/F050-back-nh-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "From notes & highlights"

**Shows.** Margin reader in chapter 3 after opening a note from notes & highlights: the sentence "Better sleep with a sober cannibal than a drunken Christian" is highlighted in soft ochre; its gold note "1 your note" sits in the margin; at the foot of the sheet: "back to reading".

**Code.** As [F048](#f048).

**Condition in code.** "Continue from last position": `recentChapterReturn` matches this book and chapter, `readingPageIndex === 0`, not playing. "Back to reading": `notebookReturn` set for this book and edition, contents closed.

**Reach it.** Contents: open a chapter you have a saved place in (it opens at page 1). Notes & highlights: open an entry in another chapter.

**Change.** Points 1–3 under Change in [F048](#f048), then:

4. The opened passage keeps production's flash (notebookFlash, LabApp.tsx:6046) in the soft-ochre marker.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "back to reading" | production | app/src/lab/LabApp.tsx:978. production spells it "Back to reading" |

**Data.** None.

**Fixture.** `{"id": "F050", "book": "moby-dick", "chapter": 3, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {}}`

- The reader came here from an entry in Notes & highlights: open the panel, click an entry of chapter 1; "back to reading" shows.

<a id="f051"></a>
### F051 — wb-sp

[picture](../frames/04-returning/F051-wb-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Not signed in, a later day"

**Shows.** Signed-out reader back on a later day, spread at chapter 4: under the book "welcome back · you're where you left off on this device · create a free account".

**Code.**

- app/src/lab/LabSavePlaceBox.tsx:208-225 LabSavePlaceWelcome
- app/src/lab/labSavePlace.ts:126 welcomeBackDue() (signed out, later day, once a day, never first visit)
- app/src/lab/LabApp.tsx:2176-2177 welcomeBackOpen / showWelcomeBack, :7565-7569 (margin entry), :8224 (phone band)
- app/src/lab/labCopy.ts:99-101

**Condition in code.** `showWelcomeBack = welcomeBackOpen && savePlaceOn && !initialResolving && !readerLoadError`; drawn in the desktop margin (continuousReader) or as a band above the phone page. Not drawn in Two-page.

**Reach it.** Signed out: read on day 1, reopen the book on a later day.

**Change.**

1. Replace the tinted box by one quiet line: "welcome back · you're where you left off on this device · create a free account". Drop production's tail sentence.
2. Show it in all three layouts (production has none in Two-page).
3. It goes when the reader turns the page or scrolls on; once per day (production rule).
4. Quiet-line style: one line under the book (spread), at the foot of the sheet (margin reader) or in place of the foot (phone): italic serif in meta grey for the statement, the action in teal small caps. No pill, no box, no dismiss control.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "create a free account" | production | app/src/lab/labCopy.ts:97 savePlaceLink |

**Data.** None.

**Fixture.** `{"id": "F051", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"page": 2}}}`

- Guest returning to a book: no sheet opens; the book opens at the place (../DESIGN-RULES.md 15.x).

<a id="f052"></a>
### F052 — wb-mr

[picture](../frames/04-returning/F052-wb-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Margin reader"

**Shows.** Margin reader, chapter 4: the same welcome-back line centred at the foot of the sheet.

**Code.** As [F051](#f051).

**Condition in code.** `showWelcomeBack = welcomeBackOpen && savePlaceOn && !initialResolving && !readerLoadError`; drawn in the desktop margin (continuousReader) or as a band above the phone page. Not drawn in Two-page.

**Reach it.** Signed out: read on day 1, reopen the book on a later day.

**Change.** Everything under Change in [F051](#f051).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "create a free account" | production | app/src/lab/labCopy.ts:97 savePlaceLink |

**Data.** None.

**Fixture.** `{"id": "F052", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest"}}`

- Guest returning to a book: no sheet opens; the book opens at the place (../DESIGN-RULES.md 15.x).

<a id="f053"></a>
### F053 — wb-p

[picture](../frames/04-returning/F053-wb-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone, chapter 4: the foot reads "welcome back · create a free account".

**Code.** As [F051](#f051).

**Condition in code.** `showWelcomeBack = welcomeBackOpen && savePlaceOn && !initialResolving && !readerLoadError`; drawn in the desktop margin (continuousReader) or as a band above the phone page. Not drawn in Two-page.

**Reach it.** Signed out: read on day 1, reopen the book on a later day.

**Change.** Everything under Change in [F051](#f051), then:

5. Phone wording: "welcome back · create a free account" in place of the progress foot (replaces production's band above the page).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "create a free account" | production | app/src/lab/labCopy.ts:97 savePlaceLink |

**Data.** None.

**Fixture.** `{"id": "F053", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"account": "guest", "place": {"page": 2}}}`

- Guest returning to a book: no sheet opens; the book opens at the place (../DESIGN-RULES.md 15.x).

<a id="f054"></a>
### F054 — link-sp

[picture](../frames/04-returning/F054-link-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Mid-book, the shared passage explained"

**Shows.** First visit by link, spread: chapter 4 opens on the left page (book title, "CHAPTER 4.", "The Counterpane.", "⁂ primer · summary", engraved initial U); the words "counterpane was of patchwork" carry the first-pass marker and an explain card (label, ×, two-line answer, "Ask a follow-up" field) sits under the line; right page continues the chapter; the first-visit hint shows as a grey italic line under the book.

**Code.**

- app/src/lab/labSceneHandoff.ts:1-12 (/read/{book}/{scene} -> /reader?book=…&chapter=…#scene=explain&sel=…)
- app/src/lab/labReaderHandoff.ts
- app/src/lab/LabShareSheet.tsx + worker /api/share/{id} (shared passage links)
- app/src/lab/LabApp.tsx:2844 sharedHighlight

**Condition in code.** Deep link with a hash action: the reader opens at the chapter with Explain already running on the selection (`#scene=explain&sel=…`).

**Reach it.** Open /reader?book=moby-dick&chapter=4&edition=original-en#scene=explain&sel=<range> in a fresh profile.

**Change.**

1. A link into the middle of a book skips the title page and opens at the passage with its card open.
2. First-visit hint moves to the quiet-line position under the book when the page top is not a chapter-1 head.
3. Title page and introduction stay reachable from contents.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Highlight any passage to have it explained, simplified, or to ask about it." | production | app/src/i18n/readerCopy.ts:243 start.firstHintDesktop |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F054", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"firstVisit": true, "place": {"page": 0}, "ai": {"kind": "explain", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

- First visit from the library's demo hand-off: sessionStorage `tinct:lab-reader-handoff` carries the scene "explain" and the selected words.

<a id="chapter"></a>
## Chapter start & end (`chapter`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F055](#f055) | ai-primer | two-page spread | changed | S4 |
| [F056](#f056) | mr-primer | margin reader | changed | S4 |
| [F057](#f057) | k-primer-p | phone | changed | S4 |
| [F058](#f058) | end-spread | two-page spread | changed | S1 |
| [F059](#f059) | end-recap | two-page spread | changed | S4 |
| [F060](#f060) | mr-summary | margin reader | changed | S4 |
| [F061](#f061) | end-phone | phone | changed | S1 |
| [F062](#f062) | k-summary-p | phone | changed | S4 |

<a id="f055"></a>
### F055 — ai-primer

[picture](../frames/05-chapter/F055-ai-primer.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Primer under the chapter head"

**Erratum.** The rest of the spread fades to opacity .78 while a card is open (rule 5.6, MOTION M-15). See ../ERRATA.md.

**Shows.** Spread, chapter 1 opening on the right page: "primer · summary" is underlined (active) and a primer card hangs under it with a small pointer: "⁂ primer", ×, three sections (Where you are / Watch for / Words) and an "Ask a follow-up" field with mic, talk, send. The left page is blank; "0% of chapter" below.

**Code.**

- app/src/lab/LabChapterNotesSheet.tsx (Primer card / sheet)
- app/src/lab/LabApp.tsx:6310 openChapterNotes(), :997-998 chapterNotes / desktopChapterCards, :7678 <LabChapterNotesSheet>
- app/src/lab/LabChapterHeading.tsx:114-152 (start pills / chips "✧ Primer")
- app/src/lab/LabApp.tsx:7531-7536 margin start acts (Primer, Summary, Quiz me)
- app/src/primerParse.test.ts, app/src/companion/primerParse.ts, primerPrompt.ts
- app/src/i18n/readerCopy.ts:173,235 card.primer / start.primer

**Condition in code.** `openChapterNotes("primer", chapterNumber, "pill")` -> `chapterNotes.request.kind === "primer"`; margin reader: a margin card; two-page: a card (LabApp.tsx:8181); phone: bottom sheet.

**Reach it.** Click "Primer" at a chapter start (needs AI: signed in, or a guest with free actions left).

**Change.**

1. Chapter head line is "⁂ primer · summary" on every chapter, every layout. Remove "Before you start", "✧ Primer for Chapter 1", "Quiz me" and the "✧" glyph.
2. Primer card: label "⁂ primer", ×, section heads in teal small caps, body in serif, ask field "Ask a follow-up" with mic / talk / send at the foot.
3. No Premium lock or Premium wording on primer or summary: they are limited only by the AI allowance.
4. Spread: the card drops from the head line over the text; the text does not move.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "primer" | production | app/src/i18n/readerCopy.ts:173 card.primer. production spells it "Primer" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.**

- Primer sections. The design shows "Where you are", "Watch for", "Words"; production's primer for a first chapter uses run-in heads such as "In Moby-Dick", "How it's built", "Watch for" (primerPrompt.ts). Keep production's section data; render whatever heads the primer returns in this style.

**Fixture.** `{"id": "F055", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "ai": {"kind": "primer", "mode": "done"}}}`

<a id="f056"></a>
### F056 — mr-primer

[picture](../frames/05-chapter/F056-mr-primer.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Margin reader: primer in the margin"

**Shows.** Margin reader, top of chapter 1: "primer · summary" underlined; the primer card sits in the notes column level with the chapter head (same content and ask field).

**Code.** As [F055](#f055).

**Condition in code.** `openChapterNotes("primer", chapterNumber, "pill")` -> `chapterNotes.request.kind === "primer"`; margin reader: a margin card; two-page: a card (LabApp.tsx:8181); phone: bottom sheet.

**Reach it.** Click "Primer" at a chapter start (needs AI: signed in, or a guest with free actions left).

**Change.** Points 1–3 under Change in [F055](#f055), then:

4. Margin reader: the primer lands as a margin card level with the chapter head.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "primer" | production | app/src/i18n/readerCopy.ts:173 card.primer. production spells it "Primer" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** As [F055](#f055).

**Fixture.** `{"id": "F056", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"ai": {"kind": "primer", "mode": "done"}}}`

<a id="f057"></a>
### F057 — k-primer-p

[picture](../frames/05-chapter/F057-k-primer-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone, chapter 1: the page and the top bar are dimmed by the scrim; a bottom card with a grab handle shows "⁂ primer", ×, the three sections and the ask field.

**Code.** As [F055](#f055).

**Condition in code.** `openChapterNotes("primer", chapterNumber, "pill")` -> `chapterNotes.request.kind === "primer"`; margin reader: a margin card; two-page: a card (LabApp.tsx:8181); phone: bottom sheet.

**Reach it.** Click "Primer" at a chapter start (needs AI: signed in, or a guest with free actions left).

**Change.** Points 1–3 under Change in [F055](#f055), then:

4. Phone: bottom card with grab handle; page and top bar dim under the scrim.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "primer" | production | app/src/i18n/readerCopy.ts:173 card.primer. production spells it "Primer" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** As [F055](#f055).

**Fixture.** `{"id": "F057", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "ai": {"kind": "primer", "mode": "done"}}}`

<a id="f058"></a>
### F058 — end-spread

[picture](../frames/05-chapter/F058-end-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Next chapter faces: no link needed"

**Shows.** Spread where chapter 1 ends on the left page (last paragraph, ⁂, "summary", hairline, the quiet account line) and chapter 2 opens on the right page (book title, "CHAPTER 2.", "The Carpet-Bag.", "⁂ primer · summary", engraved initial I); folios 10-11; "100% of chapter".

**Code.**

- app/src/lab/LabChapterEnd.tsx:30-50 (Summary, Quiz me, Next chapter →, finished card, save-place box)
- app/src/lab/LabApp.tsx:8316 <LabChapterEnd>
- app/src/lab/labChapterEndPaging.ts
- app/src/lab/LabSavePlaceBox.tsx (LabSavePlaceChapterEnd)
- app/src/i18n/readerCopy.ts:247-252 end.*
- app/src/lab/labCopy.ts:94-97 savePlace*

**Condition in code.** Last page / end of a chapter: `<LabChapterEnd hasNext recap>`; signed out and `savePlaceOn`: the save-your-place box under the actions.

**Reach it.** Read to the end of chapter 1, signed out.

**Change.**

1. Chapter end is a teal ⁂ over "summary · next chapter →" in teal small caps. Remove "Quiz me" (uploaded PDFs keep it, F335).
2. Signed out: one quiet line under a short hairline, "keep your place on every device · create a free account". It replaces production's box and its longer sentence ("You finished your first chapter of {book}. Keep your place on every device and try the AI companion and audio free for a month: create a free account").
3. On the spread, drop "next chapter →" when the next chapter faces the end on the right page: the line is just "summary".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "keep your place on every device · create a free account" | new |  |
| "create a free account" | production | app/src/lab/labCopy.ts:97 savePlaceLink |
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "100% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F058", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"paragraph": 14}}}`

<a id="f059"></a>
### F059 — end-recap

[picture](../frames/05-chapter/F059-end-recap.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Summary"

**Shows.** The same end spread with the summary open: a card ("⁂ summary", ×, two short paragraphs, "Ask a follow-up" field) stands above the underlined "summary" link with its pointer down to it, covering the last lines of the chapter.

**Code.** As [F058](#f058), plus:

- app/src/recapSummary.ts, app/src/lab/useRecapPreparation.ts
- app/src/lab/LabApp.tsx:6310 openChapterNotes(kind, chapter, from, "summary", "end")

**Condition in code.** Last page / end of a chapter: `<LabChapterEnd hasNext recap>`; signed out and `savePlaceOn`: the save-your-place box under the actions.

**Reach it.** Read to the end of chapter 1, signed out.

**Change.** Points 1–2 under Change in [F058](#f058), then:

3. Summary card label "⁂ summary" (production card.summary "Summary"); never "Summary and Recap".
4. Spread: the card opens above the link when there is no room below.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "100% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F059", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"paragraph": 14}, "ai": {"kind": "summary", "mode": "done"}}}`

<a id="f060"></a>
### F060 — mr-summary

[picture](../frames/05-chapter/F060-mr-summary.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Summary in the margin"

**Shows.** Margin reader at the end of chapter 1: ⁂, "summary · next chapter →" with "summary" underlined; the summary card sits in the notes column level with the chapter end; below, the next sheet starts chapter 2.

**Code.** As [F058](#f058).

**Condition in code.** Last page / end of a chapter: `<LabChapterEnd hasNext recap>`; signed out and `savePlaceOn`: the save-your-place box under the actions.

**Reach it.** Read to the end of chapter 1, signed out.

**Change.** Points 1–2 under Change in [F058](#f058), then:

3. Margin reader: the summary lands as a margin card level with the chapter-end line.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "next chapter" | production | app/src/i18n/readerCopy.ts:252 end.next. production spells it "Next chapter" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F060", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"paragraph": 14}, "ai": {"kind": "summary", "mode": "done"}}}`

<a id="f061"></a>
### F061 — end-phone

[picture](../frames/05-chapter/F061-end-phone.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Chapter end"

**Shows.** Phone, last page of chapter 1: final paragraph, ⁂, "summary · next chapter →", hairline, the quiet account line on two centred lines; foot "page 20 of 20 · 100% of chapter".

**Code.** As [F058](#f058).

**Condition in code.** Last page / end of a chapter: `<LabChapterEnd hasNext recap>`; signed out and `savePlaceOn`: the save-your-place box under the actions.

**Reach it.** Read to the end of chapter 1, signed out.

**Change.** Points 1–2 under Change in [F058](#f058).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "summary · next chapter →" | new | Made from production's "Summary" (readerCopy.ts:174 card.summary) and "Next chapter" (readerCopy.ts:252 end.next). |
| "keep your place on every device · create a free account" | new |  |
| "create a free account" | production | app/src/lab/labCopy.ts:97 savePlaceLink |
| "page 20 of 20 · 100% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Data.** None.

**Fixture.** `{"id": "F061", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"account": "guest", "place": {"paragraph": 14}}}`

<a id="f062"></a>
### F062 — k-summary-p

[picture](../frames/05-chapter/F062-k-summary-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Summary"

**Shows.** The same phone page with the summary open as a bottom card: grab handle, "⁂ summary", ×, two paragraphs, ask field; page and top bar dimmed.

**Code.** As [F058](#f058).

**Condition in code.** Last page / end of a chapter: `<LabChapterEnd hasNext recap>`; signed out and `savePlaceOn`: the save-your-place box under the actions.

**Reach it.** Read to the end of chapter 1, signed out.

**Change.** Points 1–2 under Change in [F058](#f058), then:

3. Phone: summary opens as a bottom card; the top bar dims with the page.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "summary · next chapter →" | new | As above. |
| "page 20 of 20 · 100% of chapter" | new | As above. |
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F062", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"paragraph": 14}, "ai": {"kind": "summary", "mode": "done"}}}`

<a id="marking"></a>
## Selecting & marking (`marking`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F063](#f063) | sel-spread | two-page spread | changed | S3 |
| [F064](#f064) | sel-margin | margin reader | changed | S3 |
| [F065](#f065) | sel-phone | phone | changed | S3 |
| [F066](#f066) | more-spread | two-page spread | changed | S3 |
| [F067](#f067) | more-saved-spread | two-page spread | changed | S3 |
| [F068](#f068) | more-phone | phone | changed | S3 |
| [F069](#f069) | hl-spread | two-page spread | restyle | S3 |
| [F070](#f070) | hl-spread-pick | two-page spread | changed | S3 |
| [F071](#f071) | hl-margin | margin reader | changed | S3 |
| [F072](#f072) | hl-phone | phone | changed | S3 |
| [F073](#f073) | hl-phone-dark | phone | restyle | S3 |
| [F074](#f074) | hl-zoom-d | two-page spread | restyle | S3 |
| [F075](#f075) | hl-zoom-p | phone | restyle | S3 |
| [F076](#f076) | hl-zoom-p2 | phone | restyle | S3 |
| [F077](#f077) | nt-mine | two-page spread | changed | S3 |
| [F078](#f078) | nt-write | two-page spread | changed | S3 |
| [F079](#f079) | mn-gold-open | margin reader | changed | S3 |
| [F080](#f080) | ph-gold | phone | changed | S3 |
| [F081](#f081) | ph-gold-open | phone | changed | S3 |
| [F082](#f082) | nt-stack-sp | two-page spread | new | S3 |
| [F083](#f083) | nt-long-sp | two-page spread | changed | S3 |
| [F084](#f084) | nt-break-sp | two-page spread | changed | S3 |
| [F085](#f085) | nt-undo-sp | two-page spread | changed | S3 |
| [F086](#f086) | nt-undo-mr | margin reader | changed | S3 |
| [F087](#f087) | nt-undo-p | phone | changed | S3 |
| [F088](#f088) | ex-spread | two-page spread | changed | S4 |
| [F089](#f089) | mr-explain | margin reader | restyle | S4 |
| [F090](#f090) | ex-phone | phone | restyle | S4 |
| [F091](#f091) | define-sp | two-page spread | changed | S3 |
| [F092](#f092) | define-mr | margin reader | changed | S3 |
| [F093](#f093) | define-p | phone | changed | S3 |
| [F094](#f094) | ev-look-sp | two-page spread | changed | S4 |
| [F095](#f095) | ev-sp | two-page spread | changed | S4 |
| [F096](#f096) | cp-mr | margin reader | restyle | S4 |
| [F097](#f097) | share-desk | two-page spread | restyle | S3 |
| [F098](#f098) | shared-open-spread | two-page spread | restyle | S6 |
| [F099](#f099) | share-phone | phone | restyle | S3 |
| [F100](#f100) | shared-q-phone | phone | changed | S6 |
| [F101](#f101) | shared-open-phone | phone | restyle | S6 |

<a id="f063"></a>
### F063 — sel-spread

[picture](../frames/06-marking/F063-sel-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Spread"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Spread pages 2-3: the sentence "Circumambulate the city of a dreamy Sabbath afternoon." is selected with the thin first-pass marker; a paper-coloured bar floats above it: "⁂ Ask", "Explain", "Simplify", "···", a highlighter icon and a note icon. Margin note numbers 1-6 sit in the outer margins.

**Code.**

- app/src/components/reader/SelectionPopup.tsx:460-481 (desktop bar state and More rows), :464-468 moreRows
- app/src/components/reader/SelectionDeskBar.tsx:20-32 DeskMoreId / DESK_MORE_ROWS, :35-37 DESK_SWATCH, :279-333 bar buttons (lab-dbar-*), :363-378 More menu (lab-desk-more, lab-dmore-{id})
- app/src/components/reader/selectionDeskBar.css (dark bar)
- app/src/lab/LabApp.tsx:9087 <SelectionPopup>
- app/src/i18n/readerCopy.ts:126-156 bar.* and more.*

**Condition in code.** `darkDesk && (popupMode === "main" || popupMode === "colors")` with `barState = "menu"` (fresh selection) in SelectionPopup.tsx:460-461.

**Reach it.** Desktop: drag across a sentence. The bar appears above the selection.

**Change.**

1. Bar surface: light paper card with a hairline border and soft shadow (production bar is dark). Order: ⁂ Ask · Explain · Simplify · ··· | highlighter | note.
2. The selected words carry the thin first-pass marker (a pale ochre wash, no hand-drawn edge) while the bar is open; it fades when the bar closes without highlighting.
3. Remove the Listen (▶) button from the selection bar: listening from a passage starts from the audio ribbon.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Simplify" | production | app/src/i18n/readerCopy.ts:129 bar.simplify |

**Data.** None.

**Fixture.** `{"id": "F063", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"2\"]", "from": 0, "to": 54}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}]}}`

<a id="f064"></a>
### F064 — sel-margin

[picture](../frames/06-marking/F064-sel-margin.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Margin reader"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader: the same bar over a selection with the More list open under it: "Evaluate" and "Counterpoint" (each with ⁂ and a hint line), a divider, "Copy", "Share as image", "Define" (dimmed, hint "One word at a time") and "Show page". A folded margin note "1 explain" sits in the notes column.

**Code.** As [F063](#f063).

**Condition in code.** `moreOpen` true in SelectionDeskBar (button `lab-dbar-more`); rows from SelectionPopup.tsx:464-468.

**Reach it.** Select a sentence, click "···".

**Change.** Everything under Change in [F063](#f063), then:

4. More is one fixed list in every layout, in this order: Evaluate, Counterpoint (AI rows, each with a teal ⁂), divider, Copy, Share as image, Define, Show page.
5. Remove "Quiz me" (DeskMoreId quiz) and "People so far" (gallery) from the list.
6. Add Define to the list (production removed it: SelectionPopup.tsx:465). For a selection of more than one word the row is dimmed, not clickable, hint "One word at a time". Production's single click on a word still opens Define.
7. "Share as image" shows for any selection (production shows it only on a saved highlight: SelectionPopup.tsx:467). Choosing it on a fresh selection saves the highlight first, then opens the share sheet.
8. "Show page" shows only when the book has page scans (production rule `onShowPage`); otherwise the row is absent.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Simplify" | production | app/src/i18n/readerCopy.ts:129 bar.simplify |
| "Evaluate" | production | app/src/i18n/readerCopy.ts:142 more.factcheck |
| "Does it still hold? Searches the web" | production | app/src/i18n/readerCopy.ts:150 more.factcheckHint |
| "Counterpoint" | production | app/src/i18n/readerCopy.ts:143 more.counterpoint |
| "The strongest objection to it" | production | app/src/i18n/readerCopy.ts:151 more.counterpointHint |
| "Copy" | production | app/src/i18n/readerCopy.ts:146 more.copy |
| "The passage, to paste elsewhere" | production | app/src/i18n/readerCopy.ts:154 more.copyHint |
| "Share as image" | production | app/src/i18n/readerCopy.ts:147 more.share |
| "A card with the passage and the book" | new |  |
| "Define" | production | app/src/i18n/readerCopy.ts:141 more.define |
| "One word at a time" | new |  |
| "Show page" | production | app/src/i18n/readerCopy.ts:148 more.page |
| "Where this sits in the printed book" | new |  |

**Wording rulings.**

- "The quote as a card to post" (production more.shareHint) wins over the design's "A card with the passage and the book".
- "This passage on its original page" (production more.pageHint) wins over the design's "Where this sits in the printed book".
- "One word at a time" is new copy (production has no disabled Define row).

**Data.** None.

**Fixture.** `{"id": "F064", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"1\"]", "from": 0, "to": 48}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "click", "target": "[data-testid=\"nr-selection-more\"]"}]}}`

<a id="f065"></a>
### F065 — sel-phone

[picture](../frames/06-marking/F065-sel-phone.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone: two rows"

**Erratum.** Soft ochre first, then production's colours in production's order (as F067, F072) (rule 11.4). 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, page 3: a passage is selected (first-pass marker); a paper card in two rows sits over it. Row 1: "⁂ Ask", "Explain", "Simplify", "···". Row 2: five colour dots (lavender, sky, sage, rose, ochre) and a pencil (note) icon. The page behind keeps its full strength while only the selection bar is up.

**Code.**

- app/src/lab/marginPhone/LabPhoneBar.tsx:170 lab-phone-bar, :180-205 buttons (lab-pbar-*), :209-212 More menu (lab-phone-more, lab-pmore-{id})
- app/src/lab/LabApp.tsx:9019 <LabPhoneBar>
- app/src/i18n/readerCopy.ts:126-156 bar.* and more.*

**Condition in code.** LabPhoneBar `data-state="menu"` (LabPhoneBar.tsx:171). Production draws one row; the colours appear only after the passage is highlighted (`paletteOpen`).

**Reach it.** Phone: press and hold a passage.

**Change.**

1. Phone bar is two rows on a paper card. Row 1: ⁂ Ask · Explain · Simplify · ···. Row 2: the five colour dots then the note icon. Tapping a dot highlights in that colour at once.
2. Remove the Listen button and the single highlighter button from the phone bar.
3. The bar never covers the selected lines: it sits above the selection, or below when there is no room above.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Simplify" | production | app/src/i18n/readerCopy.ts:129 bar.simplify |

**Data.** None.

**Fixture.** `{"id": "F065", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"2\"]", "from": 475, "to": 599, "via": "range"}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}]}}`

<a id="f066"></a>
### F066 — more-spread

[picture](../frames/06-marking/F066-more-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "One fixed list"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Spread, chapter 1 opening (right page): a selection in the first paragraph with the bar above it and the More list open below the bar (Evaluate, Counterpoint, Copy, Share as image, Define dimmed, Show page).

**Code.** As [F063](#f063).

**Condition in code.** As F064, in Two-page (`desktopPaging`).

**Reach it.** Two-page layout: select a sentence, click "···".

**Change.** Everything under Change in [F064](#f064).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Simplify" | production | app/src/i18n/readerCopy.ts:129 bar.simplify |
| "Evaluate" | production | app/src/i18n/readerCopy.ts:142 more.factcheck |
| "Does it still hold? Searches the web" | production | app/src/i18n/readerCopy.ts:150 more.factcheckHint |
| "Counterpoint" | production | app/src/i18n/readerCopy.ts:143 more.counterpoint |
| "The strongest objection to it" | production | app/src/i18n/readerCopy.ts:151 more.counterpointHint |
| "Copy" | production | app/src/i18n/readerCopy.ts:146 more.copy |
| "The passage, to paste elsewhere" | production | app/src/i18n/readerCopy.ts:154 more.copyHint |
| "Share as image" | production | app/src/i18n/readerCopy.ts:147 more.share |
| "A card with the passage and the book" | new |  |
| "Define" | production | app/src/i18n/readerCopy.ts:141 more.define |
| "One word at a time" | new |  |
| "Show page" | production | app/src/i18n/readerCopy.ts:148 more.page |
| "Where this sits in the printed book" | new |  |

**Wording rulings.**

- "The quote as a card to post" (production more.shareHint) wins over the design's "A card with the passage and the book".
- "This passage on its original page" (production more.pageHint) wins over the design's "Where this sits in the printed book".
- "One word at a time" is new copy (production has no disabled Define row).

**Data.** None.

**Fixture.** `{"id": "F066", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"0\"]", "from": 0, "to": 16}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "click", "target": "[data-testid=\"nr-selection-more\"]"}]}}`

<a id="f067"></a>
### F067 — more-saved-spread

[picture](../frames/06-marking/F067-more-saved-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "A saved highlight: Simplify and Remove"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Spread: a saved soft-ochre highlight is clicked. The bar reads "⁂ Ask", "Explain", "Simplify", "···", then five colour dots (ochre ringed as current, rose, sage, sky, lavender), a note icon and the word "Remove"; the More list is open under it.

**Code.** As [F063](#f063).

**Condition in code.** `barState = "existing"` (`openedOnMark.current.existing`, SelectionPopup.tsx:461): the click landed on a saved highlight. Production shows Ask, Explain, colours, note, More, and a bare × (`lab-dbar-remove`, SelectionDeskBar.tsx:302).

**Reach it.** Highlight a sentence, then click it.

**Change.**

1. Bar surface: light paper card with a hairline border and soft shadow (production bar is dark). Order: ⁂ Ask · Explain · Simplify · ··· | highlighter | note.
2. Saved-highlight bar: the same four words, then the five colour dots (current colour ringed), the note icon, then the word "Remove" in place of production's × button.
3. Add Simplify to the saved-highlight bar (production omits it there).
4. More is one fixed list in every layout, in this order: Evaluate, Counterpoint (AI rows, each with a teal ⁂), divider, Copy, Share as image, Define, Show page.
5. Remove "Quiz me" (DeskMoreId quiz) and "People so far" (gallery) from the list.
6. Add Define to the list (production removed it: SelectionPopup.tsx:465). For a selection of more than one word the row is dimmed, not clickable, hint "One word at a time". Production's single click on a word still opens Define.
7. "Share as image" shows for any selection (production shows it only on a saved highlight: SelectionPopup.tsx:467). Choosing it on a fresh selection saves the highlight first, then opens the share sheet.
8. "Show page" shows only when the book has page scans (production rule `onShowPage`); otherwise the row is absent.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Simplify" | production | app/src/i18n/readerCopy.ts:129 bar.simplify |
| "Remove" | new | Production removes a highlight with a bare bin icon (aria label "Remove highlight"); the design uses the word (../DESIGN-RULES.md 11.5). |
| "Evaluate" | production | app/src/i18n/readerCopy.ts:142 more.factcheck |
| "Does it still hold? Searches the web" | production | app/src/i18n/readerCopy.ts:150 more.factcheckHint |
| "Counterpoint" | production | app/src/i18n/readerCopy.ts:143 more.counterpoint |
| "The strongest objection to it" | production | app/src/i18n/readerCopy.ts:151 more.counterpointHint |
| "Copy" | production | app/src/i18n/readerCopy.ts:146 more.copy |
| "The passage, to paste elsewhere" | production | app/src/i18n/readerCopy.ts:154 more.copyHint |
| "Share as image" | production | app/src/i18n/readerCopy.ts:147 more.share |
| "A card with the passage and the book" | new |  |
| "Define" | production | app/src/i18n/readerCopy.ts:141 more.define |
| "One word at a time" | new |  |
| "Show page" | production | app/src/i18n/readerCopy.ts:148 more.page |
| "Where this sits in the printed book" | new |  |

**Wording rulings.**

- "The quote as a card to post" (production more.shareHint) wins over the design's "A card with the passage and the book".
- "This passage on its original page" (production more.pageHint) wins over the design's "Where this sits in the printed book".
- "One word at a time" is new copy (production has no disabled Define row).
- "Remove" (visible word) is new; production's `bar.removeHighlight` "Remove highlight" stays as its tooltip and accessible name.

**Data.** None.

**Fixture.** `{"id": "F067", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "gold", "strength": "full"}], "steps": [{"do": "click", "target": "[data-testid=\"nr-mark\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "click", "target": "[data-testid=\"nr-selection-more\"]"}]}}`

<a id="f068"></a>
### F068 — more-phone

[picture](../frames/06-marking/F068-more-phone.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Phone: the page and top bar are dimmed; a bottom card with a grab handle is headed "more" with ×, quotes the selected passage in italics (one line, truncated), then lists Evaluate, Counterpoint, a divider, Copy, Share as image, Define (dimmed, "One word at a time") and Show page, each with its hint line.

**Code.**

- app/src/lab/marginPhone/LabPhoneBar.tsx:170 lab-phone-bar, :180-205 buttons (lab-pbar-*), :209-212 More menu (lab-phone-more, lab-pmore-{id})
- app/src/lab/LabApp.tsx:9019 <LabPhoneBar>
- app/src/i18n/readerCopy.ts:126-156 bar.* and more.*

**Condition in code.** LabPhoneBar `moreOpen` (LabPhoneBar.tsx:209). Production draws a small pop-up menu attached to the bar, with no hints.

**Reach it.** Phone: press and hold a passage, tap "···".

**Change.**

1. Phone More opens as a bottom card (grab handle, label "more", ×, the quoted passage cut to two lines with "…"), not a pop-up menu.
2. More is one fixed list in every layout, in this order: Evaluate, Counterpoint (AI rows, each with a teal ⁂), divider, Copy, Share as image, Define, Show page.
3. Remove "Quiz me" (DeskMoreId quiz) and "People so far" (gallery) from the list.
4. Add Define to the list (production removed it: SelectionPopup.tsx:465). For a selection of more than one word the row is dimmed, not clickable, hint "One word at a time". Production's single click on a word still opens Define.
5. "Share as image" shows for any selection (production shows it only on a saved highlight: SelectionPopup.tsx:467). Choosing it on a fresh selection saves the highlight first, then opens the share sheet.
6. "Show page" shows only when the book has page scans (production rule `onShowPage`); otherwise the row is absent.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | As above. |
| "more" | production | app/src/i18n/readerCopy.ts:130 bar.more. production spells it "More" |
| "Evaluate" | production | app/src/i18n/readerCopy.ts:142 more.factcheck |
| "Does it still hold? Searches the web" | production | app/src/i18n/readerCopy.ts:150 more.factcheckHint |
| "Counterpoint" | production | app/src/i18n/readerCopy.ts:143 more.counterpoint |
| "The strongest objection to it" | production | app/src/i18n/readerCopy.ts:151 more.counterpointHint |
| "Copy" | production | app/src/i18n/readerCopy.ts:146 more.copy |
| "The passage, to paste elsewhere" | production | app/src/i18n/readerCopy.ts:154 more.copyHint |
| "Share as image" | production | app/src/i18n/readerCopy.ts:147 more.share |
| "A card with the passage and the book" | new |  |
| "Define" | production | app/src/i18n/readerCopy.ts:141 more.define |
| "One word at a time" | new |  |
| "Show page" | production | app/src/i18n/readerCopy.ts:148 more.page |
| "Where this sits in the printed book" | new |  |

**Wording rulings.**

- "The quote as a card to post" (production more.shareHint) wins over the design's "A card with the passage and the book".
- "This passage on its original page" (production more.pageHint) wins over the design's "Where this sits in the printed book".
- "One word at a time" is new copy (production has no disabled Define row).

**Data.** None.

**Fixture.** `{"id": "F068", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"2\"]", "from": 475, "to": 599, "via": "range"}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "click", "target": "[data-testid=\"nr-selection-more\"]"}]}}`

<a id="f069"></a>
### F069 — hl-spread

[picture](../frames/06-marking/F069-hl-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Soft ochre by default"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Spread pages 2-3 with five saved highlights in the hand-applied marker: rose, soft ochre, sky and lavender on the left page, sage on the right. Margin note numbers 1-6.

**Code.**

- app/src/lab/careHighlight.ts:17 CARE_INKS, :29 CARE_INKS_NIGHT, :66 careStroke(), :104 careStrokeBox() (the hand-applied marker stroke)
- app/src/types/index.ts:296-298 HighlightColor and HIGHLIGHT_COLORS; app/src/lab/marginPhone/LabPhoneBar.tsx lastHighlightColor()
- app/src/lab/highlightColours.test.ts
- app/src/components/reader/SelectionDeskBar.tsx:35-37 DESK_SWATCH, :279 lab-dbar-color-{key}
- app/src/i18n/readerCopy.ts:157-161 color.*

**Condition in code.** Saved highlights in `highlightsApi.allHighlights` for this chapter and edition; drawn by careStroke().

**Reach it.** Highlight five sentences, one in each colour.

**Change.**

1. Rename the default colour gold to soft ochre and make it the first dot. Keep the storage key `gold` so saved highlights keep their colour.
2. Marker colours (light themes) and night values: see ../DESIGN-RULES.md (highlight inks). The stroke keeps production's uneven hand-applied edge (careStroke).
3. Two strengths: the thin first-pass wash while selecting or while a card is open on unsaved text; the full stroke only once highlighted or noted.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F069", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "rose", "strength": "full"}, {"paragraph": 2, "from": 0, "to": 54, "color": "gold", "strength": "full"}, {"paragraph": 2, "from": 249, "to": 272, "color": "sky", "strength": "full"}, {"paragraph": 2, "from": 527, "to": 543, "color": "lavender", "strength": "full"}, {"paragraph": 3, "from": 105, "to": 166, "color": "sage", "strength": "full"}]}}`

<a id="f070"></a>
### F070 — hl-spread-pick

[picture](../frames/06-marking/F070-hl-spread-pick.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Five colours"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** The same spread with the bar open on the sage highlight: the colour dots show sage ringed and the tooltip "Sage" over it; note icon and "Remove" at the right.

**Code.** As [F069](#f069).

**Condition in code.** `barState = "existing"`; colour buttons carry `aria-label={t("color.<key>")}` (SelectionDeskBar.tsx:279).

**Reach it.** Click a saved highlight and hover a colour dot.

**Change.** Everything under Change in [F069](#f069), then:

4. Colour dots show their name as a tooltip on hover (production has the name only as an accessible label).
5. "Remove" as a word (see F067).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Simplify" | production | app/src/i18n/readerCopy.ts:129 bar.simplify |
| "Remove" | new | As above. |
| "Sage" | production | app/src/i18n/readerCopy.ts:159 color.sage |

**Data.** None.

**Fixture.** `{"id": "F070", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "rose", "strength": "full"}, {"paragraph": 2, "from": 0, "to": 54, "color": "gold", "strength": "full"}, {"paragraph": 2, "from": 249, "to": 272, "color": "sky", "strength": "full"}, {"paragraph": 2, "from": 527, "to": 543, "color": "lavender", "strength": "full"}, {"paragraph": 3, "from": 105, "to": 166, "color": "sage", "strength": "full"}], "steps": [{"do": "click", "target": "[data-testid=\"nr-mark\"]", "index": 4}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "hover", "target": "[data-testid=\"nr-selection-color-sage\"]"}]}}`

<a id="f071"></a>
### F071 — hl-margin

[picture](../frames/06-marking/F071-hl-margin.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Margin reader"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, top of chapter 1, with a sky and a soft-ochre highlight; the bar is open on the ochre one and the tooltip "Remove highlight" shows over "Remove".

**Code.** As [F069](#f069).

**Condition in code.** `barState = "existing"`; `lab-dbar-remove` title is `bar.removeHighlight` (SelectionDeskBar.tsx:302).

**Reach it.** Click a saved highlight and hover "Remove".

**Change.** Everything under Change in [F069](#f069), then:

4. "Remove" as a word with tooltip "Remove highlight" (production bar.removeHighlight).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Simplify" | production | app/src/i18n/readerCopy.ts:129 bar.simplify |
| "Remove" | new | As above. |
| "Remove highlight" | production | app/src/i18n/readerCopy.ts:133 bar.removeHighlight |

**Data.** None.

**Fixture.** `{"id": "F071", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "sky", "strength": "full"}, {"paragraph": 2, "from": 0, "to": 54, "color": "gold", "strength": "full"}], "steps": [{"do": "click", "target": "[data-testid=\"nr-mark\"]", "index": 1}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "hover", "target": "[data-testid=\"nr-selection-remove\"]"}]}}`

<a id="f072"></a>
### F072 — hl-phone

[picture](../frames/06-marking/F072-hl-phone.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, page 3, with ochre, rose and sage highlights; the two-row card is open on the sage one. Row 1: "⁂ Ask", "Explain", "Simplify", "···". Row 2: ochre, rose, sage (ringed), sky, lavender dots, a pencil icon and "Remove".

**Code.**

- app/src/lab/marginPhone/LabPhoneBar.tsx:170 lab-phone-bar, :180-205 buttons (lab-pbar-*), :209-212 More menu (lab-phone-more, lab-pmore-{id})
- app/src/lab/LabApp.tsx:9019 <LabPhoneBar>
- app/src/i18n/readerCopy.ts:126-156 bar.* and more.*
- app/src/lab/careHighlight.ts:17 CARE_INKS, :29 CARE_INKS_NIGHT, :66 careStroke(), :104 careStrokeBox() (the hand-applied marker stroke)
- app/src/types/index.ts:296-298 HighlightColor and HIGHLIGHT_COLORS; app/src/lab/marginPhone/LabPhoneBar.tsx lastHighlightColor()
- app/src/lab/highlightColours.test.ts
- app/src/components/reader/SelectionDeskBar.tsx:35-37 DESK_SWATCH, :279 lab-dbar-color-{key}
- app/src/i18n/readerCopy.ts:157-161 color.*

**Condition in code.** LabPhoneBar `existingColor && paletteOpen` -> `data-state="existing"` (LabPhoneBar.tsx:171,178).

**Reach it.** Phone: tap a saved highlight.

**Change.**

1. Phone saved-highlight bar: same two rows as F065 with the current colour ringed and the word "Remove" at the end of row 2 (production: one row with a bare ×, and no Simplify).
2. Rename the default colour gold to soft ochre and make it the first dot. Keep the storage key `gold` so saved highlights keep their colour.
3. Marker colours (light themes) and night values: see ../DESIGN-RULES.md (highlight inks). The stroke keeps production's uneven hand-applied edge (careStroke).
4. Two strengths: the thin first-pass wash while selecting or while a card is open on unsaved text; the full stroke only once highlighted or noted.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | As above. |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Simplify" | production | app/src/i18n/readerCopy.ts:129 bar.simplify |
| "Remove" | new | As above. |

**Data.** None.

**Fixture.** `{"id": "F072", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "gold", "strength": "full"}, {"paragraph": 2, "from": 0, "to": 54, "color": "rose", "strength": "full"}, {"paragraph": 2, "from": 249, "to": 272, "color": "sage", "strength": "full"}], "steps": [{"do": "click", "target": "[data-testid=\"nr-mark\"]", "index": 2}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}]}}`

<a id="f073"></a>
### F073 — hl-phone-dark

[picture](../frames/06-marking/F073-hl-phone-dark.png) · phone 390x844 · phone · theme Dark · edition original-en · **restyle** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone, Dark"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** The same phone page in the dark theme, no bar: ochre, rose and sage highlights drawn as darker, low-chroma strokes under light text.

**Code.** As [F069](#f069).

**Condition in code.** Dark theme: careStroke() takes CARE_INKS_NIGHT (careHighlight.ts:29).

**Reach it.** Highlight five sentences, one in each colour.

**Change.**

1. Night marker inks: see ../DESIGN-RULES.md. Text keeps its dark-theme ink over the stroke.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | As above. |

**Data.** None.

**Fixture.** `{"id": "F073", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "dark", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "gold", "strength": "full"}, {"paragraph": 2, "from": 0, "to": 54, "color": "rose", "strength": "full"}, {"paragraph": 2, "from": 249, "to": 272, "color": "sage", "strength": "full"}]}}`

<a id="f074"></a>
### F074 — hl-zoom-d

[picture](../frames/06-marking/F074-hl-zoom-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S3 selecting, highlights, notes, cards, share · compare: manual

Caption on the board: "Marker on paper"

**Shows.** Close-up of the spread at about three times size: soft-ochre, rose and sage marker strokes over justified text, each line of a stroke with slightly uneven ends and a small overlap past the first and last letters.

**Code.** As [F069](#f069).

**Condition in code.** Saved highlights in `highlightsApi.allHighlights` for this chapter and edition; drawn by careStroke().

**Reach it.** Highlight five sentences, one in each colour.

**Change.** Everything under Change in [F069](#f069), then:

4. Stroke geometry is production's careStrokeBox(): keep it.

**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Data.** None.

**Fixture.** `{"id": "F074", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 3}, "state": {"place": {"page": 1}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "gold", "strength": "full"}, {"paragraph": 2, "from": 0, "to": 54, "color": "rose", "strength": "full"}, {"paragraph": 2, "from": 249, "to": 272, "color": "sage", "strength": "full"}]}}`

- The picture is a 3× enlargement of part of the page: render at scale 3 and clip to the marked passage.

<a id="f075"></a>
### F075 — hl-zoom-p

[picture](../frames/06-marking/F075-hl-zoom-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S3 selecting, highlights, notes, cards, share · compare: manual

Caption on the board: "Phone"

**Shows.** Close-up of the phone page: rose and soft-ochre strokes with the same uneven edges; the ochre stroke runs over three lines.

**Code.** As [F069](#f069).

**Condition in code.** Saved highlights in `highlightsApi.allHighlights` for this chapter and edition; drawn by careStroke().

**Reach it.** Highlight five sentences, one in each colour.

**Change.** Everything under Change in [F069](#f069).


**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Data.** None.

**Fixture.** `{"id": "F075", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 3}, "state": {"place": {"page": 2}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "rose", "strength": "full"}, {"paragraph": 2, "from": 0, "to": 54, "color": "gold", "strength": "full"}]}}`

- The picture is a 3× enlargement of part of the page: render at scale 3 and clip to the marked passage.

<a id="f076"></a>
### F076 — hl-zoom-p2

[picture](../frames/06-marking/F076-hl-zoom-p2.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S3 selecting, highlights, notes, cards, share · compare: manual

Caption on the board: "Phone, another passage"

**Shows.** A second phone close-up: a rose stroke ending at the top edge and a soft-ochre stroke starting mid-line ("But") and running to "desks."; stroke ends follow the words, not the column edge.

**Code.** As [F069](#f069).

**Condition in code.** Saved highlights in `highlightsApi.allHighlights` for this chapter and edition; drawn by careStroke().

**Reach it.** Highlight five sentences, one in each colour.

**Change.** Everything under Change in [F069](#f069).


**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Data.** None.

**Fixture.** `{"id": "F076", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 3}, "state": {"place": {"page": 2}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "rose", "strength": "full"}, {"paragraph": 2, "from": 0, "to": 54, "color": "gold", "strength": "full"}]}}`

- The picture is a 3× enlargement of part of the page: render at scale 3 and clip to the marked passage.

<a id="f077"></a>
### F077 — nt-mine

[picture](../frames/06-marking/F077-nt-mine.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Your note open"

**Erratum.** The rest of the spread fades to opacity .78 while a card is open (rule 5.6, MOTION M-15). See ../ERRATA.md.

**Shows.** Spread: an open note card under its passage on the left page: gold left edge, drag handle, gold "3", label "your note", – and bin at the right, the note in italic serif, a foot row "B I •" and "⁂ ask" at the right. The passage is highlighted in soft ochre; its gold 3 is in the outer margin.

**Code.**

- app/src/lab/LabApp.tsx:7214-7229 note / chapter-note card body (PhoneNoteBody), :6614-6663 note save and close, :6678 desktopCardId
- app/src/lab/sharedReader/SourceMarginRail.tsx:277-309 margin item (grip `source-margin-grip`, label, minimise/expand, delete)
- app/src/lab/sharedReader/LabDesktopCard.tsx:68-74
- app/src/lab/marginPhone/LabPhoneCard.tsx (PhoneNoteBody, phone note sheet)
- app/src/lab/LabSavedNote.tsx
- app/src/lab/notes/NoteField.tsx:25-75 (editor and the B / I / • row `note-format`), app/src/lab/notes/NoteView.tsx, noteMarkdown.ts, notes.css
- app/src/lab/marginPhone/LabPhoneCards.tsx:425 <NoteField>
- app/src/i18n/readerCopy.ts:171 card.note "Note", :220 note.placeholder "Add a note…", :226-230 rail.*

**Condition in code.** `phoneCard.kind === "note"` (LabApp.tsx:7214); in the margin reader the card is embedded in the margin rail (`continuousReader`), in Two-page it is a LabDesktopCard under the passage, on the phone a bottom sheet.

**Reach it.** Select a passage, click the note icon, type.

**Change.**

1. Note card label is "your note" (production card.note is "Note"), set after the note's gold number. Gold (#a67c12) left edge and gold number; AI notes use the pale number #9fb0b6.
2. Format row at the foot of the note editor: B (bold), I (italic), • (list). This is production's row (`tn-fmt`, NoteField.tsx:66-72; the note is stored as Markdown and shown by NoteView). Restyle it: three plain glyphs in grey (UI face, 13.5 px), 16 px apart, no button boxes; keep its shortcuts and its "Done" on the phone.
3. Add "⁂ ask" at the right of the format row: it opens the Ask card on the note's passage with the note text as context.
4. Card controls: drag handle (⠿), – (minimise) and a bin. Deleting shows the quiet undo line (F085).
5. Two-page: every note and AI answer gets a small number in the outer margin beside its first line (new: production draws no numbers in Two-page). Clicking a number opens the card under the passage.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "your note" | new | ../DESIGN-RULES.md 11.6. |
| "B" | production | app/src/lab/notes/NoteField.tsx:68 |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Data.**

- none (the note is already stored as Markdown in production).

**Fixture.** `{"id": "F077", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"][data-kind=\"note\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"note\"]"}]}}`

<a id="f078"></a>
### F078 — nt-write

[picture](../frames/06-marking/F078-nt-write.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Writing a note"

**Shows.** Spread: a new note being written: card "5 your note" with a text caret after the typed words, "B I •" and "⁂ ask" below; the passage shows the full ochre stroke.

**Code.** As [F077](#f077).

**Condition in code.** `phoneCard.kind === "note"` with `created: true` (a note on a fresh selection: the highlight is created first, LabApp.tsx:6617).

**Reach it.** Select a passage, click the note icon.

**Change.** Points 1–4 under Change in [F077](#f077), then:

5. A new note takes the next number on the page pair at once. Closing an empty new note removes its highlight (production rule, LabApp.tsx:6617).
6. Placeholder while empty: "Add a note…" (production note.placeholder).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "your note" | new | ../DESIGN-RULES.md 11.6. |
| "B" | production | app/src/lab/notes/NoteField.tsx:68 |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Data.** As [F077](#f077).

**Fixture.** `{"id": "F078", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard"}}`

- Open the note card: select the words, click the note icon in the bar and type the note.

<a id="f079"></a>
### F079 — mn-gold-open

[picture](../frames/06-marking/F079-mn-gold-open.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Margin reader"

**Erratum.** Padding 13px 16px 12px, outline `rgba(32,26,19,.07)`, tools in system UI 700 13.5px (as F077) (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader: the notes column holds folded AI notes 1 and 3 ("explain" with a one-line preview in pale grey) and, between them, an open "your note" card at gold number 2 (×, italic text, "B I •", "⁂ ask"). The noted passage is highlighted in the text with a gold 2 beside its line.

**Code.** As [F077](#f077).

**Condition in code.** `phoneCard.kind === "note"` (LabApp.tsx:7214); in the margin reader the card is embedded in the margin rail (`continuousReader`), in Two-page it is a LabDesktopCard under the passage, on the phone a bottom sheet.

**Reach it.** Select a passage, click the note icon, type.

**Change.** Points 1–4 under Change in [F077](#f077), then:

5. Margin reader: the open note sits in the notes column level with its passage; folded notes show number, label and one line of text.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "your note" | new |  |
| "B" | production | app/src/lab/notes/NoteField.tsx:68 |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** As [F077](#f077).

**Fixture.** `{"id": "F079", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-ch1-standard"}}`

<a id="f080"></a>
### F080 — ph-gold

[picture](../frames/06-marking/F080-ph-gold.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone, page 3: no margin numbers. Passages with an AI note carry a thin grey underline; the passage with the reader's note carries a thin gold underline ("fixed in ocean reveries").

**Code.**

- app/src/lab/LabPassage.tsx (underlines for saved cards and notes)
- app/src/lab/lab.css (.lab-card-mark / note underline)
- app/src/lab/LabApp.tsx:7214-7229 note / chapter-note card body (PhoneNoteBody), :6614-6663 note save and close, :6678 desktopCardId

**Condition in code.** Phone (`showPhoneChrome`): saved cards and notes on the page; no card open.

**Reach it.** Phone: add a note to a passage, close the sheet.

**Change.**

1. Phone upright has no margin note numbers. An AI note is a thin underline in `--nr-note-ai-underline` under its anchor words; your note is a thin gold underline in `--nr-note-mine-underline`. Both are drawn from 90% to 97% of the line box height (1.75 px on a 25 px line box). Tapping the underlined words opens the card.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | As above. |

**Data.** None.

**Fixture.** `{"id": "F080", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "marks": "moby-ch1-standard"}}`

<a id="f081"></a>
### F081 — ph-gold-open

[picture](../frames/06-marking/F081-ph-gold-open.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone, note open"

**Erratum.** "your note" (rule 11.6). See ../ERRATA.md.

**Shows.** Phone: the note open as a bottom card with a gold top edge: label "your note · loomings", – and bin, the note in italic, "B I •" and "⁂ ask". The page and top bar are dimmed.

**Code.** As [F077](#f077).

**Condition in code.** `phoneCard.kind === "note"` (LabApp.tsx:7214); in the margin reader the card is embedded in the margin rail (`continuousReader`), in Two-page it is a LabDesktopCard under the passage, on the phone a bottom sheet.

**Reach it.** Select a passage, click the note icon, type.

**Change.** Points 1–4 under Change in [F077](#f077), then:

5. Phone note card label: "your note · {chapter title}" in lowercase italics; gold top edge.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | As above. |
| "your note" | new | ../DESIGN-RULES.md 11.6. |
| "B" | production | app/src/lab/notes/NoteField.tsx:68 |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Data.** As [F077](#f077).

**Fixture.** `{"id": "F081", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "marks": "moby-ch1-standard"}}`

- Open the note card: tap the underlined words of the note.

<a id="f082"></a>
### F082 — nt-stack-sp

[picture](../frames/06-marking/F082-nt-stack-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Three notes on one line"

**Shows.** Spread: three notes share one line. Clicking the stacked numbers opened a small card "3 notes on this line" with × listing "1 explain", "2 your note" (gold) and "3 explain", each with a one-line preview.

**Code.** As [F077](#f077).

**Condition in code.** No such state in production: in the margin reader each card is its own margin item; Two-page has no numbers.

**Reach it.** Needs a fixture: three cards anchored in the same line of text.

**Change.**

1. When two or more notes start on the same line, show one number with a small stack mark; clicking it opens the chooser card titled "{n} notes on this line" with one row per note (number, label, first line). Choosing a row opens that card.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "{n} notes on this line" | new |  |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |

**Data.** As [F077](#f077), plus:

- Per line: the list of card ids anchored there (derive from the anchors production already stores per card).

**Fixture.** `{"id": "F082", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}]}}`

- Three marks must fall on one line: place the three marks inside the same line once pagination is built.

<a id="f083"></a>
### F083 — nt-long-sp

[picture](../frames/06-marking/F083-nt-long-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "A long note scrolls"

**Shows.** Spread: a long note open under its passage. The card is capped in height; the text scrolls inside it and fades out at the card's lower edge above the "B I •" row.

**Code.** As [F077](#f077).

**Condition in code.** As F077 with a note longer than the card.

**Reach it.** Write a note of 200 words or more.

**Change.**

1. Note card label is "your note" (production card.note is "Note"), set after the note's gold number. Gold (#a67c12) left edge and gold number; AI notes use the pale number #9fb0b6.
2. Cap the note's text at 250 px high (the card in F083 is then 329 px high); the text scrolls inside with a 45 px fade at the bottom; the format row stays fixed.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "your note" | new | ../DESIGN-RULES.md 11.6. |
| "B" | production | app/src/lab/notes/NoteField.tsx:68 |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Data.** As [F077](#f077).

**Fixture.** `{"id": "F083", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"][data-kind=\"note\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"note\"]"}]}}`

<a id="f084"></a>
### F084 — nt-break-sp

[picture](../frames/06-marking/F084-nt-break-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "A highlight across the page turn"

**Shows.** Spread: one soft-ochre highlight starts in the last lines of the left page and continues at the top of the right page; a gold 1 stands in both outer margins; the note card "1 your note" sits under the right-hand part.

**Code.** As [F077](#f077).

**Condition in code.** A highlight whose range crosses a page boundary (LabDesktopPaginator splits the paragraph; the mark is drawn on both halves).

**Reach it.** Highlight a sentence that runs over the page turn, add a note.

**Change.**

1. Note card label is "your note" (production card.note is "Note"), set after the note's gold number. Gold (#a67c12) left edge and gold number; AI notes use the pale number #9fb0b6.
2. A highlight that crosses the fold shows its number on both pages; the card opens under the part on the right page.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "your note" | new | ../DESIGN-RULES.md 11.6. |
| "B" | production | app/src/lab/notes/NoteField.tsx:68 |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Data.** As [F077](#f077).

**Fixture.** `{"id": "F084", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": [{"paragraph": 1, "from": 0, "to": 48, "color": "gold", "strength": "full", "note": "The question and its answer, either side of the turn."}], "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"][data-kind=\"note\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"note\"]"}]}}`

- The mark must cross the page turn: move its `from`/`to` to the sentence that straddles pages 2 and 3 once pagination is built.

<a id="f085"></a>
### F085 — nt-undo-sp

[picture](../frames/06-marking/F085-nt-undo-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Note removed · undo"

**Shows.** Spread after a note was deleted: under the book, where the progress line sits, "note removed · undo".

**Code.**

- app/src/lab/LabApp.tsx:335-336 MARGIN_UNDO_MS = 6000, :959-962, :9039 `source-margin-undo` "Deleted. Undo", :9040 `lab-undo-notice`
- app/src/lab/labHighlightUndo.ts:47-55 labHighlightUndoMessage()

**Condition in code.** `marginUndo` set after a delete (LabApp.tsx:7438, 7476-7477).

**Reach it.** Delete a note or remove a highlight.

**Change.**

1. Replace production's "Deleted. Undo" pill by the quiet line "note removed · undo" / "highlight removed · undo" (statement italic grey, "undo" in teal small caps). It leaves after 6 s (production MARGIN_UNDO_MS).
2. Show it in every layout (production shows it only in the margin reader: `continuousReader && marginUndo`).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "note removed" | new | Production's undo strings are "Highlight removed" and "Chapter note removed" (labHighlightUndo.ts:49-53). ../DESIGN-RULES.md 11.6 sets "note removed · undo". |
| "undo" | new |  |

**Data.** None.

**Fixture.** `{"id": "F085", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}}}`

- A note was just removed: open it and click its bin; the undo line stays for 6000 ms (../spec/INTERACTION.md R-111).

<a id="f086"></a>
### F086 — nt-undo-mr

[picture](../frames/06-marking/F086-nt-undo-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Margin reader"

**Shows.** Margin reader after a highlight was removed: at the foot of the sheet, centred, "highlight removed · undo".

**Code.** As [F085](#f085).

**Condition in code.** `marginUndo` set after a delete (LabApp.tsx:7438, 7476-7477).

**Reach it.** Delete a note or remove a highlight.

**Change.** Everything under Change in [F085](#f085).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "highlight removed" | production | app/src/lab/labHighlightUndo.ts:49. Production's "Highlight removed" in the quiet line's lowercase. |
| "undo" | new |  |

**Data.** None.

**Fixture.** `{"id": "F086", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {}}`

- A highlight was just removed: open it and click its bin; the undo line stays for 6000 ms (../spec/INTERACTION.md R-111).

<a id="f087"></a>
### F087 — nt-undo-p

[picture](../frames/06-marking/F087-nt-undo-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone after a note was deleted: the foot reads "note removed · undo" in place of the progress line.

**Code.** As [F085](#f085).

**Condition in code.** `marginUndo` set after a delete (LabApp.tsx:7438, 7476-7477).

**Reach it.** Delete a note or remove a highlight.

**Change.** Everything under Change in [F085](#f085), then:

3. Phone: the line replaces the progress foot while it stands.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "note removed" | new | As above. |
| "undo" | new |  |

**Data.** None.

**Fixture.** `{"id": "F087", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}}}`

- A note was just removed: open it and click its bin; the undo line stays for 6000 ms (../spec/INTERACTION.md R-111).

<a id="f088"></a>
### F088 — ex-spread

[picture](../frames/06-marking/F088-ex-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Under the passage"

**Erratum.** The rest of the spread fades to opacity .78 while a card is open (rule 5.6, MOTION M-15). See ../ERRATA.md.

**Shows.** Spread: an explain card opens under its passage on the left page: label "explain", ×, a one-sentence answer, the "Ask a follow-up" field with mic, talk and send. The passage's margin number 3 is ringed.

**Code.**

- app/src/lab/LabApp.tsx:7195 ResponseCard (LabDesktopCard on desktop, LabPhoneCard on phone), :7456 margin card content, :8985 <LabPhoneCard>, :9043
- app/src/lab/sharedReader/LabDesktopCard.tsx:67-74
- app/src/lab/sharedReader/desktopCardPlace.ts (Two-page card placement)
- app/src/lab/sharedReader/SourceMarginRail.tsx:245-309 (margin cards)
- app/src/lab/marginPhone/LabPhoneCard.tsx, LabPhoneCards.tsx:126-160 PhoneStreamAnswer (loading / streaming / ready / error / resting)
- app/src/lab/sharedReader/sharedReaderCards.ts:12 SharedCardKind
- app/src/i18n/readerCopy.ts:164-206 card.*

**Condition in code.** `phoneCard.kind` is the action; margin reader: `desktopOpenId` names the open margin card (LabApp.tsx:7425-7433).

**Reach it.** Select a passage, click "Explain".

**Change.**

1. Card: paper surface, hairline border, soft shadow, label in lowercase small caps ("explain"), × at the right, answer in serif, then the ask field "Ask a follow-up" (production card.followPlaceholder) with mic, talk and send icons.
2. The anchor words carry the first-pass marker while the card is open and a thin underline after it is closed; the card's number in the margin is ringed while open.
3. Two-page: the card opens directly under the passage, inside the page pair, and never covers the passage. Its number is added to the outer margin (new in Two-page).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F088", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "ai": {"kind": "explain", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 2}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f089"></a>
### F089 — mr-explain

[picture](../frames/06-marking/F089-mr-explain.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "In the margin"

**Shows.** Margin reader: the same explain answer as an open card in the notes column level with its passage; folded notes above and below show number, label and one grey line.

**Code.** As [F088](#f088).

**Condition in code.** `phoneCard.kind` is the action; margin reader: `desktopOpenId` names the open margin card (LabApp.tsx:7425-7433).

**Reach it.** Select a passage, click "Explain".

**Change.** Points 1–2 under Change in [F088](#f088), then:

3. Margin reader: answers are margin cards (production behaviour). Restyle only.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F089", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-ch1-standard"}}`

<a id="f090"></a>
### F090 — ex-phone

[picture](../frames/06-marking/F090-ex-phone.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone: explain as a bottom card: grab handle, "explain", ×, the answer "Indoor walls: people shut in at work all week.", the ask field. The page and top bar are dimmed; the anchor words "lath and plaster" are underlined.

**Code.** As [F088](#f088).

**Condition in code.** `phoneCard.kind` is the action; margin reader: `desktopOpenId` names the open margin card (LabApp.tsx:7425-7433).

**Reach it.** Select a passage, click "Explain".

**Change.** Points 1–2 under Change in [F088](#f088), then:

3. Phone: bottom card with grab handle; never taller than leaves the passage visible above it.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 3 of 20 · 11% of chapter" | new | As above. |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F090", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "marks": "moby-ch1-standard", "ai": {"kind": "explain", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-mark\"]", "index": 2}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

- Phone upright has no margin numbers (../DESIGN-RULES.md 7.4): the step taps the marked words (`nr-mark`) to open the card.

<a id="f091"></a>
### F091 — define-sp

[picture](../frames/06-marking/F091-define-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "The sense that fits first"

**Shows.** Spread: a define card under the word "reveries" on the right page: ×, "reveries", "here daydreams: being lost in thought, as if asleep with open eyes.", "2 a fanciful idea or notion.", "3 in music, a dreamy instrumental piece.", field "Ask about this word".

**Code.**

- app/src/components/reader/useDefine.ts, DefinitionFallback.tsx, contextualLookup.ts
- app/src/lab/LabApp.tsx:6854 openPhoneCard({ kind: "define" … }), :8993 ask.saveCard(… kind: "define") (production saves a define card), :9015
- app/src/lab/marginPhone/LabPhoneBar.tsx:211 `withDefine`
- app/src/i18n/readerCopy.ts:168 card.define

**Condition in code.** `phoneCard.kind === "define"` (LabApp.tsx:6854), opened by a single click on a word or by Define in More.

**Reach it.** Click the word "reveries".

**Change.**

1. Define card: no label row. Only × at the top right, then the headword in serif, sense 1 marked "here" in teal small caps (the sense this text uses), further senses numbered 2, 3 in grey, then the field "Ask about this word".
2. A define card is never saved: no bin, no margin number, nothing in notes & highlights. Remove the save at LabApp.tsx:8993 for kind "define".
3. The word carries the first-pass marker while the card is open; nothing stays after it closes.
4. Same content and order on desktop and phone.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Ask about this word" | new |  |

**Wording rulings.**

- "Ask about this word" is new copy (production uses card.followPlaceholder "Ask a follow-up" on every card).

**Data.**

- Senses as a list with the in-text sense first. Production's lookup returns the contextual sense and dictionary senses (contextualLookup.ts); no new data.

**Fixture.** `{"id": "F091", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "ai": {"kind": "define", "mode": "done", "text": "define-reveries"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f092"></a>
### F092 — define-mr

[picture](../frames/06-marking/F092-define-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Margin reader"

**Shows.** Margin reader: the same define card in the notes column level with the word; no number, no bin.

**Code.** As [F091](#f091).

**Condition in code.** `phoneCard.kind === "define"` (LabApp.tsx:6854), opened by a single click on a word or by Define in More.

**Reach it.** Click the word "reveries".

**Change.** Everything under Change in [F091](#f091).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Ask about this word" | new |  |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** As [F091](#f091).

**Fixture.** `{"id": "F092", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-ch1-standard", "ai": {"kind": "define", "mode": "done", "text": "define-reveries"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f093"></a>
### F093 — define-p

[picture](../frames/06-marking/F093-define-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone: the card stays below the word"

**Shows.** Phone: define as a bottom card (grab handle, ×, "reveries", the three senses, "Ask about this word"); the word stays visible above the card with its first-pass marker.

**Code.** As [F091](#f091).

**Condition in code.** `phoneCard.kind === "define"` (LabApp.tsx:6854), opened by a single click on a word or by Define in More.

**Reach it.** Click the word "reveries".

**Change.** Everything under Change in [F091](#f091), then:

5. Phone: the page scrolls or the card shortens so the word is never covered.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 20 · 16% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "Ask about this word" | new |  |

**Data.** As [F091](#f091).

**Fixture.** `{"id": "F093", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 4}, "marks": "moby-ch1-standard", "ai": {"kind": "define", "mode": "done", "text": "define-reveries"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"2\"]", "from": 264, "to": 272, "via": "range"}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "click", "target": "[data-testid=\"nr-selection-more\"]"}, {"do": "click", "target": "[data-testid=\"nr-more-row\"][data-row=\"define\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"define\"]"}]}}`

- The steps select the single word "reveries" (paragraph 2, characters 264 to 272) and choose Define in More.

<a id="f094"></a>
### F094 — ev-look-sp

[picture](../frames/06-marking/F094-ev-look-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Evaluate looks it up"

**Shows.** Spread: an "⁂ evaluate" card waiting under its passage: "I'll look that up." then, greyer, "Still looking, back in a moment."; no ask field yet.

**Code.**

- app/src/lab/labCompanion.ts:53-55 (web-search wait lines), :300-309
- app/src/lab/LabWait.tsx
- app/src/lab/marginPhone/LabPhoneCards.tsx:126-160
- app/src/lab/LabApp.tsx:7195 ResponseCard (LabDesktopCard on desktop, LabPhoneCard on phone), :7456 margin card content, :8985 <LabPhoneCard>, :9043
- app/src/lab/sharedReader/LabDesktopCard.tsx:67-74

**Condition in code.** `phoneCard.kind === "factcheck"`, PhoneStreamAnswer status "loading" with a web search running.

**Reach it.** Select a claim, "···", "Evaluate".

**Change.**

1. Card: paper surface, hairline border, soft shadow, label in lowercase small caps ("explain"), × at the right, answer in serif, then the ask field "Ask a follow-up" (production card.followPlaceholder) with mic, talk and send icons.
2. While waiting, the card shows production's wait lines in italic grey, one under the other, and no ask field. The field appears with the answer.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "evaluate" | production | app/src/i18n/readerCopy.ts:142 more.factcheck. production spells it "Evaluate" |
| "I’ll look that up." | production | app/src/lab/labCompanion.ts:53. production spells it "I'll look that up." |
| "Still looking, back in a moment." | production | app/src/lab/labCompanion.ts:55 |

**Data.** None.

**Fixture.** `{"id": "F094", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "ai": {"kind": "evaluate", "mode": "waiting"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"2\"]", "from": 527, "to": 543}, {"do": "click", "target": "[data-testid=\"nr-selection-more\"]"}, {"do": "click", "target": "[data-testid=\"nr-more-row\"][data-row=\"evaluate\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f095"></a>
### F095 — ev-sp

[picture](../frames/06-marking/F095-ev-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "The answer, with sources"

**Shows.** Spread: the evaluate answer: "⁂ evaluate", ×, an answer starting "Partly.", two lines beginning "source ·" in grey small type, then the ask field.

**Code.** As [F088](#f088).

**Condition in code.** `phoneCard.kind === "factcheck"`, status "ready".

**Reach it.** As F094, after the answer arrives.

**Change.** Points 1–2 under Change in [F088](#f088), then:

3. Sources are listed under the answer as "source · {title}" lines in meta grey, each a link that opens in a new tab.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "evaluate" | production | app/src/i18n/readerCopy.ts:142 more.factcheck. production spells it "Evaluate" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "source" | new | Each source line reads "source · {title}". |

**Data.**

- none
- Source titles and links from the web-search answer (production returns citations in the answer text; split them out for this list).

**Fixture.** `{"id": "F095", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "ai": {"kind": "evaluate", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f096"></a>
### F096 — cp-mr

[picture](../frames/06-marking/F096-cp-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Counterpoint in the margin"

**Shows.** Margin reader: an open "⁂ counterpoint" card in the notes column, anchored at "Narcissus" in the text, with a three-sentence objection and the ask field.

**Code.** As [F088](#f088).

**Condition in code.** `phoneCard.kind === "counterpoint"`.

**Reach it.** Select a passage, "···", "Counterpoint".

**Change.** Points 1–2 under Change in [F088](#f088).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "counterpoint" | production | app/src/i18n/readerCopy.ts:143 more.counterpoint. production spells it "Counterpoint" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F096", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-ch1-standard"}}`

<a id="f097"></a>
### F097 — share-desk

[picture](../frames/06-marking/F097-share-desk.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Sharing a passage"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Spread dimmed behind a centred dialog: "SHARE AS IMAGE", ×, the card preview (book and chapter line, greyed surrounding text, the highlighted passage), checkboxes "Surrounding text" (on), "Highlight colour" (on), "Read free at tinct.app" (off), buttons "Copy image" and "Download image".

**Code.**

- app/src/lab/LabShareSheet.tsx:85 default prefs, :291 status copy, :345-366 controls (lab-share-highlight, lab-share-tagline, lab-share-copy-image, lab-share-download)
- app/src/lab/LabApp.tsx:9287 <LabShareSheet>
- app/src/lab/LabShareSheet.test.tsx
- app/src/worker/routes/share.ts:216 handleShareApi(), :265 handleSharePage() (`/api/share` and the shared passage page `/q/{id}`)

**Condition in code.** `shareTarget` set (LabApp.tsx:2860) for a highlight (More -> "Share as image").

**Reach it.** Click a saved highlight, "···", "Share as image".

**Change.**

1. Sheet head "SHARE AS IMAGE" in spaced small caps with ×. Card preview on a tinted well. Three ink checkboxes with visible words: "Surrounding text", "Highlight colour", "Read free at tinct.app" (production shows icon chips with these as tooltips).
2. Defaults as production: Surrounding text on, Highlight colour on, Read free at tinct.app off (LabShareSheet.tsx:85).
3. Desktop buttons: "Copy image" and "Download image" as worded buttons (production: icon buttons with these labels).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "SHARE AS IMAGE" | production | app/src/i18n/readerCopy.ts:147 more.share. production spells it "Share as image" |
| "Surrounding text" | production | app/src/lab/LabShareSheet.tsx:350 |
| "Highlight colour" | production | app/src/lab/LabShareSheet.tsx:353 |
| "Read free at tinct.app" | production | app/src/lab/LabShareSheet.tsx:85 |
| "Copy image" | production | app/src/lab/LabShareSheet.tsx:365 |
| "Download image" | production | app/src/lab/LabShareSheet.tsx:366 |

**Data.** None.

**Fixture.** `{"id": "F097", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}}}`

- Share sheet open. Steps to write when the frame is built: select the passage "There now is your insular city of the Manhattoes … surf." in paragraph 1 (from 0 to the end of that sentence; take the end offset from the edition file), click `nr-selection-more`, click `nr-more-row` with `data-row="share-image"`, wait for `nr-panel` with `data-panel="share"`. Options in the sheet: {"context": true, "highlight": true, "tagline": false}.

<a id="f098"></a>
### F098 — shared-open-spread

[picture](../frames/06-marking/F098-shared-open-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Where the link lands"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Spread opened from a shared link at pages 2-3: the shared passage "There now is your insular city of the Manhattoes … surf." is drawn in the full soft-ochre stroke; nothing else is open.

**Code.**

- app/src/lab/LabApp.tsx:2844 sharedHighlight
- app/src/lab/labSceneHandoff.ts, labReaderHandoff.ts

**Condition in code.** `sharedHighlight` set from a shared link: the reader opens at the passage and paints it as a highlight that is not saved to the visitor.

**Reach it.** Open a /q/{id} link and click the book title.

**Change.**

1. Opening from a shared link goes straight to the passage (no title page, no opening motion). The passage shows the full stroke in the sharer's colour.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F098", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}}}`

- Not a reader state: the shared page (`/q/{id}`) or its image. Render with a canned `/api/share` record.

<a id="f099"></a>
### F099 — share-phone

[picture](../frames/06-marking/F099-share-phone.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S3 selecting, highlights, notes, cards, share · compare: pixel

Caption on the board: "Phone"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Phone: the share sheet as a bottom card: "SHARE AS IMAGE", ×, card preview, three checkboxes (all three shown ticked), buttons "Share" (ink, filled), "Copy image", "Download".

**Code.** As [F097](#f097).

**Condition in code.** As F097 on the phone: production adds the native Share button there.

**Reach it.** Click a saved highlight, "···", "Share as image".

**Change.** Points 1–2 under Change in [F097](#f097), then:

3. Phone buttons: "Share" (filled ink), "Copy image", "Download".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 2 of 20 · 5% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "SHARE AS IMAGE" | production | app/src/i18n/readerCopy.ts:147 more.share. production spells it "Share as image" |
| "Read free at tinct.app" | production | app/src/lab/LabShareSheet.tsx:85 |
| "Surrounding text" | production | app/src/lab/LabShareSheet.tsx:350 |
| "Highlight colour" | production | app/src/lab/LabShareSheet.tsx:353 |
| "Share" | production | app/src/lab/LabShareSheet.tsx:363 |
| "Copy image" | production | app/src/lab/LabShareSheet.tsx:365 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |

**Data.** None.

**Fixture.** `{"id": "F099", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 1}}}`

- Share sheet open. Steps to write when the frame is built: select the passage "There now is your insular city of the Manhattoes … surf." in paragraph 1 (from 0 to the end of that sentence; take the end offset from the edition file), click `nr-selection-more`, click `nr-more-row` with `data-row="share-image"`, wait for `nr-panel` with `data-panel="share"`. Options in the sheet: {"context": true, "highlight": true, "tagline": true}.

<a id="f100"></a>
### F100 — shared-q-phone

[picture](../frames/06-marking/F100-shared-q-phone.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "The shared card"

**Shows.** The public page for a shared passage on a phone: the card image (head "MOBY-DICK · CHAPTER 1", greyed context, the highlighted passage, "Read free at tinct.app"), under it the linked title "Moby-Dick" and the line "Herman Melville · Chapter 1 — Loomings · original · 1851".

**Code.**

- app/src/worker/routes/share.ts:265 handleSharePage() and :181 shareLinkPage() (the `/q/{id}` page; HTML served by the Worker, not by the reader bundle), :57 editionCredit()
- app/src/worker.ts:382-385 (routes `/api/share` and `/q/`)
- app/src/lab/LabShareSheet.tsx:13-29

**Condition in code.** Public page for a shared passage.

**Reach it.** Open a /q/{id} link in a signed-out browser.

**Change.**

1. Restyle the shared page to the paper palette; the title links into the reader at the passage (F101).
2. Edition named as "original · 1851" (not "Original (1851)").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Read free at tinct.app" | production | app/src/lab/LabShareSheet.tsx:85 |

**Data.** None.

**Fixture.** `{"id": "F100", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {}}`

- Not a reader state: the shared page (`/q/{id}`) or its image. Render with a canned `/api/share` record.
- Address: /q/{id}.

<a id="f101"></a>
### F101 — shared-open-phone

[picture](../frames/06-marking/F101-shared-open-phone.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Opened from the link"

**Erratum.** 16.1px, no tracking, as every other frame (rule 2.3). See ../ERRATA.md.

**Shows.** Phone opened from the shared link at page 2: the shared passage in the full soft-ochre stroke; foot "page 2 of 20 · 5% of chapter".

**Code.**

- app/src/lab/LabApp.tsx:2844 sharedHighlight

**Condition in code.** As F098 on the phone.

**Reach it.** Open a /q/{id} link on a phone and tap the title.

**Change.**

1. As F098.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 2 of 20 · 5% of chapter" | new | As above. |

**Data.** None.

**Fixture.** `{"id": "F101", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 1}}}`

- Not a reader state: the shared page (`/q/{id}`) or its image. Render with a canned `/api/share` record.

<a id="ask"></a>
## Ask about a passage (`ask`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F102](#f102) | sp-ask-type | two-page spread | changed | S4 |
| [F103](#f103) | sp-ask-ans | two-page spread | changed | S4 |
| [F104](#f104) | mr-ask-type | margin reader | changed | S4 |
| [F105](#f105) | mr-ask-ans | margin reader | changed | S4 |
| [F106](#f106) | ph-ask-type | phone | changed | S4 |
| [F107](#f107) | ph-ask-ans | phone | changed | S4 |
| [F108](#f108) | ai-pend-sp | two-page spread | restyle | S4 |
| [F109](#f109) | ai-stream-mr | margin reader | restyle | S4 |
| [F110](#f110) | ai-pend-p | phone | restyle | S4 |

<a id="f102"></a>
### F102 — sp-ask-type

[picture](../frames/07-ask/F102-sp-ask-type.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Typing a question"

**Erratum.** The rest of the spread fades to opacity .78 while a card is open (rule 5.6, MOTION M-15). See ../ERRATA.md.

**Shows.** Spread: an "ask" card under the selected sentence "There is magic in it." on the right page: ×, the quoted sentence, the field holding the typed question "What magic does he mean?" with mic, talk and send.

**Code.**

- app/src/components/reader/SelectionDeskBar.tsx:222 onComposeAsk, :351-360 in-place ask field (lab-dbar-ask-send)
- app/src/lab/LabAskPane.tsx
- app/src/lab/LabApp.tsx:7195 ResponseCard, :7456
- app/src/lab/marginPhone/LabPhoneCards.tsx:126-160 PhoneStreamAnswer, :158 lab-phone-card-question
- app/src/i18n/readerCopy.ts:137 bar.askPlaceholder "Ask about this passage…", :169 card.ask "Ask", :182 card.followPlaceholder

**Condition in code.** Ask on a selection: `askOpen` in SelectionDeskBar (data-ask-open) -> `phoneCard.kind === "ask"` once sent.

**Reach it.** Select "There is magic in it.", click "Ask", type a question.

**Change.**

1. Ask opens a card at the passage: label "ask", ×, the passage quoted in italics behind a hairline rule (one line, truncated with "…"), then the field with mic, talk and send. Production opens the field inside the dark bar; move it into the card.
2. Placeholder: "Ask about this passage…" (production bar.askPlaceholder).
3. After sending: the label becomes "⁂ ask", the question shows in italic grey above the answer, and the field becomes "Ask a follow-up".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Data.** None.

**Fixture.** `{"id": "F102", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"ask\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}]}}`

<a id="f103"></a>
### F103 — sp-ask-ans

[picture](../frames/07-ask/F103-sp-ask-ans.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "The answer"

**Shows.** The same spread after sending: card "⁂ ask", ×, the question in italic grey, a three-sentence answer, the "Ask a follow-up" field. A pale number 6 is added in the right margin beside the line.

**Code.** As [F102](#f102).

**Condition in code.** Ask on a selection: `askOpen` in SelectionDeskBar (data-ask-open) -> `phoneCard.kind === "ask"` once sent.

**Reach it.** Select "There is magic in it.", click "Ask", type a question.

**Change.** Everything under Change in [F102](#f102).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F103", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "ai": {"kind": "ask", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 5}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f104"></a>
### F104 — mr-ask-type

[picture](../frames/07-ask/F104-mr-ask-type.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Typing in the margin"

**Shows.** Margin reader: the ask card in the notes column level with the selected sentence, holding the quoted sentence and the typed question; folded notes above it.

**Code.** As [F102](#f102).

**Condition in code.** Ask on a selection: `askOpen` in SelectionDeskBar (data-ask-open) -> `phoneCard.kind === "ask"` once sent.

**Reach it.** Select "There is magic in it.", click "Ask", type a question.

**Change.** Everything under Change in [F102](#f102).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F104", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"ask\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}]}}`

<a id="f105"></a>
### F105 — mr-ask-ans

[picture](../frames/07-ask/F105-mr-ask-ans.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "The answer beside the passage"

**Shows.** Margin reader after sending: the "⁂ ask" card with the question, the answer and the "Ask a follow-up" field in the notes column.

**Code.** As [F102](#f102).

**Condition in code.** Ask on a selection: `askOpen` in SelectionDeskBar (data-ask-open) -> `phoneCard.kind === "ask"` once sent.

**Reach it.** Select "There is magic in it.", click "Ask", type a question.

**Change.** Everything under Change in [F102](#f102).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F105", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-ch1-standard", "ai": {"kind": "ask", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f106"></a>
### F106 — ph-ask-type

[picture](../frames/07-ask/F106-ph-ask-type.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Typing"

**Shows.** Phone: the ask bottom card: "ask", ×, the quoted sentence, the field with the typed question; the selected sentence stays visible above with the first-pass marker.

**Code.** As [F102](#f102).

**Condition in code.** Ask on a selection: `askOpen` in SelectionDeskBar (data-ask-open) -> `phoneCard.kind === "ask"` once sent.

**Reach it.** Select "There is magic in it.", click "Ask", type a question.

**Change.** Everything under Change in [F102](#f102), then:

4. Phone: bottom card; the card stays above the keyboard.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 20 · 16% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Data.** None.

**Fixture.** `{"id": "F106", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 4}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213, "via": "range"}, {"do": "wait", "for": "[data-testid=\"nr-selection-bar\"]"}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"ask\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}]}}`

<a id="f107"></a>
### F107 — ph-ask-ans

[picture](../frames/07-ask/F107-ph-ask-ans.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "The answer"

**Shows.** Phone after sending: bottom card "⁂ ask", ×, question in italic grey, the answer, the "Ask a follow-up" field.

**Code.** As [F102](#f102).

**Condition in code.** Ask on a selection: `askOpen` in SelectionDeskBar (data-ask-open) -> `phoneCard.kind === "ask"` once sent.

**Reach it.** Select "There is magic in it.", click "Ask", type a question.

**Change.** Everything under Change in [F102](#f102).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 20 · 16% of chapter" | new | As above. |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F107", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 4}, "marks": "moby-ch1-standard", "ai": {"kind": "ask", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-mark\"]", "index": 5}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

- Phone upright has no margin numbers (../DESIGN-RULES.md 7.4): the step taps the marked words (`nr-mark`) to open the card.

<a id="f108"></a>
### F108 — ai-pend-sp

[picture](../frames/07-ask/F108-ai-pend-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Waiting"

**Erratum.** The rest of the spread fades to opacity .78 while a card is open (rule 5.6, MOTION M-15). See ../ERRATA.md.

**Shows.** Spread: an explain card just opened under its passage: label "explain", ×, three small dots where the answer will be, and the "Ask a follow-up" field already in place.

**Code.**

- app/src/lab/marginPhone/LabPhoneCards.tsx:126-146 PhoneStreamAnswer status "loading" -> <PhoneWait/>, "streaming" -> partial answer
- app/src/lab/marginPhone/LabPhoneCard.tsx (PhoneWait)
- app/src/lab/LabWait.tsx

**Condition in code.** PhoneStreamAnswer `status === "loading"` (no text yet) or `"streaming"` (text arriving).

**Reach it.** Click Explain on a slow connection (DevTools: Slow 3G).

**Change.**

1. Waiting: three dots pulsing in sequence (1.2 s loop, designer default) in the answer area. The card opens at once at its final width; it grows downward as text arrives.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F108", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard", "ai": {"kind": "explain", "mode": "waiting"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"2\"]", "from": 527, "to": 543}, {"do": "click", "target": "[data-testid=\"nr-selection-explain\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f109"></a>
### F109 — ai-stream-mr

[picture](../frames/07-ask/F109-ai-stream-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "The answer arriving"

**Shows.** Margin reader: the "⁂ ask" card mid-answer: the question, then the answer text arriving with a caret after "he will infallibly"; no ask field until the answer is complete.

**Code.** As [F108](#f108).

**Condition in code.** PhoneStreamAnswer `status === "loading"` (no text yet) or `"streaming"` (text arriving).

**Reach it.** Click Explain on a slow connection (DevTools: Slow 3G).

**Change.**

1. Streaming: text appears as it arrives with a thin caret at the end; the ask field is added when the answer is complete.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F109", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-ch1-standard", "ai": {"kind": "ask", "mode": "streaming", "chars": 180}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}, {"do": "key", "key": "Enter"}]}}`

<a id="f110"></a>
### F110 — ai-pend-p

[picture](../frames/07-ask/F110-ai-pend-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone: the "⁂ ask" bottom card waiting: the question in italic grey and three dots; no field yet; the card is short and the page shows above it.

**Code.** As [F108](#f108).

**Condition in code.** PhoneStreamAnswer `status === "loading"` (no text yet) or `"streaming"` (text arriving).

**Reach it.** Click Explain on a slow connection (DevTools: Slow 3G).

**Change.**

1. Phone waiting card is only as tall as its content; it grows as the answer arrives, up to the height that still leaves the passage visible.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 20 · 16% of chapter" | new | As above. |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Data.** None.

**Fixture.** `{"id": "F110", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 4}, "marks": "moby-ch1-standard", "ai": {"kind": "ask", "mode": "waiting"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213, "via": "range"}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}, {"do": "key", "key": "Enter"}]}}`

<a id="panels"></a>
## Top-bar panels (`panels`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F111](#f111) | s-a-mr | margin reader | changed | S2 |
| [F112](#f112) | s-a-sp | two-page spread | changed | S2 |
| [F113](#f113) | moby-p | phone | changed | S2 |
| [F114](#f114) | moby-dark-mr | margin reader | changed | S2 |
| [F115](#f115) | moby-dark-sp | two-page spread | changed | S2 |
| [F116](#f116) | moby-dark-p | phone | changed | S2 |
| [F117](#f117) | bib-ps-dark | margin reader | changed | S7 |
| [F118](#f118) | bib-top-d | margin reader | changed | S7 |
| [F119](#f119) | bib-grp-d | margin reader | changed | S7 |
| [F120](#f120) | bib-ps-d | margin reader | changed | S7 |
| [F121](#f121) | bib-pr-d | margin reader | changed | S7 |
| [F122](#f122) | bib-ps-sp | two-page spread | changed | S7 |
| [F123](#f123) | bib-pr-sp | two-page spread | changed | S7 |
| [F124](#f124) | bib-top-p | phone | changed | S7 |
| [F125](#f125) | bib-grp-p | phone | changed | S7 |
| [F126](#f126) | bib-ps-p | phone | changed | S7 |
| [F127](#f127) | bib-pr-p | phone | changed | S7 |
| [F128](#f128) | find-d | margin reader | changed | S2 |
| [F129](#f129) | find-sp | two-page spread | changed | S2 |
| [F130](#f130) | find-p | phone | changed | S2 |
| [F131](#f131) | r8-find-chats-d | margin reader | restyle | S2 |
| [F132](#f132) | bib-find-d | margin reader | new | S7 |
| [F133](#f133) | bib-find-p | phone | new | S7 |
| [F134](#f134) | nh-toc-d | margin reader | changed | S2 |
| [F135](#f135) | nh-toc-sp | two-page spread | changed | S2 |
| [F136](#f136) | nh-p | phone | changed | S2 |
| [F137](#f137) | r8-nh-many-d | margin reader | changed | S2 |
| [F138](#f138) | r8-nh-many-p | phone | changed | S2 |
| [F139](#f139) | r8-nh-othered-d | margin reader | changed | S2 |
| [F140](#f140) | r8-nh-othered-p | phone | changed | S2 |
| [F141](#f141) | rnow-d | margin reader | changed | S2 |
| [F142](#f142) | rnow-sp | two-page spread | changed | S2 |
| [F143](#f143) | p-switcher | phone | restyle | S2 |
| [F144](#f144) | r8-rnow-many-p | phone | restyle | S2 |
| [F145](#f145) | r8-rnow-off-p | phone | changed | S2 |
| [F146](#f146) | f-appearance-mr | margin reader | changed | S2 |
| [F147](#f147) | f-appearance-sp | two-page spread | changed | S2 |
| [F148](#f148) | f-advanced-mr | margin reader | restyle | S2 |
| [F149](#f149) | f-advanced-sp | two-page spread | restyle | S2 |
| [F150](#f150) | f-font-mr | margin reader | restyle | S2 |
| [F151](#f151) | f-font-sp | two-page spread | restyle | S2 |
| [F152](#f152) | p-appearance | phone | changed | S2 |
| [F153](#f153) | p-advanced | phone | restyle | S2 |
| [F154](#f154) | p-font | phone | restyle | S2 |
| [F155](#f155) | f-tmenu-mr | margin reader | changed | S2 |
| [F156](#f156) | f-tmenu-sp | two-page spread | changed | S2 |
| [F157](#f157) | p-tmenu | phone | changed | S2 |
| [F158](#f158) | r8-tmenu-use-d | two-page spread | changed | S2 |
| [F159](#f159) | r8-treq-d | two-page spread | restyle | S2 |
| [F160](#f160) | r8-tmenu-req-d | two-page spread | changed | S2 |
| [F161](#f161) | f-book-mr | margin reader | restyle | S2 |
| [F162](#f162) | f-book-sp | two-page spread | restyle | S2 |
| [F163](#f163) | f-mainversion-mr | margin reader | changed | S2 |
| [F164](#f164) | f-mainversion-sp | two-page spread | changed | S2 |
| [F165](#f165) | p-book | phone | restyle | S2 |
| [F166](#f166) | p-mainversion | phone | changed | S2 |
| [F167](#f167) | r8-mainv-buy-d | two-page spread | changed | S2 |
| [F168](#f168) | f-audio-mr | margin reader | changed | S5 |
| [F169](#f169) | f-audio-sp | two-page spread | changed | S5 |
| [F170](#f170) | p-audio | phone | changed | S5 |
| [F171](#f171) | f-aithisbook-mr | margin reader | restyle | S4 |
| [F172](#f172) | f-aithisbook-sp | two-page spread | restyle | S4 |
| [F173](#f173) | f-aigeneral-mr | margin reader | changed | S4 |
| [F174](#f174) | f-aigeneral-sp | two-page spread | changed | S4 |
| [F175](#f175) | p-ai-thisbook | phone | restyle | S4 |
| [F176](#f176) | p-ai-general | phone | changed | S4 |
| [F177](#f177) | r8-adv-play-d | two-page spread | changed | S7 |

<a id="f111"></a>
### F111 — s-a-mr

[picture](../frames/08-panels/F111-s-a-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Read chapters ticked"

**Shows.** Margin reader, chapter 4: the contents panel hangs from the chapter line in the header. Tabs "Contents" (active) and "Notes & highlights", search icon, ×. Rows: "Title page iii", "Introduction iv" in italics; chapters 1-3 with a check and an ochre dash; chapter 4 "The Counterpane" with a left bar, underline and "34%"; chapters 5-18 with page numbers; the list fades out at the panel foot.

**Code.**

- app/src/lab/LabContentsV2.tsx:401-427 (panel, header, tabs, crumbs, tree), :295-316 tree rows (label, ProgressPie, tags), :95-98 ProgressPie, :425 Introduction row
- app/src/lab/labContentsTree.ts:13 contentsTree()
- app/src/lab/LabApp.tsx:8924-8966 <LabContentsV2>, :7964 chapter line opens it (`tocOpen`)
- app/src/lab/lab.css (.lab-contents-v2)
- app/src/lab/LabContentsV2.test.tsx, LabContentsV2.notes.test.tsx

**Condition in code.** `tocOpen` true, `view` null (no overlay), `tab === "chapters"`.

**Reach it.** Click the chapter line in the header (phone: tap the chapter pill).

**Change.**

1. Panel hangs from the chapter line as one paper shape: its top edge is the header's bottom edge, no gap, no rounded top corners; the chapter line shows as open. Width 540 px on desktop, 560 px for the Bible (`../tokens/measurements.md` § 2).
2. Top row: two tabs "Contents" and "Notes & highlights" (active tab in ink with a 1 px ink underline), then a search icon and ×. Remove production's header (book title button, search, highlights and close icons) and the "Chapters / Figures" tabs row moves under it unchanged for books with figures.
3. Front matter rows in italic: "Title page" (new row; opens the title page, F002) and "Introduction" (production row), with roman page numbers at the right joined by a dotted leader.
4. Chapter row: number in meta grey, title in ink, a small check mark after the title when the chapter is read, a short ochre marker dash when the chapter holds highlights or notes, a hairline leader, the chapter's first page number at the right.
5. Current chapter: a short teal bar at the left edge, a 1.5 px teal line under the row that runs to the chapter's progress over a faint full-width track (`rgba(31,74,92,.13)`), and the percentage ("34%") in place of the page number. Remove ProgressPie and the per-row highlight-count tags.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | Production calls the view "Highlights & notes" (LabContentsV2.tsx:429) and the phone list "Notebook". The design's tab name wins; the word "Notebook" leaves the UI. |

**Data.**

- First page number of every chapter in the current layout (two-page folios). Production estimates a book page only for the open page (`labBookPageEstimate()`, app/src/lab/labPrefs.ts:780); a page number for every chapter start is new: see NEW-BEHAVIOUR.md N-04 "Book-wide page numbers".
- Read state per chapter: production `statuses` (pickerStatuses) with kind "read" (100%).

**Fixture.** `{"id": "F111", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"finished": [1, 2, 3], "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}]}}`

<a id="f112"></a>
### F112 — s-a-sp

[picture](../frames/08-panels/F112-s-a-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Spread"

**Shows.** The same panel over the two-page spread (pages 42-43, cloth dimmed behind the panel only where it overlaps); foot "The Counterpane · 34% of chapter".

**Code.** As [F111](#f111).

**Condition in code.** `tocOpen` true, `view` null (no overlay), `tab === "chapters"`.

**Reach it.** Click the chapter line in the header (phone: tap the chapter pill).

**Change.** Everything under Change in [F111](#f111), then:

6. The frame draws the page behind at full strength. Build the scrim over the page as for every panel except Appearance, Advanced and Font (../DESIGN-RULES.md 9.3).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "The Counterpane · 34% of chapter" | new |  |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |

**Data.** As [F111](#f111).

**Fixture.** `{"id": "F112", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "finished": [1, 2, 3], "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}]}}`

<a id="f113"></a>
### F113 — moby-p

[picture](../frames/08-panels/F113-moby-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone: the whole page"

**Shows.** Phone: contents takes the whole page below the top bar. Top bar "Moby-Dick · [4 · The Counterpane ∧]" ▶ t; tabs "Contents" / "Notes & highlights", search icon, ×; rows as on desktop with phone page numbers (21, 34, 102 …); chapter 4 shows "34%".

**Code.** As [F111](#f111).

**Condition in code.** `tocOpen` true, `view` null (no overlay), `tab === "chapters"`.

**Reach it.** Click the chapter line in the header (phone: tap the chapter pill).

**Change.** Everything under Change in [F111](#f111), then:

6. Phone: the panel is the full page under the top bar (not a bottom sheet); the chapter pill shows ∧ while open. Row height 34 px, hit area 44 px (`../tokens/measurements.md` § 2).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |

**Data.** As [F111](#f111).

**Fixture.** `{"id": "F113", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"finished": [1, 2, 3], "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}]}}`

<a id="f114"></a>
### F114 — moby-dark-mr

[picture](../frames/08-panels/F114-moby-dark-mr.png) · desktop 1440x900 · margin reader · theme Dark · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Margin reader"

**Erratum.** Accent grey `rgba(179,174,164,.13)`; no teal in Dark (rule 3.2). See ../ERRATA.md.

**Shows.** The contents panel in the dark theme over the margin reader: dark panel surface, light ink, the same rows, checks and ochre dashes.

**Code.** As [F111](#f111).

**Condition in code.** `tocOpen` true, `view` null (no overlay), `tab === "chapters"`.

**Reach it.** Click the chapter line in the header (phone: tap the chapter pill).

**Change.** Everything under Change in [F111](#f111), then:

6. Dark theme: panel surface and inks from the dark tokens (../DESIGN-RULES.md).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |

**Data.** As [F111](#f111).

**Fixture.** `{"id": "F114", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "dark", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"finished": [1, 2, 3], "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}]}}`

<a id="f115"></a>
### F115 — moby-dark-sp

[picture](../frames/08-panels/F115-moby-dark-sp.png) · desktop 1440x900 · two-page spread · theme Dark · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Spread"

**Erratum.** Accent grey `rgba(179,174,164,.13)`; no teal in Dark (rule 3.2). See ../ERRATA.md.

**Shows.** The dark contents panel over the dark two-page spread.

**Code.** As [F111](#f111).

**Condition in code.** `tocOpen` true, `view` null (no overlay), `tab === "chapters"`.

**Reach it.** Click the chapter line in the header (phone: tap the chapter pill).

**Change.** Everything under Change in [F111](#f111).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "34% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |

**Data.** As [F111](#f111).

**Fixture.** `{"id": "F115", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "dark", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "finished": [1, 2, 3], "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}]}}`

<a id="f116"></a>
### F116 — moby-dark-p

[picture](../frames/08-panels/F116-moby-dark-p.png) · phone 390x844 · phone · theme Dark · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Erratum.** Accent grey `rgba(179,174,164,.13)`; no teal in Dark (rule 3.2). See ../ERRATA.md.

**Shows.** Phone contents in the dark theme: full page, same rows.

**Code.** As [F111](#f111).

**Condition in code.** `tocOpen` true, `view` null (no overlay), `tab === "chapters"`.

**Reach it.** Click the chapter line in the header (phone: tap the chapter pill).

**Change.** Everything under Change in [F111](#f111).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |

**Data.** As [F111](#f111).

**Fixture.** `{"id": "F116", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "dark", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"finished": [1, 2, 3], "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}]}}`

<a id="f117"></a>
### F117 — bib-ps-dark

[picture](../frames/08-panels/F117-bib-ps-dark.png) · desktop 1440x900 · margin reader · theme Dark · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "The Bible"

**Erratum.** Accent grey `rgba(179,174,164,.13)`; no teal in Dark (rule 3.2). The translation's short name: "Berean Standard ∨" (rule 9.1). See ../ERRATA.md.

**Shows.** The Bible in the dark theme, margin reader at Psalm 23 (verse lines with small verse numbers). The contents panel shows breadcrumb "Bible › Old Testament › Wisdom & Poetry › Psalms", head "Psalms · 150 psalms · 18 read" with "other books ∨", and rows 18-33 titled by first line; 18-22 are checked, 23 "The LORD is my shepherd" is current with "40%".

**Code.**

- app/src/lab/LabContentsV2.tsx:401-427 (panel, header, tabs, crumbs, tree), :295-316 tree rows (label, ProgressPie, tags), :95-98 ProgressPie, :425 Introduction row
- app/src/lab/labContentsTree.ts:13 contentsTree()
- app/src/lab/LabApp.tsx:8924-8966 <LabContentsV2>, :7964 chapter line opens it (`tocOpen`)
- app/src/lab/lab.css (.lab-contents-v2)
- app/src/lab/LabContentsV2.test.tsx, LabContentsV2.notes.test.tsx
- app/src/lab/LabContentsV2.tsx:422 crumbs ("Visible chapter path"), :296 collapse rail
- app/src/lab/labContentsTree.ts:25 branch() (testament, group, book levels from `sections`)

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.**

1. Same panel shell as F111 (tabs, search icon, ×).
2. Breadcrumb line under the tabs in meta grey with "›" separators; the last crumb in ink; no teal, no underline, no small caps. At the right of the line: "your place · Psalm 23 ↩" (jumps to the reader's chapter row); hidden when that row is on screen.
3. One level per view (drill-in), not a nested tree: top level (testaments and groups), a group (its books), a book (its chapters). Production nests levels inside one scrolling tree; replace by drill-in views using the same ContentsNode data.
4. Rows: serif ink label, optional italic grey range ("Genesis – Deuteronomy"), right-hand status in italic grey ("1 of 5 read", "12 chapters", "read") or, for the branch that holds the reader's place, the place in teal ("Psalm 23"), then "›". Ochre dash marks a branch that holds highlights or notes.
5. Chapter rows inside a book: number, the chapter's first line as its title (cut with "…"), check when read, ochre dash when marked; current row has the left bar, underline and percentage.
6. Book head inside a book: the book name in serif 22 px (20 px on the phone), "150 psalms · 18 read" in italic grey 15 px (14 px on the phone), and "other books ∨" at the right (opens the group's book list in place).
7. The header in this frame carries the mock-up's sample edition label "original · 1851". For the Bible the label is the translation name: "Berean Standard ∨".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | Short translation name in the header. The frame's header was drawn with Moby-Dick's edition; a Bible frame shows the translation's short name. The picture draws "· original · 1851 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "{n} chapters · {m} read" | new | Book head in the contents drill-in ("150 psalms · 18 read" for Psalms). |

**Data.**

- Chapter title = the first line of the chapter's first verse (Psalms: after the superscription), cut to fit. Production shows "Psalm 23" as the row label; the first-line title is new and comes from the chapter text already loaded for search (`onWarmChapter`).
- Read counts per book and group ("1 of 5 read", "11 of 31 read"): derive from production `statuses`.

**Fixture.** `{"id": "F117", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "margin", "theme": "dark", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Psalms\"]"}]}}`

<a id="f118"></a>
### F118 — bib-top-d

[picture](../frames/08-panels/F118-bib-top-d.png) · desktop 1440x900 · margin reader · theme Book · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Top level"

**Erratum.** The translation's short name: "Berean Standard ∨" (rule 9.1). See ../ERRATA.md.

**Shows.** Bible contents, top level: crumb "Bible" and "your place · Psalm 23 ↩"; "Title page iii", "Introduction iv"; "OLD TESTAMENT · 39 books" with The Pentateuch (Genesis – Deuteronomy, 1 of 5 read), Historical Books (1 of 12 read), Wisdom & Poetry (current: bar, "Psalm 23"), Major Prophets, Minor Prophets; "NEW TESTAMENT · 27 books" with The Gospels (2 of 4 read), History, Pauline Epistles, General Epistles, Prophecy.

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Points 1–6 under Change in [F117](#f117), then:

7. Section heads "OLD TESTAMENT" / "NEW TESTAMENT" in spaced small caps with the book count in italic at the right.
8. The header in this frame carries the mock-up's sample edition label "original · 1851". For the Bible the label is the translation name: "Berean Standard ∨".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. The picture draws "· original · 1851 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "your place" | new |  |
| "{n} books" | new |  |
| "1 of 5 read" | new |  |
| "{n} of {total} read" | new | Production's row status is "{percent}% read", "In progress", "Visited" or "unread" (LabContentsV2.tsx:303). |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F118", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}]}}`

- The panel shows the top level (testaments and groups): click the first breadcrumb.

<a id="f119"></a>
### F119 — bib-grp-d

[picture](../frames/08-panels/F119-bib-grp-d.png) · desktop 1440x900 · margin reader · theme Book · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A group"

**Erratum.** The translation's short name: "Berean Standard ∨" (rule 9.1). See ../ERRATA.md.

**Shows.** Bible contents, a group: crumbs "Bible › Old Testament › Wisdom & Poetry", "your place · Psalm 23 ↩"; rows Job (read), Psalms (current, "Psalm 23"), Proverbs (11 of 31 read), Ecclesiastes (12 chapters), Song of Solomon (8 chapters); under a hairline, the next group "Major Prophets · Isaiah – Daniel ›".

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Points 1–6 under Change in [F117](#f117), then:

7. Under the group's books, a hairline and the next group as one quiet row (one step out to the neighbouring group).
8. The header in this frame carries the mock-up's sample edition label "original · 1851". For the Bible the label is the translation name: "Berean Standard ∨".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. The picture draws "· original · 1851 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "your place" | new |  |
| "read" | new | Row status for a finished chapter or book in contents. Production writes "{percent}% read" (LabContentsV2.tsx:303). |
| "{n} of {total} read" | new |  |
| "12 chapters" | new |  |
| "8 chapters" | new |  |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F119", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}]}}`

<a id="f120"></a>
### F120 — bib-ps-d

[picture](../frames/08-panels/F120-bib-ps-d.png) · desktop 1440x900 · margin reader · theme Book · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Psalms, at your place"

**Erratum.** The translation's short name: "Berean Standard ∨" (rule 9.1). See ../ERRATA.md.

**Shows.** Bible contents inside Psalms, scrolled to the reader's place: crumbs to "Psalms", head "Psalms · 150 psalms · 18 read · other books ∨", rows 18-33; row 23 current with "40%".

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Points 1–6 under Change in [F117](#f117), then:

7. The list opens scrolled so the current row is the sixth row from the top (designer default).
8. The header in this frame carries the mock-up's sample edition label "original · 1851". For the Bible the label is the translation name: "Berean Standard ∨".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. The picture draws "· original · 1851 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "{n} chapters · {m} read" | new | As above. |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F120", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Psalms\"]"}]}}`

<a id="f121"></a>
### F121 — bib-pr-d

[picture](../frames/08-panels/F121-bib-pr-d.png) · desktop 1440x900 · margin reader · theme Book · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Proverbs 28"

**Erratum.** The translation's short name: "Berean Standard ∨" (rule 9.1). See ../ERRATA.md.

**Shows.** Bible contents inside Proverbs at Proverbs 28: head "Proverbs · 31 chapters · 27 read", rows 17-31 titled by first line, 17-27 checked, 28 "The wicked flee when no one pursues" current with "40%"; the list ends at 31 with empty space below.

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Everything under Change in [F117](#f117).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. The picture draws "· original · 1851 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "{n} chapters · {m} read" | new | As above. |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F121", "book": "bible", "chapter": "Proverbs 28", "edition": "bsb-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Proverbs\"]"}]}}`

<a id="f122"></a>
### F122 — bib-ps-sp

[picture](../frames/08-panels/F122-bib-ps-sp.png) · desktop 1440x900 · two-page spread · theme Book (oxblood cloth) · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Psalms, spread"

**Erratum.** The translation's short name: "Berean Standard ∨" (rule 9.1). See ../ERRATA.md.

**Shows.** The Psalms contents panel over the Bible two-page spread (oxblood cloth, running heads "the bible" / "psalm 23", folios 631-632, foot "Psalm 23 · 40% of chapter").

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Everything under Change in [F117](#f117).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. The picture draws "· original · 1851 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Psalm 23 · 40% of chapter" | new |  |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "{n} chapters · {m} read" | new | As above. |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F122", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Psalms\"]"}]}}`

<a id="f123"></a>
### F123 — bib-pr-sp

[picture](../frames/08-panels/F123-bib-pr-sp.png) · desktop 1440x900 · two-page spread · theme Book (oxblood cloth) · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Proverbs, spread"

**Erratum.** The translation's short name: "Berean Standard ∨" (rule 9.1). See ../ERRATA.md.

**Shows.** The Proverbs contents panel over the Bible spread at Proverbs 28 (foot "Proverbs 28 · 40% of chapter").

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Everything under Change in [F117](#f117).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. The picture draws "· original · 1851 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Proverbs 28 · 40% of chapter" | new |  |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "{n} chapters · {m} read" | new | As above. |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F123", "book": "bible", "chapter": "Proverbs 28", "edition": "bsb-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Proverbs\"]"}]}}`

<a id="f124"></a>
### F124 — bib-top-p

[picture](../frames/08-panels/F124-bib-top-p.png) · phone 390x844 · phone · theme Book · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Top level"

**Shows.** Phone, Bible contents top level, full page: top bar "The Bible · [Psalm 23 ∧]"; tabs; crumb "Bible" and "↩ Psalm 23"; Title page, Introduction; OLD TESTAMENT (39 books) groups with statuses; NEW TESTAMENT (27 books) groups.

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Points 1–6 under Change in [F117](#f117), then:

7. Phone: the return link is shortened to "↩ Psalm 23"; group ranges ("Genesis – Deuteronomy") are dropped.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "{n} books" | new |  |
| "1 of 5 read" | new |  |
| "{n} of {total} read" | new | As above. |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F124", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}]}}`

- The panel shows the top level (testaments and groups): click the first breadcrumb.

<a id="f125"></a>
### F125 — bib-grp-p

[picture](../frames/08-panels/F125-bib-grp-p.png) · phone 390x844 · phone · theme Book · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A group"

**Shows.** Phone, a group: crumbs "Bible › Old Test. › Wisdom & Poetry", "↩ Psalm 23"; Job (read), Psalms (current, "Psalm 23"), Proverbs (11 of 31 read), Ecclesiastes (12 chapters), Song of Solomon (8 chapters); then "Major Prophets ›".

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Points 1–6 under Change in [F117](#f117), then:

7. Phone crumbs shorten "Old Testament" to "Old Test." and, one level deeper, "Wisdom & Poetry" to "Wisdom".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "Old Test." | new | Breadcrumb short form on the phone. |
| "read" | new | As above. |
| "{n} of {total} read" | new |  |
| "12 chapters" | new |  |
| "8 chapters" | new |  |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F125", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}]}}`

<a id="f126"></a>
### F126 — bib-ps-p

[picture](../frames/08-panels/F126-bib-ps-p.png) · phone 390x844 · phone · theme Book · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Psalms"

**Shows.** Phone, inside Psalms: crumbs "Bible › Old Test. › Wisdom › Psalms"; head "Psalms · 150 psalms · 18 read · other books ∨"; rows 16-33, 23 current with "40%".

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Points 1–6 under Change in [F117](#f117).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "Old Test." | new | Breadcrumb short form on the phone. |
| "{n} chapters · {m} read" | new | As above. |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F126", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Psalms\"]"}]}}`

<a id="f127"></a>
### F127 — bib-pr-p

[picture](../frames/08-panels/F127-bib-pr-p.png) · phone 390x844 · phone · theme Book · edition bible bsb-en (Berean Standard) · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Proverbs 28"

**Shows.** Phone, inside Proverbs at Proverbs 28: head "Proverbs · 31 chapters · 27 read · other books ∨"; rows 18-31, 28 current with "40%".

**Code.** As [F117](#f117).

**Condition in code.** `tocOpen` with a sectioned book (`book.sections`, bible true): production renders a nested tree with crumbs.

**Reach it.** Open the Bible at Psalm 23, click the chapter line.

**Change.** Points 1–6 under Change in [F117](#f117).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "Old Test." | new | Breadcrumb short form on the phone. |
| "{n} chapters · {m} read" | new | As above. |

**Data.** As [F117](#f117).

**Fixture.** `{"id": "F127", "book": "bible", "chapter": "Proverbs 28", "edition": "bsb-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Old Testament\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Wisdom & Poetry\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-row\"][data-label=\"Proverbs\"]"}]}}`

<a id="f128"></a>
### F128 — find-d

[picture](../frames/08-panels/F128-find-d.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "← left of the field"

**Shows.** Margin reader: the panel in search mode. Top row "← [search glyph] whale ×"; scopes All (active) / Book / Chats; "CHAPTER TITLES 14" with four rows (42 The Whiteness of the Whale 313 … 61 Stubb Kills a Whale 479) and "10 more chapters"; "IN THE TEXT 776 passages" with three excerpts from Chapter 1 · Loomings; "show more · 773 remaining".

**Code.**

- app/src/lab/LabContentsV2.tsx:406 search button -> showOverlay("search"), :429-431 overlay head (input placeholder "Search book or chats…"), :443 scopes All / Book / Chats, :446-451 results, :394 "Show more · {n} remaining", :398 history status
- app/src/lab/LabApp.tsx:947 contentsSearch (Ctrl+F / Cmd+F opens contents straight into search), :8953
- app/src/lab/labContents.ts:63 searchContents() (chapter titles, passages and chats; called at LabContentsV2.tsx:149)
- app/src/lab/LabContentsV2.test.tsx

**Condition in code.** `view === "search"` in LabContentsV2 with a non-empty `query`.

**Reach it.** Open contents, click the search icon (or press Ctrl+F / Cmd+F), type "whale".

**Change.**

1. Search is the icon in the contents top row. Clicking it turns that row into the field: ← at the left returns to contents, a search glyph, the field, × at the right closes the whole panel.
2. Scopes "All", "Book", "Chats" as spaced small caps under the field, the active one underlined.
3. Results in two groups with spaced small-caps heads and an italic count at the right: "CHAPTER TITLES" (rows: chapter number, title with the match on an ochre wash, leader, page number; after four rows "10 more chapters") and "IN THE TEXT" ("776 passages"; each result: "Chapter 1 · Loomings" in small caps, a two-line excerpt with the match washed).
4. "show more · 773 remaining" centred in teal small caps (production: "Show more · {n} remaining").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Book" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Chats" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "chapter titles" | new | Group head in search results, followed by the count. Production labels each result "Chapter" (LabContentsV2.tsx:446). |
| "10 more chapters" | new |  |
| "in the text" | new | Group head in search results. |
| "{n} passages" | new |  |
| "776 passages" | new |  |
| "show more · 773 remaining" | new |  |

**Data.**

- Counts per group (chapter-title matches, passage matches) and the page number of each chapter-title match. Production has the match lists (`results.chapters`, `results.passages`); the page number needs the book-wide page numbers of NEW-BEHAVIOUR.md N-04.

**Fixture.** `{"id": "F128", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-search\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"search\"]"}, {"do": "type", "target": "[data-testid=\"nr-search-input\"]", "text": "whale"}]}}`

<a id="f129"></a>
### F129 — find-sp

[picture](../frames/08-panels/F129-find-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Spread"

**Shows.** The same search panel over the two-page spread.

**Code.** As [F128](#f128).

**Condition in code.** `view === "search"` in LabContentsV2 with a non-empty `query`.

**Reach it.** Open contents, click the search icon (or press Ctrl+F / Cmd+F), type "whale".

**Change.** Everything under Change in [F128](#f128).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "34% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Book" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Chats" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "chapter titles" | new | As above. |
| "10 more chapters" | new |  |
| "in the text" | new | Group head in search results. |
| "{n} passages" | new |  |
| "776 passages" | new |  |
| "show more · 773 remaining" | new |  |

**Data.** As [F128](#f128).

**Fixture.** `{"id": "F129", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-search\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"search\"]"}, {"do": "type", "target": "[data-testid=\"nr-search-input\"]", "text": "whale"}]}}`

<a id="f130"></a>
### F130 — find-p

[picture](../frames/08-panels/F130-find-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone: search as the full page under the top bar: "← [glyph] whale ×", scopes, the two groups with larger type, "show more · 773 remaining".

**Code.** As [F128](#f128).

**Condition in code.** `view === "search"` in LabContentsV2 with a non-empty `query`.

**Reach it.** Open contents, click the search icon (or press Ctrl+F / Cmd+F), type "whale".

**Change.** Everything under Change in [F128](#f128).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Book" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Chats" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "chapter titles" | new | As above. |
| "10 more chapters" | new |  |
| "in the text" | new | Group head in search results. |
| "{n} passages" | new |  |
| "776 passages" | new |  |
| "show more · 773 remaining" | new |  |

**Data.** As [F128](#f128).

**Fixture.** `{"id": "F130", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-search\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"search\"]"}, {"do": "type", "target": "[data-testid=\"nr-search-input\"]", "text": "whale"}]}}`

<a id="f131"></a>
### F131 — r8-find-chats-d

[picture](../frames/08-panels/F131-r8-find-chats-d.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Chats"

**Shows.** Search for "harpooneer" in the Chats scope: under the scopes, two italic grey lines: "Showing conversations saved on this device. Cloud history is unavailable." and "No matches."

**Code.** As [F128](#f128).

**Condition in code.** `scope === "chats"`, `props.historyStatus` not "ready" and not "loading" (cloud history failed), no results (LabContentsV2.tsx:398, :450).

**Reach it.** Offline or with the history request failing: search in Chats.

**Change.** Points 1–2 under Change in [F128](#f128), then:

3. Status lines in italic meta grey, left aligned, no box.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Book" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Chats" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Showing conversations saved on this device. Cloud history is unavailable." | production | app/src/lab/LabContentsV2.tsx:398 |
| "No matches." | production | app/src/lab/LabContentsV2.tsx:450 |

**Data.** None.

**Fixture.** `{"id": "F131", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"routes": {"/api/lab-chat-history": 500}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-search\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"search\"]"}, {"do": "type", "target": "[data-testid=\"nr-search-input\"]", "text": "harpooneer"}]}}`

<a id="f132"></a>
### F132 — bib-find-d

[picture](../frames/08-panels/F132-bib-find-d.png) · desktop 1440x900 · margin reader · theme Book · edition bible bsb-en (Berean Standard) · **new** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "The Bible: go to a chapter"

**Erratum.** The translation's short name: "Berean Standard ∨" (rule 9.1). See ../ERRATA.md.

**Shows.** Bible search for "Prov 28": "GO TO" with "28 Proverbs 28 — The wicked flee when no one pursues ↵" (highlighted), "27 Proverbs 27 — Do not boast about tomorrow ✓", "29 Proverbs 29 — A man who remains stiff-necked after much repr…"; "VERSES IN PROVERBS 28 · 28 verses" with verses 1-3; foot "Proverbs · Wisdom & Poetry · Old Testament".

**Code.** As [F128](#f128).

**Condition in code.** Not in production: search matches chapter titles and passage text only; a reference such as "Prov 28" finds nothing.

**Reach it.** Needs the new reference parser. Fixture: Bible, search "Prov 28".

**Change.** Points 1–2 under Change in [F128](#f128), then:

3. Bible: when the query parses as a reference ("Prov 28"), the first group is "GO TO": the matched chapter first (highlighted row with ↵: Enter opens it), then the chapters either side. Row text: "Proverbs 28 — The wicked flee when no one pursues".
4. Second group "VERSES IN PROVERBS 28 · 28 verses": the chapter's verses with superscript numbers, hairline between them. Foot line in italic grey: "Proverbs · Wisdom & Poetry · Old Testament".
5. The header in this frame carries the mock-up's sample edition label "original · 1851". For the Bible the label is the translation name: "Berean Standard ∨".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. The picture draws "· original · 1851 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Book" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Chats" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "GO TO" | new |  |
| "verses in {chapter}" | new |  |
| "{n} verses" | new |  |

**Data.**

- A reference parser: book names and standard abbreviations (Gen, Ex, … Prov, … Rev) plus chapter and optional verse -> chapter number. Book names exist in `book.sections`; the abbreviation table is new data.

**Fixture.** `{"id": "F132", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-search\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"search\"]"}, {"do": "type", "target": "[data-testid=\"nr-search-input\"]", "text": "Prov 28"}]}}`

<a id="f133"></a>
### F133 — bib-find-p

[picture](../frames/08-panels/F133-bib-find-p.png) · phone 390x844 · phone · theme Book · edition bible bsb-en (Berean Standard) · **new** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "The Bible, phone"

**Shows.** Phone: the same Bible reference search as a full page: "← [glyph] Prov 28 ×", scopes, "GO TO" rows (28 highlighted with ↵, 27, 29), "VERSES IN PROVERBS 28 · 28 verses" with verses 1-3, foot "Proverbs · Wisdom & Poetry · Old Testament".

**Code.** As [F128](#f128).

**Condition in code.** As F132.

**Reach it.** As F132 on a phone.

**Change.** Points 1–4 under Change in [F132](#f132).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Book" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Chats" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "GO TO" | new |  |
| "verses in {chapter}" | new |  |
| "{n} verses" | new |  |

**Data.**

- As F132.

**Fixture.** `{"id": "F133", "book": "bible", "chapter": "Psalms 23", "edition": "bsb-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-search\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"search\"]"}, {"do": "type", "target": "[data-testid=\"nr-search-input\"]", "text": "Prov 28"}]}}`

<a id="f134"></a>
### F134 — nh-toc-d

[picture](../frames/08-panels/F134-nh-toc-d.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "The tab in contents"

**Shows.** Margin reader: the panel on the "Notes & highlights" tab, filter "All" active, "Copy all · Download" at the right. Chapter 1 "Loomings" (4): an ochre highlight (p. 2), a note on "fixed in ocean reveries" (p. 2), an Explain card on "lath and plaster" (p. 2), a sky highlight (p. 3). Chapter 2 "The Carpet-Bag" (2): a rose highlight and a note (p. 11). Chapter 3 "The Spouter-Inn" (1): a sage highlight (p. 17). Each entry has a bin.

**Code.**

- app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS (AI, Highlights, Notes, All), :34 NOTEBOOK_EMPTY, :432 "Copy all" / "Download", :440-442 filter buttons (contents-notebook-{value}), :452-454 notebook rows, delete and "Undo"
- app/src/lab/labSuperMenu.ts:47 LAB_NOTEBOOK_LABEL = "Notebook"
- app/src/lab/sharedReader/sharedReaderNotebook.ts
- app/src/lab/LabApp.tsx:946 contentsNotebook, :7996 header notebook button, :8952
- app/src/lab/sharedReader/crossEditionMarks.ts (marks made in another edition)
- app/src/lab/LabContentsV2.notes.test.tsx, LabApp.notebookReturn.test.tsx

**Condition in code.** `view === "notebook"` with `props.sharedNotebook`; filter `notebookFilter`.

**Reach it.** Open contents, click "Notes & highlights".

**Change.**

1. Notes & highlights is the second tab of the contents panel (production: an overlay titled "Notebook" opened from the header's notebook button). Remove the notebook button from the header (LabApp.tsx:7996) and the word "Notebook" from the UI.
2. Filter row: "AI", "Highlights", "Notes", "All" (production NOTEBOOK_FILTERS; active one underlined) and, at the right, "Copy all · Download" (production labels).
3. Entries are grouped by chapter: chapter number, chapter title in italic, entry count at the right. Each entry: a highlight shows its text on its marker colour; a note shows the quoted anchor in quotation marks and the note in italic behind a gold rule; an AI card shows the quoted anchor and "⁂ Explain · {first line}" in grey. Right side: "p. 2" and a bin.
4. Clicking an entry opens its passage and shows "back to reading" (F050).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "p. {page}" | new | Book-wide page number of the entry. |

**Data.**

- Page number of each entry ("p. 2"): needs the book-wide page numbers of NEW-BEHAVIOUR.md N-04.
- Entries grouped by chapter with a count per chapter: production has a flat list ordered by place (`notebookRows`); group it by `chapterNumber`.

**Fixture.** `{"id": "F134", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-7-entries", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}]}}`

- Seven entries over chapters 1 to 4: canned marks file `moby-7-entries`.

<a id="f135"></a>
### F135 — nh-toc-sp

[picture](../frames/08-panels/F135-nh-toc-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Spread"

**Shows.** The same notes & highlights panel over the two-page spread.

**Code.** As [F134](#f134).

**Condition in code.** `view === "notebook"` with `props.sharedNotebook`; filter `notebookFilter`.

**Reach it.** Open contents, click "Notes & highlights".

**Change.** Everything under Change in [F134](#f134).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "34% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "p. {page}" | new | Book-wide page number of the entry. |

**Data.** As [F134](#f134).

**Fixture.** `{"id": "F135", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "marks": "moby-7-entries", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}]}}`

- Seven entries over chapters 1 to 4: canned marks file `moby-7-entries`.

<a id="f136"></a>
### F136 — nh-p

[picture](../frames/08-panels/F136-nh-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone: notes & highlights as the full page under the top bar: tabs, filter row with "Copy all · Download", the chapter groups and entries in larger type; the list runs off the foot of the screen.

**Code.** As [F134](#f134).

**Condition in code.** `view === "notebook"` with `props.sharedNotebook`; filter `notebookFilter`.

**Reach it.** Open contents, click "Notes & highlights".

**Change.** Everything under Change in [F134](#f134).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "p. {page}" | new | Book-wide page number of the entry. |

**Data.** As [F134](#f134).

**Fixture.** `{"id": "F136", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"marks": "moby-7-entries", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}]}}`

- Seven entries over chapters 1 to 4: canned marks file `moby-7-entries`.

<a id="f137"></a>
### F137 — r8-nh-many-d

[picture](../frames/08-panels/F137-r8-nh-many-d.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "300 entries, grouped by chapter"

**Shows.** Notes & highlights with 301 entries: count line "301 entries · 10 chapters"; chapters folded to rows with counts (Loomings 14 ▸, The Carpet-Bag 6 ▸); "The Spouter-Inn 21 ▾" unfolded showing an ochre highlight (p. 21), a "removed · undo" line, a note on “Landlord, I’ll not sleep with him.” (p. 23) and "18 more in this chapter"; then The Counterpane 9, The Sermon 38, The Ship 27, Ahab 31, The Quarter-Deck 44, Moby-Dick 52, The Whiteness of the Whale 58.

**Code.** As [F134](#f134).

**Condition in code.** `view === "notebook"` with more than 30 entries. Production pages the flat list 30 at a time ("Show more · {n} remaining").

**Reach it.** Needs a fixture: 301 saved entries over 10 chapters.

**Change.** Points 1–3 under Change in [F134](#f134), then:

4. With more than 30 entries, chapters start folded: one row per chapter (number, italic title, count, ▸). Clicking a row unfolds it (▾) and shows its first two entries, then "18 more in this chapter" in small caps (click: show them all).
5. Count line under the filters: "301 entries · 10 chapters" in meta grey.
6. Deleting an entry leaves a line in its place: "removed · undo" (italic grey + teal small caps) for 6 s. Production shows a status sentence with an "Undo" button at the top of the list.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "301 entries · 10 chapters" | new |  |
| "p. {page}" | new | Book-wide page number of the entry. |
| "removed · undo" | new |  |
| "undo" | new |  |
| "18 more in this chapter" | new |  |

**Data.** As [F134](#f134).

**Fixture.** `{"id": "F137", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-301-entries", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}, {"do": "click", "target": "[data-testid=\"nr-entry-remove\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-notice\"][data-notice=\"removed\"]"}]}}`

- 301 entries over 10 chapters: canned marks file `moby-301-entries`.
- The last step removes one entry so the undo line shows. The frame shows the line in chapter 3: set that step's `index` to the first entry of chapter 3 once the canned file `moby-301-entries` exists.

<a id="f138"></a>
### F138 — r8-nh-many-p

[picture](../frames/08-panels/F138-r8-nh-many-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone: the same 301-entry list as a full page, chapters folded, chapter 3 unfolded with the "removed · undo" line and "18 more in this chapter".

**Code.** As [F134](#f134).

**Condition in code.** As F137.

**Reach it.** As F137.

**Change.** Everything under Change in [F137](#f137).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "301 entries · 10 chapters" | new |  |
| "p. {page}" | new | Book-wide page number of the entry. |
| "removed · undo" | new |  |
| "undo" | new |  |
| "18 more in this chapter" | new |  |

**Data.** As [F134](#f134).

**Fixture.** `{"id": "F138", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"marks": "moby-301-entries", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}, {"do": "click", "target": "[data-testid=\"nr-entry-remove\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-notice\"][data-notice=\"removed\"]"}]}}`

- 301 entries over 10 chapters: canned marks file `moby-301-entries`.
- The last step removes one entry so the undo line shows. The frame shows the line in chapter 3: set that step's `index` to the first entry of chapter 3 once the canned file `moby-301-entries` exists.

<a id="f139"></a>
### F139 — r8-nh-othered-d

[picture](../frames/08-panels/F139-r8-nh-othered-d.png) · desktop 1440x900 · margin reader · theme Book · edition modern-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Made in the other edition"

**Shows.** Notes & highlights on the "Highlights" filter in the modern edition: "No highlights saved for this edition." then "3 highlights and 2 notes were made in the original · 1851 · show them".

**Code.** As [F134](#f134).

**Condition in code.** `notebookFilter === "highlights"`, no rows for this edition, and marks exist for the same book under another `editionKey`. Production shows only the empty sentence here.

**Reach it.** Highlight in the original, switch to modern english, open Notes & highlights -> Highlights.

**Change.** Points 1–2 under Change in [F134](#f134), then:

3. Empty filter: production's sentence in italic grey ("No highlights saved for this edition.").
4. When marks exist in another edition of the same book, add the line "3 highlights and 2 notes were made in the original · 1851 · show them" ("show them" in teal small caps). It lists those entries here, each tagged with its edition; opening one opens the matching passage in the current edition (production crossEditionMarks) .

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "No highlights saved for this edition." | production | app/src/lab/LabContentsV2.tsx:34 NOTEBOOK_EMPTY.highlights |
| "3 highlights and 2 notes were made in the original · 1851 · show them" | new |  |
| "show them" | new |  |

**Data.** As [F134](#f134), plus:

- Counts of highlights and notes saved under the book's other editions (`highlightsApi.allHighlights` filtered by `bookId` and `editionKey !== prefs.primaryEdition`).

**Fixture.** `{"id": "F139", "book": "moby-dick", "chapter": 4, "edition": "modern-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "moby-original-only-5", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}]}}`

- Canned marks file `moby-original-only-5`: three highlights and two notes, all with `edition: "original-en"`, none in modern-en.

<a id="f140"></a>
### F140 — r8-nh-othered-p

[picture](../frames/08-panels/F140-r8-nh-othered-p.png) · phone 390x844 · phone · theme Book · edition modern-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone: the same empty Highlights filter with the other-edition line; "· show them" wraps to a second line.

**Code.** As [F134](#f134).

**Condition in code.** As F139.

**Reach it.** As F139 on a phone.

**Change.** Everything under Change in [F139](#f139).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "No highlights saved for this edition." | production | app/src/lab/LabContentsV2.tsx:34 NOTEBOOK_EMPTY.highlights |
| "3 highlights and 2 notes were made in the original · 1851 · show them" | new |  |
| "show them" | new |  |

**Data.** As [F134](#f134), plus:

- As F139.

**Fixture.** `{"id": "F140", "book": "moby-dick", "chapter": 4, "edition": "modern-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"marks": "moby-original-only-5", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}]}}`

- Canned marks file `moby-original-only-5`: three highlights and two notes, all with `edition: "original-en"`, none in modern-en.

<a id="f141"></a>
### F141 — rnow-d

[picture](../frames/08-panels/F141-rnow-d.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "From the book title"

**Shows.** Margin reader: the reading-now panel hangs from the book title: "READING NOW", one row (cover, "Moby-Dick", "Chapter 4 — The Counterpane", check), "Library →".

**Code.**

- app/src/lab/LabBookSwitcher.tsx:60-104 (head "Reading now", rows with cover, short title, chapter label, ✓, "Library →"), :68-98
- app/src/lab/LabApp.tsx:814 bookSwitcherOpen, :7951 book title button, :8033 <LabBookSwitcher>
- app/src/lab/sharedReader/pdf/PdfBookSwitcher.tsx:29 "Showing books saved on this device."
- app/src/lab/LabBookSwitcher.test.tsx, LabApp.sharedReaderSwitcher.test.tsx

**Condition in code.** `bookSwitcherOpen` true (LabApp.tsx:814).

**Reach it.** Click the book title in the header.

**Change.**

1. Desktop: the panel hangs from the book title in the header as one paper shape (title in ink bold, chapter line dimmed while open). Production centres a dialog on a backdrop.
2. Head "READING NOW" in spaced small caps; rows: cover thumbnail, title in serif, place line ("Chapter 4 — The Counterpane") in grey; the open book has a tinted row and a check; hairline; "Library →" row with the shelf icon.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Library" | production | app/src/i18n/readerCopy.ts:43 menu.library |

**Data.** None.

**Fixture.** `{"id": "F141", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-title\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"reading-now\"]"}]}}`

<a id="f142"></a>
### F142 — rnow-sp

[picture](../frames/08-panels/F142-rnow-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Spread"

**Shows.** The same panel over the two-page spread, hanging from "Moby-Dick" at the left of the centred header group.

**Code.** As [F141](#f141).

**Condition in code.** `bookSwitcherOpen` true (LabApp.tsx:814).

**Reach it.** Click the book title in the header.

**Change.** Everything under Change in [F141](#f141).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "34% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Library" | production | app/src/i18n/readerCopy.ts:43 menu.library |

**Data.** None.

**Fixture.** `{"id": "F142", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-title\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"reading-now\"]"}]}}`

<a id="f143"></a>
### F143 — p-switcher

[picture](../frames/08-panels/F143-p-switcher.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone, chapter 1 opening: page and top bar dimmed; bottom card with grab handle, "READING NOW", ×, one row (cover, "Moby-Dick", "Chapter 1 — Loomings", check) and "LIBRARY →".

**Code.** As [F141](#f141).

**Condition in code.** `bookSwitcherOpen` true (LabApp.tsx:814).

**Reach it.** Click the book title in the header.

**Change.**

1. Head "READING NOW" in spaced small caps; rows: cover thumbnail, title in serif, place line ("Chapter 4 — The Counterpane") in grey; the open book has a tinted row and a check; hairline; "Library →" row with the shelf icon.
2. Phone: bottom card with grab handle and × (production: centred dialog). "Library" is set in teal small caps on the phone.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "library" | production | app/src/i18n/readerCopy.ts:43 menu.library. production spells it "Library" |

**Data.** None.

**Fixture.** `{"id": "F143", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-title\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"reading-now\"]"}]}}`

<a id="f144"></a>
### F144 — r8-rnow-many-p

[picture](../frames/08-panels/F144-r8-rnow-many-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Several books"

**Shows.** Phone bottom card with four books: Moby-Dick (Chapter 4 — The Counterpane, check), The Odyssey (Book 9), Frankenstein (Letter 4), and a PDF row with a grey "PDF" tile, "Field notes, 2026 (your PDF)", "Chapter 2"; "LIBRARY →".

**Code.** As [F141](#f141).

**Condition in code.** `bookSwitcherOpen` with several rows in `ordered` (recent books, including the reader's own PDF with `kind: "pdf"`).

**Reach it.** Read three library books and one uploaded PDF, then open reading now.

**Change.**

1. Head "READING NOW" in spaced small caps; rows: cover thumbnail, title in serif, place line ("Chapter 4 — The Counterpane") in grey; the open book has a tinted row and a check; hairline; "Library →" row with the shelf icon.
2. Own PDFs show a flat "PDF" tile in place of a cover and "(your PDF)" after the title.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "PDF" | new | Badge on a reader's own PDF in "Reading now". |
| "(your PDF)" | new |  |
| "library" | production | app/src/i18n/readerCopy.ts:43 menu.library. production spells it "Library" |

**Data.** None.

**Fixture.** `{"id": "F144", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-title\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"reading-now\"]"}], "otherBooks": [{"book": "odyssey", "chapter": 9, "paragraph": 0}, {"book": "frankenstein", "chapter": "Letter 4", "paragraph": 0}, {"book": "own:field-notes-2026", "chapter": 2, "paragraph": 0}]}}`

- Books in progress besides this one (`otherBooks`): The Odyssey at Book 9, Frankenstein at Letter 4, the PDF "Field notes, 2026" at chapter 2. The frame shows Moby-Dick at Chapter 4 — The Counterpane: its place comes from this fixture's own `chapter`.

<a id="f145"></a>
### F145 — r8-rnow-off-p

[picture](../frames/08-panels/F145-r8-rnow-off-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Offline"

**Shows.** Phone bottom card while offline: Moby-Dick and Frankenstein in ink; The Odyssey and the PDF greyed out (not saved on this device); under the list in italic "Showing books saved on this device."; "LIBRARY →".

**Code.** As [F141](#f141).

**Condition in code.** The book list request fails or times out: production shows the status "Showing books saved on this device." (PdfBookSwitcher.tsx:29; LabBookSwitcher `error`).

**Reach it.** Open the reader with books downloaded, go offline, open reading now.

**Change.**

1. Head "READING NOW" in spaced small caps; rows: cover thumbnail, title in serif, place line ("Chapter 4 — The Counterpane") in grey; the open book has a tinted row and a check; hairline; "Library →" row with the shelf icon.
2. Offline: books not saved on this device stay listed but greyed (40% ink) and do not respond; the status line sits under the list. Production lists only the saved books.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "PDF" | new | Badge on a reader's own PDF in "Reading now". |
| "(your PDF)" | new |  |
| "Showing books saved on this device." | production | app/src/lab/marginPreview/MarginPreviewNav.tsx:170 |
| "library" | production | app/src/i18n/readerCopy.ts:43 menu.library. production spells it "Library" |

**Data.**

- none
- Per row: whether the book is available offline (the service worker's edition and audio cache `tinct-offline-v3`, app/src/lab/labOfflineBook.ts:19-20).

**Fixture.** `{"id": "F145", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "network": "offline", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-title\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"reading-now\"]"}], "otherBooks": [{"book": "odyssey", "chapter": 9, "paragraph": 0}, {"book": "frankenstein", "chapter": "Letter 4", "paragraph": 0}, {"book": "own:field-notes-2026", "chapter": 2, "paragraph": 0}], "offlineBooks": ["moby-dick", "frankenstein"]}}`

- Books in progress besides this one (`otherBooks`): The Odyssey at Book 9, Frankenstein at Letter 4, the PDF "Field notes, 2026" at chapter 2. The frame shows Moby-Dick at Chapter 4 — The Counterpane: its place comes from this fixture's own `chapter`.

<a id="f146"></a>
### F146 — f-appearance-mr

[picture](../frames/08-panels/F146-f-appearance-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Appearance"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, chapter 1 top, undimmed. The Appearance sheet hangs from "Aa": LAYOUT rows Margin (checked), Two-page, Compare with hints; THEME swatches Book (ringed), Light, White, Dark; TEXT SIZE slider; "Advanced settings ›"; "restore defaults".

**Code.**

- app/src/lab/LabV2Sheet.tsx:364-450 layer "reading" (layout choices lab-v2-layout-{layout}, whole-book scroll lab-v2-book-scroll, themes lab-v2-theme-{theme}, size lab-v2-size, lab-v2-advanced)
- app/src/lab/LabV2Sheet.tsx:323-336 sheet head and back
- app/src/lab/LabApp.tsx:987 superSheet, :8011 Aa button, :8052-8120 <LabV2Sheet>
- app/src/lab/labPrefs.ts (prefs.theme, fontSize)
- app/src/lab/labDesktopLayout.ts:5 `tinct:reader-desktop-layout`
- app/src/i18n/readerCopy.ts:58-72 sheet.layout*, sheet.theme*, sheet.textSize, :97 sheet.restore
- app/src/lab/LabV2Sheet.test.tsx, LabV2Sheet.layout.test.tsx

**Condition in code.** `superSheet === "reading"`.

**Reach it.** Click "Aa" in the header (phone: t menu -> Appearance).

**Change.**

1. Desktop: the sheet hangs from its header control (Aa or t) at the right edge as one paper shape joined to the header; head row with ← (back one level) where the sheet has a parent, the title in serif, ×.
2. The page behind is NOT dimmed while Appearance, Advanced settings or Font is open (production dims it with the sheet scrim).
3. LAYOUT: three rows with a small diagram, name and one-line hint: "Margin", "Two-page", "Compare" (production names and hints); the active one has a check.
4. Remove the "Whole-book scroll" switch: the margin reader always scrolls the whole book (see NEW-BEHAVIOUR.md).
5. THEME: four swatches "Book", "Light", "White", "Dark" with an "Aa" face; the active one has an ink ring. E-ink stays as production offers it (only on e-ink devices).
6. TEXT SIZE: slider between a small and a large "A". "Advanced settings ›" row. "restore defaults" centred in small caps at the foot (production sheet.restore "Restore defaults").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Appearance" | production | app/src/i18n/readerCopy.ts:37 menu.appearance |
| "LAYOUT" | production | app/src/i18n/readerCopy.ts:58 sheet.layout. production spells it "Layout" |
| "Flowing text with room for passage cards." | production | app/src/i18n/readerCopy.ts:62 sheet.layoutMarginHint |
| "Turn through two facing pages." | production | app/src/i18n/readerCopy.ts:63 sheet.layoutTwoPageHint |
| "Read compatible versions side by side." | production | app/src/i18n/readerCopy.ts:64 sheet.layoutCompareHint |
| "Book" | production | app/src/lab/labV2Sheet.ts:43 LAB_V2_THEMES |
| "Light" | production | app/src/lab/labV2Sheet.ts:44 LAB_V2_THEMES |
| "White" | production | app/src/lab/labV2Sheet.ts:45 LAB_V2_THEMES |
| "Dark" | production | app/src/lab/labV2Sheet.ts:46 LAB_V2_THEMES |
| "TEXT SIZE" | production | app/src/i18n/readerCopy.ts:71 sheet.textSize. production spells it "Text size" |
| "Advanced settings" | production | app/src/i18n/readerCopy.ts:55 sheet.advanced |
| "restore defaults" | production | app/src/i18n/readerCopy.ts:97 sheet.restore. production spells it "Restore defaults" |

**Data.** None.

**Fixture.** `{"id": "F146", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-aa\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}]}}`

<a id="f147"></a>
### F147 — f-appearance-sp

[picture](../frames/08-panels/F147-f-appearance-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Spread"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same Appearance sheet over the two-page spread with "Two-page" checked; the spread is not dimmed.

**Code.** As [F146](#f146).

**Condition in code.** `superSheet === "reading"`.

**Reach it.** Click "Aa" in the header (phone: t menu -> Appearance).

**Change.** Everything under Change in [F146](#f146).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Appearance" | production | app/src/i18n/readerCopy.ts:37 menu.appearance |
| "LAYOUT" | production | app/src/i18n/readerCopy.ts:58 sheet.layout. production spells it "Layout" |
| "Flowing text with room for passage cards." | production | app/src/i18n/readerCopy.ts:62 sheet.layoutMarginHint |
| "Turn through two facing pages." | production | app/src/i18n/readerCopy.ts:63 sheet.layoutTwoPageHint |
| "Read compatible versions side by side." | production | app/src/i18n/readerCopy.ts:64 sheet.layoutCompareHint |
| "Book" | production | app/src/lab/labV2Sheet.ts:43 LAB_V2_THEMES |
| "Light" | production | app/src/lab/labV2Sheet.ts:44 LAB_V2_THEMES |
| "White" | production | app/src/lab/labV2Sheet.ts:45 LAB_V2_THEMES |
| "Dark" | production | app/src/lab/labV2Sheet.ts:46 LAB_V2_THEMES |
| "TEXT SIZE" | production | app/src/i18n/readerCopy.ts:71 sheet.textSize. production spells it "Text size" |
| "Advanced settings" | production | app/src/i18n/readerCopy.ts:55 sheet.advanced |
| "restore defaults" | production | app/src/i18n/readerCopy.ts:97 sheet.restore. production spells it "Restore defaults" |

**Data.** None.

**Fixture.** `{"id": "F147", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-aa\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}]}}`

<a id="f148"></a>
### F148 — f-advanced-mr

[picture](../frames/08-panels/F148-f-advanced-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Advanced"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, undimmed, with "← Advanced settings ×": TEXT rows Font "EB Garamond ›" and Alignment "Justified ›"; sliders LINE SPACING 1.48, PARAGRAPH SPACING 0.28, MARGINS 1; "restore defaults".

**Code.**

- app/src/lab/LabV2Sheet.tsx:336 layer "advanced" head, rows Font, Alignment, sliders (line spacing, paragraph spacing, margins), :315-318 Shakespeare layout select
- app/src/lab/labPrefs.ts:100 LabTextAlignment, :242 alignment default "justify"
- app/src/i18n/readerCopy.ts:89-107

**Condition in code.** `superSheet === "advanced"`.

**Reach it.** Aa -> "Advanced settings".

**Change.**

1. Desktop: the sheet hangs from its header control (Aa or t) at the right edge as one paper shape joined to the header; head row with ← (back one level) where the sheet has a parent, the title in serif, ×.
2. The page is not dimmed.
3. Group "TEXT": rows "Font" (value "EB Garamond ›") and "Alignment" (value "Justified ›").
4. Three sliders with small-caps labels and the value at the right: "LINE SPACING" 1.48, "PARAGRAPH SPACING" 0.28, "MARGINS" 1. "restore defaults" at the foot.
5. Justified is the default alignment in every layout and on the phone (production default `alignment: "justify"`, labPrefs.ts:242: unchanged).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Advanced settings" | production | app/src/i18n/readerCopy.ts:55 sheet.advanced |
| "TEXT" | production | app/src/i18n/readerCopy.ts:89 sheet.text. production spells it "Text" |
| "Font" | production | app/src/i18n/readerCopy.ts:56 sheet.font |
| "EB Garamond" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Alignment" | production | app/src/i18n/readerCopy.ts:90 sheet.alignment |
| "Justified" | production | app/src/i18n/readerCopy.ts:91 sheet.justified |
| "LINE SPACING" | production | app/src/i18n/readerCopy.ts:93 sheet.lineSpacing. production spells it "Line spacing" |
| "PARAGRAPH SPACING" | production | app/src/i18n/readerCopy.ts:94 sheet.paragraphSpacing. production spells it "Paragraph spacing" |
| "MARGINS" | production | app/src/i18n/readerCopy.ts:95 sheet.margins. production spells it "Margins" |
| "restore defaults" | production | app/src/i18n/readerCopy.ts:97 sheet.restore. production spells it "Restore defaults" |

**Data.** None.

**Fixture.** `{"id": "F148", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-aa\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}, {"do": "click", "target": "[data-testid=\"nr-aa-row\"][data-row=\"advanced\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"advanced\"]"}]}}`

<a id="f149"></a>
### F149 — f-advanced-sp

[picture](../frames/08-panels/F149-f-advanced-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Advanced, spread"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same Advanced settings sheet over the undimmed two-page spread.

**Code.** As [F148](#f148).

**Condition in code.** `superSheet === "advanced"`.

**Reach it.** Aa -> "Advanced settings".

**Change.** Everything under Change in [F148](#f148).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Advanced settings" | production | app/src/i18n/readerCopy.ts:55 sheet.advanced |
| "TEXT" | production | app/src/i18n/readerCopy.ts:89 sheet.text. production spells it "Text" |
| "Font" | production | app/src/i18n/readerCopy.ts:56 sheet.font |
| "EB Garamond" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Alignment" | production | app/src/i18n/readerCopy.ts:90 sheet.alignment |
| "Justified" | production | app/src/i18n/readerCopy.ts:91 sheet.justified |
| "LINE SPACING" | production | app/src/i18n/readerCopy.ts:93 sheet.lineSpacing. production spells it "Line spacing" |
| "PARAGRAPH SPACING" | production | app/src/i18n/readerCopy.ts:94 sheet.paragraphSpacing. production spells it "Paragraph spacing" |
| "MARGINS" | production | app/src/i18n/readerCopy.ts:95 sheet.margins. production spells it "Margins" |
| "restore defaults" | production | app/src/i18n/readerCopy.ts:97 sheet.restore. production spells it "Restore defaults" |

**Data.** None.

**Fixture.** `{"id": "F149", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-aa\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}, {"do": "click", "target": "[data-testid=\"nr-aa-row\"][data-row=\"advanced\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"advanced\"]"}]}}`

<a id="f150"></a>
### F150 — f-font-mr

[picture](../frames/08-panels/F150-f-font-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Font, with ← back"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** "← Font ×" over the undimmed margin reader: READING FONT rows Literata, EB Garamond (checked), Libre Baskerville, Source Serif 4, each with the sample "Call me Ishmael."; ACCESSIBILITY: Atkinson Hyperlegible.

**Code.**

- app/src/lab/LabV2Sheet.tsx:334 layer "font"
- app/src/lab/labPrefs.ts (reading fonts list)
- app/src/i18n/readerCopy.ts:98-99 sheet.readingFont, sheet.accessibility

**Condition in code.** `superSheet === "font"`.

**Reach it.** Aa -> Advanced settings -> Font.

**Change.**

1. Desktop: the sheet hangs from its header control (Aa or t) at the right edge as one paper shape joined to the header; head row with ← (back one level) where the sheet has a parent, the title in serif, ×.
2. The page is not dimmed.
3. "READING FONT": one row per font, the name set in that font, the sample "Call me Ishmael." in the same font at the right, a check on the active one. Fonts as production: Literata, EB Garamond, Libre Baskerville, Source Serif 4.
4. "ACCESSIBILITY": Atkinson Hyperlegible.
5. The sample text is the opening words of the open book (designer default: first three words of chapter 1, ending with a full stop).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Font" | production | app/src/i18n/readerCopy.ts:56 sheet.font |
| "READING FONT" | production | app/src/i18n/readerCopy.ts:98 sheet.readingFont. production spells it "Reading font" |
| "Literata" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "EB Garamond" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Libre Baskerville" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Source Serif 4" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "ACCESSIBILITY" | production | app/src/i18n/readerCopy.ts:99 sheet.accessibility. production spells it "Accessibility" |
| "Atkinson Hyperlegible" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |

**Data.**

- Sample text per book: first words of chapter 1 (already in `book` data).

**Fixture.** `{"id": "F150", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-aa\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}, {"do": "click", "target": "[data-testid=\"nr-aa-row\"][data-row=\"font\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"font\"]"}]}}`

<a id="f151"></a>
### F151 — f-font-sp

[picture](../frames/08-panels/F151-f-font-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Font, spread"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same Font sheet over the undimmed spread.

**Code.** As [F150](#f150).

**Condition in code.** `superSheet === "font"`.

**Reach it.** Aa -> Advanced settings -> Font.

**Change.** Everything under Change in [F150](#f150).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Font" | production | app/src/i18n/readerCopy.ts:56 sheet.font |
| "READING FONT" | production | app/src/i18n/readerCopy.ts:98 sheet.readingFont. production spells it "Reading font" |
| "Literata" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "EB Garamond" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Libre Baskerville" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Source Serif 4" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "ACCESSIBILITY" | production | app/src/i18n/readerCopy.ts:99 sheet.accessibility. production spells it "Accessibility" |
| "Atkinson Hyperlegible" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |

**Data.** As [F150](#f150).

**Fixture.** `{"id": "F151", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-aa\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}, {"do": "click", "target": "[data-testid=\"nr-aa-row\"][data-row=\"font\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"font\"]"}]}}`

<a id="f152"></a>
### F152 — p-appearance

[picture](../frames/08-panels/F152-p-appearance.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Appearance"

**Shows.** Phone, chapter 1 top, undimmed: bottom card "← Appearance ×" with THEME swatches (Book ringed, Light, White, Dark), TEXT SIZE slider, "Advanced settings ›", "restore defaults". No LAYOUT group on the phone.

**Code.** As [F146](#f146).

**Condition in code.** `superSheet === "reading"`.

**Reach it.** Click "Aa" in the header (phone: t menu -> Appearance).

**Change.**

1. Phone: bottom card with grab handle, ← , title, ×. The page and top bar dim under it except for Appearance, Advanced settings and Font, which leave the page undimmed so the change shows live.
2. THEME: four swatches "Book", "Light", "White", "Dark" with an "Aa" face; the active one has an ink ring. E-ink stays as production offers it (only on e-ink devices).
3. TEXT SIZE: slider between a small and a large "A". "Advanced settings ›" row. "restore defaults" centred in small caps at the foot (production sheet.restore "Restore defaults").
4. No LAYOUT group on the phone (production: `readerLayout` absent on phones).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "Appearance" | production | app/src/i18n/readerCopy.ts:37 menu.appearance |
| "Book" | production | app/src/lab/labV2Sheet.ts:43 LAB_V2_THEMES |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "Light" | production | app/src/lab/labV2Sheet.ts:44 LAB_V2_THEMES |
| "White" | production | app/src/lab/labV2Sheet.ts:45 LAB_V2_THEMES |
| "Dark" | production | app/src/lab/labV2Sheet.ts:46 LAB_V2_THEMES |
| "TEXT SIZE" | production | app/src/i18n/readerCopy.ts:71 sheet.textSize. production spells it "Text size" |
| "Advanced settings" | production | app/src/i18n/readerCopy.ts:55 sheet.advanced |
| "restore defaults" | production | app/src/i18n/readerCopy.ts:97 sheet.restore. production spells it "Restore defaults" |

**Data.** None.

**Fixture.** `{"id": "F152", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"appearance\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}]}}`

<a id="f153"></a>
### F153 — p-advanced

[picture](../frames/08-panels/F153-p-advanced.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Advanced"

**Shows.** Phone bottom card "← Advanced settings ×" with Font, Alignment, the three sliders and "restore defaults"; page undimmed.

**Code.** As [F148](#f148).

**Condition in code.** `superSheet === "advanced"`.

**Reach it.** Aa -> "Advanced settings".

**Change.**

1. Phone: bottom card with grab handle, ← , title, ×. The page and top bar dim under it except for Appearance, Advanced settings and Font, which leave the page undimmed so the change shows live.
2. Group "TEXT": rows "Font" (value "EB Garamond ›") and "Alignment" (value "Justified ›").
3. Three sliders with small-caps labels and the value at the right: "LINE SPACING" 1.48, "PARAGRAPH SPACING" 0.28, "MARGINS" 1. "restore defaults" at the foot.
4. Justified is the default alignment in every layout and on the phone (production default `alignment: "justify"`, labPrefs.ts:242: unchanged).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "Advanced settings" | production | app/src/i18n/readerCopy.ts:55 sheet.advanced |
| "TEXT" | production | app/src/i18n/readerCopy.ts:89 sheet.text. production spells it "Text" |
| "Font" | production | app/src/i18n/readerCopy.ts:56 sheet.font |
| "EB Garamond" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Alignment" | production | app/src/i18n/readerCopy.ts:90 sheet.alignment |
| "Justified" | production | app/src/i18n/readerCopy.ts:91 sheet.justified |
| "LINE SPACING" | production | app/src/i18n/readerCopy.ts:93 sheet.lineSpacing. production spells it "Line spacing" |
| "PARAGRAPH SPACING" | production | app/src/i18n/readerCopy.ts:94 sheet.paragraphSpacing. production spells it "Paragraph spacing" |
| "MARGINS" | production | app/src/i18n/readerCopy.ts:95 sheet.margins. production spells it "Margins" |
| "restore defaults" | production | app/src/i18n/readerCopy.ts:97 sheet.restore. production spells it "Restore defaults" |

**Data.** None.

**Fixture.** `{"id": "F153", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"appearance\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}, {"do": "click", "target": "[data-testid=\"nr-aa-row\"][data-row=\"advanced\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"advanced\"]"}]}}`

<a id="f154"></a>
### F154 — p-font

[picture](../frames/08-panels/F154-p-font.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Font"

**Shows.** Phone bottom card "← Font ×" with the four reading fonts (EB Garamond checked) and Atkinson Hyperlegible; page undimmed.

**Code.** As [F150](#f150).

**Condition in code.** `superSheet === "font"`.

**Reach it.** Aa -> Advanced settings -> Font.

**Change.**

1. Phone: bottom card with grab handle, ← , title, ×. The page and top bar dim under it except for Appearance, Advanced settings and Font, which leave the page undimmed so the change shows live.
2. "READING FONT": one row per font, the name set in that font, the sample "Call me Ishmael." in the same font at the right, a check on the active one. Fonts as production: Literata, EB Garamond, Libre Baskerville, Source Serif 4.
3. "ACCESSIBILITY": Atkinson Hyperlegible.
4. The sample text is the opening words of the open book (designer default: first three words of chapter 1, ending with a full stop).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "Font" | production | app/src/i18n/readerCopy.ts:56 sheet.font |
| "READING FONT" | production | app/src/i18n/readerCopy.ts:98 sheet.readingFont. production spells it "Reading font" |
| "Literata" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "EB Garamond" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Libre Baskerville" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Source Serif 4" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "ACCESSIBILITY" | production | app/src/i18n/readerCopy.ts:99 sheet.accessibility. production spells it "Accessibility" |
| "Atkinson Hyperlegible" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |

**Data.** None.

**Fixture.** `{"id": "F154", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"appearance\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}, {"do": "click", "target": "[data-testid=\"nr-aa-row\"][data-row=\"font\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"font\"]"}]}}`

<a id="f155"></a>
### F155 — f-tmenu-mr

[picture](../frames/08-panels/F155-f-tmenu-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "From the t"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, dimmed, with the t menu hanging from "t": "⁂ Chat | Talk", "⁂ Catch me up", "Aa Appearance ›", "Book settings ›", "Audio settings ›", "AI settings ›", "Profile ›", each with a small line icon.

**Code.**

- app/src/lab/LabSuperMenu.tsx:159-225 (lab-super-layer, lab-super-scrim, lab-super-menu, rows lab-super-row-{id}, detail, request dot)
- app/src/lab/labSuperMenu.ts (row model; :47 LAB_NOTEBOOK_LABEL)
- app/src/lab/LabSuperButton.tsx
- app/src/lab/LabApp.tsx:8014 <LabSuperButton>, :8043 <LabSuperMenu>
- app/src/i18n/readerCopy.ts:27-47 menu.*
- app/src/lab/LabSuperButton.test.tsx, LabApp.chromeV2.test.tsx

**Condition in code.** Super menu open (`superMenuOpen`, LabSuperMenu rendered).

**Reach it.** Click "t" in the header.

**Change.**

1. The t menu hangs from the "t" at the right end of the header as one paper shape; the page behind dims lightly (scrim).
2. Rows, in this order: "⁂ Chat" and "Talk" side by side on the first line (hairline between), "⁂ Catch me up", hairline, "Appearance ›", "Book settings ›", "Audio settings ›", "AI settings ›", hairline, "Profile ›". Labels are production's menu.* strings.
3. Chat lives here in every layout (no chat pill, no chat button elsewhere). Remove the "Notebook" row (menu.notebook; production has it in the phone menu only, labSuperMenu.ts:108). The book reader's menu has no "Summarize" row in production either: keep it so.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat |
| "Talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk |
| "Catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp |
| "Appearance" | production | app/src/lab/labSuperMenu.ts:41 |
| "Book settings" | production | app/src/i18n/readerCopy.ts:38 menu.bookSettings |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "Profile" | production | app/src/i18n/readerCopy.ts:45 menu.profile |

**Data.** None.

**Fixture.** `{"id": "F155", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}]}}`

<a id="f156"></a>
### F156 — f-tmenu-sp

[picture](../frames/08-panels/F156-f-tmenu-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Spread"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same t menu over the dimmed two-page spread.

**Code.** As [F155](#f155).

**Condition in code.** Super menu open (`superMenuOpen`, LabSuperMenu rendered).

**Reach it.** Click "t" in the header.

**Change.** Everything under Change in [F155](#f155).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat |
| "Talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk |
| "Catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp |
| "Appearance" | production | app/src/lab/labSuperMenu.ts:41 |
| "Book settings" | production | app/src/i18n/readerCopy.ts:38 menu.bookSettings |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "Profile" | production | app/src/i18n/readerCopy.ts:45 menu.profile |

**Data.** None.

**Fixture.** `{"id": "F156", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}]}}`

<a id="f157"></a>
### F157 — p-tmenu

[picture](../frames/08-panels/F157-p-tmenu.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone: flows from the lit top bar"

**Shows.** Phone: the top bar turns to paper and the menu flows down from it as one shape (the "t" ringed): "⁂ Chat | Talk", "⁂ Catch me up", Appearance, Book settings, Audio settings, AI settings, then "Library" and "Profile ›". The page below is dimmed.

**Code.** As [F155](#f155).

**Condition in code.** Super menu open (`superMenuOpen`, LabSuperMenu rendered).

**Reach it.** Click "t" in the header.

**Change.** Everything under Change in [F155](#f155), then:

4. Phone: the menu flows from the lit top bar (it is not a bottom card); its sub-sheets open as bottom cards. The phone menu has one more row, "Library" (production menu.library), above Profile.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "Chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat |
| "Talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk |
| "Catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp |
| "Appearance" | production | app/src/lab/labSuperMenu.ts:41 |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "Book settings" | production | app/src/i18n/readerCopy.ts:38 menu.bookSettings |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "Library" | production | app/src/i18n/readerCopy.ts:43 menu.library |
| "Profile" | production | app/src/i18n/readerCopy.ts:45 menu.profile |

**Data.** None.

**Fixture.** `{"id": "F157", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}]}}`

<a id="f158"></a>
### F158 — r8-tmenu-use-d

[picture](../frames/08-panels/F158-r8-tmenu-use-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "AI use"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The t menu with a foot line: "AI use", a thin bar about half filled, "Resets 1 January".

**Code.** As [F155](#f155), plus:

- app/src/lab/labAiAllowance.ts:10-24 (label "AI use", resets(date) "Resets {date}")
- app/src/lab/LabAiUsageBar.tsx
- app/src/aiAllowanceSwitch.ts AI_ALLOWANCE_ENFORCED

**Condition in code.** Signed-in reader with an allowance: the usage bar row at the foot of the menu (`AI_ALLOWANCE_ENFORCED` true and an allowance record loaded).

**Reach it.** Signed in on a plan with an AI allowance: open the t menu.

**Change.** Everything under Change in [F155](#f155), then:

4. Foot row: "AI use" in meta grey, a bar 4 px high with 2 px radius (track `rgba(106,98,86,.18)`, fill `#8a8070`) that takes the width left in the row, "Resets {date}" at the right. Production strings; restyle only.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat |
| "Talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk |
| "Catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp |
| "Appearance" | production | app/src/lab/labSuperMenu.ts:41 |
| "Book settings" | production | app/src/i18n/readerCopy.ts:38 menu.bookSettings |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "Profile" | production | app/src/i18n/readerCopy.ts:45 menu.profile |
| "AI use" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.label |
| "Resets 1 January" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.resets |

**Data.**

- none
- Allowance used / total and reset date (production labAiAllowance).

**Fixture.** `{"id": "F158", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "allowance": {"usedFraction": 0.55, "state": "ok", "hasTopUp": false, "resetsAt": "2027-01-01T00:00:00Z"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}]}}`

<a id="f159"></a>
### F159 — r8-treq-d

[picture](../frames/08-panels/F159-r8-treq-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "A follow request"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread, nothing open: the "t" in the header carries a small red dot at its upper right (a follow request is waiting).

**Code.**

- app/src/lab/LabMenuRequest.tsx, LabMenuRequest.test.tsx
- app/src/lab/LabSuperMenu.tsx:19, :225 `request-dot`
- app/src/lab/LabSuperButton.tsx (dot on the t)
- app/src/i18n/readerCopy.ts:29 menu.followRequest

**Condition in code.** A follow request is due: LabSuperButton shows its dot (`profileDot`).

**Reach it.** Needs a second account to send a follow request; then open the reader.

**Change.**

1. Dot: 7 px, red `--nr-end-call` (`#8e3b2f`), at the upper right of the "t". Nothing else changes.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Data.** None.

**Fixture.** `{"id": "F159", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "followRequests": 1}}`

<a id="f160"></a>
### F160 — r8-tmenu-req-d

[picture](../frames/08-panels/F160-r8-tmenu-req-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "The request, opened"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The t menu open with the request: the header "t" keeps its dot; the Profile row reads "Profile · 1 follow request ›" with "1 follow request" in oxblood red.

**Code.** As [F155](#f155), plus:

- app/src/lab/LabMenuRequest.tsx, LabMenuRequest.test.tsx
- app/src/lab/LabSuperMenu.tsx:19, :225 `request-dot`
- app/src/lab/LabSuperButton.tsx (dot on the t)
- app/src/i18n/readerCopy.ts:29 menu.followRequest

**Condition in code.** Menu open while a request is due: production adds a request row first in the menu (LabMenuRequest) and a dot on the account row.

**Reach it.** As F159, then click "t".

**Change.** Everything under Change in [F155](#f155), then:

4. Show the request as a red detail on the Profile row ("1 follow request"), not as a separate first row. Clicking Profile opens the profile with the request.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat |
| "Talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk |
| "Catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp |
| "Appearance" | production | app/src/lab/labSuperMenu.ts:41 |
| "Book settings" | production | app/src/i18n/readerCopy.ts:38 menu.bookSettings |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "Profile" | production | app/src/i18n/readerCopy.ts:45 menu.profile |
| "1 follow request" | new | Production shows a separate first row "{name} wants to follow you" (LabMenuRequest.tsx:43-45); the design shows the count on the Profile row. |

**Data.**

- none
- Count of waiting follow requests (production has it for LabMenuRequest).

**Fixture.** `{"id": "F160", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}], "followRequests": 1}}`

<a id="f161"></a>
### F161 — f-book-mr

[picture](../frames/08-panels/F161-f-book-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Reading angle last"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, dimmed: "← Book settings ×" with Main version "original · 1851 ›", Compare version "modern english · ai ›", Available offline (✓, "Remove"), Reading angle / "In AI settings" ›.

**Code.**

- app/src/lab/LabV2Sheet.tsx:451-497 layer "editions" (rows Main version lab-v2-main-edition, Compare version, offline row, reading angle)
- app/src/lab/LabOfflineRow.tsx:70-72 "Available offline", "Remove" (lab-v2-offline-remove)
- app/src/lab/LabReadingAngleField.tsx
- app/src/i18n/readerCopy.ts:52-53 sheet.mainVersion, sheet.compareVersion, :75 sheet.inAiSettings, :43 menu.readingAngle

**Condition in code.** `superSheet === "editions"`.

**Reach it.** t -> Book settings.

**Change.**

1. Desktop: the sheet hangs from its header control (Aa or t) at the right edge as one paper shape joined to the header; head row with ← (back one level) where the sheet has a parent, the title in serif, ×.
2. Rows: "Main version" (value in spaced small caps "original · 1851 ›"), "Compare version" ("modern english · ai ›"), "Available offline" (check and underlined "Remove" when saved), hairline, "Reading angle" with the hint "In AI settings" and "›" (it opens AI settings -> This book).
3. Edition names everywhere: "original · 1851" and "modern english · ai" (lowercase, spaced small caps). Production's readerEditionLabel() gives "Original (1851)" and "Modern English": change the label function, not the registry.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Book settings" | production | app/src/i18n/readerCopy.ts:38 menu.bookSettings |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "Compare version" | production | app/src/i18n/readerCopy.ts:53 sheet.compareVersion |
| "modern english · ai" | new | Replaces production "Modern English" plus the tag "AI-generated" (readerCopy.ts:88). Design wins (../DESIGN-RULES.md 15.6). |
| "Available offline" | production | app/src/lab/LabOfflineRow.tsx:70 |
| "Remove" | new | Production removes a highlight with a bare bin icon (aria label "Remove highlight"); the design uses the word (../DESIGN-RULES.md 11.5). |
| "Reading angle" | production | app/src/lab/LabAiSettings.tsx:38 |
| "In AI settings" | production | app/src/i18n/readerCopy.ts:76 sheet.inAiSettings |

**Data.** None.

**Fixture.** `{"id": "F161", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}], "offlineBooks": ["moby-dick"]}}`

- The book is saved for offline reading (`offlineBooks`; production: the offline store behind LabOfflineRow.tsx).

<a id="f162"></a>
### F162 — f-book-sp

[picture](../frames/08-panels/F162-f-book-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Spread"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same Book settings sheet over the dimmed spread.

**Code.** As [F161](#f161).

**Condition in code.** `superSheet === "editions"`.

**Reach it.** t -> Book settings.

**Change.** Everything under Change in [F161](#f161).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Book settings" | production | app/src/i18n/readerCopy.ts:38 menu.bookSettings |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "Compare version" | production | app/src/i18n/readerCopy.ts:53 sheet.compareVersion |
| "modern english · ai" | new | As above. |
| "Available offline" | production | app/src/lab/LabOfflineRow.tsx:70 |
| "Remove" | new | As above. |
| "Reading angle" | production | app/src/lab/LabAiSettings.tsx:38 |
| "In AI settings" | production | app/src/i18n/readerCopy.ts:76 sheet.inAiSettings |

**Data.** None.

**Fixture.** `{"id": "F162", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}], "offlineBooks": ["moby-dick"]}}`

- The book is saved for offline reading (`offlineBooks`; production: the offline store behind LabOfflineRow.tsx).

<a id="f163"></a>
### F163 — f-mainversion-mr

[picture](../frames/08-panels/F163-f-mainversion-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Main version"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** "← Main version ×": "original · 1851" with "difficulty ●●●●○" and a check; "modern english · ai" with "difficulty ●●○○○".

**Code.**

- app/src/lab/LabV2Sheet.tsx:265-275 picker (mainEdition / compareEdition / audioEdition), :540-562 edition options, difficulty, "AI-generated", modern offer (lab-v2-modern-offer)
- app/src/lab/editionDifficulty.ts:126 (Easy / Medium / Hard)
- app/src/lab/LabApp.tsx:8108-8109 modernOffer { price: formatModernPrice(cents) }
- app/src/i18n/readerCopy.ts:87-88 sheet.difficulty, sheet.aiGenerated

**Condition in code.** `superSheet === "mainEdition"`.

**Reach it.** t -> Book settings -> Main version.

**Change.**

1. Desktop: the sheet hangs from its header control (Aa or t) at the right edge as one paper shape joined to the header; head row with ← (back one level) where the sheet has a parent, the title in serif, ×.
2. One row per edition: the name in spaced small caps, under it "difficulty" in tiny small caps followed by five dots (filled = level); a check on the current one.
3. Difficulty as dots replaces production's words: Easy = 2 filled, Medium = 3, Hard = 4 (designer default). An edition with no rating shows no difficulty line.
4. The modern edition is named "modern english · ai"; drop the separate "AI-generated" tag (the name says it).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "difficulty ●●●●○" | new | Replaces production's words Easy / Medium / Hard (editionDifficulty.ts:126; sheet.difficulty "Reading difficulty"). |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | Replaces production's words Easy / Medium / Hard (editionDifficulty.ts:126; sheet.difficulty "Reading difficulty"). |

**Data.**

- A difficulty rating for every edition. Production rates only some (editionDifficulty.ts: modern-en is always Easy; Moby-Dick's original has none). The frame shows the original at four dots: add a rating for each original (content data), or hide the line.

**Fixture.** `{"id": "F163", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-row\"][data-row=\"main-version\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"main-version\"]"}]}}`

<a id="f164"></a>
### F164 — f-mainversion-sp

[picture](../frames/08-panels/F164-f-mainversion-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Main version, spread"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same Main version sheet over the dimmed spread.

**Code.** As [F163](#f163).

**Condition in code.** `superSheet === "mainEdition"`.

**Reach it.** t -> Book settings -> Main version.

**Change.** Everything under Change in [F163](#f163).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "difficulty ●●●●○" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |

**Data.** As [F163](#f163).

**Fixture.** `{"id": "F164", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-row\"][data-row=\"main-version\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"main-version\"]"}]}}`

<a id="f165"></a>
### F165 — p-book

[picture](../frames/08-panels/F165-p-book.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone bottom card "← Book settings ×": Main version "original · 1851 ›", Available offline (✓, "Remove"), Reading angle / "In AI settings" ›. No Compare version row on the phone.

**Code.** As [F161](#f161).

**Condition in code.** `superSheet === "editions"`.

**Reach it.** t -> Book settings.

**Change.**

1. Phone: bottom card with grab handle, ← , title, ×. The page and top bar dim under it except for Appearance, Advanced settings and Font, which leave the page undimmed so the change shows live.
2. Rows: "Main version" (value in spaced small caps "original · 1851 ›"), "Compare version" ("modern english · ai ›"), "Available offline" (check and underlined "Remove" when saved), hairline, "Reading angle" with the hint "In AI settings" and "›" (it opens AI settings -> This book).
3. Edition names everywhere: "original · 1851" and "modern english · ai" (lowercase, spaced small caps). Production's readerEditionLabel() gives "Original (1851)" and "Modern English": change the label function, not the registry.
4. No "Compare version" row on the phone (Compare is a desktop layout).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "Book settings" | production | app/src/i18n/readerCopy.ts:38 menu.bookSettings |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "original · 1851" | new | As above. |
| "Available offline" | production | app/src/lab/LabOfflineRow.tsx:70 |
| "Remove" | new | As above. |
| "Reading angle" | production | app/src/lab/LabAiSettings.tsx:38 |
| "In AI settings" | production | app/src/i18n/readerCopy.ts:76 sheet.inAiSettings |

**Data.** None.

**Fixture.** `{"id": "F165", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}], "offlineBooks": ["moby-dick"]}}`

- The book is saved for offline reading (`offlineBooks`; production: the offline store behind LabOfflineRow.tsx).

<a id="f166"></a>
### F166 — p-mainversion

[picture](../frames/08-panels/F166-p-mainversion.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Main version, phone"

**Shows.** Phone bottom card "← Main version ×" with the two editions and their difficulty dots; the original is checked.

**Code.** As [F163](#f163).

**Condition in code.** `superSheet === "mainEdition"`.

**Reach it.** t -> Book settings -> Main version.

**Change.**

1. Phone: bottom card with grab handle, ← , title, ×. The page and top bar dim under it except for Appearance, Advanced settings and Font, which leave the page undimmed so the change shows live.
2. One row per edition: the name in spaced small caps, under it "difficulty" in tiny small caps followed by five dots (filled = level); a check on the current one.
3. Difficulty as dots replaces production's words: Easy = 2 filled, Medium = 3, Hard = 4 (designer default). An edition with no rating shows no difficulty line.
4. The modern edition is named "modern english · ai"; drop the separate "AI-generated" tag (the name says it).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "original · 1851" | new | As above. |
| "difficulty ●●●●○" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |

**Data.** As [F163](#f163).

**Fixture.** `{"id": "F166", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-row\"][data-row=\"main-version\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"main-version\"]"}]}}`

<a id="f167"></a>
### F167 — r8-mainv-buy-d

[picture](../frames/08-panels/F167-r8-mainv-buy-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Modern English, with its price"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Main version for a book whose modern edition is not yet bought: the "modern english · ai" row shows "$2.99" at the right in place of a check.

**Code.** As [F163](#f163).

**Condition in code.** `modernOffer` present (signed in, `modern.status.offer`, the book has no modern edition yet: LabApp.tsx:8108). Production adds a separate row "Tinct Modern English" with the price.

**Reach it.** Signed in, open a book without a modern edition, t -> Book settings -> Main version.

**Change.** Everything under Change in [F163](#f163), then:

5. Show the price on the "modern english · ai" row itself (right aligned, meta grey); clicking the row starts production's purchase (`modernOffer.onBuy`). Remove the separate "Tinct Modern English" row.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "difficulty ●●●●○" | new | As above. |
| "modern english · ai" | new | As above. |
| "difficulty ●●○○○" | new | As above. |

**Wording rulings.**

- "modern english · ai" wins over production's "Tinct Modern English".

**Data.** As [F163](#f163).

**Fixture.** `{"id": "F167", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-row\"][data-row=\"main-version\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"main-version\"]"}]}}`

- The book's Modern English is not written yet and is offered for $2.99 (canned catalogue answer).

<a id="f168"></a>
### F168 — f-audio-mr

[picture](../frames/08-panels/F168-f-audio-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Margin reader"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** "← Audio settings ×" over the dimmed margin reader: Audiobook version / "Follow main version" ›; VOICE rows Helios male (✓), Ara female, Orion male, Eve female; SPEED tray with 1× checked; "Every voice is AI narration."

**Code.**

- app/src/lab/LabV2Sheet.tsx:284-312 voiceRows (lab-v2-narration-voice select; Ara, Helios, Orion, Eve; lab-v2-audio-speed select), :513-521 layer "audio" (Audiobook version row lab-v2-audio-edition)
- app/src/lab/LabAudioSpeedPopover.tsx:4-6 AUDIO_SPEED_MIN 0.5, AUDIO_SPEED_MAX 3, AUDIO_SPEED_STEP 0.25
- app/src/lab/labCopy.ts:70 aiNarration "AI narration"
- app/src/i18n/readerCopy.ts:54 sheet.audiobookVersion, :83 sheet.followMain, :100-103 sheet.voice, female, male, speed
- app/src/lab/LabV2Sheet.guestVoices.test.tsx

**Condition in code.** `superSheet === "audio"`.

**Reach it.** t -> Audio settings.

**Change.**

1. Desktop: the sheet hangs from its header control (Aa or t) at the right edge as one paper shape joined to the header; head row with ← (back one level) where the sheet has a parent, the title in serif, ×.
2. Row "Audiobook version" with the value "Follow main version" under it and "›".
3. "VOICE": one row per voice (production shows a select): "Helios · male", "Ara · female", "Orion · male", "Eve · female", a check on the active one. Signed out: Orion and Eve show "account" at the right and open the account prompt (production rule, LabV2Sheet.tsx:80-82).
4. "SPEED": the speed tray, a dark-green list "0.5×, 0.75×, 1×, 1.25×, 1.5×, 2×, 2.5×, 3×" with a check on the current value. This list is the one speed control everywhere (also on the audio ribbon). The frame draws eight rows. Build production's eleven steps (0.5× to 3× in steps of 0.25) in the same row style, fastest at the top (../DESIGN-RULES.md 13.2).
5. Foot note: "Every voice is AI narration."

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "Audiobook version" | production | app/src/i18n/readerCopy.ts:54 sheet.audiobookVersion |
| "Follow main version" | production | app/src/i18n/readerCopy.ts:83 sheet.followMain |
| "VOICE" | production | app/src/i18n/readerCopy.ts:100 sheet.voice. production spells it "Voice" |
| "Helios" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "male" | production | app/src/i18n/readerCopy.ts:102 sheet.male. production spells it "Male" |
| "Ara" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "female" | production | app/src/i18n/readerCopy.ts:101 sheet.female. production spells it "Female" |
| "Eve" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "SPEED" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |
| "Every voice is AI narration." | new | One line under the voice list; "AI narration" is production's term (labCopy.ts:70). |

**Wording rulings.**

- "Every voice is AI narration." is new copy built on production's label "AI narration" (labCopy.ts:70).

**Data.** None.

**Fixture.** `{"id": "F168", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"prefs": {"narrationVoice": "m"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"audio-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"audio-settings\"]"}]}}`

- `prefs.narrationVoice` "m" is Helios, the voice the frame shows ticked.

<a id="f169"></a>
### F169 — f-audio-sp

[picture](../frames/08-panels/F169-f-audio-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Spread"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same Audio settings sheet over the dimmed spread.

**Code.** As [F168](#f168).

**Condition in code.** `superSheet === "audio"`.

**Reach it.** t -> Audio settings.

**Change.** Everything under Change in [F168](#f168).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "Audiobook version" | production | app/src/i18n/readerCopy.ts:54 sheet.audiobookVersion |
| "Follow main version" | production | app/src/i18n/readerCopy.ts:83 sheet.followMain |
| "VOICE" | production | app/src/i18n/readerCopy.ts:100 sheet.voice. production spells it "Voice" |
| "Helios" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "male" | production | app/src/i18n/readerCopy.ts:102 sheet.male. production spells it "Male" |
| "Ara" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "female" | production | app/src/i18n/readerCopy.ts:101 sheet.female. production spells it "Female" |
| "Eve" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "SPEED" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |
| "Every voice is AI narration." | new | As above. |

**Wording rulings.** As [F168](#f168).

**Data.** None.

**Fixture.** `{"id": "F169", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "prefs": {"narrationVoice": "m"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"audio-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"audio-settings\"]"}]}}`

- `prefs.narrationVoice` "m" is Helios, the voice the frame shows ticked.

<a id="f170"></a>
### F170 — p-audio

[picture](../frames/08-panels/F170-p-audio.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). See ../ERRATA.md.

**Shows.** Phone bottom card "← Audio settings ×" with the same rows, the speed tray and the foot note.

**Code.** As [F168](#f168).

**Condition in code.** `superSheet === "audio"`.

**Reach it.** t -> Audio settings.

**Change.**

1. Phone: bottom card with grab handle, ← , title, ×. The page and top bar dim under it except for Appearance, Advanced settings and Font, which leave the page undimmed so the change shows live.
2. Row "Audiobook version" with the value "Follow main version" under it and "›".
3. "VOICE": one row per voice (production shows a select): "Helios · male", "Ara · female", "Orion · male", "Eve · female", a check on the active one. Signed out: Orion and Eve show "account" at the right and open the account prompt (production rule, LabV2Sheet.tsx:80-82).
4. "SPEED": the speed tray, a dark-green list "0.5×, 0.75×, 1×, 1.25×, 1.5×, 2×, 2.5×, 3×" with a check on the current value. This list is the one speed control everywhere (also on the audio ribbon). The frame draws eight rows. Build production's eleven steps (0.5× to 3× in steps of 0.25) in the same row style, fastest at the top (../DESIGN-RULES.md 13.2).
5. Foot note: "Every voice is AI narration."

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "Audiobook version" | production | app/src/i18n/readerCopy.ts:54 sheet.audiobookVersion |
| "Follow main version" | production | app/src/i18n/readerCopy.ts:83 sheet.followMain |
| "VOICE" | production | app/src/i18n/readerCopy.ts:100 sheet.voice. production spells it "Voice" |
| "Helios" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "male" | production | app/src/i18n/readerCopy.ts:102 sheet.male. production spells it "Male" |
| "Ara" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "female" | production | app/src/i18n/readerCopy.ts:101 sheet.female. production spells it "Female" |
| "Eve" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "SPEED" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |
| "Every voice is AI narration." | new | As above. |

**Wording rulings.** As [F168](#f168).

**Data.** None.

**Fixture.** `{"id": "F170", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "prefs": {"narrationVoice": "m"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"audio-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"audio-settings\"]"}]}}`

- `prefs.narrationVoice` "m" is Helios, the voice the frame shows ticked.

<a id="f171"></a>
### F171 — f-aithisbook-mr

[picture](../frames/08-panels/F171-f-aithisbook-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "This book: reading angle"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** "← AI settings ×" over the dimmed margin reader, tab "This book" active: "Moby-Dick. Anything set here applies to this book only."; READING ANGLE with its two-line hint and an empty field showing the placeholder and a mic icon.

**Code.**

- app/src/lab/LabAiSettings.tsx:26-40 AI_SETTINGS_COPY, :93-135 General (Length grid, instructions, per action), :212 reading angle field
- app/src/lab/labAiPrefs.ts
- app/src/lab/aiSettingsDialog.css
- app/src/lab/LabAiSettings.test.tsx

**Condition in code.** AI settings open on the "This book" tab.

**Reach it.** t -> AI settings -> This book (or Book settings -> Reading angle).

**Change.**

1. Desktop: the sheet hangs from its header control (Aa or t) at the right edge as one paper shape joined to the header; head row with ← (back one level) where the sheet has a parent, the title in serif, ×. Width 540 px (`../tokens/measurements.md` § 2).
2. Tabs "General" and "This book" under the head (active tab in ink, underlined).
3. This book: the line "{Book title}. Anything set here applies to this book only.", then "READING ANGLE" with production's hint and a field with production's placeholder and a mic icon.
4. Book title as "Moby-Dick" (design spelling) in this line.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "General" | production | app/src/lab/LabAiSettings.tsx:24 AI_SETTINGS_COPY.general |
| "This book" | production | app/src/lab/LabAiSettings.tsx:25 AI_SETTINGS_COPY.book |
| "Anything set here applies to this book only." | production | app/src/lab/LabAiSettings.tsx:32 AI_SETTINGS_COPY.bookScope. Preceded by the book's title and a full stop. |
| "READING ANGLE" | production | app/src/i18n/readerCopy.ts:41 menu.readingAngle. production spells it "Reading angle" |

**Data.** None.

**Fixture.** `{"id": "F171", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"ai-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"ai-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-tab\"][data-tab=\"this-book\"]"}]}}`

<a id="f172"></a>
### F172 — f-aithisbook-sp

[picture](../frames/08-panels/F172-f-aithisbook-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "This book, spread"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same AI settings (This book) sheet over the dimmed spread.

**Code.** As [F171](#f171).

**Condition in code.** AI settings open on the "This book" tab.

**Reach it.** t -> AI settings -> This book (or Book settings -> Reading angle).

**Change.** Everything under Change in [F171](#f171).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "General" | production | app/src/lab/LabAiSettings.tsx:24 AI_SETTINGS_COPY.general |
| "This book" | production | app/src/lab/LabAiSettings.tsx:25 AI_SETTINGS_COPY.book |
| "Anything set here applies to this book only." | production | app/src/lab/LabAiSettings.tsx:32 AI_SETTINGS_COPY.bookScope. Preceded by the book's title and a full stop. |
| "READING ANGLE" | production | app/src/i18n/readerCopy.ts:41 menu.readingAngle. production spells it "Reading angle" |

**Data.** None.

**Fixture.** `{"id": "F172", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"ai-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"ai-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-tab\"][data-tab=\"this-book\"]"}]}}`

<a id="f173"></a>
### F173 — f-aigeneral-mr

[picture](../frames/08-panels/F173-f-aigeneral-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "General"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** "← AI settings ×", tab "General": the LENGTH grid (Explain, Ask, Primer, Summary by Brief / Standard / Detailed, all on Standard), "Reset to defaults", YOUR INSTRUCTIONS with "Upload .md", the hint, an empty text area, "▸ Per action (optional): Explain, Ask, Primer, Summary, Counterpoint".

**Code.**

- app/src/lab/LabAiSettings.tsx:26-40 AI_SETTINGS_COPY, :93-135 General (Length grid, instructions, per action), :212 reading angle field
- app/src/lab/labAiPrefs.ts
- app/src/lab/aiSettingsDialog.css
- app/src/lab/LabAiSettings.test.tsx

**Condition in code.** AI settings open on the "General" tab.

**Reach it.** t -> AI settings.

**Change.**

1. Desktop: the sheet hangs from its header control (Aa or t) at the right edge as one paper shape joined to the header; head row with ← (back one level) where the sheet has a parent, the title in serif, ×.
2. Tabs "General" / "This book".
3. "LENGTH": a grid with columns "Brief", "Standard", "Detailed" and rows "Explain", "Ask", "Primer", "Summary"; each cell a rounded box with a dot, the chosen one ink-ringed with a filled dot. "Reset to defaults" underlined at the right.
4. Row label is "Summary" (production's desktop label is "Summary and Recap", LabAiSettings.tsx:28: use the phone label everywhere).
5. "YOUR INSTRUCTIONS" with an "Upload .md" pill, the hint line, a text area, and the folded line "▸ Per action (optional): Explain, Ask, Primer, Summary, Counterpoint".
6. Remove "quizzes" from the hint and "Recap, Quiz me" from the per-action list (quiz me exists only for uploaded PDFs).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "General" | production | app/src/lab/LabAiSettings.tsx:24 AI_SETTINGS_COPY.general |
| "This book" | production | app/src/lab/LabAiSettings.tsx:25 AI_SETTINGS_COPY.book |
| "Length" | production | app/src/lab/LabAiSettings.tsx:26 AI_SETTINGS_COPY.length. Set in small caps. |
| "Brief" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Standard" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Detailed" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Primer" | production | app/src/i18n/readerCopy.ts:173 card.primer |
| "Summary" | production | app/src/i18n/readerCopy.ts:174 card.summary |
| "Reset to defaults" | production | app/src/lab/LabAiSettings.tsx:31 |
| "Upload .md" | production | app/src/lab/LabAiSettings.tsx:34 AI_SETTINGS_COPY.upload |
| "Loaded as context in every AI interaction: answers, explanations, summaries and Talk." | new | Production's hint (app/src/lab/LabAiSettings.tsx:35) without the word "quizzes": quiz exists only for uploaded PDFs (../DESIGN-RULES.md 8.5). |
| "Per action (optional): Explain, Ask, Primer, Summary, Counterpoint" | new | Production's label (app/src/lab/LabAiSettings.tsx:36) without "Recap" and "Quiz me". |
| "Per action" | production | app/src/lab/LabAiSettings.tsx:36. Production's label continues "(optional): Explain, Ask, Primer, Summary, Recap, Quiz me, Counterpoint"; the design keeps the first two words. |

**Wording rulings.**

- "Summary" wins over production "Summary and Recap".
- "Loaded as context in every AI interaction: answers, explanations, summaries and Talk." wins over production's "…summaries, quizzes and Talk."
- "Per action (optional): Explain, Ask, Primer, Summary, Counterpoint" wins over production's list with "Recap, Quiz me".

**Data.** None.

**Fixture.** `{"id": "F173", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"ai-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"ai-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-tab\"][data-tab=\"general\"]"}]}}`

<a id="f174"></a>
### F174 — f-aigeneral-sp

[picture](../frames/08-panels/F174-f-aigeneral-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "General, spread"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same AI settings (General) sheet over the dimmed spread.

**Code.** As [F173](#f173).

**Condition in code.** AI settings open on the "General" tab.

**Reach it.** t -> AI settings.

**Change.** Everything under Change in [F173](#f173).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "General" | production | app/src/lab/LabAiSettings.tsx:24 AI_SETTINGS_COPY.general |
| "This book" | production | app/src/lab/LabAiSettings.tsx:25 AI_SETTINGS_COPY.book |
| "Length" | production | app/src/lab/LabAiSettings.tsx:26 AI_SETTINGS_COPY.length. Set in small caps. |
| "Brief" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Standard" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Detailed" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Primer" | production | app/src/i18n/readerCopy.ts:173 card.primer |
| "Summary" | production | app/src/i18n/readerCopy.ts:174 card.summary |
| "Reset to defaults" | production | app/src/lab/LabAiSettings.tsx:31 |
| "Upload .md" | production | app/src/lab/LabAiSettings.tsx:34 AI_SETTINGS_COPY.upload |
| "Loaded as context in every AI interaction: answers, explanations, summaries and Talk." | new | As above. |
| "Per action (optional): Explain, Ask, Primer, Summary, Counterpoint" | new | As above. |
| "Per action" | production | app/src/lab/LabAiSettings.tsx:36. As above. |

**Wording rulings.** As [F173](#f173).

**Data.** None.

**Fixture.** `{"id": "F174", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"ai-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"ai-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-tab\"][data-tab=\"general\"]"}]}}`

<a id="f175"></a>
### F175 — p-ai-thisbook

[picture](../frames/08-panels/F175-p-ai-thisbook.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Phone, this book"

**Shows.** Phone bottom card "← AI settings ×", tab "This book": the scope line, READING ANGLE, hint and field with mic.

**Code.** As [F171](#f171).

**Condition in code.** AI settings open on the "This book" tab.

**Reach it.** t -> AI settings -> This book (or Book settings -> Reading angle).

**Change.**

1. Phone: bottom card with grab handle, ← , title, ×. The page and top bar dim under it except for Appearance, Advanced settings and Font, which leave the page undimmed so the change shows live.
2. Tabs "General" and "This book" under the head (active tab in ink, underlined).
3. This book: the line "{Book title}. Anything set here applies to this book only.", then "READING ANGLE" with production's hint and a field with production's placeholder and a mic icon.
4. Book title as "Moby-Dick" (design spelling) in this line.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "General" | production | app/src/lab/LabAiSettings.tsx:24 AI_SETTINGS_COPY.general |
| "This book" | production | app/src/lab/LabAiSettings.tsx:25 AI_SETTINGS_COPY.book |
| "Anything set here applies to this book only." | production | app/src/lab/LabAiSettings.tsx:32 AI_SETTINGS_COPY.bookScope. Preceded by the book's title and a full stop. |
| "READING ANGLE" | production | app/src/i18n/readerCopy.ts:41 menu.readingAngle. production spells it "Reading angle" |

**Data.** None.

**Fixture.** `{"id": "F175", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"ai-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"ai-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-tab\"][data-tab=\"this-book\"]"}]}}`

<a id="f176"></a>
### F176 — p-ai-general

[picture](../frames/08-panels/F176-p-ai-general.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Phone, general"

**Shows.** Phone: AI settings (General) as a tall bottom card: LENGTH grid, "Reset to defaults", YOUR INSTRUCTIONS with "Upload .md", hint, text area, the per-action line.

**Code.** As [F173](#f173).

**Condition in code.** AI settings open on the "General" tab.

**Reach it.** t -> AI settings.

**Change.**

1. Phone: bottom card with grab handle, ← , title, ×. The page and top bar dim under it except for Appearance, Advanced settings and Font, which leave the page undimmed so the change shows live.
2. Tabs "General" / "This book".
3. "LENGTH": a grid with columns "Brief", "Standard", "Detailed" and rows "Explain", "Ask", "Primer", "Summary"; each cell a rounded box with a dot, the chosen one ink-ringed with a filled dot. "Reset to defaults" underlined at the right.
4. Row label is "Summary" (production's desktop label is "Summary and Recap", LabAiSettings.tsx:28: use the phone label everywhere).
5. "YOUR INSTRUCTIONS" with an "Upload .md" pill, the hint line, a text area, and the folded line "▸ Per action (optional): Explain, Ask, Primer, Summary, Counterpoint".
6. Remove "quizzes" from the hint and "Recap, Quiz me" from the per-action list (quiz me exists only for uploaded PDFs).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "AI settings" | production | app/src/i18n/readerCopy.ts:40 menu.aiSettings |
| "General" | production | app/src/lab/LabAiSettings.tsx:24 AI_SETTINGS_COPY.general |
| "This book" | production | app/src/lab/LabAiSettings.tsx:25 AI_SETTINGS_COPY.book |
| "Length" | production | app/src/lab/LabAiSettings.tsx:26 AI_SETTINGS_COPY.length. Set in small caps. |
| "Brief" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Standard" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Detailed" | production | app/src/lab/LabAiSettings.tsx:27 AI_SETTINGS_COPY.lengths |
| "Explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain |
| "Ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask |
| "Primer" | production | app/src/i18n/readerCopy.ts:173 card.primer |
| "Summary" | production | app/src/i18n/readerCopy.ts:174 card.summary |
| "Reset to defaults" | production | app/src/lab/LabAiSettings.tsx:31 |
| "Upload .md" | production | app/src/lab/LabAiSettings.tsx:34 AI_SETTINGS_COPY.upload |
| "Loaded as context in every AI interaction: answers, explanations, summaries and Talk." | new | As above. |
| "Per action (optional): Explain, Ask, Primer, Summary, Counterpoint" | new | As above. |
| "Per action" | production | app/src/lab/LabAiSettings.tsx:36. As above. |

**Wording rulings.** As [F173](#f173).

**Data.** None.

**Fixture.** `{"id": "F176", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"ai-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"ai-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-tab\"][data-tab=\"general\"]"}]}}`

<a id="f177"></a>
### F177 — r8-adv-play-d

[picture](../frames/08-panels/F177-r8-adv-play-d.png) · desktop 1440x900 · two-page spread · theme Book · edition hamlet original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Advanced: verse lines or flowing text"

**Erratum.** The fixture's own book: Hamlet (F177), The Bible at Tobit 1 (F293, F294) (the fixture below). No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Hamlet ("Hamlet · Act 1, Scene 1" in the header) with Advanced settings open: TEXT (Font, Alignment), then a group "PLAYS" with "Verse lines" (checked) and "Flowing text", then the three sliders and "restore defaults". The page text in the frame is the Moby-Dick sample.

**Code.** As [F148](#f148).

**Condition in code.** `superSheet === "advanced"` for a play: production shows one row "Shakespeare layout" with a select (LabV2Sheet.tsx:315-318, prefs.shakespeareLayout "verse" | "flowing").

**Reach it.** Open Hamlet, Aa -> Advanced settings.

**Change.** Points 1–3 under Change in [F148](#f148), then:

4. Plays: replace the "Shakespeare layout" select by a group "PLAYS" with two rows, "Verse lines" and "Flowing text" (production option labels), a check on the active one.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Advanced settings" | production | app/src/i18n/readerCopy.ts:55 sheet.advanced |
| "TEXT" | production | app/src/i18n/readerCopy.ts:89 sheet.text. production spells it "Text" |
| "Font" | production | app/src/i18n/readerCopy.ts:56 sheet.font |
| "EB Garamond" | production | app/src/lab/labPrefs.ts:71-77 LAB_FONT_LABELS |
| "Alignment" | production | app/src/i18n/readerCopy.ts:90 sheet.alignment |
| "Justified" | production | app/src/i18n/readerCopy.ts:91 sheet.justified |
| "PLAYS" | new |  |
| "Verse lines" | production | app/src/i18n/readerCopy.ts:106 sheet.verseLines |
| "Flowing text" | production | app/src/i18n/readerCopy.ts:107 sheet.flowingText |
| "LINE SPACING" | production | app/src/i18n/readerCopy.ts:93 sheet.lineSpacing. production spells it "Line spacing" |
| "PARAGRAPH SPACING" | production | app/src/i18n/readerCopy.ts:94 sheet.paragraphSpacing. production spells it "Paragraph spacing" |
| "MARGINS" | production | app/src/i18n/readerCopy.ts:95 sheet.margins. production spells it "Margins" |
| "restore defaults" | production | app/src/i18n/readerCopy.ts:97 sheet.restore. production spells it "Restore defaults" |

**Wording rulings.**

- "PLAYS" (group head) is new copy; it wins over production's row label "Shakespeare layout".

**Data.** None.

**Fixture.** `{"id": "F177", "book": "hamlet", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "prefs": {"shakespeareLayout": "verse"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-aa\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}, {"do": "click", "target": "[data-testid=\"nr-aa-row\"][data-row=\"advanced\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"advanced\"]"}]}}`

<a id="asking"></a>
## Chat, Talk & catch me up (`asking`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F178](#f178) | r8-chat-margin-d | margin reader | changed | S4 |
| [F179](#f179) | d-chat-margin-thread | margin reader | changed | S4 |
| [F180](#f180) | d-talk-margin | margin reader | restyle | S4 |
| [F181](#f181) | mr-cu-1 | margin reader | changed | S4 |
| [F182](#f182) | mr-cu-4 | margin reader | changed | S4 |
| [F183](#f183) | d-chat-spread | two-page spread | changed | S4 |
| [F184](#f184) | d-chat-spread-thread | two-page spread | changed | S4 |
| [F185](#f185) | d-talk-spread | two-page spread | restyle | S4 |
| [F186](#f186) | d-cu-spread-1 | two-page spread | changed | S4 |
| [F187](#f187) | d-cu-spread-4 | two-page spread | changed | S4 |
| [F188](#f188) | p-chat | phone | changed | S4 |
| [F189](#f189) | p-chat-thread | phone | changed | S4 |
| [F190](#f190) | p-talk | phone | changed | S4 |
| [F191](#f191) | p-cu-1 | phone | changed | S4 |
| [F192](#f192) | p-cu-4 | phone | changed | S4 |
| [F193](#f193) | r8-chat-pend-d | two-page spread | restyle | S4 |
| [F194](#f194) | r8-chat-stream-d | two-page spread | restyle | S4 |
| [F195](#f195) | r8-chat-look-d | two-page spread | restyle | S4 |
| [F196](#f196) | r8-chat-pend-p | phone | restyle | S4 |
| [F197](#f197) | r8-chat-old-d | two-page spread | changed | S4 |
| [F198](#f198) | r8-talk-conn-d | two-page spread | changed | S4 |
| [F199](#f199) | r8-talk-think-d | two-page spread | restyle | S4 |
| [F200](#f200) | r8-talk-speak-d | two-page spread | restyle | S4 |
| [F201](#f201) | r8-talk-muted-d | two-page spread | restyle | S4 |
| [F202](#f202) | r8-talk-min-d | two-page spread | changed | S4 |
| [F203](#f203) | r8-talk-move-d | two-page spread | new | S4 |
| [F204](#f204) | r8-talk-conn-p | phone | changed | S4 |
| [F205](#f205) | r8-talk-think-p | phone | changed | S4 |
| [F206](#f206) | r8-talk-speak-p | phone | changed | S4 |
| [F207](#f207) | r8-talk-muted-p | phone | changed | S4 |
| [F208](#f208) | r8-talk-min-p | phone | changed | S4 |
| [F209](#f209) | r8-dict-listen-d | two-page spread | changed | S4 |
| [F210](#f210) | r8-dict-write-d | two-page spread | changed | S4 |
| [F211](#f211) | r8-dict-none-d | two-page spread | restyle | S4 |
| [F212](#f212) | r8-dict-listen-p | phone | changed | S4 |

<a id="f178"></a>
### F178 — r8-chat-margin-d

[picture](../frames/09-asking/F178-r8-chat-margin-d.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Chat in the margin"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, chapter 1: the chat panel hangs at the right under the header and covers the notes column: "⁂ chat – ×", "4 earlier messages", divider "chapter 3 — the spouter-inn" with a question and answer, divider "chapter 9 — the sermon" with a question and answer, the "Ask a follow-up" field at the foot.

**Code.**

- app/src/lab/LabAskPane.tsx:602 lab-ask-pane, :606 resizer, :614 close, :630-683 thread (lab-ask-thread, lab-ask-older "{n} earlier messages", lab-ask-location dividers, lab-ask-turn-user, lab-ask-history-passage, lab-ask-turn-assistant, lab-ask-pending, lab-ask-lookup), :484-582 composer (lab-ask-input, lab-ask-mic, lab-ask-voice, lab-ask-send)
- app/src/lab/LabApp.tsx:7174-7175 composerPlaceholder "Ask about {chapter}…", desktopCompanion "chat" | "talk"
- app/src/lab/useLabAsk.ts, labAsk.ts, readingChatTurns.ts
- app/src/lab/labCopy.ts:41-45
- app/src/lab/LabAskPane.test.tsx, LabAskPane.thread.test.tsx, LabAskPane.desktopBehavior.test.tsx, LabApp.noChatPill.test.tsx, LabApp.chatReturnPlace.test.tsx

**Condition in code.** As the kind, with an earlier conversation loaded and older turns folded (`hidden` > 0 -> lab-ask-older).

**Reach it.** t -> Chat.

**Change.**

1. Chat opens from "⁂ Chat" in the t menu in every layout. No chat pill and no chat button on the page.
2. Desktop: a paper panel hanging from the right end of the header (one shape with it), 440 px wide when it opens, head "⁂ chat" in small caps with – (minimise) and ×. It does not dim the page. Production's companion window is draggable and resizable; keep resize (lab-ask-resizer), drop the free-floating position.
3. Thread: chapter dividers in centred spaced small caps ("chapter 1 — loomings"), the reader's questions in italic on a tinted bubble aligned right, answers in serif on the panel surface, a quoted passage in italic.
4. Composer at the foot: field with mic (dictate), talk (start Talk) and send icons. Empty conversation placeholder "Ask about Chapter 1 — Loomings…" (production wording, now used on desktop too); with a thread, "Ask a follow-up".
5. Margin reader: the panel sits over the notes column; margin cards under it are hidden while chat is open.
6. "4 earlier messages" centred in sans grey (production "{n} earlier messages"); click reveals them.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "{n} earlier messages" | production | app/src/lab/LabAskPane.tsx:633 |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F178", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"chat": "moby-earlier-9-turns", "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

- Nine turns in the canned chat so that "4 earlier messages" shows above the visible ones.

<a id="f179"></a>
### F179 — d-chat-margin-thread

[picture](../frames/09-asking/F179-d-chat-margin-thread.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "A conversation"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader: the chat panel with a conversation about chapter 1: divider "chapter 1 — loomings", question "Why does he call going to sea his “substitute for pistol and ball”?", an answer, a quoted line in italic, a second question "Who are the Manhattoes?" and its answer; "Ask a follow-up".

**Code.** As [F178](#f178).

**Condition in code.** `chrome === "asking"` with `desktopCompanion="chat"` on desktop; `phoneAskOpen` on the phone.

**Reach it.** t -> Chat.

**Change.** Points 1–4 under Change in [F178](#f178).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F179", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"chat": "moby-ch1-4-turns", "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f180"></a>
### F180 — d-talk-margin

[picture](../frames/09-asking/F180-d-talk-margin.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Talk"

**Erratum.** Chapter head 84px below the sheet top; scroll area ends at y 886; fades 26px top, 30px bottom (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader: the Talk panel at the right under the header: "⁂ talk –", the dotted orb at mid strength, "Listening", discs "Mute", "1× Speed", "End".

**Code.**

- app/src/lab/LabVoiceDesktop.tsx:87-170 LabVoiceDesktopPanel (lab-voice-panel, -context, -minimize, -status, -notice), :172-243 LabVoicePill (minimised)
- app/src/lab/LabVoiceCall.tsx:114-140 phone call (lab-call, lab-call-status, lab-call-notice)
- app/src/lab/labVoiceCall.ts:19-51 LabCallStatus and LAB_CALL_COPY
- app/src/lab/VoiceOrb.tsx
- app/src/lab/LabTalkSpeedControl.tsx, labTalkSpeed.ts
- app/src/lab/LabApp.tsx:8590 <LabVoiceDesktopPanel>, :8968 <LabVoiceCall>
- app/src/lab/LabVoiceDesktop.test.tsx, LabVoiceCall.test.tsx, LabApp.voiceCall.test.tsx, LabApp.guestTalk.test.tsx
- docs/voice-grok-2026-09-18.md

**Condition in code.** Call status "listening".

**Reach it.** t -> Talk (signed in, or a guest inside the trial).

**Change.**

1. Talk opens from "Talk" in the t menu or the talk icon in any ask field.
2. Desktop: paper panel hanging from the right end of the header, 360 px wide, head "⁂ talk" with – (minimise). No × in the head: the call ends with the red "End" disc.
3. Body: the dotted orb (production VoiceOrb), the status word in italic serif, then three discs with a word under each: "Mute" (mic), "Speed" (shows "1×"), "End" (red, ×).
4. Status words are production's LAB_CALL_COPY: "Connecting to AI…", "Listening", "Thinking", "Speaking", "Microphone off".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Listening" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F180", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"talk": {"status": "listening"}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f181"></a>
### F181 — mr-cu-1

[picture](../frames/09-asking/F181-mr-cu-1.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Chapter 1: you are here"

**Shows.** Margin reader, top of chapter 1: a catch-me-up card in the notes column: "⁂ catch me up ×", one entry "you are here · Chapter 1 — Loomings, at the start", "Ask a follow-up".

**Code.**

- app/src/lab/LabCatchUpSheet.tsx:204-266 (lab-catch-up, -body, -entry, -fold, -here, -chat, -talk, -close)
- app/src/lab/LabApp.tsx:999 desktopCatchup, :6995 onCatchUp, :7443 desktopCatchupShown
- app/src/recapSummary.ts, app/src/lab/useRecapPreparation.ts
- app/src/i18n/readerCopy.ts:35 menu.catchUp, :176 card.catchUp, :189 card.youAreHere
- app/src/lab/LabCatchUpSheet.test.tsx

**Condition in code.** `desktopCatchup` (margin reader: a margin card `mc_unit_catchup_…`), `superSheet === "catchup"` otherwise.

**Reach it.** t -> Catch me up.

**Change.**

1. Catch me up opens from "⁂ Catch me up" in the t menu.
2. Content: a timeline. One entry per finished chapter: a grey dot on a hairline rail, "chapter 1 · loomings" in small caps, a one- or two-sentence summary. Last entry: an open ring, "you are here" in small caps, and the place in italic ("Chapter 4 — The Counterpane, 34% in"; at the very start: "Chapter 1 — Loomings, at the start").
3. Foot: the ask field "Ask a follow-up" with mic, talk, send (replaces production's separate Chat and Talk tool buttons).
4. In chapter 1 with nothing read, the card shows only the "you are here" entry.
5. Margin reader: catch me up is a margin card level with the reader's place (production behaviour).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp. production spells it "Catch me up" |
| "you are here" | production | app/src/i18n/readerCopy.ts:189 card.youAreHere. production spells it "You are here" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.**

- "34% in": the reader's percentage in the current chapter (`chapterProgress.percent` / `continuousPercent`).

**Fixture.** `{"id": "F181", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"ai": {"kind": "catch-up", "mode": "done"}}}`

<a id="f182"></a>
### F182 — mr-cu-4

[picture](../frames/09-asking/F182-mr-cu-4.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Chapter 4: the story so far"

**Shows.** Margin reader in chapter 4: the catch-me-up card with entries for chapters 1, 2 and 3 (two to five lines each), then "you are here · Chapter 4 — The Counterpane, 34% in" and the ask field.

**Code.** As [F181](#f181).

**Condition in code.** `desktopCatchup` (margin reader: a margin card `mc_unit_catchup_…`), `superSheet === "catchup"` otherwise.

**Reach it.** t -> Catch me up.

**Change.** Points 1–4 under Change in [F181](#f181).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp. production spells it "Catch me up" |
| "you are here" | production | app/src/i18n/readerCopy.ts:189 card.youAreHere. production spells it "You are here" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** As [F181](#f181).

**Fixture.** `{"id": "F182", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"ai": {"kind": "catch-up", "mode": "done"}}}`

<a id="f183"></a>
### F183 — d-chat-spread

[picture](../frames/09-asking/F183-d-chat-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Chat"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread: the chat panel just opened, empty: "⁂ chat – ×" and the field "Ask about Chapter 1 — Loomings…" with mic, talk, send. The panel is only as tall as its content.

**Code.** As [F178](#f178).

**Condition in code.** As the kind, with no turns.

**Reach it.** t -> Chat.

**Change.** Points 1–4 under Change in [F178](#f178), then:

5. An empty chat is just the head and the field; it grows down as the thread grows, to the foot of the window at most.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask about Chapter 1 — Loomings…" | production | app/src/lab/LabApp.tsx:7174 composerPlaceholder "Ask about {chapter}…" |

**Data.** None.

**Fixture.** `{"id": "F183", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f184"></a>
### F184 — d-chat-spread-thread

[picture](../frames/09-asking/F184-d-chat-spread-thread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "A conversation"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread with the chat panel at full height over the right page's outer part: the chapter-1 conversation (two questions, two answers, a quote) and "Ask a follow-up".

**Code.** As [F178](#f178).

**Condition in code.** `chrome === "asking"` with `desktopCompanion="chat"` on desktop; `phoneAskOpen` on the phone.

**Reach it.** t -> Chat.

**Change.** Points 1–4 under Change in [F178](#f178), then:

5. Two-page: the panel overlaps the right page; the spread does not move or shrink.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F184", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "chat": "moby-ch1-4-turns", "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f185"></a>
### F185 — d-talk-spread

[picture](../frames/09-asking/F185-d-talk-spread.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Talk"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread with the Talk panel at the right under the header: orb, "Listening", Mute / 1× Speed / End.

**Code.** As [F180](#f180).

**Condition in code.** Call status "listening".

**Reach it.** t -> Talk (signed in, or a guest inside the trial).

**Change.** Everything under Change in [F180](#f180).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Listening" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F185", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "talk": {"status": "listening"}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f186"></a>
### F186 — d-cu-spread-1

[picture](../frames/09-asking/F186-d-cu-spread-1.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Catch me up"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread: catch me up as a panel hanging from the header at the right: "⁂ catch me up – ×", "you are here · Chapter 1 — Loomings, at the start", "Ask a follow-up".

**Code.** As [F181](#f181).

**Condition in code.** `desktopCatchup` (margin reader: a margin card `mc_unit_catchup_…`), `superSheet === "catchup"` otherwise.

**Reach it.** t -> Catch me up.

**Change.** Points 1–4 under Change in [F181](#f181), then:

5. Two-page: a header panel like chat (with – and ×), not a centred sheet.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp. production spells it "Catch me up" |
| "you are here" | production | app/src/i18n/readerCopy.ts:189 card.youAreHere. production spells it "You are here" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** As [F181](#f181).

**Fixture.** `{"id": "F186", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "ai": {"kind": "catch-up", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"catch-me-up\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"catch-up\"]"}]}}`

<a id="f187"></a>
### F187 — d-cu-spread-4

[picture](../frames/09-asking/F187-d-cu-spread-4.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Catch me up, chapter 4"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread at chapter 4 (pages 42-43): the catch-me-up panel with chapters 1 and 2 cut to one line with "…", chapter 3 in full, "you are here · Chapter 4 — The Counterpane, 34% in", ask field.

**Code.** As [F181](#f181).

**Condition in code.** `desktopCatchup` (margin reader: a margin card `mc_unit_catchup_…`), `superSheet === "catchup"` otherwise.

**Reach it.** t -> Catch me up.

**Change.** Points 1–4 under Change in [F181](#f181), then:

5. Earlier chapters fold to one line ending "…"; the latest finished chapter is shown in full. Click a folded entry to unfold it (production lab-catch-up-fold).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp. production spells it "Catch me up" |
| "you are here" | production | app/src/i18n/readerCopy.ts:189 card.youAreHere. production spells it "You are here" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** As [F181](#f181).

**Fixture.** `{"id": "F187", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "ai": {"kind": "catch-up", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"catch-me-up\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"catch-up\"]"}]}}`

<a id="f188"></a>
### F188 — p-chat

[picture](../frames/09-asking/F188-p-chat.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Chat"

**Shows.** Phone, chapter 1 top, dimmed: a short bottom card "⁂ chat ×" with the field "Ask about Chapter 1 — Loomings…" and mic, talk, send.

**Code.** As [F178](#f178).

**Condition in code.** `phoneAskOpen`, no turns.

**Reach it.** t -> Chat.

**Change.**

1. Chat opens from "⁂ Chat" in the t menu in every layout. No chat pill and no chat button on the page.
2. Phone: bottom card with grab handle; the page and top bar dim under it.
3. Thread: chapter dividers in centred spaced small caps ("chapter 1 — loomings"), the reader's questions in italic on a tinted bubble aligned right, answers in serif on the panel surface, a quoted passage in italic.
4. Composer at the foot: field with mic (dictate), talk (start Talk) and send icons. Empty conversation placeholder "Ask about Chapter 1 — Loomings…" (production wording, now used on desktop too); with a thread, "Ask a follow-up".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask about Chapter 1 — Loomings…" | production | app/src/lab/LabApp.tsx:7174 composerPlaceholder "Ask about {chapter}…" |

**Data.** None.

**Fixture.** `{"id": "F188", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"chat\"]"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f189"></a>
### F189 — p-chat-thread

[picture](../frames/09-asking/F189-p-chat-thread.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "A conversation"

**Shows.** Phone: the chat card at about two thirds height with the chapter-1 conversation; the last answer fades out above the "Ask a follow-up" field.

**Code.** As [F178](#f178).

**Condition in code.** `phoneAskOpen` with turns.

**Reach it.** t -> Chat.

**Change.** Everything under Change in [F188](#f188).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F189", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "chat": "moby-ch1-4-turns", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"chat\"]"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f190"></a>
### F190 — p-talk

[picture](../frames/09-asking/F190-p-talk.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Talk"

**Shows.** Phone: Talk as a bottom card (about 60% height): "⁂ talk ×", large orb, "Listening", Mute / 1× Speed / End.

**Code.** As [F180](#f180).

**Condition in code.** `callOpen`, status "listening". Production's phone call is full screen.

**Reach it.** t -> Talk (signed in, or a guest inside the trial).

**Change.**

1. Talk opens from "Talk" in the t menu or the talk icon in any ask field.
2. Phone: bottom card with grab handle; the page and top bar dim under it. Talk on the phone is a bottom card with ×, not a full-screen call.
3. Body: the dotted orb (production VoiceOrb), the status word in italic serif, then three discs with a word under each: "Mute" (mic), "Speed" (shows "1×"), "End" (red, ×).
4. Status words are production's LAB_CALL_COPY: "Connecting to AI…", "Listening", "Thinking", "Speaking", "Microphone off".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Listening" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F190", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "talk": {"status": "listening"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f191"></a>
### F191 — p-cu-1

[picture](../frames/09-asking/F191-p-cu-1.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Catch me up"

**Shows.** Phone: catch me up as a short bottom card: "⁂ catch me up ×", "you are here · Chapter 1 — Loomings, at the start", "Ask a follow-up".

**Code.** As [F181](#f181).

**Condition in code.** `desktopCatchup` (margin reader: a margin card `mc_unit_catchup_…`), `superSheet === "catchup"` otherwise.

**Reach it.** t -> Catch me up.

**Change.**

1. Catch me up opens from "⁂ Catch me up" in the t menu.
2. Phone: bottom card with grab handle; the page and top bar dim under it.
3. Content: a timeline. One entry per finished chapter: a grey dot on a hairline rail, "chapter 1 · loomings" in small caps, a one- or two-sentence summary. Last entry: an open ring, "you are here" in small caps, and the place in italic ("Chapter 4 — The Counterpane, 34% in"; at the very start: "Chapter 1 — Loomings, at the start").
4. Foot: the ask field "Ask a follow-up" with mic, talk, send (replaces production's separate Chat and Talk tool buttons).
5. In chapter 1 with nothing read, the card shows only the "you are here" entry.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp. production spells it "Catch me up" |
| "you are here" | production | app/src/i18n/readerCopy.ts:189 card.youAreHere. production spells it "You are here" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.**

- As the kind.

**Fixture.** `{"id": "F191", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "ai": {"kind": "catch-up", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"catch-me-up\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"catch-up\"]"}]}}`

<a id="f192"></a>
### F192 — p-cu-4

[picture](../frames/09-asking/F192-p-cu-4.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Catch me up, chapter 4"

**Shows.** Phone in chapter 4: the catch-me-up card with chapters 1 and 2 on one line each ("…"), chapter 3 in full, "you are here · Chapter 4 — The Counterpane, 34% in", ask field.

**Code.** As [F181](#f181).

**Condition in code.** `desktopCatchup` (margin reader: a margin card `mc_unit_catchup_…`), `superSheet === "catchup"` otherwise.

**Reach it.** t -> Catch me up.

**Change.** Everything under Change in [F191](#f191).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 17 · 19% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "catch me up" | production | app/src/i18n/readerCopy.ts:35 menu.catchUp. production spells it "Catch me up" |
| "you are here" | production | app/src/i18n/readerCopy.ts:189 card.youAreHere. production spells it "You are here" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.**

- As the kind.

**Fixture.** `{"id": "F192", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 3}, "ai": {"kind": "catch-up", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"catch-me-up\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"catch-up\"]"}]}}`

<a id="f193"></a>
### F193 — r8-chat-pend-d

[picture](../frames/09-asking/F193-r8-chat-pend-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Waiting"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Chat panel on the spread: the reader's third question "Is Ishmael serious about the pistol and ball?" is sent; under it a teal ⁂ with three dots shows the answer is on its way.

**Code.** As [F178](#f178), plus:

- app/src/lab/LabAskPane.tsx:668 is-streaming, :678-680 lab-ask-pending and lab-ask-lookup
- app/src/lab/labCompanion.ts:53-55 (lookup lines), :300-309
- app/src/lab/LabWait.tsx

**Condition in code.** `typedLoading` true, no text yet: `lab-ask-pending`.

**Reach it.** Send a question.

**Change.**

1. Desktop: a paper panel hanging from the right end of the header (one shape with it), 440 px wide when it opens, head "⁂ chat" in small caps with – (minimise) and ×. It does not dim the page. Production's companion window is draggable and resizable; keep resize (lab-ask-resizer), drop the free-floating position.
2. Thread: chapter dividers in centred spaced small caps ("chapter 1 — loomings"), the reader's questions in italic on a tinted bubble aligned right, answers in serif on the panel surface, a quoted passage in italic.
3. Waiting: a teal ⁂ followed by three pulsing dots at the answer position.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F193", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "chat": "moby-ch1-5-turns", "ai": {"kind": "ask", "mode": "waiting"}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f194"></a>
### F194 — r8-chat-stream-d

[picture](../frames/09-asking/F194-r8-chat-stream-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Arriving"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same chat with the answer arriving: text starting "Half. The joke is real gloom made bearable…" with a caret on the line below.

**Code.** As [F178](#f178), plus:

- app/src/lab/LabAskPane.tsx:668 is-streaming, :678-680 lab-ask-pending and lab-ask-lookup
- app/src/lab/labCompanion.ts:53-55 (lookup lines), :300-309
- app/src/lab/LabWait.tsx

**Condition in code.** Assistant turn `is-streaming` (LabAskPane.tsx:668).

**Reach it.** Send a question and watch the answer stream.

**Change.** Points 1–2 under Change in [F193](#f193), then:

3. Streaming: text appears as it arrives; a thin caret marks the end; the thread scrolls to keep the last line visible.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F194", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "chat": "moby-ch1-6-turns", "ai": {"kind": "ask", "mode": "streaming", "chars": 180}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f195"></a>
### F195 — r8-chat-look-d

[picture](../frames/09-asking/F195-r8-chat-look-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Looking it up"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The same chat while a web lookup runs: under the question, two italic grey lines: "I’ll look that up." and "Still looking, back in a moment."

**Code.** As [F178](#f178), plus:

- app/src/lab/LabAskPane.tsx:668 is-streaming, :678-680 lab-ask-pending and lab-ask-lookup
- app/src/lab/labCompanion.ts:53-55 (lookup lines), :300-309
- app/src/lab/LabWait.tsx

**Condition in code.** `typedStatus` set (lab-ask-lookup): the companion is using web search.

**Reach it.** Ask a question that needs a web lookup (for example about a recent event).

**Change.** Points 1–2 under Change in [F193](#f193), then:

3. Lookup lines in italic meta grey, one per line (production strings).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "I’ll look that up." | production | app/src/lab/labCompanion.ts:53. production spells it "I'll look that up." |
| "Still looking, back in a moment." | production | app/src/lab/labCompanion.ts:55 |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F195", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "chat": "moby-ch1-5-turns", "ai": {"kind": "ask", "mode": "waiting"}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

- While waiting, the stream sends the two status lines ["I’ll look that up.", "Still looking, back in a moment."] before any answer text.

<a id="f196"></a>
### F196 — r8-chat-pend-p

[picture](../frames/09-asking/F196-r8-chat-pend-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone chat card with the chapter-1 conversation; the newest question is out of view below the fade and the "Ask a follow-up" field shows. (The waiting mark sits below the visible part of the thread.)

**Code.** As [F178](#f178), plus:

- app/src/lab/LabAskPane.tsx:668 is-streaming, :678-680 lab-ask-pending and lab-ask-lookup
- app/src/lab/labCompanion.ts:53-55 (lookup lines), :300-309
- app/src/lab/LabWait.tsx

**Condition in code.** `phoneAskOpen`, `typedLoading`.

**Reach it.** Phone: send a question in chat.

**Change.**

1. Phone: bottom card with grab handle; the page and top bar dim under it.
2. Waiting and streaming as on desktop (F193, F194); the thread scrolls so the pending mark is the last visible row above the field.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F196", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "chat": "moby-ch1-5-turns", "ai": {"kind": "ask", "mode": "waiting"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"chat\"]"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f197"></a>
### F197 — r8-chat-old-d

[picture](../frames/09-asking/F197-r8-chat-old-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "An earlier conversation"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread at chapter 9 ("Chapter 9 — The Sermon" in the header): the chat panel shows an earlier conversation: "4 earlier messages", a chapter-3 exchange, then a chapter-9 exchange; "Ask a follow-up".

**Code.** As [F178](#f178).

**Condition in code.** Chat opened with history from earlier chapters: `hidden` turns folded under lab-ask-older, dividers per place (lab-ask-location).

**Reach it.** Chat in chapter 3, read on to chapter 9, open chat.

**Change.** Points 1–4 under Change in [F178](#f178), then:

5. One running conversation per book: earlier chapters stay above under their dividers; older turns fold into "{n} earlier messages".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "{n} earlier messages" | production | app/src/lab/LabAskPane.tsx:633 |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Data.** None.

**Fixture.** `{"id": "F197", "book": "moby-dick", "chapter": 9, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "chat": "moby-earlier-9-turns", "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

- Nine turns in the canned chat so that "4 earlier messages" shows above the visible ones.

<a id="f198"></a>
### F198 — r8-talk-conn-d

[picture](../frames/09-asking/F198-r8-talk-conn-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Connecting, AI voice stated"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk panel on the spread while connecting: orb faint, "Connecting to AI…" and under it in small italic "you are talking with an AI voice"; Mute / 1× Speed / End.

**Code.** As [F180](#f180).

**Condition in code.** Call status "connecting".

**Reach it.** Start Talk; the state lasts until the session is live.

**Change.** Everything under Change in [F180](#f180), then:

5. Under the connecting line, add the disclosure "you are talking with an AI voice" in small italic grey. It stays for the first 4 s of the call (designer default), then leaves.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Connecting to AI…" | production | app/src/lab/labVoiceCall.ts:34-35 LAB_CALL_COPY |
| "you are talking with an AI voice" | new |  |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Wording rulings.**

- "you are talking with an AI voice" is new copy; production's disclosure is the status "Connecting to AI…" alone (labVoiceCall.ts:34-35). Both show.

**Data.** None.

**Fixture.** `{"id": "F198", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "talk": {"status": "connecting"}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f199"></a>
### F199 — r8-talk-think-d

[picture](../frames/09-asking/F199-r8-talk-think-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Thinking"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk panel: orb at mid strength with a darker band, "Thinking".

**Code.** As [F180](#f180).

**Condition in code.** Call status "thinking".

**Reach it.** In Talk, finish a sentence and wait.

**Change.** Everything under Change in [F180](#f180), then:

5. Orb motion per state is production's LabCallMotion (breathe / rotate / pulse / still); restyle the dots to ink on paper.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Thinking" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F199", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "talk": {"status": "thinking"}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f200"></a>
### F200 — r8-talk-speak-d

[picture](../frames/09-asking/F200-r8-talk-speak-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Speaking"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk panel: orb at full ink, "Speaking".

**Code.** As [F180](#f180).

**Condition in code.** Call status "speaking".

**Reach it.** In Talk, while the voice answers.

**Change.** Everything under Change in [F180](#f180).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Speaking" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F200", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "talk": {"status": "speaking"}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f201"></a>
### F201 — r8-talk-muted-d

[picture](../frames/09-asking/F201-r8-talk-muted-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Microphone off"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk panel muted: orb very faint, "Microphone off", the first disc filled ink with the word "Unmute".

**Code.** As [F180](#f180).

**Condition in code.** Call status "muted".

**Reach it.** In Talk, press Mute.

**Change.** Everything under Change in [F180](#f180), then:

5. Muted: the mic disc inverts (ink fill, paper icon) and its word becomes "Unmute" (production copy).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Microphone off" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Unmute" | production | app/src/lab/labVoiceCall.ts:47 LAB_CALL_COPY.unmute |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F201", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "talk": {"status": "listening", "muted": true}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

- The microphone is muted (production "Unmute" shows): `talk.muted`.

<a id="f202"></a>
### F202 — r8-talk-min-d

[picture](../frames/09-asking/F202-r8-talk-min-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Minimised"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk minimised: a one-line tab hanging from the header at the right: "⁂ talk · listening ▾ ×". The spread is fully visible.

**Code.** As [F180](#f180).

**Condition in code.** Talk minimised: production shows a floating draggable pill (LabVoicePill, lab-voice-pill) with an orb, the status and an expand button.

**Reach it.** In Talk, click –.

**Change.**

1. Minimised Talk is a tab joined to the header (not a floating pill): "⁂ talk · {status}" in small caps, ▾ opens the panel again, × ends the call.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk |
| "listening" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |

**Data.** None.

**Fixture.** `{"id": "F202", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "talk": {"status": "listening", "minimised": true}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

- Talk is the small bar: `talk.minimised`.

<a id="f203"></a>
### F203 — r8-talk-move-d

[picture](../frames/09-asking/F203-r8-talk-move-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S4 AI · compare: pixel

Caption on the board: "Talk moves the book, with undo"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk moved the book: the spread now shows the end of chapter 1 (left) and the opening of chapter 2 (right); the Talk panel reads "Speaking", quotes the reader “Go on to the next chapter.”, the reply "On to the next chapter.", and the line "moved to chapter 2 · undo".

**Code.**

- app/src/voice/tinctTools.ts:93-180 TINCT_VOICE_TOOLS (get_reading_history, open_tinct_view, set_tinct_theme, set_reader_font_size, set_audiobook_speed, get_tinct_info, undo_last_tinct_action)
- app/src/lab/labVoiceControls.ts (tool adapter and undo stack)
- app/src/lab/LabVoiceActionPanel.tsx
- app/src/lab/LabVoiceDesktop.tsx:87-170 LabVoiceDesktopPanel (lab-voice-panel, -context, -minimize, -status, -notice), :172-243 LabVoicePill (minimised)

**Condition in code.** Not in production: Talk has no tool that changes chapter or page, and no visible undo line (undo is by voice: `undo_last_tinct_action`).

**Reach it.** Needs the new tool. Fixture: Talk open with a completed "go to next chapter" action.

**Change.**

1. Add a Talk tool that moves the reader (next / previous chapter, a named chapter). Record it on the same undo stack as the other voice actions.
2. Show the last two transcript lines in the panel (the reader's words in quotation marks, italic; the reply in roman) and the quiet line "moved to chapter 2 · undo". "undo" returns to the place before the move.
3. The move goes through production's `goToChapter()` (LabApp.tsx:5035), the path the contents list uses, so the position rules treat it as the reader's own move.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Speaking" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "moved to chapter 2 · undo" | new |  |
| "moved to chapter {n}" | new |  |
| "undo" | new |  |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.**

- The place before the move (chapter, paragraph) kept for undo.

**Fixture.** `{"id": "F203", "book": "moby-dick", "chapter": 2, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "talk": {"status": "speaking"}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

- The canned Talk session must call the tool that moves the book to chapter 2 (production tool definitions in labAsk.ts:285).

<a id="f204"></a>
### F204 — r8-talk-conn-p

[picture](../frames/09-asking/F204-r8-talk-conn-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Connecting"

**Shows.** Phone Talk card while connecting: faint orb, "Connecting to AI…", "you are talking with an AI voice", Mute / 1× Speed / End.

**Code.** As [F180](#f180).

**Condition in code.** `callOpen`, status "connecting".

**Reach it.** t -> Talk (signed in, or a guest inside the trial).

**Change.**

1. Phone: bottom card with grab handle; the page and top bar dim under it. Talk on the phone is a bottom card with ×, not a full-screen call.
2. Body: the dotted orb (production VoiceOrb), the status word in italic serif, then three discs with a word under each: "Mute" (mic), "Speed" (shows "1×"), "End" (red, ×).
3. Status words are production's LAB_CALL_COPY: "Connecting to AI…", "Listening", "Thinking", "Speaking", "Microphone off".
4. Disclosure line as F198.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Connecting to AI…" | production | app/src/lab/labVoiceCall.ts:34-35 LAB_CALL_COPY |
| "you are talking with an AI voice" | new |  |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F204", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "talk": {"status": "connecting"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f205"></a>
### F205 — r8-talk-think-p

[picture](../frames/09-asking/F205-r8-talk-think-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Thinking"

**Shows.** Phone Talk card: "Thinking".

**Code.** As [F180](#f180).

**Condition in code.** `callOpen`, status "thinking".

**Reach it.** t -> Talk (signed in, or a guest inside the trial).

**Change.** Points 1–3 under Change in [F204](#f204).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Thinking" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F205", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "talk": {"status": "thinking"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f206"></a>
### F206 — r8-talk-speak-p

[picture](../frames/09-asking/F206-r8-talk-speak-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Speaking"

**Shows.** Phone Talk card: orb at full ink, "Speaking".

**Code.** As [F180](#f180).

**Condition in code.** `callOpen`, status "speaking".

**Reach it.** t -> Talk (signed in, or a guest inside the trial).

**Change.** Points 1–3 under Change in [F204](#f204).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Speaking" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Mute" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F206", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "talk": {"status": "speaking"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f207"></a>
### F207 — r8-talk-muted-p

[picture](../frames/09-asking/F207-r8-talk-muted-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Microphone off"

**Shows.** Phone Talk card muted: faint orb, "Microphone off", ink-filled mic disc with "Unmute".

**Code.** As [F180](#f180).

**Condition in code.** `callOpen`, status "muted".

**Reach it.** t -> Talk (signed in, or a guest inside the trial).

**Change.** Points 1–3 under Change in [F204](#f204).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Microphone off" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "Unmute" | production | app/src/lab/labVoiceCall.ts:47 LAB_CALL_COPY.unmute |
| "1×" | production | app/src/lab/LabAudioSpeedPopover.tsx:4-33 (speed value) |
| "Speed" | production | app/src/lab/labVoiceCall.ts:43 LAB_CALL_COPY.speed |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F207", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "talk": {"status": "listening", "muted": true}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

- The microphone is muted (production "Unmute" shows): `talk.muted`.

<a id="f208"></a>
### F208 — r8-talk-min-p

[picture](../frames/09-asking/F208-r8-talk-min-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Minimised"

**Shows.** Phone with Talk minimised: a thin strip under the top bar reads "⁂ talk · listening" at the left and "open · end" at the right in teal small caps; the page is fully readable below.

**Code.** As [F180](#f180).

**Condition in code.** Talk minimised on the phone (production: a floating pill).

**Reach it.** Phone: in Talk, drag the card down or tap outside it.

**Change.**

1. Phone minimised Talk: a 40 px strip under the top bar: "⁂ talk · {status}" and the actions "open" and "end".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk |
| "listening" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY |
| "open" | new |  |
| "end" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Data.** None.

**Fixture.** `{"id": "F208", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "talk": {"status": "listening", "minimised": true}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

- Talk is the small bar: `talk.minimised`.

<a id="f209"></a>
### F209 — r8-dict-listen-d

[picture](../frames/09-asking/F209-r8-dict-listen-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Listening"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Chat panel on the spread while dictating: the field reads "Listening — tap stop to finish" in ink; the mic is replaced by a red square stop button; send stays.

**Code.**

- app/src/lab/useLabDictation.ts:30-41 DICTATION_MAX_SECONDS = 60, DICTATION_COPY
- app/src/lab/LabAskPane.tsx:470-473 lab-dictation-status ("Listening — tap stop to finish", "Writing down what you said…"), :562 lab-ask-mic

**Condition in code.** `dictationState` "recording" | "transcribing" | error in LabAskPane.

**Reach it.** In any ask field, click the microphone.

**Change.**

1. Dictation status shows inside the field, in place of the placeholder (production shows it as a status line above the composer).
2. While recording, the mic icon becomes a red (`--nr-end-call`, `#8e3b2f`) rounded square, 14 px: stop.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Listening — tap stop to finish" | production | app/src/lab/LabAskPane.tsx:473 |

**Data.** None.

**Fixture.** `{"id": "F209", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}, {"do": "click", "target": "[data-testid=\"nr-chat-mic\"]"}]}}`

- Dictation is recording: the last step clicks the microphone in the chat field.

<a id="f210"></a>
### F210 — r8-dict-write-d

[picture](../frames/09-asking/F210-r8-dict-write-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Writing it down"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** The field reads "Writing down what you said…" in italic grey; mic, talk and send are back but dimmed.

**Code.** As [F209](#f209).

**Condition in code.** `dictationState` "recording" | "transcribing" | error in LabAskPane.

**Reach it.** In any ask field, click the microphone.

**Change.**

1. Dictation status shows inside the field, in place of the placeholder (production shows it as a status line above the composer).
2. While transcribing, the field is read-only and the icons are at 40% ink.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Writing down what you said…" | production | app/src/lab/LabAskPane.tsx:472 |

**Data.** None.

**Fixture.** `{"id": "F210", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}, {"do": "click", "target": "[data-testid=\"nr-chat-mic\"]"}, {"do": "click", "target": "[data-testid=\"nr-chat-mic\"]"}], "routes": {"/api/dictation": "hang"}}}`

- Dictation is transcribing: the second click on the microphone stops the recording, and the `/api/dictation` answer hangs.

<a id="f211"></a>
### F211 — r8-dict-none-d

[picture](../frames/09-asking/F211-r8-dict-none-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "No speech heard"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** After dictation heard nothing: the field shows its placeholder "Ask about Chapter 1 — Loomings…" again and under the field, in small italic grey: "No speech heard. Tap the microphone to try again."

**Code.** As [F209](#f209).

**Condition in code.** Dictation error "noSpeech" (DICTATION_COPY.noSpeech).

**Reach it.** Click the microphone and stay silent until it stops.

**Change.**

1. Dictation errors show as one small italic grey line under the field (production strings: noSpeech, denied, unavailable, stopped, noStart, failed). The line leaves when the reader types or taps the mic.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask about Chapter 1 — Loomings…" | production | app/src/lab/LabApp.tsx:7174 composerPlaceholder "Ask about {chapter}…" |
| "No speech heard. Tap the microphone to try again." | production | app/src/lab/useLabDictation.ts:38 |

**Data.** None.

**Fixture.** `{"id": "F211", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

- Dictation ends with no speech heard: the canned `/api/dictation` answer is empty.

<a id="f212"></a>
### F212 — r8-dict-listen-p

[picture](../frames/09-asking/F212-r8-dict-listen-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone chat card while dictating: field "Listening — tap stop to finish", red square stop button, send.

**Code.** As [F209](#f209).

**Condition in code.** `dictationState` "recording" | "transcribing" | error in LabAskPane.

**Reach it.** In any ask field, click the microphone.

**Change.**

1. Phone: bottom card with grab handle; the page and top bar dim under it.
2. Dictation status shows inside the field, in place of the placeholder (production shows it as a status line above the composer).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Listening — tap stop to finish" | production | app/src/lab/LabAskPane.tsx:473 |

**Data.** None.

**Fixture.** `{"id": "F212", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"chat\"]"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}, {"do": "click", "target": "[data-testid=\"nr-chat-mic\"]"}]}}`

- Dictation is recording: the last step clicks the microphone in the chat field.

<a id="audio"></a>
## Audio (`audio`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F213](#f213) | m-A-book-play | margin reader | changed | S5 |
| [F214](#f214) | s-A-book-play | two-page spread | changed | S5 |
| [F215](#f215) | p-A-book-play | phone | changed | S5 |
| [F216](#f216) | m-A-dark-play | margin reader | changed | S5 |
| [F217](#f217) | s-A-dark-play | two-page spread | changed | S5 |
| [F218](#f218) | p-A-dark-play | phone | changed | S5 |
| [F219](#f219) | m-A-book-load-0 | margin reader | changed | S5 |
| [F220](#f220) | m-A-book-pause-42 | margin reader | changed | S5 |
| [F221](#f221) | s-A-book-load-0 | two-page spread | changed | S5 |
| [F222](#f222) | s-A-book-pause-50 | two-page spread | changed | S5 |
| [F223](#f223) | p-A-book-load-0 | phone | changed | S5 |
| [F224](#f224) | p-A-book-pause-45 | phone | changed | S5 |
| [F225](#f225) | p-A-book-play-8 | phone | restyle | S5 |
| [F226](#f226) | p-A-book-play-27 | phone | restyle | S5 |
| [F227](#f227) | p-A-book-play-55 | phone | restyle | S5 |
| [F228](#f228) | m-A-book-play-x1.25-v1 | margin reader | changed | S5 |
| [F229](#f229) | s-A-book-play-v1 | two-page spread | changed | S5 |
| [F230](#f230) | m-A-dark-play-x1.5-v1 | margin reader | changed | S5 |
| [F231](#f231) | p-A-book-play-spd | phone | changed | S5 |
| [F232](#f232) | p-A-dark-play-spd | phone | changed | S5 |
| [F233](#f233) | end-m-book-browse | margin reader | changed | S5 |
| [F234](#f234) | end-m-book-follow | margin reader | restyle | S5 |
| [F235](#f235) | end-m-book-rest | margin reader | new | S5 |
| [F236](#f236) | end-m-book-title | margin reader | changed | S5 |
| [F237](#f237) | end-m-book-end | margin reader | new | S5 |
| [F238](#f238) | end-s-book-turn | two-page spread | changed | S5 |
| [F239](#f239) | end-s-book-after | two-page spread | restyle | S5 |
| [F240](#f240) | end-s-book-rest | two-page spread | new | S5 |
| [F241](#f241) | end-s-book-title | two-page spread | changed | S5 |
| [F242](#f242) | end-s-book-end | two-page spread | new | S5 |
| [F243](#f243) | end-p-book-turn | phone | restyle | S5 |
| [F244](#f244) | end-p-book-after | phone | restyle | S5 |
| [F245](#f245) | end-p-book-rest | phone | new | S5 |
| [F246](#f246) | end-p-book-title | phone | changed | S5 |
| [F247](#f247) | end-p-book-end | phone | new | S5 |
| [F248](#f248) | n8-s-guest | two-page spread | changed | S5 |
| [F249](#f249) | n8-p-guest | phone | changed | S5 |
| [F250](#f250) | r8-audio-guest-d | two-page spread | changed | S5 |
| [F251](#f251) | r8-audio-guest-p | phone | changed | S5 |

<a id="f213"></a>
### F213 — m-A-book-play

[picture](../frames/10-audio/F213-m-A-book-play.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Margin reader"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, chapter 1 top, audio playing: the header ▶ is now ■; the first lines are in the grey trail up to the word "whenever", which has an ochre wash; the ribbon at the foot of the sheet shows back, pause, forward, "AI NARRATION · LOOMINGS", scrubber near the start, "0:28 / 14:12", "1×", settings icon.

**Code.**

- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)
- app/src/lab/LabApp.tsx:8782-8830 phone bar `lab-phone-bar` (pause, back 15, speed, forward 15, Talk)
- app/src/lab/useLabListen.ts:2482-2506 estimatedClipDuration() and chapterTimeline {elapsed, duration, estimated}; :2508 seekChapter(); :2689-2691 chapterTime, chapterDuration, chapterDurationEstimated
- app/src/lab/labCopy.ts:70 aiNarration "AI narration"
- app/src/lab/lab.css:371-416 .lab-hearing-line, .lab-hearing-word, .is-spoken
- app/src/lab/labAudioDock.ts, labAudioDock.test.ts, LabApp.narrationRouting.test.tsx

**Condition in code.** Desktop: `desktopAudioBarActive` (`listen.pending || listen.playing || pausedTransportVisible`). Phone: `audioBarActive`. Playing: `listen.playing`.

**Reach it.** Click ▶ in the header.

**Change.**

1. Replace the desktop dock and the phone bar by the audio ribbon: a strip in the book's cloth (`--nr-cloth-top` to `--nr-cloth-bottom`; `#2b392a` to `#212c21` for Moby-Dick) joined to the foot of the sheet (margin reader: the sheet's width) or to the foot of the book (two-page: the book's width); on the phone an 84 px bar at the foot of the screen (its controls row is 44 px high) in place of the progress foot.
2. Ribbon, left to right: skip back, play/pause disc (paper fill), skip forward (30 s each way on desktop, 15 s each way on the phone; production skips back 15 s and forward 30 s on desktop), hairline, "AI NARRATION · {CHAPTER TITLE}" in spaced small caps, the scrubber (hairline track, paper fill, diamond knob), the time "0:28 / 14:12", the speed pill "1×", the audio-settings icon.
3. Time is the chapter's time, as production computes it today: elapsed = `listen.chapterTime`, total = `listen.chapterDuration` (useLabListen.ts:2482-2506: real clip durations where known, else characters / 14 per second). Production draws them only as a slider with an aria text; the ribbon prints them as "m:ss / m:ss". While `listen.chapterDurationEstimated` is true the total is prefixed "~" (designer default).
4. Label: "AI narration" (production labCopy.ts:70) followed by the chapter title. Drop the book title and the edition name from the ribbon.
5. Remove the Talk icon and the dismiss × from the transport. The ribbon leaves when the reader presses stop (■ in the header), and when the reader turns the page while narration is paused (production, LabApp.tsx:5240-5246; ▶ brings it back and resumes).
6. Header while the ribbon is up: the ▶ becomes ■ (stop) in every layout; ■ stops narration and closes the ribbon. In two-page the header dims as on any page turn. Frames that draw a pause sign in the header are superseded (../ERRATA.md).
7. Text: words already spoken are set in the grey trail ink #6a6256; the word being spoken has a soft ochre wash; words not yet spoken stay in ink.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- "ai narration" is production's "AI narration" set in small caps.

**Data.**

- Chapter elapsed and total seconds: production `listen.chapterTime`, `listen.chapterDuration`, `listen.chapterDurationEstimated`. No new data.

**Fixture.** `{"id": "F213", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "playing", "time": 28, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f214"></a>
### F214 — s-A-book-play

[picture](../frames/10-audio/F214-s-A-book-play.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Spread"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread, audio playing: header dimmed (title and chapter only); the left page is in the grey trail up to "desks." (washed); the ribbon is joined to the foot of the book: "AI NARRATION · LOOMINGS", scrubber at about one sixth, "2:24 / 14:12", "1×".

**Code.** As [F213](#f213).

**Condition in code.** Desktop: `desktopAudioBarActive` (`listen.pending || listen.playing || pausedTransportVisible`). Phone: `audioBarActive`. Playing: `listen.playing`.

**Reach it.** Click ▶ in the header.

**Change.** Everything under Change in [F213](#f213).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F214", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "audio": {"status": "playing", "time": 144, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f215"></a>
### F215 — p-A-book-play

[picture](../frames/10-audio/F215-p-A-book-play.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, chapter 1 top, playing: header shows ■ and t; text in the grey trail up to "regulating" (washed); the bar at the foot holds back, pause, forward, then "AI NARRATION · LOOMINGS" over the scrubber with "0:19 / 14:12" under it, "1×" and the settings icon. No progress foot.

**Code.** As [F213](#f213).

**Condition in code.** Desktop: `desktopAudioBarActive` (`listen.pending || listen.playing || pausedTransportVisible`). Phone: `audioBarActive`. Playing: `listen.playing`.

**Reach it.** Click ▶ in the header.

**Change.** Everything under Change in [F213](#f213), then:

8. Phone: label above the scrubber, time under it, both between the transport and the speed pill.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. Production's "AI narration", then " · " and the chapter title, in lowercase small caps. Production puts the edition name first ("{edition} · AI narration", LabApp.tsx:8733-8765). |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F215", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "time": 19, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f216"></a>
### F216 — m-A-dark-play

[picture](../frames/10-audio/F216-m-A-dark-play.png) · desktop 1440x900 · margin reader · theme Dark · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Margin reader, Dark"

**Erratum.** The Dark tokens (page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4`) (rule 3.2). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** The margin reader playing in the dark theme: dark sheet, spoken words dimmer, current word on a grey wash, ribbon in near-black with light icons.

**Code.** As [F213](#f213).

**Condition in code.** Desktop: `desktopAudioBarActive` (`listen.pending || listen.playing || pausedTransportVisible`). Phone: `audioBarActive`. Playing: `listen.playing`.

**Reach it.** Click ▶ in the header.

**Change.** Everything under Change in [F213](#f213), then:

8. Dark theme: the current word's wash is the Dark value of `--nr-audio-word` (`rgba(207,202,192,.14)`), the ribbon surface is the dark chrome colour.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F216", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "dark", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "playing", "time": 28, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f217"></a>
### F217 — s-A-dark-play

[picture](../frames/10-audio/F217-s-A-dark-play.png) · desktop 1440x900 · two-page spread · theme Dark · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Spread, Dark"

**Erratum.** The Dark tokens (page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4`) (rule 3.2). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** The two-page spread playing in the dark theme, ribbon joined to the dark book.

**Code.** As [F213](#f213).

**Condition in code.** Desktop: `desktopAudioBarActive` (`listen.pending || listen.playing || pausedTransportVisible`). Phone: `audioBarActive`. Playing: `listen.playing`.

**Reach it.** Click ▶ in the header.

**Change.** Everything under Change in [F213](#f213).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F217", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "dark", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "audio": {"status": "playing", "time": 144, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f218"></a>
### F218 — p-A-dark-play

[picture](../frames/10-audio/F218-p-A-dark-play.png) · phone 390x844 · phone · theme Dark · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone, Dark"

**Erratum.** The Dark tokens (page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4`) (rule 3.2). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** The phone playing in the dark theme.

**Code.** As [F213](#f213).

**Condition in code.** Desktop: `desktopAudioBarActive` (`listen.pending || listen.playing || pausedTransportVisible`). Phone: `audioBarActive`. Playing: `listen.playing`.

**Reach it.** Click ▶ in the header.

**Change.** Everything under Change in [F213](#f213).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F218", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "dark", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "time": 19, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f219"></a>
### F219 — m-A-book-load-0

[picture](../frames/10-audio/F219-m-A-book-load-0.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Loading"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, audio loading: ribbon with a spinner in the play disc, "cancel", "AI NARRATION · LOOMINGS", scrubber at the start, "0:00 / 14:12"; the text is all in ink; header shows ■.

**Code.** As [F213](#f213).

**Condition in code.** `listen.pending` (`listen.loading || listen.buffering`).

**Reach it.** Click ▶; the state lasts until the first clip is ready (throttle the network to hold it).

**Change.** Points 1–2 under Change in [F213](#f213), then:

3. Loading: the play disc shows a spinner ring; the word "cancel" in small caps stands right of the transport (click stops loading: production `handleHeaderListen` while `listen.pending`); the scrubber is at 0 and the time reads "0:00 / 14:12". Production's status line "Preparing narration…" is not shown.
4. The text stays in full ink until the first word is spoken.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "cancel" | new |  |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F213](#f213), plus:

- "cancel" is new visible copy; production has it as the accessible name "Cancel audio loading".

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F219", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "loading", "time": 0, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f220"></a>
### F220 — m-A-book-pause-42

[picture](../frames/10-audio/F220-m-A-book-pause-42.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Paused"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader, paused at 0:26: ribbon with ▶ in the disc; trail up to "drizzly" (washed); "0:26 / 14:12".

**Code.** As [F213](#f213).

**Condition in code.** `pausedTransportVisible && !listen.playing && !listen.pending`.

**Reach it.** Play, then pause.

**Change.** Points 1–4 under Change in [F213](#f213), then:

5. Paused: the disc shows ▶; the trail and the current word's wash stay where the voice stopped.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F220", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "paused", "time": 26, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f221"></a>
### F221 — s-A-book-load-0

[picture](../frames/10-audio/F221-s-A-book-load-0.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Spread, loading"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread, loading after a seek: spinner, "cancel", scrubber a little in, "0:58 / 14:12"; pages in full ink; header dimmed.

**Code.** As [F213](#f213).

**Condition in code.** `listen.pending` (buffering after a seek).

**Reach it.** While playing, click further along the scrubber on a slow connection.

**Change.** Everything under Change in [F219](#f219).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "cancel" | new |  |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F221", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "audio": {"status": "loading", "time": 58, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f222"></a>
### F222 — s-A-book-pause-50

[picture](../frames/10-audio/F222-s-A-book-pause-50.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Spread, paused"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread, paused at 2:35: ▶ in the disc; trail over the left page and the first line of the right page up to "water," (washed).

**Code.** As [F213](#f213).

**Condition in code.** As F220.

**Reach it.** Play, then pause.

**Change.** Everything under Change in [F220](#f220).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F222", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "audio": {"status": "paused", "time": 155, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f223"></a>
### F223 — p-A-book-load-0

[picture](../frames/10-audio/F223-p-A-book-load-0.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone, loading"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, loading: the bar shows back, a spinner disc, forward, "cancel" centred, "1×" and the settings icon; no scrubber or time yet; text in full ink.

**Code.** As [F213](#f213).

**Condition in code.** `audioBarActive && listen.pending`.

**Reach it.** Phone: tap ▶.

**Change.** Everything under Change in [F219](#f219), then:

5. Phone loading: "cancel" takes the place of the label, scrubber and time.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "cancel" | new |  |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F223", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "loading", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f224"></a>
### F224 — p-A-book-pause-45

[picture](../frames/10-audio/F224-p-A-book-pause-45.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone, paused"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, paused at 0:19: ▶ in the disc; trail up to "regulating" (washed); label, scrubber and "0:19 / 14:12".

**Code.** As [F213](#f213).

**Condition in code.** `audioBarActive`, paused.

**Reach it.** Phone: play, then pause.

**Change.** Everything under Change in [F220](#f220).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F224", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "paused", "time": 19, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f225"></a>
### F225 — p-A-book-play-8

[picture](../frames/10-audio/F225-p-A-book-play-8.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S5 audio · compare: pixel

Caption on the board: "0:08"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone at 0:03: "all me Ishmael. Some years ago— never mind how long" in the trail, "precisely—" washed, the rest in ink.

**Code.**

- app/src/lab/lab.css:371-416 (.lab-hearing-line, .lab-hearing-word, .lab-passage.is-hearing .lab-hearing-word.is-spoken)
- app/src/lab/LabPassage.tsx (word spans with data-word-index while hearing)
- app/src/lab/useLabListen.ts (word timing -> spoken index)

**Condition in code.** `listen.playing`; passage has class `is-hearing`; spoken words carry `is-spoken`.

**Reach it.** Phone: play chapter 1 and watch the first paragraph.

**Change.**

1. Word by word: the wash moves to each word as it is spoken (production word timing); spoken words fall into the trail colour #6a6256 at once, with the timing of ../spec/MOTION.md M-21 and M-22.
2. The wash is the first-pass ochre at full word height, spread 2.5 px on every side by a shadow in the same colour (3 px radius); it never changes the line breaks.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Data.** None.

**Fixture.** `{"id": "F225", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "time": 3, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f226"></a>
### F226 — p-A-book-play-27

[picture](../frames/10-audio/F226-p-A-book-play-27.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S5 audio · compare: pixel

Caption on the board: "0:27"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone at 0:12: trail down to "sail about", the word "a" washed.

**Code.** As [F225](#f225).

**Condition in code.** `listen.playing`; passage has class `is-hearing`; spoken words carry `is-spoken`.

**Reach it.** Phone: play chapter 1 and watch the first paragraph.

**Change.** Everything under Change in [F225](#f225).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Data.** None.

**Fixture.** `{"id": "F226", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "time": 12, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f227"></a>
### F227 — p-A-book-play-55

[picture](../frames/10-audio/F227-p-A-book-play-55.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S5 audio · compare: pixel

Caption on the board: "0:55"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone at 0:24: trail down to "about the mouth;", "whenever" washed.

**Code.** As [F225](#f225).

**Condition in code.** `listen.playing`; passage has class `is-hearing`; spoken words carry `is-spoken`.

**Reach it.** Phone: play chapter 1 and watch the first paragraph.

**Change.** Everything under Change in [F225](#f225).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Data.** None.

**Fixture.** `{"id": "F227", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "time": 24, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f228"></a>
### F228 — m-A-book-play-x1.25-v1

[picture](../frames/10-audio/F228-m-A-book-play-x1.25-v1.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Rises from the ribbon"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader playing with the speed tray open above the speed pill: "speed", 3×, 2.5×, 2×, 1.5×, 1.25× (checked), 1×, 0.75×, 0.5×; the pill reads "1.25×".

**Code.**

- app/src/lab/LabAudioSpeedPopover.tsx:4-6 AUDIO_SPEED_MIN = 0.5, AUDIO_SPEED_MAX = 3, AUDIO_SPEED_STEP = 0.25; :9 stepAudioSpeed(); :28-33 (one row: label, Slower, figure, Faster)
- app/src/lab/LabApp.tsx:8735 speed button, :8767-8769 <LabAudioSpeedPopover>
- app/src/lab/useLabListen.ts setSpeed (clamps 0.5-3)

**Condition in code.** `speedPopoverOpen` with the audio bar active.

**Reach it.** While audio plays, click the speed pill.

**Change.**

1. One speed control everywhere: the speed tray. It rises from the ribbon's speed pill: a column on the ribbon's dark green with the head "speed" in small caps and the values 3×, 2.75×, 2.5×, 2.25×, 2×, 1.75×, 1.5×, 1.25×, 1×, 0.75×, 0.5× (fastest at the top; the frames draw eight of these eleven rows, ../DESIGN-RULES.md 13.2), a check left of the current value; the pill below shows the current value on a lighter fill.
2. It replaces production's Slower / Faster stepper. The rows are production's own steps (AUDIO_SPEED_MIN 0.5, AUDIO_SPEED_MAX 3, AUDIO_SPEED_STEP 0.25), so every stored speed has a row.
3. Choosing a value applies it at once and closes the tray. Escape or a click outside closes it.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "speed" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F228", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "playing", "time": 28, "duration": 852, "speed": 1.25}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}, {"do": "click", "target": "[data-testid=\"nr-ribbon-speed\"]"}]}}`

<a id="f229"></a>
### F229 — s-A-book-play-v1

[picture](../frames/10-audio/F229-s-A-book-play-v1.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Spread"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread playing with the speed tray open at the right end of the ribbon, 1× checked.

**Code.** As [F228](#f228).

**Condition in code.** `speedPopoverOpen` with the audio bar active.

**Reach it.** While audio plays, click the speed pill.

**Change.** Everything under Change in [F228](#f228).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "speed" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |

**Data.** None.

**Fixture.** `{"id": "F229", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "audio": {"status": "playing", "time": 144, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}, {"do": "click", "target": "[data-testid=\"nr-ribbon-speed\"]"}]}}`

<a id="f230"></a>
### F230 — m-A-dark-play-x1.5-v1

[picture](../frames/10-audio/F230-m-A-dark-play-x1.5-v1.png) · desktop 1440x900 · margin reader · theme Dark · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Dark, 1.5×"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). The Dark tokens (page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4`) (rule 3.2). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Dark theme, margin reader: the speed tray in the dark chrome colour, 1.5× checked, pill "1.5×".

**Code.** As [F228](#f228).

**Condition in code.** `speedPopoverOpen` with the audio bar active.

**Reach it.** While audio plays, click the speed pill.

**Change.** Everything under Change in [F228](#f228).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "speed" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Data.** None.

**Fixture.** `{"id": "F230", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "dark", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "playing", "duration": 852, "speed": 1.5}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}, {"do": "click", "target": "[data-testid=\"nr-ribbon-speed\"]"}]}}`

<a id="f231"></a>
### F231 — p-A-book-play-spd

[picture](../frames/10-audio/F231-p-A-book-play-spd.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone playing with the speed tray rising from the "1×" pill over the page's lower right, 1× checked.

**Code.** As [F228](#f228).

**Condition in code.** `speedPopoverOpen` with the audio bar active.

**Reach it.** While audio plays, click the speed pill.

**Change.** Everything under Change in [F228](#f228).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |
| "speed" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |

**Data.** None.

**Fixture.** `{"id": "F231", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}, {"do": "click", "target": "[data-testid=\"nr-ribbon-speed\"]"}]}}`

<a id="f232"></a>
### F232 — p-A-dark-play-spd

[picture](../frames/10-audio/F232-p-A-dark-play-spd.png) · phone 390x844 · phone · theme Dark · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone, Dark"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). The Dark tokens (page `#1e1f22`, secondary text `#9c9890`, accent `#b3aea4`) (rule 3.2). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** The phone speed tray in the dark theme.

**Code.** As [F228](#f228).

**Condition in code.** `speedPopoverOpen` with the audio bar active.

**Reach it.** While audio plays, click the speed pill.

**Change.** Everything under Change in [F228](#f228).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |
| "speed" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |

**Data.** None.

**Fixture.** `{"id": "F232", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "dark", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}, {"do": "click", "target": "[data-testid=\"nr-ribbon-speed\"]"}]}}`

<a id="f233"></a>
### F233 — end-m-book-browse

[picture](../frames/10-audio/F233-end-m-book-browse.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "You read elsewhere; one link back"

**Erratum.** ■ stop in the header while the ribbon is up; pause is on the ribbon only (rule 13.4). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader while audio plays elsewhere: the reader has scrolled away from the voice; the page is in full ink with no wash; in the ribbon the label, scrubber and time are replaced by the link "back to the voice ↓"; transport, "1×" and settings stay; header shows ⏸.

**Code.**

- app/src/lab/LabApp.tsx:325 (pills wait 500 ms off the voice), :5613-5690 Listen from here (backToVoice, listenFromHere), :8668-8673 pills `lab-back-to-voice` "↑ Back to the voice" and "Listen from here"
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** Audio playing or paused and the view has rested off the voice for 500 ms: production shows two floating pills.

**Reach it.** Play, then scroll two screens down.

**Change.**

1. Replace the two floating pills by one link inside the ribbon: "back to the voice" with an arrow that points to where the voice is (↓ below the view, ↑ above). It takes the place of the label, scrubber and time while the view is off the voice.
2. Drop the "Listen from here" pill. Remove production's ▶ beside a paragraph as well (LabApp.tsx:3956; ../DESIGN-RULES.md 13.6). The voice moves when the reader clicks a word while it plays (production, LabApp.tsx:3121).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "back to the voice" | production | app/src/lab/LabApp.tsx:5616 ("Back to the voice") |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- "back to the voice" is production's "Back to the voice" in small caps.

**Data.** None.

**Fixture.** `{"id": "F233", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "playing", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}, {"do": "scroll", "y": 0}, {"do": "wait", "ms": 600}]}}`

- The reader has scrolled away from the voice (above it): scroll up 900 px after the voice starts; the "back to the voice" link shows after 500 ms (R-139).

<a id="f234"></a>
### F234 — end-m-book-follow

[picture](../frames/10-audio/F234-end-m-book-follow.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S5 audio · compare: pixel

Caption on the board: "The text follows the voice"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader mid-chapter, playing at 2:28: the sheet has scrolled with the voice; the trail covers the upper paragraph down to "gone?" (washed); ribbon "2:28 / 14:12"; header shows ⏸.

**Code.** As [F213](#f213).

**Condition in code.** `listen.playing` and the view follows the voice (production auto-follow in the continuous reader).

**Reach it.** Play and do not scroll.

**Change.** Points 1–4 under Change in [F213](#f213), then:

5. The text follows the voice: when the spoken line passes two thirds of the window height, the sheet scrolls so it sits at one third (production follow; keep its timing).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F234", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "playing", "time": 148, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f235"></a>
### F235 — end-m-book-rest

[picture](../frames/10-audio/F235-end-m-book-rest.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **new** · S5 audio · compare: pixel

Caption on the board: "Chapter end: a short rest"

**Erratum.** ■ stop in the header while the ribbon is up; pause is on the ribbon only (rule 13.4). "⁂ primer · summary" (rule 8.2). Chapter 2's sheet starts with "CHAPTER 2." (rule 6.3). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader at the end of chapter 1 while audio rests: last paragraph in the trail, ⁂, "summary · next chapter →"; below, the sheet of chapter 2 begins (book title, "CHAPTER 2.", "The Carpet-Bag."); ribbon scrubber full, "14:12 / 14:12".

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** New: a 2000 ms rest between the last clip of a chapter and the first clip of the next. Production has no pause there.

**Reach it.** Play to the end of chapter 1 (or seek to 14:10).

**Change.**

1. Chapter end: after the last word, the voice rests for 2000 ms (../DESIGN-RULES.md 13.8) before the next chapter. During the rest the scrubber is full and the time reads "14:12 / 14:12"; the whole chapter text is in the trail colour.
2. Production plays straight across the chapter boundary; add the rest at the boundary clip.
3. The page shows the chapter end ("⁂ summary · next chapter →") and, in the margin reader, the next chapter's sheet below it.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary · next chapter →" | new | Made from production's "Summary" (readerCopy.ts:174 card.summary) and "Next chapter" (readerCopy.ts:252 end.next). |
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. The frame draws another wording; "primer · summary" is the line under every chapter head (../DESIGN-RULES.md 8.2, ../ERRATA.md). The picture draws "⁂primer for chapter 2". |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- The next chapter's head line is "⁂ primer · summary" (../DESIGN-RULES.md 8.2). The frame's "⁂ primer for chapter 2" is the earlier wording and loses.

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F235", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"paragraph": 14}, "audio": {"status": "playing", "time": 852, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- The voice has reached the chapter's end and is in its 2000 ms rest (../DESIGN-RULES.md 13.8): `time` equals `duration`.

<a id="f236"></a>
### F236 — end-m-book-title

[picture](../frames/10-audio/F236-end-m-book-title.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Next chapter: title read"

**Erratum.** "⁂ primer · summary" (rule 8.2). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader at the top of chapter 2: "CHAPTER 2." in the trail, "The" of "The Carpet-Bag." washed; ribbon "AI NARRATION · THE CARPET-BAG", scrubber at the start, "0:01 / 9:04"; header "Chapter 2 — The Carpet-Bag".

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** First clip of the next chapter is its title clip (`clip.kind === "title"`).

**Reach it.** Let the audio run from chapter 1 into chapter 2.

**Change.**

1. Next chapter: the voice reads the chapter title first (production title clip: `titleClip`, `includeTitleAtChapterStart`). The title's words take the wash as they are spoken; "CHAPTER 2." is in the trail once read.
2. The ribbon label changes to the new chapter ("AI NARRATION · THE CARPET-BAG"), the scrubber returns to the start and the time shows the new total ("0:01 / 9:04"). The header's chapter line changes with it.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary · next chapter →" | new | As above. |
| "primer · summary" | new | As above. The picture draws "⁂primer for chapter 2". |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- The next chapter's head line is "⁂ primer · summary" (../DESIGN-RULES.md 8.2). The frame's "⁂ primer for chapter 2" is the earlier wording and loses.

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F236", "book": "moby-dick", "chapter": 2, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "playing", "time": 1, "duration": 544, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- The voice is reading the chapter title of the next chapter (first clip).

<a id="f237"></a>
### F237 — end-m-book-end

[picture](../frames/10-audio/F237-end-m-book-end.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **new** · S5 audio · compare: pixel

Caption on the board: "End of the book"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader at the end of the Epilogue ("Epilogue — The Drama’s Done" in the header): last paragraph in the trail, ⁂, "summary"; empty sheet below; ribbon: ▶, "THE END · MOBY-DICK", "↺ REPLAY", "BACK TO LIBRARY", "1×", settings.

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** New: narration reaches the last clip of the last chapter (`hasNext` false). Production stops silently.

**Reach it.** Open the Epilogue, play to its end.

**Change.**

1. End of the book: after the last word the ribbon changes to: play disc (▶), hairline, "THE END · {BOOK TITLE}", "↺ REPLAY" and "BACK TO LIBRARY" (both underlined small caps), speed pill and settings. No scrubber and no time.
2. "Replay" starts the last chapter again from its first word. "Back to library" leaves the reader.
3. The last chapter's end line is just "summary" (no next chapter). The header ▶ returns to its idle state.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "the end · moby-dick" | new |  |
| "replay" | new |  |
| "back to library" | production | app/src/i18n/readerCopy.ts:110 top.backToLibrary. production spells it "Back to library" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- "the end · moby-dick", "replay", "back to library" are new copy.

**Data.**

- Whether the open chapter is the book's last (`!hasNext`).

**Fixture.** `{"id": "F237", "book": "moby-dick", "chapter": 136, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "ended", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- Chapter 136 is the Epilogue, the last chapter of Moby-Dick (135 numbered chapters plus the Epilogue). Check the number against the edition file.
- The last chapter has ended: the ribbon shows the end-of-book line (../spec/INTERACTION.md R-141).

<a id="f238"></a>
### F238 — end-s-book-turn

[picture](../frames/10-audio/F238-end-s-book-turn.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: structural

Caption on the board: "The leaf turns"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread mid-turn while audio plays: the right leaf is lifting over the left page (its back shows mirrored text in shadow); the left page beneath is in the trail; ribbon "4:10 / 14:12".

**Code.**

- app/src/lab/LabApp.tsx:1050-1061 pageTurn (220 ms), lab.css:627-646
- app/src/lab/LabDesktopPaginator.tsx
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** `listen.playing` in Two-page and the voice reaches the last word of the right page: production turns the page (220 ms slide).

**Reach it.** Play in Two-page and wait for the end of the right page.

**Change.**

1. When the voice reaches the end of the right page, the leaf turns by itself with the page-turn motion of the spread (see ../spec/motion-demo.html); the voice does not pause.
2. Ribbon, left to right: skip back, play/pause disc (paper fill), skip forward (30 s each way on desktop, 15 s each way on the phone; production skips back 15 s and forward 30 s on desktop), hairline, "AI NARRATION · {CHAPTER TITLE}" in spaced small caps, the scrubber (hairline track, paper fill, diamond knob), the time "0:28 / 14:12", the speed pill "1×", the audio-settings icon.
3. Time is the chapter's time, as production computes it today: elapsed = `listen.chapterTime`, total = `listen.chapterDuration` (useLabListen.ts:2482-2506: real clip durations where known, else characters / 14 per second). Production draws them only as a slider with an aria text; the ribbon prints them as "m:ss / m:ss". While `listen.chapterDurationEstimated` is true the total is prefixed "~" (designer default).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |
| "primer · summary" | new | As above. |
| "summary · next chapter →" | new | As above. |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F238", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "motion": {"id": "M-06", "progress": 0.5}, "audio": {"status": "playing", "time": 250, "duration": 852, "speed": 1}, "steps": [{"do": "key", "key": "ArrowRight"}, {"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f239"></a>
### F239 — end-s-book-after

[picture](../frames/10-audio/F239-end-s-book-after.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S5 audio · compare: pixel

Caption on the board: "Next spread"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** The next spread (pages 4-5) just after the turn: the first word "the" on the left page is washed; everything else in ink; ribbon "4:10 / 14:12".

**Code.**

- app/src/lab/LabApp.tsx:1050-1061 pageTurn (220 ms), lab.css:627-646
- app/src/lab/LabDesktopPaginator.tsx
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** `listen.playing`, first word of the new spread.

**Reach it.** As F238, after the turn.

**Change.**

1. Ribbon, left to right: skip back, play/pause disc (paper fill), skip forward (30 s each way on desktop, 15 s each way on the phone; production skips back 15 s and forward 30 s on desktop), hairline, "AI NARRATION · {CHAPTER TITLE}" in spaced small caps, the scrubber (hairline track, paper fill, diamond knob), the time "0:28 / 14:12", the speed pill "1×", the audio-settings icon.
2. Time is the chapter's time, as production computes it today: elapsed = `listen.chapterTime`, total = `listen.chapterDuration` (useLabListen.ts:2482-2506: real clip durations where known, else characters / 14 per second). Production draws them only as a slider with an aria text; the ribbon prints them as "m:ss / m:ss". While `listen.chapterDurationEstimated` is true the total is prefixed "~" (designer default).
3. After the turn the wash is on the first word of the left page; nothing on the new spread is in the trail yet.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F239", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "audio": {"status": "playing", "time": 250, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f240"></a>
### F240 — end-s-book-rest

[picture](../frames/10-audio/F240-end-s-book-rest.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S5 audio · compare: pixel

Caption on the board: "Chapter end"

**Erratum.** "⁂ primer · summary" (rule 8.2). Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread where chapter 1 ends on the left page (trail, ⁂, "summary · next chapter →") and chapter 2 opens on the right page in ink; folios 10-11; ribbon scrubber full, "14:12 / 14:12".

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** As F235 in Two-page.

**Reach it.** As F235 in Two-page.

**Change.** Points 1–2 under Change in [F235](#f235), then:

3. On the spread the next chapter faces the end, so the end line is just "summary" (../DESIGN-RULES.md 8.4); the frame's "summary · next chapter →" is the earlier wording.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary · next chapter →" | new | As above. |
| "primer · summary" | new | As above. The picture draws "⁂primer for chapter 2". |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |

**Wording rulings.**

- The next chapter's head line is "⁂ primer · summary" (../DESIGN-RULES.md 8.2). The frame's "⁂ primer for chapter 2" is the earlier wording and loses.
- "summary" alone wins over "summary · next chapter →" when the next chapter faces the end on the spread.

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F240", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"paragraph": 14}, "audio": {"status": "playing", "time": 852, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- The voice has reached the chapter's end and is in its 2000 ms rest (../DESIGN-RULES.md 13.8): `time` equals `duration`.

<a id="f241"></a>
### F241 — end-s-book-title

[picture](../frames/10-audio/F241-end-s-book-title.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Next chapter"

**Erratum.** "⁂ primer · summary" (rule 8.2). Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** The same spread a moment later: on the right page "CHAPTER 2." is in the trail and "The" of "The Carpet-Bag." is washed; ribbon "AI NARRATION · THE CARPET-BAG", "0:01 / 9:04"; header (dimmed) "Chapter 2 — The Carpet-Bag".

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** As F236 in Two-page.

**Reach it.** As F236 in Two-page.

**Change.** Everything under Change in [F236](#f236).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary · next chapter →" | new | As above. |
| "primer · summary" | new | As above. The picture draws "⁂primer for chapter 2". |
| "ai narration" | production | app/src/lab/labCopy.ts:70 aiNarration. production spells it "AI narration" |

**Wording rulings.**

- The next chapter's head line is "⁂ primer · summary" (../DESIGN-RULES.md 8.2). The frame's "⁂ primer for chapter 2" is the earlier wording and loses.

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F241", "book": "moby-dick", "chapter": 2, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "time": 1, "duration": 544, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- The voice is reading the chapter title of the next chapter (first clip).

<a id="f242"></a>
### F242 — end-s-book-end

[picture](../frames/10-audio/F242-end-s-book-end.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S5 audio · compare: pixel

Caption on the board: "End of the book"

**Erratum.** "⁂ primer · summary" (rule 8.2). Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread at the end of the Epilogue: left page with the last paragraph in the trail, ⁂, "summary", folio 656; right page blank; ribbon: ▶, "THE END · MOBY-DICK", "↺ REPLAY", "BACK TO LIBRARY".

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** As F237 in Two-page.

**Reach it.** As F237 in Two-page.

**Change.** Everything under Change in [F237](#f237), then:

4. After the audio ends, turning the page shows THE END page (F301).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. The picture draws "⁂primer for the epilogue". |
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "the end · moby-dick" | new |  |
| "replay" | new |  |
| "back to library" | production | app/src/i18n/readerCopy.ts:110 top.backToLibrary. production spells it "Back to library" |

**Wording rulings.**

- "the end · moby-dick", "replay", "back to library" are new copy.

**Data.**

- As F237.

**Fixture.** `{"id": "F242", "book": "moby-dick", "chapter": 136, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"paragraph": 2}, "audio": {"status": "ended", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- Chapter 136 is the Epilogue, the last chapter of Moby-Dick (135 numbered chapters plus the Epilogue). Check the number against the edition file.
- The last chapter has ended: the ribbon shows the end-of-book line (../spec/INTERACTION.md R-141).

<a id="f243"></a>
### F243 — end-p-book-turn

[picture](../frames/10-audio/F243-end-p-book-turn.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S5 audio · compare: structural

Caption on the board: "The page slides"

**Erratum.** ■ stop in the header while the ribbon is up; pause is on the ribbon only (rule 13.4). "1 · Loomings ∨" (rule 7.1). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone mid-slide while audio plays: the old page (in the trail) is half off to the left and the next page is coming in from the right; bar "1:49 / 14:12".

**Code.**

- app/src/lab/LabNativePaginator.tsx (phone pages)
- app/src/lab/LabApp.tsx:8782-8830 phone bar `lab-phone-bar` (pause, back 15, speed, forward 15, Talk)
- app/src/lab/useLabListen.ts:2482-2506 estimatedClipDuration() and chapterTimeline {elapsed, duration, estimated}; :2508 seekChapter(); :2689-2691 chapterTime, chapterDuration, chapterDurationEstimated

**Condition in code.** `listen.playing` on the phone and the voice reaches the page's last word.

**Reach it.** Phone: play and wait for the end of the page.

**Change.**

1. Phone: when the voice reaches the end of the page, the next page slides in from the right (production phone page slide); the voice does not pause.
2. While audio is on, the phone header's chapter pill shortens to "Chapter 1 — …" and ▶ becomes ⏸ (pause) in the frame; use ■ (stop) as in F215 so the header control is the same in every audio state.
3. Ribbon, left to right: skip back, play/pause disc (paper fill), skip forward (30 s each way on desktop, 15 s each way on the phone; production skips back 15 s and forward 30 s on desktop), hairline, "AI NARRATION · {CHAPTER TITLE}" in spaced small caps, the scrubber (hairline track, paper fill, diamond knob), the time "0:28 / 14:12", the speed pill "1×", the audio-settings icon.
4. Time is the chapter's time, as production computes it today: elapsed = `listen.chapterTime`, total = `listen.chapterDuration` (useLabListen.ts:2482-2506: real clip durations where known, else characters / 14 per second). Production draws them only as a slider with an aria text; the ribbon prints them as "m:ss / m:ss". While `listen.chapterDurationEstimated` is true the total is prefixed "~" (designer default).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F243", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}, "motion": {"id": "M-06", "progress": 0.5}, "audio": {"status": "playing", "time": 109, "duration": 852, "speed": 1}, "steps": [{"do": "key", "key": "ArrowRight"}, {"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f244"></a>
### F244 — end-p-book-after

[picture](../frames/10-audio/F244-end-p-book-after.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S5 audio · compare: pixel

Caption on the board: "Next page"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, next page: the first word "Coenties" is washed, the rest in ink; bar "1:49 / 14:12".

**Code.**

- app/src/lab/LabNativePaginator.tsx
- app/src/lab/LabApp.tsx:8782-8830 phone bar `lab-phone-bar` (pause, back 15, speed, forward 15, Talk)
- app/src/lab/useLabListen.ts:2482-2506 estimatedClipDuration() and chapterTimeline {elapsed, duration, estimated}; :2508 seekChapter(); :2689-2691 chapterTime, chapterDuration, chapterDurationEstimated

**Condition in code.** First word of the next phone page.

**Reach it.** As F243, after the slide.

**Change.**

1. Phone: when the voice reaches the end of the page, the next page slides in from the right (production phone page slide); the voice does not pause.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F244", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 3}, "audio": {"status": "playing", "time": 109, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f245"></a>
### F245 — end-p-book-rest

[picture](../frames/10-audio/F245-end-p-book-rest.png) · phone 390x844 · phone · theme Book · edition original-en · **new** · S5 audio · compare: pixel

Caption on the board: "Chapter end"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, last page of chapter 1 during the rest: the final lines in the trail, ⁂, "summary · next chapter →"; bar scrubber full, "14:12 / 14:12".

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** As F235 on the phone.

**Reach it.** As F235 on the phone.

**Change.** Points 1–2 under Change in [F235](#f235).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "summary · next chapter →" | new | As above. |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Wording rulings.** As [F213](#f213).

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F245", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"paragraph": 14}, "audio": {"status": "playing", "time": 852, "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- The voice has reached the chapter's end and is in its 2000 ms rest (../DESIGN-RULES.md 13.8): `time` equals `duration`.

<a id="f246"></a>
### F246 — end-p-book-title

[picture](../frames/10-audio/F246-end-p-book-title.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Next chapter"

**Erratum.** "⁂ primer · summary" (rule 8.2). "ai narration · the carpet-bag": the label names the chapter being read (rule 13.1). Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, first page of chapter 2: "CHAPTER 2." in the trail, "The" of "The Carpet-Bag." washed; bar scrubber at the start, "0:01 / 9:04". (The bar label in the frame still reads "LOOMINGS"; it must read "THE CARPET-BAG".)

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** As F236 on the phone.

**Reach it.** As F236 on the phone.

**Change.** Everything under Change in [F236](#f236).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. The picture draws "⁂primer for chapter 2". |
| "ai narration · loomings" | production | app/src/lab/labCopy.ts:70 aiNarration. As above. |

**Wording rulings.**

- The next chapter's head line is "⁂ primer · summary" (../DESIGN-RULES.md 8.2). The frame's "⁂ primer for chapter 2" is the earlier wording and loses.
- Bar label "ai narration · the carpet-bag" wins over the frame's stale "ai narration · loomings".

**Data.** As [F213](#f213).

**Fixture.** `{"id": "F246", "book": "moby-dick", "chapter": 2, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "playing", "time": 1, "duration": 544, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- The voice is reading the chapter title of the next chapter (first clip).

<a id="f247"></a>
### F247 — end-p-book-end

[picture](../frames/10-audio/F247-end-p-book-end.png) · phone 390x844 · phone · theme Book · edition original-en · **new** · S5 audio · compare: pixel

Caption on the board: "End of the book"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone at the end of the Epilogue: the last page in the trail, ⁂ at its foot; bar: ▶, "THE END · MOBY-DICK" over "↺ REPLAY · BACK TO LIBRARY", "1×", settings.

**Code.**

- app/src/lab/useLabListen.ts:176, :227 nextChapterAudio, :977 and :1251 (the chapter boundary is "a clip boundary like any other": no pause), :216 titleClip, :1681-1687 includeTitleAtChapterStart
- app/src/lab/LabChapterEnd.tsx:30-50
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** As F237 on the phone.

**Reach it.** As F237 on the phone.

**Change.** Everything under Change in [F237](#f237).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "the end · moby-dick" | new |  |
| "replay" | new |  |
| "back to library" | production | app/src/i18n/readerCopy.ts:110 top.backToLibrary. production spells it "Back to library" |

**Wording rulings.**

- "the end · moby-dick", "replay", "back to library" are new copy.

**Data.**

- As F237.

**Fixture.** `{"id": "F247", "book": "moby-dick", "chapter": 136, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"paragraph": 2}, "audio": {"status": "ended", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- Chapter 136 is the Epilogue, the last chapter of Moby-Dick (135 numbered chapters plus the Epilogue). Check the number against the edition file.
- The last chapter has ended: the ribbon shows the end-of-book line (../spec/INTERACTION.md R-141).

<a id="f248"></a>
### F248 — n8-s-guest

[picture](../frames/10-audio/F248-n8-s-guest.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "5 minutes a day"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread, signed out, limit reached: left page in the trail, "water," on the right page washed; ribbon: back, ▶, forward, "5 FREE MINUTES USED TODAY · CREATE A FREE ACCOUNT", "1×", settings.

**Code.**

- app/src/lab/useLabListenTrial.ts:25-93 (five minutes a day; at the limit: pause after the sentence, open the account sheet)
- app/src/lab/labListenTrial.ts LISTEN_TRIAL_SECONDS, listenTrialUsedToday()
- app/src/lab/LabApp.tsx:5487 (second attempt the same day opens the account prompt)
- app/src/lab/labAccountPrompt.ts:8-17
- app/src/lab/labCopy.ts:78 accountTitleAudio, :82 accountBodyAudio, :84 accountCreate
- app/src/lab/LabAccountPrompt.tsx

**Condition in code.** `!signedIn` and `listenTrialUsedToday()`; production sets `accountPrompt = { action: "audio" }`.

**Reach it.** Signed out: listen for five minutes in one day.

**Change.**

1. Signed out, five minutes used today: the voice pauses at the end of its sentence (production rule) and the ribbon shows, in place of the label, scrubber and time: "5 FREE MINUTES USED TODAY · CREATE A FREE ACCOUNT" (the second part underlined: opens sign-up). The disc shows ▶; pressing it opens the same sign-up.
2. This line replaces production's account sheet ("Create a free account to keep listening") as the first thing shown. No Premium wording, no lock icon.
3. The trail and wash stay where the voice stopped.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "5 free minutes used today" | new |  |
| "create a free account" | production | app/src/lab/labCopy.ts:97 savePlaceLink |

**Wording rulings.**

- "5 free minutes used today · create a free account" is new copy; it wins over production's sheet title "Create a free account to keep listening" for this state.

**Data.** None.

**Fixture.** `{"id": "F248", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"page": 1}, "audio": {"status": "trial-ended", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f249"></a>
### F249 — n8-p-guest

[picture](../frames/10-audio/F249-n8-p-guest.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone, signed out, limit reached: trail up to "regulating"; bar: back, ▶, forward, "5 FREE MINUTES USED TODAY" over "· CREATE A FREE ACCOUNT", "1×", settings; header shows ■.

**Code.** As [F248](#f248).

**Condition in code.** `!signedIn` and `listenTrialUsedToday()`; production sets `accountPrompt = { action: "audio" }`.

**Reach it.** Signed out: listen for five minutes in one day.

**Change.** Everything under Change in [F248](#f248).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "5 free minutes used today" | new |  |
| "create a free account" | production | app/src/lab/labCopy.ts:97 savePlaceLink |

**Wording rulings.** As [F248](#f248).

**Data.** None.

**Fixture.** `{"id": "F249", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"account": "guest", "place": {"page": 0}, "audio": {"status": "trial-ended", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f250"></a>
### F250 — r8-audio-guest-d

[picture](../frames/10-audio/F250-r8-audio-guest-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Orion and Eve need an account"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Audio settings over the dimmed spread, signed out: VOICE rows Helios male (✓), Ara female, Orion "with an account" (greyed), Eve "with an account" (greyed); SPEED tray with 1× checked; "Every voice is AI narration."

**Code.**

- app/src/lab/LabV2Sheet.tsx:80-82 (signed out: Orion and Eve need an account), :284-312 voiceRows
- app/src/lab/LabV2Sheet.guestVoices.test.tsx
- app/src/lab/labAccountPrompt.ts:12-17

**Condition in code.** `superSheet === "audio"` and `!signedIn`.

**Reach it.** Signed out: t -> Audio settings.

**Change.**

1. Signed out: the Orion and Eve rows are greyed and show "with an account" at the right in place of male / female; clicking one opens sign-up. Helios and Ara work as usual.
2. Rest of the sheet as F168 (speed tray, "Every voice is AI narration.").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "Audiobook version" | production | app/src/i18n/readerCopy.ts:54 sheet.audiobookVersion |
| "Follow main version" | production | app/src/i18n/readerCopy.ts:83 sheet.followMain |
| "VOICE" | production | app/src/i18n/readerCopy.ts:100 sheet.voice. production spells it "Voice" |
| "Helios" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "male" | production | app/src/i18n/readerCopy.ts:102 sheet.male. production spells it "Male" |
| "Ara" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "female" | production | app/src/i18n/readerCopy.ts:101 sheet.female. production spells it "Female" |
| "with an account" | new |  |
| "Eve" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "SPEED" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |
| "Every voice is AI narration." | new | One line under the voice list; "AI narration" is production's term (labCopy.ts:70). |

**Wording rulings.**

- "with an account" is new copy.

**Data.** None.

**Fixture.** `{"id": "F250", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"audio-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"audio-settings\"]"}]}}`

<a id="f251"></a>
### F251 — r8-audio-guest-p

[picture](../frames/10-audio/F251-r8-audio-guest-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Phone"

**Erratum.** Eleven rows (0.5× to 3× in steps of 0.25), fastest at the top, the same list in the tray, in Audio settings and on the phone (rule 13.2). See ../ERRATA.md.

**Shows.** Phone bottom card "← Audio settings ×", signed out: the same four voice rows with Orion and Eve greyed "with an account", the speed tray, the foot note.

**Code.**

- app/src/lab/LabV2Sheet.tsx:80-82 (signed out: Orion and Eve need an account), :284-312 voiceRows
- app/src/lab/LabV2Sheet.guestVoices.test.tsx
- app/src/lab/labAccountPrompt.ts:12-17

**Condition in code.** As F250 on the phone.

**Reach it.** Signed out, phone: t -> Audio settings.

**Change.** Everything under Change in [F250](#f250).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "Audio settings" | production | app/src/i18n/readerCopy.ts:39 menu.audioSettings |
| "Audiobook version" | production | app/src/i18n/readerCopy.ts:54 sheet.audiobookVersion |
| "Follow main version" | production | app/src/i18n/readerCopy.ts:83 sheet.followMain |
| "VOICE" | production | app/src/i18n/readerCopy.ts:100 sheet.voice. production spells it "Voice" |
| "Helios" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "male" | production | app/src/i18n/readerCopy.ts:102 sheet.male. production spells it "Male" |
| "Ara" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "female" | production | app/src/i18n/readerCopy.ts:101 sheet.female. production spells it "Female" |
| "with an account" | new |  |
| "Eve" | production | app/src/worker/routes/narration.ts:192 (voice label from /api/narration/voices) |
| "SPEED" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY. production spells it "Speed" |
| "Every voice is AI narration." | new | As above. |

**Wording rulings.**

- "with an account" is new copy.

**Data.** None.

**Fixture.** `{"id": "F251", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"account": "guest", "place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"audio-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"audio-settings\"]"}]}}`

<a id="wrong"></a>
## When things go wrong (`wrong`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F252](#f252) | ai-fail-sp | two-page spread | restyle | S4 |
| [F253](#f253) | ai-busy-mr | margin reader | restyle | S4 |
| [F254](#f254) | ai-fail-p | phone | restyle | S4 |
| [F255](#f255) | ai-save-sp | two-page spread | changed | S4 |
| [F256](#f256) | r8-chat-fail-d | two-page spread | restyle | S4 |
| [F257](#f257) | r8-chat-busy-p | phone | restyle | S4 |
| [F258](#f258) | r8-talk-lost-d | two-page spread | changed | S4 |
| [F259](#f259) | r8-talk-mic-d | two-page spread | changed | S4 |
| [F260](#f260) | r8-talk-lost-p | phone | changed | S4 |
| [F261](#f261) | r8-talk-mic-p | phone | changed | S4 |
| [F262](#f262) | n8-s-limit | two-page spread | changed | S5 |
| [F263](#f263) | n8-s-changed | two-page spread | changed | S5 |
| [F264](#f264) | n8-s-nostart | two-page spread | changed | S5 |
| [F265](#f265) | n8-m-stalled | margin reader | changed | S5 |
| [F266](#f266) | n8-p-unch | phone | changed | S5 |
| [F267](#f267) | n8-p-uned | phone | changed | S5 |
| [F268](#f268) | ai-off-sp | two-page spread | changed | S4 |
| [F269](#f269) | r8-off-chat-p | phone | changed | S4 |
| [F270](#f270) | n8-p-offline | phone | changed | S5 |
| [F271](#f271) | e-offline | two-page spread, full screen (no top bar) | new | S6 |
| [F272](#f272) | e-loading | two-page spread | changed | S1 |
| [F273](#f273) | err-ed-sp | two-page spread | changed | S7 |
| [F274](#f274) | err-ch-p | phone | changed | S7 |

<a id="f252"></a>
### F252 — ai-fail-sp

[picture](../frames/11-wrong/F252-ai-fail-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Could not be loaded"

**Shows.** Two-page spread with an explain card hanging from the header over the right page: label "explain", ×, the italic grey line "The answer could not be loaded. Please try again." and the teal action "try again"; the ask field stays at the card's foot.

**Code.**

- app/src/lab/labCompanion.ts:297-311 class LabChatError ("The answer service is busy. Please try again shortly." :306, "The answer was interrupted. Please try again." :309)
- app/src/i18n/readerCopy.ts:186-188 card.tryAgain "Try again", card.retry "Retry", card.loadFailed "The answer could not be loaded. Please try again."
- app/src/lab/marginPhone/LabPhoneCards.tsx:126-160 PhoneStreamAnswer (status "error" :146, retry button `lab-phone-card-retry`)
- app/src/lab/sharedReader/LabDesktopCard.tsx:67-74 (desktop card body states)
- app/src/lab/useLabAsk.ts (turn status, notice)

**Condition in code.** Card answer status "error".

**Reach it.** Fixture: make /api/chat fail (block the request in the browser dev tools), then select a sentence and press Explain.

**Change.**

1. Keep the card open in its place with its label and × . In place of the answer set the error sentence in italic grey serif (#6a6256), 15.5 px, and after it the action "try again" in teal small caps (#1f4a5c).
2. "try again" re-sends the same request (production retry handler). The quoted passage and any typed question stay.
3. No toast, no banner, no icon, no separate dialog (../spec/INTERACTION.md R-182, R-183).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "The answer could not be loaded. Please try again." | production | app/src/i18n/readerCopy.ts:188 card.loadFailed |
| "try again" | production | app/src/i18n/readerCopy.ts:186 card.tryAgain. production spells it "Try again" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Wording rulings.**

- "try again" is production's card.tryAgain "Try again" set in small caps.

**Data.** None.

**Fixture.** `{"id": "F252", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "ai": {"kind": "explain", "mode": "error", "error": "server"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"2\"]", "from": 527, "to": 543}, {"do": "click", "target": "[data-testid=\"nr-selection-explain\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f253"></a>
### F253 — ai-busy-mr

[picture](../frames/11-wrong/F253-ai-busy-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Busy"

**Shows.** Margin reader with three earlier margin cards (your note, explain, ask) and an open "⁂ ask" card: the question "What magic does he mean?", then "The answer service is busy. Please try again shortly." and "try again".

**Code.** As [F252](#f252).

**Condition in code.** Card answer status "error" with error type `overloaded_error` (labCompanion.ts:306).

**Reach it.** Fixture: make /api/chat fail (block the request in the browser dev tools), then select a sentence and press Explain.

**Change.** Everything under Change in [F252](#f252).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "The answer service is busy. Please try again shortly." | production | app/src/lab/labCompanion.ts:306 |
| "try again" | production | app/src/i18n/readerCopy.ts:186 card.tryAgain. production spells it "Try again" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F252](#f252).

**Data.** None.

**Fixture.** `{"id": "F253", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"routes": {"/api/lab-chat": 429}, "ai": {"kind": "ask", "mode": "error", "error": "server"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}, {"do": "key", "key": "Enter"}]}}`

- "Busy" is the Worker's 429/503 answer: set `routes` for the AI route to 429.

<a id="f254"></a>
### F254 — ai-fail-p

[picture](../frames/11-wrong/F254-ai-fail-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Interrupted, phone"

**Shows.** Phone with a bottom card "⁂ ask ×": the question "What magic does he mean?", then "The answer was interrupted. Please try again." and "try again"; the sentence "There is magic in it." stays marked on the page; foot "page 4 of 20 · 16% of chapter".

**Code.** As [F252](#f252).

**Condition in code.** Card answer status "error" after a stream that ended early (labCompanion.ts:309).

**Reach it.** Fixture: make /api/chat fail (block the request in the browser dev tools), then select a sentence and press Explain.

**Change.** Everything under Change in [F252](#f252).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 20 · 16% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "The answer was interrupted. Please try again." | production | app/src/lab/labCompanion.ts:309 |
| "try again" | production | app/src/i18n/readerCopy.ts:186 card.tryAgain. production spells it "Try again" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Wording rulings.** As [F252](#f252).

**Data.** None.

**Fixture.** `{"id": "F254", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 3}, "ai": {"kind": "ask", "mode": "interrupted", "error": "server", "chars": 180}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213, "via": "range"}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}, {"do": "key", "key": "Enter"}]}}`

- The answer stops mid-stream: after 180 characters the route fails (`ai.mode` "interrupted").

<a id="f255"></a>
### F255 — ai-save-sp

[picture](../frames/11-wrong/F255-ai-save-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Kept on this device only"

**Shows.** Two-page spread with an explain card that has its answer ("Indoor walls: people shut in at work all week."), and under it the italic line "Kept on this device only: it could not be saved to your account." with the actions "retry saving" and "copy".

**Code.**

- app/src/lab/useLabAsk.ts:456 notice "This card could not be saved on this device. Copy it before leaving the reader."
- app/src/i18n/readerCopy.ts:191 card.copy "Copy"
- app/src/lab/useLabAsk.ts:440-460 (card save: writeLabBookChat(), failCardSave(), `cardSaveFailure`)
- app/src/components/reader/ContextualExplainCard.tsx:107 `lab-contextual-save-error` "This answer is here for now. It could not be saved on this device. Copy it before leaving the reader."

**Condition in code.** The answer arrived but writing the card to the account failed (cloud commit rejected or offline). Production today only reports a failed local save.

**Reach it.** Fixture: signed-in reader, block the Supabase request, press Explain.

**Change.**

1. When the cloud write of a card fails, keep the card on the device and say so under the answer: "Kept on this device only: it could not be saved to your account." (italic grey), then "retry saving" and "copy" in teal small caps.
2. "retry saving" repeats the cloud write; on success the line leaves. "copy" copies the answer text (production card copy).
3. Production's notice "This card could not be saved on this device. Copy it before leaving the reader." stays for the case where the local save fails; set it in the same place and style, with "copy" alone.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Kept on this device only: it could not be saved to your account." | new | Replaces production's notice "This card could not be saved on this device. Copy it before leaving the reader." for the case where the device copy succeeded and the account write failed (useLabAsk.ts:438-460). |
| "retry saving" | new |  |
| "copy" | production | app/src/i18n/readerCopy.ts:146 more.copy. production spells it "Copy" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Wording rulings.**

- "Kept on this device only: it could not be saved to your account." and "retry saving" are new copy.
- "copy" is production's card.copy "Copy".

**Data.**

- Per card: a "not yet in the account" flag from the cloud write result (the card sync already knows; it is not exposed to the card view today).

**Fixture.** `{"id": "F255", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "routes": {"/rest/v1/rpc/commit_user_data": 500}, "ai": {"kind": "explain", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

- The card answers and is kept on the device, then the account write fails: the Supabase `commit_user_data` call answers 500 (cards are stored with chat history: useLabAsk.ts:438-460, labChatHistory.ts).

<a id="f256"></a>
### F256 — r8-chat-fail-d

[picture](../frames/11-wrong/F256-r8-chat-fail-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Chat could not answer"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Chat panel on the spread: two answered questions, then the third question "Is Ishmael serious about the pistol and ball?" and under it "The answer was interrupted. Please try again. · try again"; the ask field stays below.

**Code.**

- app/src/lab/LabAskPane.tsx:602 lab-ask-pane, :606 resizer, :614 close, :630-683 thread (lab-ask-thread, lab-ask-older "{n} earlier messages", lab-ask-location dividers, lab-ask-turn-user, lab-ask-history-passage, lab-ask-turn-assistant, lab-ask-pending, lab-ask-lookup), :484-582 composer (lab-ask-input, lab-ask-mic, lab-ask-voice, lab-ask-send)
- app/src/lab/LabApp.tsx:7174-7175 composerPlaceholder "Ask about {chapter}…", desktopCompanion "chat" | "talk"
- app/src/lab/useLabAsk.ts, labAsk.ts, readingChatTurns.ts
- app/src/lab/labCopy.ts:41-45
- app/src/lab/LabAskPane.test.tsx, LabAskPane.thread.test.tsx, LabAskPane.desktopBehavior.test.tsx, LabApp.noChatPill.test.tsx, LabApp.chatReturnPlace.test.tsx
- app/src/lab/LabAskPane.tsx:467 `lab-ask-notice` with the "Try again" button

**Condition in code.** Chat turn failed: `ask.notice` set and the last turn has no answer.

**Reach it.** Open chat from the t menu, block /api/chat, send a question.

**Change.**

1. In chat the error is one line under the failed question: the sentence in italic grey, " · ", then "try again" in teal small caps. The question stays in the thread; the field stays usable.
2. "try again" re-sends the same request (production retry handler). The quoted passage and any typed question stay.
3. No toast, no banner, no icon, no separate dialog (../spec/INTERACTION.md R-182, R-183).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "The answer was interrupted. Please try again." | production | app/src/lab/labCompanion.ts:309 |
| "try again" | production | app/src/i18n/readerCopy.ts:186 card.tryAgain |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Wording rulings.** As [F252](#f252).

**Data.** None.

**Fixture.** `{"id": "F256", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "chat": "moby-ch1-2-turns", "ai": {"kind": "ask", "mode": "error", "error": "server"}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}, {"do": "type", "target": "[data-testid=\"nr-chat-input\"]", "text": "Is Ishmael serious about the pistol and ball?"}, {"do": "key", "key": "Enter"}]}}`

<a id="f257"></a>
### F257 — r8-chat-busy-p

[picture](../frames/11-wrong/F257-r8-chat-busy-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "Chat busy, phone"

**Erratum.** After the failure the thread scrolls so the line is in view (designer default; the change is listed in this block). See ../ERRATA.md.

**Shows.** Phone chat card ("⁂ chat ×", "chapter 1 — loomings") with the conversation; the last question shown is "Who are the Manhattoes?" and the busy line sits below the card's fold (scroll to see it).

**Code.**

- app/src/lab/LabAskPane.tsx:602 lab-ask-pane, :606 resizer, :614 close, :630-683 thread (lab-ask-thread, lab-ask-older "{n} earlier messages", lab-ask-location dividers, lab-ask-turn-user, lab-ask-history-passage, lab-ask-turn-assistant, lab-ask-pending, lab-ask-lookup), :484-582 composer (lab-ask-input, lab-ask-mic, lab-ask-voice, lab-ask-send)
- app/src/lab/LabApp.tsx:7174-7175 composerPlaceholder "Ask about {chapter}…", desktopCompanion "chat" | "talk"
- app/src/lab/useLabAsk.ts, labAsk.ts, readingChatTurns.ts
- app/src/lab/labCopy.ts:41-45
- app/src/lab/LabAskPane.test.tsx, LabAskPane.thread.test.tsx, LabAskPane.desktopBehavior.test.tsx, LabApp.noChatPill.test.tsx, LabApp.chatReturnPlace.test.tsx
- app/src/lab/LabAskPane.tsx:467 `lab-ask-notice`

**Condition in code.** As F256 with error type `overloaded_error`.

**Reach it.** Phone: open chat, block /api/chat with a 529 reply, send a question.

**Change.**

1. Phone: same line as F256 ("The answer service is busy. Please try again shortly. · try again") under the failed question. After the failure the thread scrolls so the line is in view (designer default: the frame shows the card before that scroll).
2. "try again" re-sends the same request (production retry handler). The quoted passage and any typed question stay.
3. No toast, no banner, no icon, no separate dialog (../spec/INTERACTION.md R-182, R-183).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Wording rulings.** As [F252](#f252).

**Data.** None.

**Fixture.** `{"id": "F257", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "chat": "moby-ch1-3-turns", "routes": {"/api/lab-chat": 429}, "ai": {"kind": "ask", "mode": "error", "error": "server"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"chat\"]"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

- The last question in the canned chat is sent again so the busy answer (HTTP 429) shows: write the type and Enter steps on `nr-chat-input` once the canned file `moby-ch1-3-turns` fixes the question text.

<a id="f258"></a>
### F258 — r8-talk-lost-d

[picture](../frames/11-wrong/F258-r8-talk-lost-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Connection lost: reconnect"

**Erratum.** Production's "Disconnected" (rule 12.1). No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk panel on the spread after the call dropped: faint orb, the heading "Connection lost", the line "Microphone disconnected. Reconnect to continue.", an ink pill "Reconnect" and the red disc "End".

**Code.**

- app/src/lab/LabVoiceDesktop.tsx:87-170 LabVoiceDesktopPanel (lab-voice-panel, -context, -minimize, -status, -notice), :172-243 LabVoicePill (minimised)
- app/src/lab/LabVoiceCall.tsx:114-140 phone call (lab-call, lab-call-status, lab-call-notice)
- app/src/lab/labVoiceCall.ts:19-51 LabCallStatus and LAB_CALL_COPY
- app/src/lab/VoiceOrb.tsx
- app/src/lab/LabTalkSpeedControl.tsx, labTalkSpeed.ts
- app/src/lab/LabApp.tsx:8590 <LabVoiceDesktopPanel>, :8968 <LabVoiceCall>
- app/src/lab/LabVoiceDesktop.test.tsx, LabVoiceCall.test.tsx, LabApp.voiceCall.test.tsx, LabApp.guestTalk.test.tsx
- docs/voice-grok-2026-09-18.md
- app/src/voice/GrokVoiceSessionController.ts:385 "Microphone disconnected. Reconnect to continue."
- app/src/voice/microphoneRequest.ts:24 "Microphone access is blocked. Allow the microphone for this site in your browser settings, then tap Talk again." (:31 no microphone found)
- app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY (disconnected "Disconnected", reconnect "Reconnect", end "End")
- app/src/lab/LabVoiceDesktop.tsx:106-233 (`view.showReconnect` :108)

**Condition in code.** Call status "disconnected" with `view.showReconnect` true.

**Reach it.** Start Talk, then pull the microphone (or switch the input device off).

**Change.**

1. Restyle the disconnected call: orb at 30% opacity, heading in italic serif, the controller's message under it in grey, then the ink pill "Reconnect" and the red "End" disc. Mute and Speed are hidden.
2. Heading: production's status word "Disconnected" (LAB_CALL_COPY.disconnected). The frame draws "Connection lost"; production's wording wins (../DESIGN-RULES.md 12.1).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Disconnected" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.disconnected. Production's status word wins (../DESIGN-RULES.md 12.1). The picture draws "Connection lost". |
| "Microphone disconnected. Reconnect to continue." | production | app/src/voice/GrokVoiceSessionController.ts:385 |
| "Reconnect" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.reconnect |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Wording rulings.**

- Heading: production's "Disconnected" wins over the frame's "Connection lost" (../DESIGN-RULES.md 12.1: production's wording where production has a string).
- "Microphone disconnected. Reconnect to continue.", "Reconnect" and "End" are production strings.

**Data.** None.

**Fixture.** `{"id": "F258", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "talk": {"status": "error", "caption": "Microphone disconnected. Reconnect to continue."}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

- `talk.status: "error"` here means the call dropped with the reconnect offer (production call status "disconnected").

<a id="f259"></a>
### F259 — r8-talk-mic-d

[picture](../frames/11-wrong/F259-r8-talk-mic-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Microphone blocked"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk panel on the spread with no orb: heading "Microphone access is blocked", body "Allow the microphone for this site in your browser settings, then tap Talk again.", red disc "Close".

**Code.** As [F258](#f258).

**Condition in code.** `requestMicrophone()` rejected with NotAllowedError; the call never starts.

**Reach it.** Block the microphone for the site in the browser, then choose Talk in the t menu.

**Change.**

1. Microphone blocked: no orb. Split production's one sentence in two: heading "Microphone access is blocked" (italic serif) and body "Allow the microphone for this site in your browser settings, then tap Talk again." (grey). One red disc under it labelled "Close".
2. "Close" ends the Talk panel (production end handler). No Reconnect pill: the reader must change the browser setting first.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Microphone access is blocked" | production | app/src/voice/microphoneRequest.ts:24 (first sentence, as the heading) |
| "Allow the microphone for this site in your browser settings, then tap Talk again." | production | app/src/voice/microphoneRequest.ts:24 (second sentence) |
| "Close" | production | app/src/i18n/readerCopy.ts:50 sheet.close |

**Wording rulings.**

- Both lines are production's microphoneRequest.ts:24 sentence, split at the first full stop. Production wording wins unchanged.
- "Close" is new for this disc (production labels it "End").

**Data.** None.

**Fixture.** `{"id": "F259", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "talk": {"status": "mic-denied"}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f260"></a>
### F260 — r8-talk-lost-p

[picture](../frames/11-wrong/F260-r8-talk-lost-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Phone"

**Erratum.** Production's "Disconnected" (rule 12.1). See ../ERRATA.md.

**Shows.** Phone bottom card "⁂ talk ×": faint orb, "Connection lost", "Microphone disconnected. Reconnect to continue.", ink pill "Reconnect", red disc "End".

**Code.** As [F258](#f258).

**Condition in code.** As F258, phone (`LabVoiceCall`).

**Reach it.** Phone: start Talk, then disconnect the headset microphone.

**Change.**

1. Phone: Talk is a bottom card (see F198 block). Same content as F258.
2. Heading: production's "Disconnected" (the frame draws "Connection lost"; production wins).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Disconnected" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.disconnected. Production's status word wins (../DESIGN-RULES.md 12.1). The picture draws "Connection lost". |
| "Microphone disconnected. Reconnect to continue." | production | app/src/voice/GrokVoiceSessionController.ts:385 |
| "Reconnect" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.reconnect |
| "End" | production | app/src/lab/labVoiceCall.ts:19-51 LAB_CALL_COPY.end |

**Wording rulings.**

- Heading: production's "Disconnected" wins over the frame's "Connection lost".

**Data.** None.

**Fixture.** `{"id": "F260", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "talk": {"status": "error"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

- `talk.status: "error"` here means the call dropped with the reconnect offer (production call status "disconnected").

<a id="f261"></a>
### F261 — r8-talk-mic-p

[picture](../frames/11-wrong/F261-r8-talk-mic-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Phone, microphone"

**Shows.** Phone bottom card "⁂ talk ×" with no orb: "Microphone access is blocked", "Allow the microphone for this site in your browser settings, then tap Talk again.", red disc "Close".

**Code.** As [F258](#f258).

**Condition in code.** As F259, phone.

**Reach it.** Phone: block the microphone for the site, tap Talk.

**Change.** Everything under Change in [F259](#f259).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "Microphone access is blocked" | production | app/src/voice/microphoneRequest.ts:24 (first sentence, as the heading) |
| "Allow the microphone for this site in your browser settings, then tap Talk again." | production | app/src/voice/microphoneRequest.ts:24 (second sentence) |
| "Close" | production | app/src/i18n/readerCopy.ts:50 sheet.close |

**Wording rulings.**

- Both lines are production's microphoneRequest.ts:24 sentence, split at the first full stop. Production wording wins unchanged.
- "Close" is new for this disc (production labels it "End").

**Data.** None.

**Fixture.** `{"id": "F261", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "talk": {"status": "mic-denied"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f262"></a>
### F262 — n8-s-limit

[picture](../frames/11-wrong/F262-n8-s-limit.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Daily limit reached"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread; the ribbon at the foot of the book reads "DAILY NARRATION LIMIT REACHED · KEEP READING" between the transport and the speed pill.

**Code.**

- app/src/lab/LabApp.tsx:8634-8642 inline row `lab-narration-error` (message, `lab-narration-retry` "Retry", dismiss ×)
- app/src/lab/LabApp.tsx:8911-8914 `lab-audio-unavailable` (chapter / edition has no audio)
- app/src/lab/useLabListen.ts:2054 "Audio stopped loading. Tap Retry to resume." (reason `stalled`); error reasons `budget_exhausted`, `text_mismatch`
- app/src/lab/labNarration.ts:307 (edition without audio)
- app/src/lab/LabApp.tsx:3942-3955 pausedTransportVisible, audioBarActive (phone), desktopAudioBarActive
- app/src/lab/LabApp.tsx:8733-8765 desktop dock `lab-desktop-audio-dock` (speed `lab-hearing-speed`, back 15 `lab-hearing-back`, play/pause `lab-hearing-pause`, forward 30 `lab-hearing-forward`, title, `lab-audio-ai-label` "{edition} · AI narration", chapter slider, Talk `lab-audio-talk`, dismiss)

**Condition in code.** `listen.error` with reason `budget_exhausted` (production text "Daily narration limit reached.").

**Reach it.** Fixture: make the narration endpoint answer 429 with reason budget_exhausted, press ▶.

**Change.**

1. Narration errors are one line in the audio ribbon, not a row over the page. The ribbon stays; the label, scrubber and time are replaced by the message in spaced small caps (paper colour at 70%), " · ", then the action as underlined small caps. The disc shows ▶.
2. The trail and the wash on the text stay where the voice stopped. The speed pill and the settings icon stay. Remove the inline row `lab-narration-error` and its ×.
3. Message "daily narration limit reached"; action "keep reading" closes the ribbon.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "daily narration limit reached" | production | app/src/lab/LabApp.tsx:8637. Production's "Daily narration limit reached." in the ribbon's lowercase, no full stop. |
| "keep reading" | production | app/src/lab/labCopy.ts:83 accountKeepReading. production spells it "Keep reading" |

**Wording rulings.**

- "Daily narration limit reached." is production's string (without the full stop in the ribbon). "keep reading" is new copy.

**Data.** None.

**Fixture.** `{"id": "F262", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "audio": {"status": "error", "duration": 852, "speed": 1, "error": "budget_exhausted"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- Narration error "budget_exhausted" (`audio.error`; production codes in useLabListen.ts).

<a id="f263"></a>
### F263 — n8-s-changed

[picture](../frames/11-wrong/F263-n8-s-changed.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Passage changed"

**Erratum.** Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread; the ribbon reads "PASSAGE CHANGED · RELOAD TO PLAY".

**Code.** As [F262](#f262).

**Condition in code.** `listen.error` with reason `text_mismatch` (production text "Passage changed. Reload to play.").

**Reach it.** Fixture: narration endpoint answers with reason text_mismatch.

**Change.** Points 1–2 under Change in [F262](#f262), then:

3. Message "passage changed"; action "reload to play" reloads the reader at the same place (`window.location.reload()` after the position is saved).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "passage changed" | production | app/src/lab/LabApp.tsx:8638. First half of production's "Passage changed. Reload to play." |
| "reload to play" | production | app/src/lab/LabApp.tsx:8638. Second half of the same production string, as the action. |

**Wording rulings.**

- Production's "Passage changed. Reload to play." split into message and action. Production wording wins.

**Data.** None.

**Fixture.** `{"id": "F263", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "audio": {"status": "error", "duration": 852, "speed": 1, "error": "text_mismatch"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- Narration error "text_mismatch" (`audio.error`; production codes in useLabListen.ts).

<a id="f264"></a>
### F264 — n8-s-nostart

[picture](../frames/11-wrong/F264-n8-s-nostart.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Could not start"

**Erratum.** Production's words: "audio couldn’t start · retry" (rule 13.9). Opacity 1 (rule 2.3). Shadow `0 30px 60px rgba(0,0,0,.55)`; sheen from `rgba(255,240,210,.09)` (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread; the ribbon reads "AUDIO COULD NOT START · TRY AGAIN".

**Code.** As [F262](#f262).

**Condition in code.** `listen.error` set, no specific reason (production text "Audio couldn’t start." with a Retry button).

**Reach it.** Fixture: block the narration endpoint, press ▶.

**Change.** Points 1–2 under Change in [F262](#f262), then:

3. Message "audio couldn’t start"; action "retry" calls production's retry (`lab-narration-retry` handler).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "audio couldn’t start" | production | app/src/lab/LabApp.tsx:8640. Production's "Audio couldn’t start." in the ribbon's lowercase, no full stop. Production's "Audio couldn’t start." in the ribbon's lowercase small caps, no full stop (../DESIGN-RULES.md 13.9). The picture draws "audio could not start". |
| "retry" | production | app/src/lab/LabApp.tsx:8641 ("Retry"). Production's "Retry" wins (../DESIGN-RULES.md 13.9). The picture draws "try again". |

**Wording rulings.**

- Production's "Audio couldn’t start." and "Retry" win over the frame's "audio could not start · try again" (../DESIGN-RULES.md 13.9).

**Data.** None.

**Fixture.** `{"id": "F264", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "audio": {"status": "error", "duration": 852, "speed": 1, "error": "start_failed"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- Narration error "start_failed" (`audio.error`; production codes in useLabListen.ts).

<a id="f265"></a>
### F265 — n8-m-stalled

[picture](../frames/11-wrong/F265-n8-m-stalled.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Stopped loading"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader; the ribbon at the foot of the sheet reads "AUDIO STOPPED LOADING · RETRY"; the trail on the text stays.

**Code.** As [F262](#f262).

**Condition in code.** `listen.error` with reason `stalled` (useLabListen.ts:2054).

**Reach it.** Play, then cut the network; wait for the stall timeout.

**Change.** Points 1–2 under Change in [F262](#f262), then:

3. Message "audio stopped loading"; action "retry" resumes from the stalled clip (production retry).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "audio stopped loading" | production | app/src/lab/useLabListen.ts:2054. First sentence of production's "Audio stopped loading. Tap Retry to resume." |
| "retry" | production | app/src/lab/LabApp.tsx:8641 ("Retry") |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- Production's "Audio stopped loading. Tap Retry to resume." shortened to message and action; "retry" is production's "Retry".

**Data.** None.

**Fixture.** `{"id": "F265", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"audio": {"status": "error", "time": 148, "duration": 852, "speed": 1, "error": "stalled"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- Narration error "stalled" (`audio.error`; production codes in useLabListen.ts).

<a id="f266"></a>
### F266 — n8-p-unch

[picture](../frames/11-wrong/F266-n8-p-unch.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "No audio for this chapter"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone; the bar at the foot reads "NO AUDIO FOR THIS CHAPTER YET" with a ▶ disc and no other action.

**Code.** As [F262](#f262).

**Condition in code.** Chapter has no narration manifest entry (production `lab-audio-unavailable`, LabApp.tsx:8911-8914).

**Reach it.** Fixture: a chapter whose audio manifest entry is missing; tap ▶.

**Change.** Points 1–2 under Change in [F262](#f262), then:

3. Message "no audio for this chapter yet". No action. The bar leaves after 6 s or on the next tap on the page (designer default).
4. Replaces production's "Audio is temporarily unavailable for this chapter. Other chapters are available. You can keep reading."

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "no audio for this chapter yet" | new |  |

**Wording rulings.**

- Design's "no audio for this chapter yet" replaces production's longer sentence.

**Data.** None.

**Fixture.** `{"id": "F266", "book": "moby-dick", "chapter": 12, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "error", "duration": 852, "speed": 1, "unavailable": "chapter"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- No narration for this chapter (`audio.unavailable`): `/api/narration/ensure` answers "unavailable" for it.

<a id="f267"></a>
### F267 — n8-p-uned

[picture](../frames/11-wrong/F267-n8-p-uned.png) · phone 390x844 · phone · theme Book · edition modern-en · **changed** · S5 audio · compare: pixel

Caption on the board: "No audio for this edition"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone; the bar at the foot reads "NO AUDIO FOR THIS EDITION YET · LISTEN TO THE ORIGINAL".

**Code.** As [F262](#f262).

**Condition in code.** The open edition has no narration and another edition has (labNarration.ts:307).

**Reach it.** Fixture: an edition without audio whose book has audio in the original; tap ▶.

**Change.** Points 1–2 under Change in [F262](#f262), then:

3. Message "no audio for this edition yet"; action "listen to the original" switches the reading edition to the one that has audio, keeps the place (production edition switch), and starts the voice.
4. Replaces production's "Audio is temporarily unavailable for this edition. You can keep reading."

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "no audio for this edition yet" | new |  |
| "listen to the original" | new |  |

**Wording rulings.**

- Design's wording replaces production's sentence. "listen to the original" is new copy.

**Data.**

- none
- Which edition of the book has narration (production narration manifest per edition).

**Fixture.** `{"id": "F267", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "audio": {"status": "error", "duration": 852, "speed": 1, "unavailable": "edition"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

- No narration for this edition (`audio.unavailable`): `/api/narration/ensure` answers "unavailable" for it.

<a id="f268"></a>
### F268 — ai-off-sp

[picture](../frames/11-wrong/F268-ai-off-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Explain needs a connection"

**Shows.** Two-page spread offline: a small card "explain ×" with one italic grey line "Explain needs a connection. You can keep reading." and no ask field.

**Code.**

- app/src/lab/labCopy.ts:71 askUnavailable, :74 offlineCast "You can read this introduction now. Chat needs a connection."
- app/src/lab/LabOfflineRow.tsx:70-72 (download state per book)
- app/src/lab/useLabAsk.ts (offline check before a turn)
- app/public/sw.js (service worker cache of chapters)

**Condition in code.** `navigator.onLine === false` (production checks before sending an AI turn or fetching audio).

**Reach it.** Dev tools: set the network to Offline, select a sentence, press Explain.

**Change.**

1. Offline, an AI action opens its card with one italic grey line and nothing else: "Explain needs a connection. You can keep reading." The same pattern for Evaluate, Counterpoint, Summary and primer, with the action's name first ("Summary needs a connection. You can keep reading.").
2. No ask field, no retry. When the connection returns the line is replaced by the normal card on the next press.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Explain needs a connection. You can keep reading." | new |  |

**Wording rulings.**

- "{Action} needs a connection. You can keep reading." is new copy; it replaces production's labCopy.askUnavailable line for the offline case.

**Data.** None.

**Fixture.** `{"id": "F268", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "network": "offline", "ai": {"kind": "explain", "mode": "error", "error": "offline"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"2\"]", "from": 527, "to": 543}, {"do": "click", "target": "[data-testid=\"nr-selection-explain\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f269"></a>
### F269 — r8-off-chat-p

[picture](../frames/11-wrong/F269-r8-off-chat-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Chat"

**Shows.** Phone offline with the chat card open ("⁂ chat ×"): the field with its placeholder "Ask about Chapter 1 — Loomings…" and under it the line "Chat needs a connection. You can keep reading."

**Code.** As [F268](#f268), plus:

- app/src/lab/LabAskPane.tsx:602 lab-ask-pane, :606 resizer, :614 close, :630-683 thread (lab-ask-thread, lab-ask-older "{n} earlier messages", lab-ask-location dividers, lab-ask-turn-user, lab-ask-history-passage, lab-ask-turn-assistant, lab-ask-pending, lab-ask-lookup), :484-582 composer (lab-ask-input, lab-ask-mic, lab-ask-voice, lab-ask-send)
- app/src/lab/LabApp.tsx:7174-7175 composerPlaceholder "Ask about {chapter}…", desktopCompanion "chat" | "talk"

**Condition in code.** `navigator.onLine === false` (production checks before sending an AI turn or fetching audio).

**Reach it.** Phone, offline: open chat from the t menu.

**Change.**

1. Chat offline: the earlier thread stays readable; the field is shown but disabled (50% opacity); under it the italic grey line "Chat needs a connection. You can keep reading."

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask about Chapter 1 — Loomings…" | production | app/src/lab/LabApp.tsx:7174 composerPlaceholder "Ask about {chapter}…" |
| "Chat needs a connection. You can keep reading." | new |  |

**Wording rulings.**

- "Chat needs a connection." is the second sentence of production's labCopy.offlineCast; "You can keep reading." is production's closing sentence in its audio lines. Both production wordings, joined.

**Data.** None.

**Fixture.** `{"id": "F269", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "network": "offline", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"chat\"]"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f270"></a>
### F270 — n8-p-offline

[picture](../frames/11-wrong/F270-n8-p-offline.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S5 audio · compare: pixel

Caption on the board: "Audio"

**Erratum.** Opacity 1 (rule 2.3). See ../ERRATA.md.

**Shows.** Phone offline after pressing play: the bar at the foot reads "AUDIO NEEDS A CONNECTION · DOWNLOADED CHAPTERS".

**Code.** As [F268](#f268), plus:

- app/src/lab/LabApp.tsx:8634-8642 inline row `lab-narration-error` (message, `lab-narration-retry` "Retry", dismiss ×)
- app/src/lab/LabApp.tsx:8911-8914 `lab-audio-unavailable` (chapter / edition has no audio)

**Condition in code.** `navigator.onLine === false` (production checks before sending an AI turn or fetching audio).

**Reach it.** Phone, offline, chapter not downloaded: tap ▶.

**Change.**

1. Narration errors are one line in the audio ribbon, not a row over the page. The ribbon stays; the label, scrubber and time are replaced by the message in spaced small caps (paper colour at 70%), " · ", then the action as underlined small caps. The disc shows ▶.
2. Message "audio needs a connection"; action "downloaded chapters" opens Contents with the chapters that have downloaded audio in ink and the rest greyed.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "audio needs a connection" | new |  |
| "downloaded chapters" | new |  |

**Wording rulings.**

- Both strings are new copy.

**Data.**

- Per chapter: whether its audio is in the offline cache (the service worker's edition and audio cache `tinct-offline-v3`, app/src/lab/labOfflineBook.ts:19-20).

**Fixture.** `{"id": "F270", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "network": "offline", "audio": {"status": "error", "duration": 852, "speed": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-play\"]"}, {"do": "wait", "for": "[data-testid=\"nr-ribbon\"]"}]}}`

<a id="f271"></a>
### F271 — e-offline

[picture](../frames/11-wrong/F271-e-offline.png) · desktop 1440x900 · two-page spread, full screen (no top bar) · theme Book · edition original-en · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Offline"

**Shows.** Title page of a book that is not downloaded, offline: header "Moby-Dick · Title page ∨"; cover illustration on the left page; on the right "HERMAN MELVILLE", "Moby-Dick", "or, The Whale", the edition pills "original · 1851" and "modern english · ai" (selected), "difficulty ●●○○○", the opening quote, ⁂, "introduction" dimmed, and the line "offline · this book opens when you’re connected · YOUR DOWNLOADED BOOKS"; foot "Title page".

**Code.**

- app/public/lab/library_2/app.js:406-450 (opening overlay: production's nearest state)
- app/src/lab/LabOfflineRow.tsx:70-72
- app/src/lab/LabApp.tsx:8206-8220 `lab-reader-load-error` (what production shows when the chapter fetch fails)

**Condition in code.** New: title page (new, see F005 block) + offline + the book's chapter 1 is not in the cache.

**Reach it.** Fixture: offline, open a book that was never downloaded.

**Change.**

1. On the title page, when the book cannot be opened offline: the "begin" action is replaced by the line "offline · this book opens when you’re connected" in grey small caps, then " · " and the link "your downloaded books" (teal, underlined) that returns to the library filtered to downloaded books.
2. "introduction" is dimmed (40% ink) and not clickable. Edition pills stay but do nothing until online.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | Replaces production "Modern English" plus the tag "AI-generated" (readerCopy.ts:88). Design wins (../DESIGN-RULES.md 15.6). |
| "difficulty ●●○○○" | new | Replaces production's words Easy / Medium / Hard (editionDifficulty.ts:126; sheet.difficulty "Reading difficulty"). |
| "offline · this book opens when you’re connected · your downloaded books" | new |  |
| "your downloaded books" | new |  |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- All three strings are new copy.

**Data.**

- Whether chapter 1 of the chosen edition is in the offline cache.
- Library filter "downloaded books" (production offline rows know the state per book).

**Fixture.** `{"id": "F271", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"network": "offline", "firstVisit": true, "steps": [{"do": "wait", "for": "[data-testid=\"nr-title-page\"]"}]}}`

- The book's text is not stored on the device and the device is offline: the edition file request fails.

<a id="f272"></a>
### F272 — e-loading

[picture](../frames/11-wrong/F272-e-loading.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S1 core reading · compare: pixel

Caption on the board: "Text on its way"

**Shows.** Two-page spread while the next chapter's text is still on its way: the left page is the end of chapter 1; the right page shows "CHAPTER 2.", "The Carpet-Bag." and grey bars in place of the lines; folio 11; foot "Chapter 2 — The Carpet-Bag" and "0% of chapter".

**Code.**

- app/src/lab/LabApp.tsx:2480-2510 (chapter load and its failure path)
- app/src/lab/LabWait.tsx (production wait mark)
- app/src/lab/lab.css:138-143 (resolving state hides the page)

**Condition in code.** Chapter text request pending for more than 400 ms (designer default) while the chapter head is known from the contents data.

**Reach it.** Throttle the network to Slow 3G and turn to chapter 2.

**Change.**

1. While a chapter's text loads, set its head (number and title come from the contents list, already in memory) and draw the lines as bars: 9 px high, 2 px radius, `rgba(32,26,19,.08)`, full measure, at the text's line spacing. A 71 px square in the same colour stands for the initial, and the first three bars sit beside it. The last bar of each paragraph is 70% wide (designer default; F272 draws 94% and 70%). No spinner.
2. The bars are replaced by the text with no motion. Folio and foot are shown as soon as the head is.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- No new copy.

**Data.** None.

**Fixture.** `{"id": "F272", "book": "moby-dick", "chapter": 2, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "routes": {"/data/editions-chapters/moby-dick-original-en/": "hang"}}}`

- The chapter's text never arrives: every request under `/data/editions-chapters/moby-dick-original-en/` hangs (labOfflineBook.ts:61).

<a id="f273"></a>
### F273 — err-ed-sp

[picture](../frames/11-wrong/F273-err-ed-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Edition unavailable"

**Shows.** Two-page spread with a blank left page; centred on the right page: ⁂, "This edition is temporarily unavailable.", the italic line "Your place and your notes are kept.", and the actions "CHOOSE ANOTHER EDITION · RETURN TO THE LIBRARY".

**Code.**

- app/src/lab/LabApp.tsx:8206-8220 `lab-reader-load-error` (message, `readerLoadAction` button "Read it in the {edition}", link "Return to the library")
- app/src/lab/LabApp.tsx:2499 setReaderLoadAction(); :2590 "This edition is temporarily unavailable. Choose another edition from settings or return to the library."
- app/src/lab/LabApp.tsx:5009, :5088 "That chapter is temporarily unavailable. Your current reading place has been preserved."

**Condition in code.** `readerLoadError` set after the edition's chapter fetch failed (LabApp.tsx:2590).

**Reach it.** Fixture: block the edition's chapter JSON, open the book.

**Change.**

1. Set the failure on the page itself: ⁂, the sentence in 19 px serif, an italic grey second line, then the two actions in teal small caps separated by " · ".
2. "choose another edition" opens the edition switcher (production's `readerLoadAction` button switches straight to one edition; replace it by the switcher). "return to the library" is production's link.
3. Sentence: "This edition is temporarily unavailable." Second line: "Your place and your notes are kept." Production's second sentence ("Choose another edition from settings or return to the library.") becomes the two actions.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "This edition is temporarily unavailable." | production | app/src/lab/LabApp.tsx:2590 (first sentence of the load error) |
| "Your place and your notes are kept." | new |  |
| "choose another edition" | new | Action made from production's sentence "Choose another edition from settings or return to the library." (LabApp.tsx:2590). |
| "return to the library" | new | Action made from the same production sentence (LabApp.tsx:2590). |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- "This edition is temporarily unavailable." and "Return to the library" are production strings. "Your place and your notes are kept." and "choose another edition" are new copy.

**Data.** None.

**Fixture.** `{"id": "F273", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"routes": {"/data/editions/moby-dick-original-en.json": 500}}}`

- The edition file fails to load.

<a id="f274"></a>
### F274 — err-ch-p

[picture](../frames/11-wrong/F274-err-ch-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Chapter unavailable, phone"

**Shows.** Phone with the pill "12 · Biographical ∨" and an empty page: ⁂, "That chapter is temporarily unavailable.", italic "Your current reading place has been preserved.", and "TRY AGAIN · BACK TO CHAPTER 4".

**Code.** As [F273](#f273).

**Condition in code.** A jump to another chapter failed to load (LabApp.tsx:5009, :5088); the saved place is still the chapter the reader came from.

**Reach it.** Fixture: block chapter 12's JSON, choose chapter 12 in Contents from chapter 4.

**Change.**

1. Same pattern as F273. Sentence and second line are production's one string split at the full stop.
2. Add two actions: "try again" re-requests the chapter; "back to chapter {n}" returns to the saved place (the chapter and paragraph in the position store, which was never overwritten).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "That chapter is temporarily unavailable." | production | app/src/lab/LabApp.tsx:5009 (first sentence of the load error) |
| "Your current reading place has been preserved." | production | app/src/lab/LabApp.tsx:5009 (second sentence of the load error) |
| "try again" | production | app/src/i18n/readerCopy.ts:186 card.tryAgain. production spells it "Try again" |
| "back to chapter 4" | new |  |

**Wording rulings.**

- Both sentences are production's string. "try again" is card.tryAgain; "back to chapter 4" is new copy.

**Data.** None.

**Fixture.** `{"id": "F274", "book": "moby-dick", "chapter": 12, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "routes": {"/data/editions-chapters/moby-dick-original-en/": 500}}}`

- The chapter file fails to load while the saved place is in chapter 4.

<a id="limits"></a>
## Limits & accounts (`limits`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F275](#f275) | lim-guest-sp | two-page spread | changed | S4 |
| [F276](#f276) | lim-guest-mr | margin reader | changed | S4 |
| [F277](#f277) | lim-guest-p | phone | changed | S4 |
| [F278](#f278) | r8-lim-guest-d | two-page spread | changed | S4 |
| [F279](#f279) | r8-talk-guest-d | two-page spread | changed | S4 |
| [F280](#f280) | r8-talk-guest-p | phone | changed | S4 |
| [F281](#f281) | lim-low-sp | two-page spread | changed | S4 |
| [F282](#f282) | lim-out-mr | margin reader | changed | S4 |
| [F283](#f283) | lim-out-p | phone | changed | S4 |
| [F284](#f284) | r8-lim-low-d | two-page spread | changed | S4 |
| [F285](#f285) | r8-lim-out-d | two-page spread | changed | S4 |
| [F286](#f286) | r8-lim-out-p | phone | changed | S4 |

<a id="f275"></a>
### F275 — lim-guest-sp

[picture](../frames/12-limits/F275-lim-guest-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "The eleventh question"

**Shows.** Two-page spread, signed out: an "ask" card with the quoted sentence “There is magic in it.”, the typed question "What magic does he mean?" kept in the field, and under it "Create a free account to keep using AI. Your question is kept." with "create one" and "sign in".

**Code.**

- app/src/lab/labAccountPrompt.ts:28-35 LAB_AI_ACTIONS_KEY "tinct:lab-ai-actions", LAB_FREE_AI_ACTIONS = 10; gateLabAiAction()
- app/src/lab/LabAccountPrompt.tsx:24-73 LabAccountSheet (`lab-account-sheet`, `lab-account-dismiss`)
- app/src/lab/LabApp.tsx:1260 accountPrompt state, :8915 <LabAccountSheet>
- app/src/lab/labCopy.ts:77-86 accountTitle "Create a free account to keep using AI", accountTitleTalk "Create a free account to keep talking", accountBody, accountCreate "Create free account", accountSignIn "Sign in", accountDismiss "Not now"
- app/src/lab/signInEntry.ts (rememberSignInBook, labSignInHref)

**Condition in code.** Signed out and `gateLabAiAction()` refuses: the device counter `tinct:lab-ai-actions` is 10.

**Reach it.** Signed out: set localStorage `tinct:lab-ai-actions` to 10, then ask a question.

**Change.**

1. The eleventh AI action of a signed-out reader shows the account prompt in its new form (../DESIGN-RULES.md 12.2, 12.3): not production's separate sheet with a filled pill and "Not now", but the card (or chat) itself, kept open with the typed question in the field, and under the field one italic grey line: "Create a free account to keep using AI. Your question is kept." then "create one" and "sign in" in teal small caps.
2. "create one" and "sign in" go to production's sign-in page with the return address of the reader (`labSignInHref`). After sign-in the kept question is sent (store it in sessionStorage under the card's id; designer default).
3. The count and the limit are production's: 10 free actions per device (`LAB_FREE_AI_ACTIONS`). No Premium wording, no lock icon.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "Create a free account to keep using AI. Your question is kept." | new |  |
| "create one" | new |  |
| "sign in" | production | app/src/lab/labCopy.ts:85 accountSignIn. production spells it "Sign in" |

**Wording rulings.**

- "Create a free account to keep using AI" is production's labCopy.accountTitle; "Your question is kept." and "create one" are new copy; "sign in" is labCopy.accountSignIn.

**Data.** None.

**Fixture.** `{"id": "F275", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"page": 2}, "guestAiActions": 10, "ai": {"kind": "ask", "mode": "error", "error": "guest-limit"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}, {"do": "key", "key": "Enter"}]}}`

<a id="f276"></a>
### F276 — lim-guest-mr

[picture](../frames/12-limits/F276-lim-guest-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Margin reader"

**Shows.** Margin reader, signed out: the same ask card in the margin column under three earlier cards, with the kept question and the account line.

**Code.** As [F275](#f275).

**Condition in code.** Signed out and `gateLabAiAction()` refuses: the device counter `tinct:lab-ai-actions` is 10.

**Reach it.** Signed out: set localStorage `tinct:lab-ai-actions` to 10, then ask a question.

**Change.** Everything under Change in [F275](#f275).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "Create a free account to keep using AI. Your question is kept." | new |  |
| "create one" | new |  |
| "sign in" | production | app/src/lab/labCopy.ts:85 accountSignIn. production spells it "Sign in" |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F275](#f275).

**Data.** None.

**Fixture.** `{"id": "F276", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "guestAiActions": 10, "ai": {"kind": "ask", "mode": "error", "error": "guest-limit"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}, {"do": "key", "key": "Enter"}]}}`

<a id="f277"></a>
### F277 — lim-guest-p

[picture](../frames/12-limits/F277-lim-guest-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone, signed out: bottom card "ask ×" with the quote, the kept question and the account line; foot "page 4 of 20 · 16% of chapter".

**Code.** As [F275](#f275).

**Condition in code.** Signed out and `gateLabAiAction()` refuses: the device counter `tinct:lab-ai-actions` is 10.

**Reach it.** Signed out: set localStorage `tinct:lab-ai-actions` to 10, then ask a question.

**Change.** Everything under Change in [F275](#f275).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 20 · 16% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "Create a free account to keep using AI. Your question is kept." | new |  |
| "create one" | new |  |
| "sign in" | production | app/src/lab/labCopy.ts:85 accountSignIn. production spells it "Sign in" |

**Wording rulings.** As [F275](#f275).

**Data.** None.

**Fixture.** `{"id": "F277", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"account": "guest", "place": {"page": 3}, "guestAiActions": 10, "ai": {"kind": "ask", "mode": "error", "error": "guest-limit"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213, "via": "range"}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}, {"do": "key", "key": "Enter"}]}}`

<a id="f278"></a>
### F278 — r8-lim-guest-d

[picture](../frames/12-limits/F278-r8-lim-guest-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "In chat"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Chat panel on the spread, signed out: two answered questions, the typed "Why Cato?" kept in the field, and under it "Create a free account to keep using AI. Your question is kept. · create one · sign in".

**Code.** As [F275](#f275), plus:

- app/src/lab/LabAskPane.tsx:602 lab-ask-pane, :606 resizer, :614 close, :630-683 thread (lab-ask-thread, lab-ask-older "{n} earlier messages", lab-ask-location dividers, lab-ask-turn-user, lab-ask-history-passage, lab-ask-turn-assistant, lab-ask-pending, lab-ask-lookup), :484-582 composer (lab-ask-input, lab-ask-mic, lab-ask-voice, lab-ask-send)
- app/src/lab/LabApp.tsx:7174-7175 composerPlaceholder "Ask about {chapter}…", desktopCompanion "chat" | "talk"

**Condition in code.** Signed out and `gateLabAiAction()` refuses: the device counter `tinct:lab-ai-actions` is 10.

**Reach it.** Signed out with the counter at 10: open chat, type a question, send.

**Change.** Everything under Change in [F275](#f275).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Create a free account to keep using AI. Your question is kept. · create one · sign in" | new |  |
| "Create a free account to keep using AI. Your question is kept." | new |  |
| "create one" | new |  |
| "sign in" | production | app/src/lab/labCopy.ts:85 accountSignIn. production spells it "Sign in" |

**Wording rulings.** As [F275](#f275).

**Data.** None.

**Fixture.** `{"id": "F278", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"page": 1}, "chat": "moby-ch1-2-turns", "guestAiActions": 10, "ai": {"kind": "ask", "mode": "error", "error": "guest-limit"}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}, {"do": "type", "target": "[data-testid=\"nr-chat-input\"]", "text": "Why Cato?"}, {"do": "key", "key": "Enter"}]}}`

<a id="f279"></a>
### F279 — r8-talk-guest-d

[picture](../frames/12-limits/F279-r8-talk-guest-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Talk: two minutes"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Talk panel on the spread, signed out, after the trial: "That was today’s two minutes of Talk", "create a free account to keep talking · create one · sign in", red disc "Close".

**Code.** As [F275](#f275), plus:

- app/src/lab/labAccountPrompt.ts:139-151 LAB_TALK_TRIAL_KEY "tinct:lab-talk-trial", talkTrialUsedToday(), markTalkTrialUsed() (one guest call a day, two minutes at most; the Worker enforces it)
- app/src/lab/useLabAsk.ts:807-822 (trial used: account sheet, action "voice")
- app/src/lab/LabVoiceDesktop.tsx:87-170 LabVoiceDesktopPanel (lab-voice-panel, -context, -minimize, -status, -notice), :172-243 LabVoicePill (minimised)
- app/src/lab/LabVoiceCall.tsx:114-140 phone call (lab-call, lab-call-status, lab-call-notice)

**Condition in code.** Signed out and `talkTrialUsedToday()` is true (or the Worker closed the trial call at two minutes).

**Reach it.** Signed out: set localStorage `tinct:lab-talk-trial` to today's UTC date (YYYY-MM-DD), choose Talk in the t menu.

**Change.**

1. When the guest's two minutes end, or a guest starts Talk again the same day, the Talk panel stays and shows: heading "That was today’s two minutes of Talk" (italic serif), then "create a free account to keep talking · create one · sign in" (small caps; the two actions in teal), and the red disc "Close". No orb, no account sheet.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "That was today’s two minutes of Talk" | new |  |
| "create a free account to keep talking · create one · sign in" | new |  |
| "create a free account to keep talking" | production | app/src/lab/labCopy.ts:80 accountTitleTalk. production spells it "Create a free account to keep talking" |
| "create one" | new |  |
| "sign in" | production | app/src/lab/labCopy.ts:85 accountSignIn. production spells it "Sign in" |
| "Close" | production | app/src/i18n/readerCopy.ts:50 sheet.close |

**Wording rulings.**

- "create a free account to keep talking" is production's labCopy.accountTitleTalk in small caps. "That was today’s two minutes of Talk" and "create one" are new copy. "Close" replaces "End" on the disc.

**Data.** None.

**Fixture.** `{"id": "F279", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"page": 1}, "talk": {"status": "trial-ended"}, "steps": [{"do": "key", "key": "t"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f280"></a>
### F280 — r8-talk-guest-p

[picture](../frames/12-limits/F280-r8-talk-guest-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Talk, phone"

**Shows.** Phone bottom card "⁂ talk ×", signed out, after the trial: the same heading, line and "Close" disc.

**Code.** As [F275](#f275), plus:

- app/src/lab/labAccountPrompt.ts:139-151 LAB_TALK_TRIAL_KEY "tinct:lab-talk-trial", talkTrialUsedToday(), markTalkTrialUsed() (one guest call a day, two minutes at most; the Worker enforces it)
- app/src/lab/useLabAsk.ts:807-822 (trial used: account sheet, action "voice")
- app/src/lab/LabVoiceDesktop.tsx:87-170 LabVoiceDesktopPanel (lab-voice-panel, -context, -minimize, -status, -notice), :172-243 LabVoicePill (minimised)
- app/src/lab/LabVoiceCall.tsx:114-140 phone call (lab-call, lab-call-status, lab-call-notice)

**Condition in code.** As F279, phone.

**Reach it.** As F279 on a phone.

**Change.**

1. When the guest's two minutes end, or a guest starts Talk again the same day, the Talk panel stays and shows: heading "That was today’s two minutes of Talk" (italic serif), then "create a free account to keep talking · create one · sign in" (small caps; the two actions in teal), and the red disc "Close". No orb, no account sheet.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "talk" | production | app/src/i18n/readerCopy.ts:31 menu.talk. production spells it "Talk" |
| "That was today’s two minutes of Talk" | new |  |
| "create a free account to keep talking · create one · sign in" | new |  |
| "create a free account to keep talking" | production | app/src/lab/labCopy.ts:80 accountTitleTalk. production spells it "Create a free account to keep talking" |
| "create one" | new |  |
| "sign in" | production | app/src/lab/labCopy.ts:85 accountSignIn. production spells it "Sign in" |
| "Close" | production | app/src/i18n/readerCopy.ts:50 sheet.close |

**Wording rulings.**

- "create a free account to keep talking" is production's labCopy.accountTitleTalk in small caps. "That was today’s two minutes of Talk" and "create one" are new copy. "Close" replaces "End" on the disc.

**Data.** None.

**Fixture.** `{"id": "F280", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"account": "guest", "place": {"page": 0}, "talk": {"status": "trial-ended"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"talk\"]"}, {"do": "wait", "for": "[data-testid=\"nr-talk\"]"}]}}`

<a id="f281"></a>
### F281 — lim-low-sp

[picture](../frames/12-limits/F281-lim-low-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Running low"

**Erratum.** Padding 6px 0, as in the t menu (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread at chapter 1 with the primer card open ("⁂ primer ×": Where you are, Watch for, Words); above the card's ask field a row "AI use", a nearly full bar and "Running low. Resets 1 January".

**Code.**

- app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY (label "AI use", resets "Resets {date}", low "Running low.", usedUpUntil "AI features are paused until {date}. Reading and listening carry on.", topUp "$5", topUpMore "$10", topUpAction "Buy a $5 top-up", topUpMoreAction "Buy a $10 top-up", topUpFailed "Could not open checkout. Try again.")
- app/src/lab/LabAiSettings.tsx:26-40 (the usage bar in AI settings, production's only place for it today)
- app/src/aiAllowanceSwitch.ts AI_ALLOWANCE_ENFORCED; app/src/worker/lib/aiAllowance.ts (server side)
- app/src/lab/labCopy.ts:68 balanceEmpty "Your AI chat balance is empty. Top up to continue."
- app/src/lab/labCompanion.ts:300 LabChatError "Not enough AI credits for this request. Top up to continue."

**Condition in code.** Allowance low (production shows AI_USAGE_COPY.low in AI settings) and `AI_ALLOWANCE_ENFORCED`.

**Reach it.** Fixture: allowance at 90% used; open the primer.

**Change.**

1. Running low: in any AI card and in chat, one row above the ask field: "AI use" in small caps, the usage bar (4 px high, 2 px radius, track `rgba(106,98,86,.18)`, fill `#8a8070` to the used share; it takes the width left in the row), then "Running low. Resets 1 January" in italic grey. The field stays usable.
2. The row appears when the allowance is low by production's own test (the state in which AI settings shows AI_USAGE_COPY.low). It is not shown below that level.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "primer" | production | app/src/i18n/readerCopy.ts:173 card.primer. production spells it "Primer" |
| "AI use" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.label |
| "Running low. Resets 1 January" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.low + .resets |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Wording rulings.**

- "AI use", "Running low.", "Resets {date}", the paused sentence, "$5" and "$10" are production's AI_USAGE_COPY. "top up" is new visible copy.

**Data.**

- Allowance state for the signed-in reader: used share, reset date, low / used-up flags (production labAiAllowance; fetched for AI settings today, needed by every AI card).

**Fixture.** `{"id": "F281", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "allowance": {"usedFraction": 0.9, "state": "low", "hasTopUp": false, "resetsAt": "2027-01-01T00:00:00Z"}, "ai": {"kind": "primer", "mode": "done"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f282"></a>
### F282 — lim-out-mr

[picture](../frames/12-limits/F282-lim-out-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Used up: top up $5 or $10"

**Erratum.** Padding 6px 0, as in the t menu (rule 2.3). See ../ERRATA.md.

**Shows.** Margin reader at the end of chapter 1 with a "⁂ summary ×" card in the margin: "AI use", full bar, "Resets 1 January", the italic line "AI features are paused until 1 January. Reading and listening carry on.", then "top up" with the pills "$5" and "$10". The page shows "summary · next chapter →" and the head of chapter 2.

**Code.** As [F281](#f281).

**Condition in code.** Allowance used up and `AI_ALLOWANCE_ENFORCED`; the reader asked for a summary.

**Reach it.** Fixture: allowance at 100%; click "summary" at the chapter end.

**Change.**

1. Used up: the card or chat shows the row "AI use", the full bar and "Resets 1 January"; under it the italic line "AI features are paused until 1 January. Reading and listening carry on."; under that "top up" in small caps and two pills "$5" and "$10". No ask field.
2. The pills call production's top-up checkout (AI_USAGE_COPY.topUpAction / topUpMoreAction are their accessible names). If checkout cannot open, show "Could not open checkout. Try again." in place of the paused line.
3. Replace production's "Your AI chat balance is empty. Top up to continue." and "Not enough AI credits for this request. Top up to continue." by this block. No per-feature Premium lock: every AI feature shows the same block.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "next chapter" | production | app/src/i18n/readerCopy.ts:252 end.next. production spells it "Next chapter" |
| "AI use" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.label |
| "Resets 1 January" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.resets |
| "AI features are paused until 1 January. Reading and listening carry on." | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.usedUpUntil |
| "top up" | new |  |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F281](#f281).

**Data.** As [F281](#f281).

**Fixture.** `{"id": "F282", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"paragraph": 14}, "allowance": {"usedFraction": 1, "state": "used_up", "hasTopUp": false, "resetsAt": "2027-01-01T00:00:00Z"}, "ai": {"kind": "summary", "mode": "error", "error": "allowance"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"]", "index": 0}, {"do": "wait", "for": "[data-testid=\"nr-card\"]"}]}}`

<a id="f283"></a>
### F283 — lim-out-p

[picture](../frames/12-limits/F283-lim-out-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Phone"

**Erratum.** Padding 6px 0, as in the t menu (rule 2.3). See ../ERRATA.md.

**Shows.** Phone bottom card "⁂ ask ×" with the question "What magic does he mean?" and the used-up block: "AI use", full bar, "Resets 1 January", the paused sentence, "top up", "$5", "$10".

**Code.** As [F281](#f281).

**Condition in code.** As F282, phone ask card.

**Reach it.** Fixture: allowance at 100%; ask about a sentence.

**Change.** Everything under Change in [F282](#f282).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 20 · 16% of chapter" | new | As above. |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |
| "AI use" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.label |
| "Resets 1 January" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.resets |
| "AI features are paused until 1 January. Reading and listening carry on." | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.usedUpUntil |
| "top up" | new |  |

**Wording rulings.** As [F281](#f281).

**Data.** As [F281](#f281).

**Fixture.** `{"id": "F283", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 3}, "allowance": {"usedFraction": 1, "state": "used_up", "hasTopUp": false, "resetsAt": "2027-01-01T00:00:00Z"}, "ai": {"kind": "ask", "mode": "error", "error": "allowance"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213, "via": "range"}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"ask\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he mean?"}, {"do": "key", "key": "Enter"}]}}`

- The steps ask "What magic does he mean?" about "There is magic in it."; the canned answer is the used-up allowance.

<a id="f284"></a>
### F284 — r8-lim-low-d

[picture](../frames/12-limits/F284-r8-lim-low-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "In chat"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Chat panel on the spread with two answered questions; above the ask field the row "AI use", nearly full bar, "Running low. Resets 1 January".

**Code.** As [F281](#f281), plus:

- app/src/lab/LabAskPane.tsx:602 lab-ask-pane, :606 resizer, :614 close, :630-683 thread (lab-ask-thread, lab-ask-older "{n} earlier messages", lab-ask-location dividers, lab-ask-turn-user, lab-ask-history-passage, lab-ask-turn-assistant, lab-ask-pending, lab-ask-lookup), :484-582 composer (lab-ask-input, lab-ask-mic, lab-ask-voice, lab-ask-send)
- app/src/lab/LabApp.tsx:7174-7175 composerPlaceholder "Ask about {chapter}…", desktopCompanion "chat" | "talk"

**Condition in code.** As F281, in chat.

**Reach it.** Fixture: allowance at 90%; open chat.

**Change.** Everything under Change in [F281](#f281).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "AI use" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.label |
| "Running low. Resets 1 January" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.low + .resets |
| "Ask a follow-up" | production | app/src/i18n/readerCopy.ts:182 card.followPlaceholder |

**Wording rulings.** As [F281](#f281).

**Data.** As [F281](#f281).

**Fixture.** `{"id": "F284", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "chat": "moby-ch1-2-turns", "allowance": {"usedFraction": 0.9, "state": "low", "hasTopUp": false, "resetsAt": "2027-01-01T00:00:00Z"}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f285"></a>
### F285 — r8-lim-out-d

[picture](../frames/12-limits/F285-r8-lim-out-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Used up, chat"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Chat panel on the spread, allowance used up: the thread, then "AI use", full bar, "Resets 1 January", the paused sentence, "top up", "$5", "$10"; no ask field.

**Code.** As [F281](#f281), plus:

- app/src/lab/LabAskPane.tsx:602 lab-ask-pane, :606 resizer, :614 close, :630-683 thread (lab-ask-thread, lab-ask-older "{n} earlier messages", lab-ask-location dividers, lab-ask-turn-user, lab-ask-history-passage, lab-ask-turn-assistant, lab-ask-pending, lab-ask-lookup), :484-582 composer (lab-ask-input, lab-ask-mic, lab-ask-voice, lab-ask-send)
- app/src/lab/LabApp.tsx:7174-7175 composerPlaceholder "Ask about {chapter}…", desktopCompanion "chat" | "talk"

**Condition in code.** As F282, in chat.

**Reach it.** Fixture: allowance at 100%; open chat.

**Change.** Everything under Change in [F282](#f282).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "AI use" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.label |
| "Resets 1 January" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.resets |
| "AI features are paused until 1 January. Reading and listening carry on." | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.usedUpUntil |
| "top up" | new |  |

**Wording rulings.** As [F281](#f281).

**Data.** As [F281](#f281).

**Fixture.** `{"id": "F285", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "chat": "moby-ch1-2-turns", "allowance": {"usedFraction": 1, "state": "used_up", "hasTopUp": false, "resetsAt": "2027-01-01T00:00:00Z"}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="f286"></a>
### F286 — r8-lim-out-p

[picture](../frames/12-limits/F286-r8-lim-out-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S4 AI · compare: pixel

Caption on the board: "Phone, chat"

**Shows.** Phone chat card, allowance used up: one earlier question, then the used-up block with "top up", "$5", "$10".

**Code.** As [F281](#f281), plus:

- app/src/lab/LabAskPane.tsx:602 lab-ask-pane, :606 resizer, :614 close, :630-683 thread (lab-ask-thread, lab-ask-older "{n} earlier messages", lab-ask-location dividers, lab-ask-turn-user, lab-ask-history-passage, lab-ask-turn-assistant, lab-ask-pending, lab-ask-lookup), :484-582 composer (lab-ask-input, lab-ask-mic, lab-ask-voice, lab-ask-send)
- app/src/lab/LabApp.tsx:7174-7175 composerPlaceholder "Ask about {chapter}…", desktopCompanion "chat" | "talk"

**Condition in code.** As F285, phone.

**Reach it.** As F285 on a phone.

**Change.** Everything under Change in [F282](#f282).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "AI use" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.label |
| "Resets 1 January" | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.resets |
| "AI features are paused until 1 January. Reading and listening carry on." | production | app/src/lab/labAiAllowance.ts:10-24 AI_USAGE_COPY.usedUpUntil |
| "top up" | new |  |

**Wording rulings.** As [F281](#f281).

**Data.** As [F281](#f281).

**Fixture.** `{"id": "F286", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "chat": "moby-ch1-1-turns", "allowance": {"usedFraction": 1, "state": "used_up", "hasTopUp": false, "resetsAt": "2027-01-01T00:00:00Z"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"chat\"]"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="bible"></a>
## The Bible (`bible`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F287](#f287) | bib-sp | two-page spread | changed | S7 |
| [F288](#f288) | bib-sp2 | two-page spread | changed | S7 |
| [F289](#f289) | bib-ps-sp | two-page spread | changed | S7 |
| [F290](#f290) | bib-between-sp | two-page spread | new | S7 |
| [F291](#f291) | bib-mr | margin reader | changed | S7 |
| [F292](#f292) | bib-ps-p | phone | changed | S7 |
| [F293](#f293) | r8-bib-missing-d | two-page spread | restyle | S7 |
| [F294](#f294) | r8-bib-missing-p | phone | restyle | S7 |

<a id="f287"></a>
### F287 — bib-sp

[picture](../frames/13-bible/F287-bib-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition bsb-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "John 3"

**Erratum.** The cloth table wins (rule 2.7). Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `../build/DATA.md` § 1 (rule 2.8). The left page carries the end of the previous chapter (John 2); only the first chapter of a whole book has a blank left page (rule 5.3). See ../ERRATA.md.

**Shows.** Two-page spread at John 3: header "The Bible · John 3 · Berean Standard ∨"; left page blank; right page "JOHN" over a tapered rule, "CHAPTER 3.", "⁂ primer · summary", an engraved initial N, then verses 1-8 run on in paragraphs with small raised verse numbers; folio "1,401"; foot "0% of chapter".

**Code.**

- app/src/data/bookRegistry.ts:132-183 BIBLE (editions bsb-en "Berean Standard Bible", kjv-en "King James Version (1611)", web-en "World English Bible", webc-en "World English Bible, Catholic Edition")
- app/src/data/bibleEditionChapters.ts (one chapter numbering for every edition: Genesis 1 = 1 ... Revelation 22 = 1189; webc-en 1190-1328)
- app/src/lab/LabPassage.tsx:173 `.lab-verse-mark` (verse numbers), app/src/lab/labHearing.ts:476 labVerseMarkerDisplay()
- app/src/lab/LabChapterHeading.tsx:55-152 (heading: production prints the chapter title, for example "John 3")
- app/src/lab/labContentsTree.ts:13 contentsTree(chapters, sections, bible)
- app/src/lab/lab.css:1340-1351 (highlight colours over verse marks)
- app/public/data/editions/bible-bsb-en.json (chapters[].title "John 3", paragraphs[]; `sections` tree Old Testament / New Testament -> group -> book -> chapter numbers)

**Condition in code.** `bookId === "bible"`; layout as chosen.

**Reach it.** Open The Bible, contents -> New Testament -> The Gospels -> John -> Chapter 3 (chapter number 1000), layout Two-page.

**Change.**

1. Chapter head for the Bible: the biblical book's name in spaced capitals over the tapered rule ("JOHN", "PSALMS"), then "CHAPTER 3." ("PSALM 23." in Psalms), then "⁂ primer · summary". Production prints one heading, the chapter title "John 3". Split the title at its last space: the name is the book, the number is the chapter.
2. Verse numbers: small raised figures in the line, in meta grey, before the verse's first word (production `.lab-verse-mark`, restyled). Verse 1 has no number after the initial. Verses run on inside a paragraph.
3. Header: "The Bible · John 3 · Berean Standard ∨". The edition control shows the short name of the translation: "Berean Standard", "King James", "World English", "WEB Catholic" (designer default for the three the frames do not show).
4. Running heads on the spread: "the bible" on the left page, the book and chapter ("john 3") on the right. Folios are book-wide page numbers with a thousands comma ("1,401").
5. The frame leaves the left page blank. Build rule 5.3 of ../DESIGN-RULES.md: for a chapter after the first of the whole book the left page carries the end of the previous chapter (John 2).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "Berean Standard" | new | Short translation name for the header (the registry has the long label). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- "⁂ primer · summary" is the chapter-head line everywhere (../DESIGN-RULES.md 8.2).
- Edition names in menus are production's registry labels; the header uses the short name.

**Data.**

- Book-wide page numbers: see NEW-BEHAVIOUR.md N-04 "Book-wide page numbers".
- Short name per Bible edition for the header (four strings; the registry has only the long `label`).

**Fixture.** `{"id": "F287", "book": "bible", "chapter": 1000, "edition": "bsb-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "cloth": {"top": "#4c1a19", "bottom": "#3f1516"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f288"></a>
### F288 — bib-sp2

[picture](../frames/13-bible/F288-bib-sp2.png) · desktop 1440x900 · two-page spread · theme Book · edition bsb-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Verses running on"

**Erratum.** The cloth table wins (rule 2.7). Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `../build/DATA.md` § 1 (rule 2.8). See ../ERRATA.md.

**Shows.** Two-page spread inside John 3: running heads "the bible" and "john 3"; verses 8-29 run on across both pages with raised verse numbers; folios "1,402" and "1,403"; foot "40% of chapter".

**Code.** As [F287](#f287).

**Condition in code.** `bookId === "bible"`; layout as chosen.

**Reach it.** As F287, then turn one page.

**Change.**

1. Verse numbers: small raised figures in the line, in meta grey, before the verse's first word (production `.lab-verse-mark`, restyled). Verse 1 has no number after the initial. Verses run on inside a paragraph.
2. Header: "The Bible · John 3 · Berean Standard ∨". The edition control shows the short name of the translation: "Berean Standard", "King James", "World English", "WEB Catholic" (designer default for the three the frames do not show).
3. Running heads on the spread: "the bible" on the left page, the book and chapter ("john 3") on the right. Folios are book-wide page numbers with a thousands comma ("1,401").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "40% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F287](#f287).

**Data.** As [F287](#f287).

**Fixture.** `{"id": "F288", "book": "bible", "chapter": 1000, "edition": "bsb-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "cloth": {"top": "#4c1a19", "bottom": "#3f1516"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f289"></a>
### F289 — bib-ps-sp

[picture](../frames/13-bible/F289-bib-ps-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition bsb-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Psalm 23 as poetry"

**Erratum.** The cloth table wins (rule 2.7). See ../ERRATA.md.

**Shows.** Two-page spread at Psalm 23: the left page ends Psalm 22 set as poetry (verses 12-18, each verse flush left with its number, following lines indented), folio "712"; the right page has "PSALMS" over the rule, "PSALM 23.", "⁂ primer · summary", an initial A beside "Psalm of David.", then the psalm in lines with raised verse numbers; folio "713"; foot "0% of chapter".

**Code.** As [F287](#f287).

**Condition in code.** `bookId === "bible"`; layout as chosen.

**Reach it.** Open The Bible, contents -> Old Testament -> Wisdom & Poetry -> Psalms -> Chapter 23 (chapter number 501).

**Change.** Points 1–4 under Change in [F287](#f287), then:

5. Poetry (Psalms and every other passage the edition sets as lines): one line per stored paragraph. The first line of a verse is indented 1.4em with its number raised before it; every following line of that verse is indented 2.6em. A line too long for the measure turns over with a further 1.2em indent (designer default: no frame shows a turned-over line). No space between lines; no justification; no hyphenation.
6. The Berean Standard edition already stores each poetry line as its own paragraph (38,464 paragraphs for 31,086 verses). Rule to tell poetry from prose in a Bible chapter: a paragraph that does not begin with a verse number and follows one that does is a continuation line; a chapter where more than half the paragraphs are continuation lines is set as poetry (designer default).
7. A psalm's title ("A Psalm of David.") is the first line after the initial, in the text face.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "Berean Standard" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F287](#f287), plus:

- Chapter word in Psalms is "PSALM" ("PSALM 23."), new copy; every other book uses "CHAPTER".

**Data.** As [F287](#f287).

**Fixture.** `{"id": "F289", "book": "bible", "chapter": 501, "edition": "bsb-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "cloth": {"top": "#4c1a19", "bottom": "#3f1516"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f290"></a>
### F290 — bib-between-sp

[picture](../frames/13-bible/F290-bib-between-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition bsb-en · **new** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Malachi ends; Matthew begins"

**Erratum.** The cloth table wins (rule 2.7). See ../ERRATA.md.

**Shows.** Two-page spread where Malachi ends and Matthew begins: the left page (running head "malachi 4") has verses 4-6, ⁂ and "summary", folio "1,286"; the right page is a half-title: "THE NEW TESTAMENT" in spaced capitals, "Matthew" large, a short rule, italic "The Gospel according to Matthew", "28 CHAPTERS", ⁂ and "primer for the book"; header "The Bible · Malachi 4 · Berean Standard ∨"; foot "100% of chapter".

**Code.** As [F287](#f287).

**Condition in code.** New: the last chapter of one biblical book faces the first page of the next. Production goes straight from Malachi 4 to the heading "Matthew 1".

**Reach it.** Open Malachi 4 (chapter number 929) in Two-page and turn to its last page.

**Change.**

1. Between two biblical books add a half-title page for the next book: the testament in spaced capitals (only on the first book of a testament: Genesis and Matthew), the book's name at title size, a 60 px hairline, the book's full title in italic, "{n} chapters" in small caps, ⁂ and the link "primer for the book".
2. The half-title is a right-hand page. The book's chapter 1 starts on the next right-hand page. In the margin reader and on the phone the half-title is the top of the book's first sheet / first page.
3. The last chapter of a biblical book ends with "summary" alone when the half-title faces it (rule 8.4 of ../DESIGN-RULES.md applied to books).
4. "primer for the book" opens a primer card for the biblical book (production's book primer request, with the biblical book as the scope).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "28 chapters" | new |  |
| "primer for the book" | new |  |
| "Berean Standard" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "100% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F287](#f287), plus:

- "primer for the book" is new copy (production's book primer is labelled "Primer", start.primer).
- The left page's "summary" is production's end.summary in small caps.

**Data.** As [F287](#f287), plus:

- Full title of each biblical book ("The Gospel according to Matthew"): 73 strings, not in the edition data (the `sections` tree has "Matthew").
- Chapter count per biblical book: length of the book's `chapters` list in `sections`.
- Testament of each book: the top-level `sections` title.
- Book-wide page numbers: see NEW-BEHAVIOUR.md N-04 "Book-wide page numbers".

**Fixture.** `{"id": "F290", "book": "bible", "chapter": 929, "edition": "bsb-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"cloth": {"top": "#4c1a19", "bottom": "#3f1516"}}}`

- The place is the last paragraph of the chapter: set `place.paragraph` to the chapter's last paragraph index from the edition file.
- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f291"></a>
### F291 — bib-mr

[picture](../frames/13-bible/F291-bib-mr.png) · desktop 1440x900 · margin reader · theme Book · edition bsb-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Margin reader"

**Erratum.** Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `../build/DATA.md` § 1 (rule 2.8). See ../ERRATA.md.

**Shows.** Margin reader inside John 3: one sheet with the cloth edge at the left, verses 3-20 run on in paragraphs with raised verse numbers; header "The Bible · John 3 · Berean Standard ∨"; empty notes column.

**Code.** As [F287](#f287).

**Condition in code.** `bookId === "bible"`; layout as chosen.

**Reach it.** As F287 in the Margin layout, scrolled 300 px.

**Change.** Points 1–2 under Change in [F288](#f288).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Berean Standard" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F287](#f287).

**Data.** As [F287](#f287).

**Fixture.** `{"id": "F291", "book": "bible", "chapter": 1000, "edition": "bsb-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "scroll", "y": 300}]}}`

<a id="f292"></a>
### F292 — bib-ps-p

[picture](../frames/13-bible/F292-bib-ps-p.png) · phone 390x844 · phone · theme Book · edition bsb-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Psalm 23, phone"

**Shows.** Phone at Psalm 23: top bar "The Bible · Psalm 23 ∨"; "PSALMS", rule, "PSALM 23.", "⁂ primer · summary", initial A beside "Psalm of David.", the psalm in lines (verses 2-4 numbered, following lines indented, long lines turned over); foot "page 1 of 2 · 0% of chapter".

**Code.** As [F287](#f287).

**Condition in code.** `bookId === "bible"`; layout as chosen.

**Reach it.** Phone: The Bible -> Psalms -> 23.

**Change.** Points 1–2 under Change in [F287](#f287), then:

3. Poetry (Psalms and every other passage the edition sets as lines): one line per stored paragraph. The first line of a verse is indented 1.4em with its number raised before it; every following line of that verse is indented 2.6em. A line too long for the measure turns over with a further 1.2em indent (designer default: no frame shows a turned-over line). No space between lines; no justification; no hyphenation.
4. The Berean Standard edition already stores each poetry line as its own paragraph (38,464 paragraphs for 31,086 verses). Rule to tell poetry from prose in a Bible chapter: a paragraph that does not begin with a verse number and follows one that does is a continuation line; a chapter where more than half the paragraphs are continuation lines is set as poetry (designer default).
5. A psalm's title ("A Psalm of David.") is the first line after the initial, in the text face.
6. Phone pill for the Bible: the chapter's own name, "Psalm 23 ∨" ("John 3 ∨"), not "23 · Psalms".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 2 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Wording rulings.** As [F287](#f287), plus:

- Phone pill "Psalm 23 ∨": in Psalms the pill says "Psalm", elsewhere the book name and number.

**Data.** As [F287](#f287).

**Fixture.** `{"id": "F292", "book": "bible", "chapter": 501, "edition": "bsb-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}}}`

<a id="f293"></a>
### F293 — r8-bib-missing-d

[picture](../frames/13-bible/F293-r8-bib-missing-d.png) · desktop 1440x900 · two-page spread · theme Book · edition webc-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Tobit: only some translations"

**Erratum.** The fixture's own book: Hamlet (F177), The Bible at Tobit 1 (F293, F294) (the fixture below). Production's edition labels: "World English Bible, Catholic Edition", "King James Version (1611)" (../README.md § 4 (production stands)). No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread, dimmed, with the panel "← Main version ×" hanging from the t: "World English Bible, Catholic" checked; "Berean Standard Bible", "King James Version" and "World English Bible" greyed, each with "Doesn’t include this book". Header "The Bible · Tobit 1 · WEB Catholic ∨". The page text behind is stand-in text (Moby-Dick); in the app it is Tobit 1.

**Code.**

- app/src/lab/LabV2Sheet.tsx:265-275 picker (mainEdition / compareEdition / audioEdition), :540-562 edition options, difficulty, "AI-generated", modern offer (lab-v2-modern-offer)
- app/src/lab/editionDifficulty.ts:126 (Easy / Medium / Hard)
- app/src/lab/LabApp.tsx:8108-8109 modernOffer { price: formatModernPrice(cents) }
- app/src/i18n/readerCopy.ts:87-88 sheet.difficulty, sheet.aiGenerated
- app/src/lab/LabV2Sheet.tsx:531-549 (`missing`: `bibleEditionHasChapter(edition.key, chapterNumber)` false -> row disabled, tag `lab-v2-edition-missing-chapter`)
- app/src/i18n/readerCopy.ts:52 sheet.mainVersion "Main version", :84 sheet.missingBook "Doesn’t include this book"

**Condition in code.** `superSheet === "mainEdition"`, `bookId === "bible"`, chapter in 1190-1328 (only webc-en has it).

**Reach it.** Open The Bible in the World English Bible, Catholic Edition; go to Tobit 1; t -> Book settings -> Main version.

**Change.**

1. Rows: the translation's name in spaced small caps; the current one in ink with a check; a translation that lacks this book is greyed (40% ink), not clickable, and carries "Doesn’t include this book" in the UI face at its right.
2. Head: ← (back to Book settings), "Main version", ×.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "WEB Catholic" | new | Short translation name in the header; the registry label is "World English Bible, Catholic Edition". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "World English Bible, Catholic Edition" | production | app/src/data/bookRegistry.ts:132-183 (edition label). Production's registry label wins over the shortened one in the frame. The picture draws "World English Bible, Catholic". |
| "Berean Standard Bible" | production | app/src/data/bookRegistry.ts:132-183 (edition label) |
| "Doesn’t include this book" | production | app/src/i18n/readerCopy.ts:84 sheet.missingBook |
| "King James Version (1611)" | production | app/src/data/bookRegistry.ts:132-183 (edition label). Production's registry label wins over the shortened one in the frame. The picture draws "King James Version". |
| "World English Bible" | production | app/src/data/bookRegistry.ts:132-183 (edition label) |

**Wording rulings.**

- Row names are production's registry labels: "World English Bible, Catholic Edition" and "King James Version (1611)" (the frame shortens both). Production wins.
- "Main version" and "Doesn’t include this book" are production strings.

**Data.** None.

**Fixture.** `{"id": "F293", "book": "bible", "chapter": 1190, "edition": "webc-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-row\"][data-row=\"main-version\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"main-version\"]"}]}}`

<a id="f294"></a>
### F294 — r8-bib-missing-p

[picture](../frames/13-bible/F294-r8-bib-missing-p.png) · phone 390x844 · phone · theme Book · edition webc-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Phone"

**Erratum.** The fixture's own book: Hamlet (F177), The Bible at Tobit 1 (F293, F294) (the fixture below). Production's edition labels: "World English Bible, Catholic Edition", "King James Version (1611)" (../README.md § 4 (production stands)). See ../ERRATA.md.

**Shows.** Phone, dimmed, with the bottom card "← Main version ×": the same four rows, three greyed with "Doesn’t include this book"; pill "Tobit 1 ∨". The book title and page behind are stand-ins (Moby-Dick); in the app they are The Bible and Tobit 1.

**Code.** As [F293](#f293).

**Condition in code.** `superSheet === "mainEdition"`, `bookId === "bible"`, chapter in 1190-1328 (only webc-en has it).

**Reach it.** As F293 on a phone.

**Change.** Everything under Change in [F293](#f293).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |
| "Main version" | production | app/src/i18n/readerCopy.ts:52 sheet.mainVersion |
| "World English Bible, Catholic Edition" | production | app/src/data/bookRegistry.ts:132-183 (edition label). As above. The picture draws "World English Bible, Catholic". |
| "Berean Standard Bible" | production | app/src/data/bookRegistry.ts:132-183 (edition label) |
| "Doesn’t include this book" | production | app/src/i18n/readerCopy.ts:84 sheet.missingBook |
| "King James Version (1611)" | production | app/src/data/bookRegistry.ts:132-183 (edition label). As above. The picture draws "King James Version". |
| "World English Bible" | production | app/src/data/bookRegistry.ts:132-183 (edition label) |

**Wording rulings.** As [F293](#f293).

**Data.** None.

**Fixture.** `{"id": "F294", "book": "bible", "chapter": 1190, "edition": "webc-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"book-settings\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"book-settings\"]"}, {"do": "click", "target": "[data-testid=\"nr-settings-row\"][data-row=\"main-version\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"main-version\"]"}]}}`

<a id="edition"></a>
## Changing edition (`edition`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F295](#f295) | r8-ed-open-d | two-page spread | changed | S7 |
| [F296](#f296) | ed-after-sp | two-page spread | changed | S7 |
| [F297](#f297) | ed-after-p | phone | restyle | S7 |
| [F298](#f298) | fr-wait-d | two-page spread | restyle | S7 |
| [F299](#f299) | fr-wait-p | phone | restyle | S7 |
| [F300](#f300) | modern-ready-sp | two-page spread | changed | S7 |

<a id="f295"></a>
### F295 — r8-ed-open-d

[picture](../frames/14-edition/F295-r8-ed-open-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "The edition control"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread, dimmed, with the edition control open under the header's edition part ("· original · 1851 ∧"): rows "original · 1851" (checked, "difficulty ●●●●○") and "modern english · ai" ("difficulty ●●○○○"), and at the foot the italic line "You stay on this paragraph."

**Code.**

- app/src/lab/LabV2Sheet.tsx:265-275 picker (mainEdition / compareEdition / audioEdition), :540-562 edition options, difficulty, "AI-generated", modern offer (lab-v2-modern-offer)
- app/src/lab/editionDifficulty.ts:126 (Easy / Medium / Hard)
- app/src/lab/LabApp.tsx:8108-8109 modernOffer { price: formatModernPrice(cents) }
- app/src/i18n/readerCopy.ts:87-88 sheet.difficulty, sheet.aiGenerated
- app/src/lab/LabApp.tsx:7071-7072 commands "Read original English" (o) / "Read modern English" (m): updatePrefs({ ...prefs, primaryEdition })
- app/src/lab/LabApp.tsx:1413, :6205-6215, :8262-8269 version pill on the phone (LAB_V2_VERSION_PILL_MS)
- app/src/lab/sharedReader/crossEditionMarks.ts (marks made in another edition placed in the edition on screen; carriesAcross())
- app/src/lab/editionDifficulty.ts:126-134 editionDifficulty(), readerEditionLabel()

**Condition in code.** New trigger: the edition part of the header. Production reaches the same choice through t -> Book settings -> Main version (`superSheet === "mainEdition"`) or the keys o and m.

**Reach it.** Desktop: click "· original · 1851 ∨" in the header.

**Change.**

1. Add the edition control to the desktop header: the edition part "· original · 1851 ∨" opens a paper strip under it (same construction as every header panel) with one row per edition of the book: name in spaced small caps, "difficulty" and five dots under it, a check on the current one.
2. Foot of the panel: "You stay on this paragraph." in italic grey.
3. Choosing a row sets `prefs.primaryEdition` (production switch; the place is kept by paragraph), closes the panel and changes the header's edition part.
4. A Modern English edition that is not yet bought shows its price at the right of its row (as F167).
5. Phone: there is no edition part in the top bar; the edition is changed in t -> Book settings -> Main version.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "difficulty ●●●●○" | new | Replaces production's words Easy / Medium / Hard (editionDifficulty.ts:126; sheet.difficulty "Reading difficulty"). |
| "modern english · ai" | new | Replaces production "Modern English" plus the tag "AI-generated" (readerCopy.ts:88). Design wins (../DESIGN-RULES.md 15.6). |
| "difficulty ●●○○○" | new | Replaces production's words Easy / Medium / Hard (editionDifficulty.ts:126; sheet.difficulty "Reading difficulty"). |
| "You stay on this paragraph." | new |  |

**Wording rulings.**

- "You stay on this paragraph." is new copy.
- Edition names follow readerEditionLabel(); "modern english · ai" replaces production's Modern English label plus its "AI-generated" tag.
- Dots replace production's Easy / Medium / Hard words (Easy 2, Medium 3, Hard 4; designer default).

**Data.** None.

**Fixture.** `{"id": "F295", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-edition\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"edition\"]"}]}}`

<a id="f296"></a>
### F296 — ed-after-sp

[picture](../frames/14-edition/F296-ed-after-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition modern-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Same paragraph; the note says where it was made"

**Shows.** Two-page spread in Modern English at the same paragraph (header "· modern english · ai ∨"): the sentence "Nothing will satisfy them but the very outermost edge of the land" is highlighted; its note card is open ("1 your note", – and bin): "Everyone heads for the edge of the land.", under it in small italic grey "made in the original · 1851", then B I • and "⁂ ask"; foot "14% of chapter".

**Code.**

- app/src/lab/LabV2Sheet.tsx:265-275 picker (mainEdition / compareEdition / audioEdition), :540-562 edition options, difficulty, "AI-generated", modern offer (lab-v2-modern-offer)
- app/src/lab/editionDifficulty.ts:126 (Easy / Medium / Hard)
- app/src/lab/LabApp.tsx:8108-8109 modernOffer { price: formatModernPrice(cents) }
- app/src/i18n/readerCopy.ts:87-88 sheet.difficulty, sheet.aiGenerated
- app/src/lab/LabApp.tsx:7071-7072 commands "Read original English" (o) / "Read modern English" (m): updatePrefs({ ...prefs, primaryEdition })
- app/src/lab/LabApp.tsx:1413, :6205-6215, :8262-8269 version pill on the phone (LAB_V2_VERSION_PILL_MS)
- app/src/lab/sharedReader/crossEditionMarks.ts (marks made in another edition placed in the edition on screen; carriesAcross())
- app/src/lab/editionDifficulty.ts:126-134 editionDifficulty(), readerEditionLabel()
- app/src/lab/LabApp.tsx:7214-7229 note / chapter-note card body (PhoneNoteBody), :6614-6663 note save and close, :6678 desktopCardId
- app/src/lab/sharedReader/SourceMarginRail.tsx:277-309 margin item (grip `source-margin-grip`, label, minimise/expand, delete)
- app/src/lab/sharedReader/LabDesktopCard.tsx:68-74

**Condition in code.** `prefs.primaryEdition` changed; a note whose stored `editionKey` differs from the edition on screen is placed by crossEditionMarks.

**Reach it.** In the original, write a note on "Nothing will content them but the extremest limit of the land" (chapter 1); switch to Modern English; click the note's number.

**Change.**

1. After an edition switch the reader is on the same paragraph (production). Marks made in the other edition are shown on the matching passage (production crossEditionMarks).
2. New: a note shown in an edition other than the one it was written in carries the line "made in the {edition name}" under its text, in italic meta grey. The stored note keeps its edition.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "modern english · ai" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "your note" | new | ../DESIGN-RULES.md 11.6. |
| "made in the original · 1851" | new |  |
| "B" | production | app/src/lab/notes/NoteField.tsx:68 |
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Wording rulings.**

- "made in the original · 1851" is new copy; the edition name inside it follows readerEditionLabel().

**Data.**

- The note's stored edition key (production: on the highlight record) and that edition's display name.

**Fixture.** `{"id": "F296", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": [{"paragraph": 2, "from": 249, "to": 272, "color": "gold", "strength": "underline", "note": "He makes running away to sea sound like a cure.", "edition": "original-en"}], "steps": [{"do": "click", "target": "[data-testid=\"nr-margin-number\"][data-kind=\"note\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"note\"]"}]}}`

- Open the note by its margin number.

<a id="f297"></a>
### F297 — ed-after-p

[picture](../frames/14-edition/F297-ed-after-p.png) · phone 390x844 · phone · theme Book · edition modern-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone in Modern English at the same paragraph: the sentence "Nothing will satisfy them but the very outermost edge of the land" carries the highlight made in the original; top bar "Moby-Dick · 1 · Loomings ∨"; foot "page 4 of 20 · 16% of chapter".

**Code.**

- app/src/lab/LabV2Sheet.tsx:265-275 picker (mainEdition / compareEdition / audioEdition), :540-562 edition options, difficulty, "AI-generated", modern offer (lab-v2-modern-offer)
- app/src/lab/editionDifficulty.ts:126 (Easy / Medium / Hard)
- app/src/lab/LabApp.tsx:8108-8109 modernOffer { price: formatModernPrice(cents) }
- app/src/i18n/readerCopy.ts:87-88 sheet.difficulty, sheet.aiGenerated
- app/src/lab/LabApp.tsx:7071-7072 commands "Read original English" (o) / "Read modern English" (m): updatePrefs({ ...prefs, primaryEdition })
- app/src/lab/LabApp.tsx:1413, :6205-6215, :8262-8269 version pill on the phone (LAB_V2_VERSION_PILL_MS)
- app/src/lab/sharedReader/crossEditionMarks.ts (marks made in another edition placed in the edition on screen; carriesAcross())
- app/src/lab/editionDifficulty.ts:126-134 editionDifficulty(), readerEditionLabel()

**Condition in code.** As F296 on the phone.

**Reach it.** Phone: highlight the sentence in the original, then t -> Book settings -> Main version -> modern english · ai.

**Change.**

1. Same paragraph after the switch; the highlight made in the other edition sits on the matching words (production).
2. Production's version pill (the edition's name shown for about one second after a switch on the phone) stays, restyled as a quiet line in the foot position (designer default).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 4 of 20 · 16% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Wording rulings.**

- No new copy.

**Data.** None.

**Fixture.** `{"id": "F297", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 3}}}`

<a id="f298"></a>
### F298 — fr-wait-d

[picture](../frames/14-edition/F298-fr-wait-d.png) · desktop 1440x900 · two-page spread · theme Book · edition modern-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "On its way"

**Shows.** Two-page spread for Great Expectations, chapter 1, Modern English not yet written: blank left page; on the right "TINCT MODERN ENGLISH · AI", "Great Expectations", "Chapter 1", italic "Writing this page. About 2 minutes.", a short progress line, "12 of 45 paragraphs in this chapter written", "READ THE ORIGINAL MEANWHILE", italic "You’ll see a note when Modern English is ready here."; folio 1; foot "0% of chapter".

**Code.**

- app/src/lab/LabModernWait.tsx:26-39 MODERN_WAIT_COPY (eyebrow "Tinct Modern English", writing "Writing this page.", progress "{done} of {total} paragraphs in this chapter written", readOriginal "Read the original meanwhile", originalFine "You’ll see a note when Modern English is ready here.", ready "Modern English is ready", switch "Switch", dismiss "Dismiss")
- app/src/lab/LabModernWait.tsx:41-79 LabModernWait (`lab-modern-wait`, `lab-modern-wait-line`, `lab-modern-wait-progress`, `lab-modern-read-original`), :81-94 LabModernReadyNotice (`lab-modern-ready`, `lab-modern-ready-switch`)
- app/src/lab/LabApp.tsx:8235 <LabModernWait>, :8250 <LabModernReadyNotice>
- app/src/lab/labModernEdition.ts, labModernEditionApi.ts

**Condition in code.** `modernWait.kind === "writing"` (the bought Modern English edition is still being written for this chapter).

**Reach it.** Fixture: a book whose Modern English is partly written; open an unwritten chapter in Modern English.

**Change.**

1. Restyle the wait page: eyebrow in spaced small caps, book title at title size, chapter in italic, the status line in italic with a progress bar 240 px wide and 2 px high under it (track `#d8cfbd`, ink fill to the written share), the count in the UI face, then the action "read the original meanwhile" in teal small caps and the fine line in italic grey.
2. Eyebrow reads "Tinct Modern English · AI" (production: "Tinct Modern English"). Every other string is production's. The status line is production's `"Writing this page. " + estimate + "."`.
3. On the spread the wait is the right-hand page; the left page is blank.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Tinct Modern English · AI" | new | Production's eyebrow "Tinct Modern English" (LabV2Sheet.tsx:557) with " · AI" added; set in small caps. |
| "Writing this page. About 2 minutes." | production | app/src/lab/LabModernWait.tsx:29 MODERN_WAIT_COPY.writing + estimate |
| "12 of 45 paragraphs in this chapter written" | production | app/src/lab/LabModernWait.tsx:31 MODERN_WAIT_COPY.progress |
| "read the original meanwhile" | production | app/src/lab/LabModernWait.tsx:32 MODERN_WAIT_COPY.readOriginal. production spells it "Read the original meanwhile" |
| "You’ll see a note when Modern English is ready here." | production | app/src/lab/LabModernWait.tsx:34 MODERN_WAIT_COPY.originalFine |
| "modern english · ai" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- "Tinct Modern English · AI": design adds "· AI" to production's eyebrow, to match the edition name "modern english · ai". Design wins.
- "read the original meanwhile" is production's "Read the original meanwhile" in small caps.

**Data.** None.

**Fixture.** `{"id": "F298", "book": "great-expectations", "chapter": 1, "edition": "modern-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "modernWait": {"kind": "writing", "done": 12, "total": 45, "estimate": "About 2 minutes", "offerOriginal": true}}}`

- Modern English is being written for this page (`modernWait`; production: LabModernWait.tsx:26-94).

<a id="f299"></a>
### F299 — fr-wait-p

[picture](../frames/14-edition/F299-fr-wait-p.png) · phone 390x844 · phone · theme Book · edition modern-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone, the same wait page: top bar "Great Expectations · Chapter 1 ∨"; the eyebrow, title, chapter, status line, progress line, count, "READ THE ORIGINAL MEANWHILE" and the fine line centred on the page; foot "page 1 of 24 · 0% of chapter".

**Code.** As [F298](#f298).

**Condition in code.** `modernWait.kind === "writing"` (the bought Modern English edition is still being written for this chapter).

**Reach it.** Fixture: a book whose Modern English is partly written; open an unwritten chapter in Modern English.

**Change.** Everything under Change in [F298](#f298), then:

4. Phone pill for a chapter with no name: "Chapter 1 ∨".

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Tinct Modern English · AI" | new | As above. |
| "Writing this page. About 2 minutes." | production | app/src/lab/LabModernWait.tsx:29 MODERN_WAIT_COPY.writing + estimate |
| "12 of 45 paragraphs in this chapter written" | production | app/src/lab/LabModernWait.tsx:31 MODERN_WAIT_COPY.progress |
| "read the original meanwhile" | production | app/src/lab/LabModernWait.tsx:32 MODERN_WAIT_COPY.readOriginal. production spells it "Read the original meanwhile" |
| "You’ll see a note when Modern English is ready here." | production | app/src/lab/LabModernWait.tsx:34 MODERN_WAIT_COPY.originalFine |
| "page 1 of 24 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Wording rulings.** As [F298](#f298).

**Data.** None.

**Fixture.** `{"id": "F299", "book": "great-expectations", "chapter": 1, "edition": "modern-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "modernWait": {"kind": "writing", "done": 12, "total": 45, "estimate": "About 2 minutes", "offerOriginal": true}}}`

- Modern English is being written for this page (`modernWait`; production: LabModernWait.tsx:26-94).

<a id="f300"></a>
### F300 — modern-ready-sp

[picture](../frames/14-edition/F300-modern-ready-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Ready"

**Erratum.** "modern english is ready · switch" (production's word) (rule 12.1). See ../ERRATA.md.

**Shows.** Two-page spread in the original (chapter 4, pages 43-44, running head "the counterpane"); under the book, in place of the progress text, the quiet line "modern english is ready · SWITCH TO IT".

**Code.** As [F298](#f298).

**Condition in code.** `modern.originalNote === "ready"` and not dismissed for this chapter (LabApp.tsx:8249): the reader chose "Read the original meanwhile" and Modern English has since been written for the paragraph on screen.

**Reach it.** Fixture: from F298 choose "read the original meanwhile", then mark the chapter written.

**Change.**

1. Replace production's notice bar (text, "Switch" button, × button) by a quiet line in the foot position: "modern english is ready" in italic grey, " · ", "switch" in teal small caps (production's word; the frame draws "switch to it").
2. "switch" switches the edition at the same paragraph (production `onSwitch`). The line withdraws when the reader turns the page (production `onDismiss`); no ×.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "modern english is ready" | production | app/src/lab/LabModernWait.tsx:36 MODERN_WAIT_COPY.ready. production spells it "Modern English is ready" |
| "Switch" | production | app/src/lab/LabModernWait.tsx:37 MODERN_WAIT_COPY (switch). Production's button word wins (../DESIGN-RULES.md 12.1). The picture draws "switch to it". |

**Wording rulings.** As [F298](#f298), plus:

- "modern english is ready" is production's "Modern English is ready". Production's "Switch" wins over the frame's "switch to it".

**Data.** None.

**Fixture.** `{"id": "F300", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 3}, "modernWait": {"kind": "writing", "done": 45, "total": 45, "offerOriginal": true}}}`

- Modern English has just become ready while the reader is in the original: `modernWait` with `done` equal to `total`.

<a id="end"></a>
## The end (`end`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F301](#f301) | end-sp | two-page spread | new | S6 |
| [F302](#f302) | end-mr | margin reader | new | S6 |
| [F303](#f303) | end-p | phone | new | S6 |

<a id="f301"></a>
### F301 — end-sp

[picture](../frames/15-end/F301-end-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Spread"

**Shows.** Two-page spread at the end of Moby-Dick: the left page is the last page of the Epilogue (folio 624); the right page is centred: "THE END", a short rule, italic "Moby-Dick; or, The Whale", "begun 14 November · finished 7 December", "135 CHAPTERS · 41 HIGHLIGHTS · 12 NOTES · 9 HOURS LISTENED", ⁂, "SUMMARY OF THE BOOK", "SHARE: FINISHED MOBY-DICK · BACK TO THE LIBRARY"; header "Moby-Dick · Epilogue · original · 1851 ∨"; foot "100% of book".

**Code.**

- app/src/lab/LabChapterEnd.tsx:30-50 (chapter end: production's last chapter ends with Summary only)
- app/src/lab/labPosition.ts:129, :182-201 finished chapters per book (`finished[bookId]`, finishedChaptersFor())
- app/src/readingTime/model.ts:39-44 LedgerRow { day, bookId, read, listen }; app/src/lab/labReadingTime.ts (reading-time ledger, table `public.reading_time`)
- app/src/lab/labHighlights.ts (highlights and notes per book), app/src/lab/LabShareSheet.tsx (share image)
- app/src/lab/LabApp.tsx:7552-7553 whole-book actions (start.wholeBook: Primer, Summary `lab-book-summary`)
- app/src/lab/userBook/ownShelf.ts:48-58 ownFinished (the only "finished" notion production has, for a reader's own books)

**Condition in code.** New: the reader moves past the last page of the last chapter (`nextLabChapter()` is null). Production stops at the chapter end with "Summary".

**Reach it.** Open the Epilogue (last chapter), go to its last page, turn once more.

**Change.**

1. After the last page of the last chapter add a closing page in the book's own style: "THE END" in spaced capitals (letter-spacing .3em), a 60 px hairline, the book's full title in italic ("Moby-Dick; or, The Whale"), then two meta lines, ⁂, and the links.
2. Meta line 1 (italic): "begun 14 November · finished 7 December". Meta line 2 (small caps): "135 chapters · 41 highlights · 12 notes · 9 hours listened". A part whose figure is zero or unknown is left out; if no date is known the first line is left out.
3. Links in teal small caps: "summary of the book" (production's whole-book Summary), then "share: finished Moby-Dick" (production share sheet with a card that names the book and the finish date) and "back to the library".
4. Spread: the closing page is the right-hand page facing the last text page; foot reads "100% of book". Margin reader: its own sheet after the last chapter's sheet. Phone: the page after the last text page; no foot.
5. Reaching this page marks the last chapter finished (production `finished`), nothing else. No quiz.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "THE END" | new |  |
| "begun 14 November · finished 7 December" | new |  |
| "135 chapters · 41 highlights · 12 notes · 9 hours listened" | new |  |
| "summary of the book" | new |  |
| "share: finished Moby-Dick" | new |  |
| "back to the library" | new |  |
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "100% of book" | production | app/src/i18n/readerCopy.ts:258 foot.bookPercent |

**Wording rulings.**

- "the end", "begun … · finished …", the counts line, "summary of the book", "share: finished Moby-Dick" and "back to the library" are new copy. Production's nearest strings are start.summary "Summary" and top.backToLibrary "Back to library".

**Data.**

- Date begun: the earliest `day` in the reader's reading-time ledger for this book. Date finished: the day the last chapter was first marked finished (today, when the page is first reached; store it with the finished mark). Signed-out readers and readers with the ledger off see no dates.
- Counts: chapters = the book's chapter count; highlights and notes = the reader's marks in this book across editions; hours listened = sum of `listen` seconds in the ledger for this book, rounded down to whole hours (left out under 1 hour).
- Full title with subtitle: registry title plus subtitle (the title page uses the same).

**Fixture.** `{"id": "F301", "book": "moby-dick", "chapter": 136, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"paragraph": 2}, "readingTime": [{"day": "2026-11-14", "bookId": "moby-dick", "read": 7200, "listen": 16200}, {"day": "2026-12-07", "bookId": "moby-dick", "read": 7200, "listen": 16200}], "finished": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136], "now": "2026-12-07T10:00:00Z", "marks": "moby-whole-book", "steps": [{"do": "key", "key": "ArrowRight"}, {"do": "wait", "for": "[data-testid=\"nr-end-page\"]"}]}}`

- Chapter 136 is the Epilogue, the last chapter of Moby-Dick (135 numbered chapters plus the Epilogue). Check the number against the edition file.
- After loading, turn one page forward to reach The End page (step below).
- Counts on the page: 41 highlights and 12 notes need a canned marks file `moby-whole-book` (41 highlights, 12 of them with notes, spread over the book); listen seconds add up to 9 hours.

<a id="f302"></a>
### F302 — end-mr

[picture](../frames/15-end/F302-end-mr.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Margin reader"

**Shows.** Margin reader at the end: the Epilogue's sheet ends; below it a new sheet holds the same closing block ("THE END", title, dates, counts, ⁂, the three links).

**Code.** As [F301](#f301).

**Condition in code.** New: the reader moves past the last page of the last chapter (`nextLabChapter()` is null). Production stops at the chapter end with "Summary".

**Reach it.** Open the Epilogue (last chapter), go to its last page, turn once more.

**Change.** Everything under Change in [F301](#f301).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "THE END" | new |  |
| "begun 14 November · finished 7 December" | new |  |
| "135 chapters · 41 highlights · 12 notes · 9 hours listened" | new |  |
| "summary of the book" | new |  |
| "share: finished Moby-Dick" | new |  |
| "back to the library" | new |  |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F301](#f301).

**Data.** As [F301](#f301).

**Fixture.** `{"id": "F302", "book": "moby-dick", "chapter": 136, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"paragraph": 2}, "readingTime": [{"day": "2026-11-14", "bookId": "moby-dick", "read": 7200, "listen": 16200}, {"day": "2026-12-07", "bookId": "moby-dick", "read": 7200, "listen": 16200}], "finished": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136], "now": "2026-12-07T10:00:00Z", "marks": "moby-whole-book"}}`

- Chapter 136 is the Epilogue, the last chapter of Moby-Dick (135 numbered chapters plus the Epilogue). Check the number against the edition file.
- Counts on the page: 41 highlights and 12 notes need a canned marks file `moby-whole-book` (41 highlights, 12 of them with notes, spread over the book); listen seconds add up to 9 hours.

<a id="f303"></a>
### F303 — end-p

[picture](../frames/15-end/F303-end-p.png) · phone 390x844 · phone · theme Book · edition original-en · **new** · S6 title page, opening, returning, continue-from, The End · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone closing page: top bar "Moby-Dick · Epilogue ∨"; centred "THE END", rule, title, dates, the counts on two lines, ⁂, "SUMMARY OF THE BOOK", "SHARE: FINISHED MOBY-DICK · BACK TO THE LIBRARY"; no foot.

**Code.** As [F301](#f301).

**Condition in code.** New: the reader moves past the last page of the last chapter (`nextLabChapter()` is null). Production stops at the chapter end with "Summary".

**Reach it.** Open the Epilogue (last chapter), go to its last page, turn once more.

**Change.** Everything under Change in [F301](#f301).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "THE END" | new |  |
| "begun 14 November · finished 7 December" | new |  |
| "135 chapters · 41 highlights · 12 notes · 9 hours listened" | new |  |
| "summary of the book" | new |  |
| "share: finished Moby-Dick" | new |  |
| "back to the library" | new |  |

**Wording rulings.** As [F301](#f301).

**Data.** As [F301](#f301).

**Fixture.** `{"id": "F303", "book": "moby-dick", "chapter": 136, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"paragraph": 2}, "readingTime": [{"day": "2026-11-14", "bookId": "moby-dick", "read": 7200, "listen": 16200}, {"day": "2026-12-07", "bookId": "moby-dick", "read": 7200, "listen": 16200}], "finished": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136], "now": "2026-12-07T10:00:00Z", "marks": "moby-whole-book", "steps": [{"do": "key", "key": "ArrowRight"}, {"do": "wait", "for": "[data-testid=\"nr-end-page\"]"}]}}`

- Chapter 136 is the Epilogue, the last chapter of Moby-Dick (135 numbered chapters plus the Epilogue). Check the number against the edition file.
- After loading, turn one page forward to reach The End page (step below).
- Counts on the page: 41 highlights and 12 notes need a canned marks file `moby-whole-book` (41 highlights, 12 of them with notes, spread over the book); listen seconds add up to 9 hours.

<a id="access"></a>
## Accessibility (`access`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F304](#f304) | a11y-focus-sp | two-page spread | changed | S7 |
| [F305](#f305) | a11y-motion-sp | two-page spread | changed | S7 |
| [F306](#f306) | a11y-big-p | phone | restyle | S7 |
| [F307](#f307) | a11y-small-p | phone | restyle | S7 |
| [F308](#f308) | kb-ask-p | phone | restyle | S7 |
| [F309](#f309) | kb-chat-p | phone | restyle | S7 |
| [F310](#f310) | kb-note-p | phone | restyle | S7 |

<a id="f304"></a>
### F304 — a11y-focus-sp

[picture](../frames/16-access/F304-a11y-focus-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Focus ring and name on t"

**Erratum.** `outline-offset: 2px`; colour `--nr-focus-ring-on-dark` here (the spread's dark top bar), `--nr-focus-ring` on paper-coloured surfaces (rule 17.1). See ../ERRATA.md.

**Shows.** Two-page spread with the header lit and the t button focused: a 2 px ring round the t and, under it, a small dark tooltip "Tinct menu: chat, talk, settings · t". The page shows margin note numbers and underlined passages.

**Code.**

- app/src/lab/LabSuperButton.tsx:53, :128 (accessible name: `menu.name` "Menu")
- app/src/i18n/readerCopy.ts:27 menu.name
- app/src/lab/lab.css (33 `:focus-visible` rules)
- app/src/lab/LabApp.tsx:7061-7083 single-key commands (t = Talk)

**Condition in code.** Keyboard focus on the t button (`:focus-visible`).

**Reach it.** Two-page layout: press Tab until the t is focused.

**Change.**

1. Focus ring on every interactive element: 2 px, `--nr-focus-ring` (teal `#1f4a5c` on paper-coloured surfaces; `--nr-focus-ring-on-dark` `#6fa8c4` on the spread's dark room and top bar; Dark: the accent grey `#b3aea4`; e-ink: black), 2 px offset, on keyboard focus only (../DESIGN-RULES.md 17.1). The frame draws the ring 5 px away; the rule wins.
2. The t button's accessible name and tooltip become "Tinct menu: chat, talk, settings" (production: "Menu"). The tooltip adds " · t", the glyph on the button; it appears on keyboard focus and after 600 ms of hover (designer default).
3. The header stays lit while keyboard focus is inside it.
4. Margin numbers and marked passages are in the tab order (../spec/INTERACTION.md R-038, R-039).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |
| "Tinct menu: chat, talk, settings · t" | new |  |

**Wording rulings.**

- "Tinct menu: chat, talk, settings" replaces production's "Menu" (../DESIGN-RULES.md 17.2).

**Data.** None.

**Fixture.** `{"id": "F304", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "focus", "target": "[data-testid=\"nr-header-t\"]"}]}}`

- The focus ring shows only for keyboard focus: if `focus` does not draw it, press Tab from the top of the page until the t is focused.
- Top bar lit (two-page spread: it shows while the pointer is near the top; move the pointer to y = 10 px, or away).

<a id="f305"></a>
### F305 — a11y-motion-sp

[picture](../frames/16-access/F305-a11y-motion-sp.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: structural

Caption on the board: "Reduced motion: pages cross-fade"

**Shows.** Two-page spread caught halfway through a page turn with reduced motion: both pages show the incoming text at about half strength with no leaf, no slide (the word "Narcissus" is underlined, note number 7 in the margin); foot "17% of chapter"; header dimmed.

**Code.**

- app/src/lab/LabApp.tsx:1013-1021 `reducedMotion` (media query `prefers-reduced-motion: reduce`, or e-ink)
- app/src/lab/LabApp.tsx:1050-1061 pageTurn (220 ms)
- app/src/lab/lab.css:627-650 page-enter animations; reduced motion sets `animation: none`

**Condition in code.** `reducedMotion` true and a page turn in progress.

**Reach it.** Set the system to reduce motion; Two-page layout; press j.

**Change.**

1. With reduced motion every motion becomes a cross-fade: the page turn fades the old spread out and the new one in (timing in ../spec/MOTION.md); production cuts with no animation.
2. The same for the opening motion, cards and panels.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "17% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- No copy.

**Data.** None.

**Fixture.** `{"id": "F305", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 3}, "reducedMotion": true, "motion": {"id": "M-06", "progress": 0.5}, "steps": [{"do": "key", "key": "ArrowRight"}]}}`

<a id="f306"></a>
### F306 — a11y-big-p

[picture](../frames/16-access/F306-a11y-big-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Largest text: long words break"

**Shows.** Phone at the largest text size: 14 lines of large justified text ("my substitute for pistol and ball…"), one line with wide word gaps ("coral reefs—commerce"); foot "page 9 of 52 · 15% of chapter".

**Code.**

- app/src/lab/labPrefs.ts:40-42 LAB_MIN_FONT_SIZE 0.8, LAB_MAX_FONT_SIZE 2.2, LAB_FONT_SIZES [0.8, 1.0, 1.2, 1.5, 1.8, 2.2]
- app/src/lab/lab.css:321-338 (hyphens, overflow-wrap on passage text)
- app/src/lab/labHearing.ts (phone pagination)

**Condition in code.** `prefs.fontSize === 2.2`.

**Reach it.** Phone: t -> Appearance -> text size to the largest step.

**Change.**

1. Largest size (2.2): text stays justified; long words hyphenate (production `hyphens: auto`) so no line is stretched wider than the frame's widest; a word longer than the line breaks (`overflow-wrap: break-word`).
2. At this size the chapter initial is two lines deep instead of three.
3. Nothing clips: top bar, foot and every card fit at this size.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "page 9 of 52 · 15% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Wording rulings.**

- Foot format "page 9 of 52 · 15% of chapter" (../DESIGN-RULES.md 7.3).

**Data.** None.

**Fixture.** `{"id": "F306", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 8}, "prefs": {"fontSize": 2.2}}}`

<a id="f307"></a>
### F307 — a11y-small-p

[picture](../frames/16-access/F307-a11y-small-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Smallest text"

**Shows.** Phone at the smallest text size: chapter 1 head ("MOBY-DICK", "CHAPTER 1.", "Loomings.", "⁂ primer · summary"), the initial C three lines deep, 24 lines of small justified text ending the first paragraph; foot "page 1 of 14 · 0% of chapter".

**Code.**

- app/src/lab/labPrefs.ts:40-42 LAB_MIN_FONT_SIZE 0.8, LAB_MAX_FONT_SIZE 2.2, LAB_FONT_SIZES [0.8, 1.0, 1.2, 1.5, 1.8, 2.2]
- app/src/lab/lab.css:321-338 (hyphens, overflow-wrap on passage text)
- app/src/lab/labHearing.ts (phone pagination)

**Condition in code.** `prefs.fontSize === 0.8`.

**Reach it.** Phone: t -> Appearance -> text size to the smallest step.

**Change.**

1. Smallest size (0.8): same page structure; the head and the initial keep their sizes relative to the text; the foot and the top bar keep their fixed sizes.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "page 1 of 14 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Wording rulings.**

- No new copy.

**Data.** None.

**Fixture.** `{"id": "F307", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "prefs": {"fontSize": 0.8}}}`

<a id="f308"></a>
### F308 — kb-ask-p

[picture](../frames/16-access/F308-kb-ask-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Asking"

**Shows.** Phone with the keyboard up while asking: page dimmed, "There is magic in it." marked; the card shows "ask ×", the quoted line “There is magic in it.”, and the field with "What magic does he me" and the microphone, talk and send buttons; the keyboard below.

**Code.**

- app/src/lab/labChrome.ts:309-312, :453, :488, :549-629 (visible viewport from `window.visualViewport`; sheets sit on the keyboard)
- app/src/lab/marginPhone/LabPhoneCard.tsx, phoneCardHeight.ts (card height)
- app/src/lab/notes/NoteField.tsx:66-72 (phone format row with "Done" above the keyboard)

**Condition in code.** Phone, a field in a bottom card has focus and `visualViewport.height` is reduced by the keyboard.

**Reach it.** Phone: select the sentence, tap Ask, type.

**Change.**

1. With the on-screen keyboard up, the bottom card sits directly on the keyboard and shrinks to: the card label and ×, the quoted line (one line, italic, with the grey rule at its left), and the field. Everything else in the card is hidden until the keyboard leaves.
2. The marked sentence stays visible on the page above the card; the page scrolls if needed so it is not covered.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "ask" | production | app/src/i18n/readerCopy.ts:127 bar.ask. production spells it "Ask" |

**Wording rulings.**

- No new copy.

**Data.** None.

**Fixture.** `{"id": "F308", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 3}, "ai": {"kind": "ask", "mode": "done"}, "steps": [{"do": "select", "target": "[data-testid=\"nr-paragraph\"][data-paragraph=\"4\"]", "from": 192, "to": 213, "via": "range"}, {"do": "click", "target": "[data-testid=\"nr-selection-ask\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"ask\"]"}, {"do": "type", "target": "[data-testid=\"nr-card-input\"]", "text": "What magic does he me"}]}}`

- The steps open the ask card on "There is magic in it." and type "What magic does he me" without sending.
- The on-screen keyboard is part of the picture, not of the page: compare only the area above it (set `viewport.clip` to the top 500 px once built).

<a id="f309"></a>
### F309 — kb-chat-p

[picture](../frames/16-access/F309-kb-chat-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Chat"

**Erratum.** Small caps 14px with the 1px rule under it; top radius 22px, 14px only while the sheet sits on the keyboard (rule 2.3). See ../ERRATA.md.

**Shows.** Phone with the keyboard up in chat: card "⁂ chat ×" showing the last question "Who are the Manhattoes?" and the first line of its answer "An old name for the people of Manhattan…", then the field with "And Corlears Hook"; the keyboard below.

**Code.** As [F308](#f308).

**Condition in code.** Phone, a field in a bottom card has focus and `visualViewport.height` is reduced by the keyboard.

**Reach it.** Phone: t -> Chat, tap the field, type.

**Change.**

1. With the keyboard up the chat card shrinks to its head, the last question, one line of the last answer, and the field.
2. The marked sentence stays visible on the page above the card; the page scrolls if needed so it is not covered.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |

**Wording rulings.** As [F308](#f308).

**Data.** None.

**Fixture.** `{"id": "F309", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 3}, "chat": "moby-ch1-1-turns", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-t\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"t\"]"}, {"do": "click", "target": "[data-testid=\"nr-menu-row\"][data-row=\"chat\"]"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}, {"do": "type", "target": "[data-testid=\"nr-chat-input\"]", "text": "And Corlears Hook"}]}}`

- The on-screen keyboard is part of the picture, not of the page: compare only the area above it (set `viewport.clip` to the top 500 px once built).

<a id="f310"></a>
### F310 — kb-note-p

[picture](../frames/16-access/F310-kb-note-p.png) · phone 390x844 · phone · theme Book · edition original-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A note"

**Shows.** Phone with the keyboard up while writing a note: card "your note ×", the quoted line “There is magic in it.”, the note text "The sea as a spell" with the caret on an underline; the keyboard below.

**Code.** As [F308](#f308).

**Condition in code.** Phone, a field in a bottom card has focus and `visualViewport.height` is reduced by the keyboard.

**Reach it.** Phone: select the sentence, tap the note icon, type.

**Change.** Everything under Change in [F308](#f308), then:

3. The note's format row (B, I, •, Done) sits between the card and the keyboard (production); the frame does not draw it.

**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Wording rulings.** As [F308](#f308).

**Data.** None.

**Fixture.** `{"id": "F310", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 3}}}`

- Open the note card: select the words, click the note icon in the bar and type the note.
- The on-screen keyboard is part of the picture, not of the page: compare only the area above it (set `viewport.clip` to the top 500 px once built).

<a id="empty"></a>
## Empty states (`empty`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F311](#f311) | r8-nh-empty-d | margin reader | changed | S2 |
| [F312](#f312) | r8-nh-empty-p | phone | changed | S2 |
| [F313](#f313) | r8-find-none-d | margin reader | changed | S2 |
| [F314](#f314) | r8-find-none-p | phone | changed | S2 |
| [F315](#f315) | r8-empty-chat-d | two-page spread | restyle | S4 |

<a id="f311"></a>
### F311 — r8-nh-empty-d

[picture](../frames/17-empty/F311-r8-nh-empty-d.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Nothing saved yet"

**Shows.** Margin reader (chapter 4), dimmed, with the contents panel on the "Notes & highlights" tab: filter row "AI · Highlights · Notes · All" (All active), "Copy all · Download", then "Nothing saved in this book yet." and the hint "select a passage to highlight it, or click the margin to write a note".

**Code.**

- app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS (AI, Highlights, Notes, All), :34 NOTEBOOK_EMPTY, :432 "Copy all" / "Download", :440-442 filter buttons (contents-notebook-{value}), :452-454 notebook rows, delete and "Undo"
- app/src/lab/labSuperMenu.ts:47 LAB_NOTEBOOK_LABEL = "Notebook"
- app/src/lab/sharedReader/sharedReaderNotebook.ts
- app/src/lab/LabApp.tsx:946 contentsNotebook, :7996 header notebook button, :8952
- app/src/lab/sharedReader/crossEditionMarks.ts (marks made in another edition)
- app/src/lab/LabContentsV2.notes.test.tsx, LabApp.notebookReturn.test.tsx

**Condition in code.** `view === "notebook"`, filter "all", no rows.

**Reach it.** A book with no marks: open contents, click "Notes & highlights".

**Change.**

1. Empty "All" filter: the line "Nothing saved in this book yet." in italic grey (production NOTEBOOK_EMPTY.all), and under it the hint "select a passage to highlight it, or click the margin to write a note" in smaller italic grey.
2. The other filters keep production's lines: "No saved conversations.", "No highlights saved for this edition.", "No notes saved for this edition."
3. Tabs, filter row and "Copy all · Download" stay; "Copy all" and "Download" are greyed while the list is empty.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | Production calls the view "Highlights & notes" (LabContentsV2.tsx:429) and the phone list "Notebook". The design's tab name wins; the word "Notebook" leaves the UI. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Nothing saved in this book yet." | production | app/src/lab/LabContentsV2.tsx:34 NOTEBOOK_EMPTY.all |
| "select a passage to highlight it, or click the margin to write a note" | new |  |

**Wording rulings.**

- "Nothing saved in this book yet." is production's string. The hint line is new copy; on touch devices it reads "hold a passage to highlight it or write a note" (designer default).

**Data.** None.

**Fixture.** `{"id": "F311", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": [], "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}]}}`

<a id="f312"></a>
### F312 — r8-nh-empty-p

[picture](../frames/17-empty/F312-r8-nh-empty-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone, contents as a full page under the top bar (pill "4 · The Counterpane ∧"): tabs "Contents" and "Notes & highlights" (active), search icon, ×; filter row; "Nothing saved in this book yet." and the hint over two lines.

**Code.** As [F311](#f311).

**Condition in code.** `view === "notebook"`, filter "all", no rows.

**Reach it.** As F311 on a phone.

**Change.** Everything under Change in [F311](#f311).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Contents" | production | app/src/lab/LabContentsV2.tsx:401-427 (tab) |
| "Notes & highlights" | new | As above. |
| "AI" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Highlights" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "Notes" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Copy all" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Download" | production | app/src/lab/LabContentsV2.tsx:432 |
| "Nothing saved in this book yet." | production | app/src/lab/LabContentsV2.tsx:34 NOTEBOOK_EMPTY.all |
| "select a passage to highlight it, or click the margin to write a note" | new |  |

**Wording rulings.** As [F311](#f311).

**Data.** None.

**Fixture.** `{"id": "F312", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "marks": [], "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-tab\"][data-tab=\"notes\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"notes\"]"}]}}`

<a id="f313"></a>
### F313 — r8-find-none-d

[picture](../frames/17-empty/F313-r8-find-none-d.png) · desktop 1440x900 · margin reader · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "No matches"

**Shows.** Margin reader, dimmed, with the search panel: field "← ⌕ whael ×", scopes "ALL" (underlined), "BOOK", "CHATS", then "No matches for “whael”. · SEARCH FOR WHALE".

**Code.**

- app/src/lab/LabContentsV2.tsx:406 search button -> showOverlay("search"), :429-431 overlay head (input placeholder "Search book or chats…"), :443 scopes All / Book / Chats, :446-451 results, :394 "Show more · {n} remaining", :398 history status
- app/src/lab/LabApp.tsx:947 contentsSearch (Ctrl+F / Cmd+F opens contents straight into search), :8953
- app/src/lab/labContents.ts:63 searchContents() (chapter titles, passages and chats; called at LabContentsV2.tsx:149)
- app/src/lab/LabContentsV2.test.tsx
- app/src/lab/LabContentsV2.tsx:450 "No matches."

**Condition in code.** `view === "search"`, a query with no result in the chosen scope.

**Reach it.** Open contents, click the search icon, type "whael".

**Change.**

1. No results: one line under the scopes: "No matches for “whael”." in italic grey. When a word of the book within edit distance 1 of the query exists, add " · " and the link "search for whale" in teal small caps; it replaces the query and runs the search.
2. Production's line is "No matches."; add the quoted query.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Book" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Chats" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "No matches for “whael”. · search for whale" | new |  |
| "No matches for “whael”." | new | Extends production "No matches." (LabContentsV2.tsx:450) with the query. |
| "search for whale" | new | Spelling suggestion; new. |

**Wording rulings.**

- "No matches for “{query}”." extends production's "No matches." (the design's wording wins).
- "search for whale" is new copy.

**Data.**

- A spelling suggestion: the closest word in the book's search index to the query (edit distance 1; the most frequent wins). Production's search has no suggestion.

**Fixture.** `{"id": "F313", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-search\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"search\"]"}, {"do": "type", "target": "[data-testid=\"nr-search-input\"]", "text": "whael"}]}}`

<a id="f314"></a>
### F314 — r8-find-none-p

[picture](../frames/17-empty/F314-r8-find-none-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S2 panels · compare: pixel

Caption on the board: "Phone"

**Shows.** Phone, search as a full page under the top bar: field "← ⌕ whael ×", scopes, "No matches for “whael”. · SEARCH FOR WHALE".

**Code.** As [F313](#f313).

**Condition in code.** `view === "search"`, a query with no result in the chosen scope.

**Reach it.** As F313 on a phone.

**Change.** Everything under Change in [F313](#f313).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "All" | production | app/src/lab/LabContentsV2.tsx:31 NOTEBOOK_FILTERS / :443 search scopes |
| "Book" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "Chats" | production | app/src/lab/LabContentsV2.tsx:443 search scopes |
| "No matches for “whael”. · search for whale" | new |  |
| "No matches for “whael”." | new | As above. |
| "search for whale" | new | Spelling suggestion; new. |

**Wording rulings.** As [F313](#f313).

**Data.** As [F313](#f313).

**Fixture.** `{"id": "F314", "book": "moby-dick", "chapter": 4, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}, "steps": [{"do": "click", "target": "[data-testid=\"nr-header-chapter\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"contents\"]"}, {"do": "click", "target": "[data-testid=\"nr-contents-search\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"search\"]"}, {"do": "type", "target": "[data-testid=\"nr-search-input\"]", "text": "whael"}]}}`

<a id="f315"></a>
### F315 — r8-empty-chat-d

[picture](../frames/17-empty/F315-r8-empty-chat-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S4 AI · compare: pixel

Caption on the board: "No conversations yet"

**Erratum.** No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread with the chat panel hanging from the t and no conversation yet: head "⁂ chat", – and ×, an empty body, and the ask field with the placeholder "Ask about Chapter 1 — Loomings…" and its three buttons.

**Code.** As [F178](#f178).

**Condition in code.** Chat open with an empty thread for this book.

**Reach it.** A book with no chat history: t -> Chat.

**Change.**

1. Empty chat: no greeting, no suggestions, no illustration. The panel is its head and the field; the placeholder names the chapter (production composerPlaceholder).
2. The panel is as short as its content: head plus field.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "chat" | production | app/src/i18n/readerCopy.ts:30 menu.chat. production spells it "Chat" |
| "Ask about Chapter 1 — Loomings…" | production | app/src/lab/LabApp.tsx:7174 composerPlaceholder "Ask about {chapter}…" |

**Wording rulings.**

- "Ask about Chapter 1 — Loomings…" is production's composerPlaceholder "Ask about {chapter}…".

**Data.** None.

**Fixture.** `{"id": "F315", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "steps": [{"do": "key", "key": "c"}, {"do": "wait", "for": "[data-testid=\"nr-chat\"]"}]}}`

<a id="themes"></a>
## Themes (`themes`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F316](#f316) | th-book | two-page spread | restyle | S1 |
| [F317](#f317) | th-light | two-page spread | restyle | S1 |
| [F318](#f318) | th-white | two-page spread | restyle | S1 |
| [F319](#f319) | th-dark | two-page spread | restyle | S1 |
| [F320](#f320) | th-eink | two-page spread | restyle | S1 |
| [F321](#f321) | th-dark-p | phone | restyle | S1 |
| [F322](#f322) | th-eink-p | phone | restyle | S1 |

<a id="f316"></a>
### F316 — th-book

[picture](../frames/18-themes/F316-th-book.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "Book"

**Shows.** Book theme on the two-page spread: dark green-black room, sea-green cloth edge, warm paper pages with the fold lit from the left, ink text, teal ⁂ accents, AI numbers pale, the reader's number gold. Same page in every theme: pages 2-3 of chapter 1 with six margin numbers and their underlined passages, running heads, folios, "14% of chapter".

**Code.**

- app/src/lab/labPrefs.ts:88 LabTheme = "system" | "light" | "white" | "dark" | "book"; :96 labStoredTheme(); :238 default theme
- app/src/lab/LabApp.tsx:2439-2456 (writes `data-theme` on <html>), :7801-7810 (reader root classes and `data-theme={resolvedTheme}`)
- app/src/lab/displayProfileStyles.ts (e-ink: `data-eink="true"` on <html>)
- app/src/lab/lab.css (`.lab.is-night`, `[data-theme]` rules)
- app/src/lab/LabV2Sheet.tsx:364-450 (Appearance: theme swatches)

**Condition in code.** `prefs.theme === "book"` (`data-theme="book"`).

**Reach it.** Aa -> Theme.

**Change.**

1. Book is the default theme for a new reader. Room, cloth, paper, ink and accent come from the Book tokens (../DESIGN-RULES.md 2.3, 2.7, 3.3).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- No copy differs between themes.

**Data.** None.

**Fixture.** `{"id": "F316", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard"}}`

<a id="f317"></a>
### F317 — th-light

[picture](../frames/18-themes/F317-th-light.png) · desktop 1440x900 · two-page spread · theme Light · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "Light"

**Shows.** Light theme: warm paper room, the book as paler pages with a thin dark edge at top and bottom, header in ink on paper, same marks. Same page in every theme: pages 2-3 of chapter 1 with six margin numbers and their underlined passages, running heads, folios, "14% of chapter".

**Code.** As [F316](#f316).

**Condition in code.** `prefs.theme === "light"`.

**Reach it.** Aa -> Theme.

**Change.**

1. Light: the room is paper-coloured; the cloth shows only as its edge (5 px at the left and top, 6 px at the foot); the fold shading stays.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F316](#f316).

**Data.** None.

**Fixture.** `{"id": "F317", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "light", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard"}}`

<a id="f318"></a>
### F318 — th-white

[picture](../frames/18-themes/F318-th-white.png) · desktop 1440x900 · two-page spread · theme White · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "White"

**Shows.** White theme: pale grey room, pure white pages with no cloth edge and a faint fold shadow, ink text, same marks. Same page in every theme: pages 2-3 of chapter 1 with six margin numbers and their underlined passages, running heads, folios, "14% of chapter".

**Code.** As [F316](#f316).

**Condition in code.** `prefs.theme === "white"` (stored as theme "light" with `paper: "white"`).

**Reach it.** Aa -> Theme.

**Change.**

1. White: white pages, no cloth, room `--nr-room-spread` (`#e9e9e6`); keep the gold and pale numbers.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F316](#f316).

**Data.** None.

**Fixture.** `{"id": "F318", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "white", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard"}}`

<a id="f319"></a>
### F319 — th-dark

[picture](../frames/18-themes/F319-th-dark.png) · desktop 1440x900 · two-page spread · theme Dark · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "Dark"

**Shows.** Dark theme: charcoal room, slightly lighter charcoal cloth and pages, soft grey text, all accents grey (no teal, no gold): underlines and numbers in the muted grey. Same page in every theme: pages 2-3 of chapter 1 with six margin numbers and their underlined passages, running heads, folios, "14% of chapter".

**Code.** As [F316](#f316).

**Condition in code.** `prefs.theme === "dark"` (`.lab.is-night`).

**Reach it.** Aa -> Theme.

**Change.**

1. Dark is neutral charcoal: room #151618, cloth #26282b, page #1e1f22, text #cfcac0, accent #b3aea4. No teal and no bright colour anywhere; the reader's notes and the AI layer differ by strength only.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F316](#f316).

**Data.** None.

**Fixture.** `{"id": "F319", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "dark", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard"}}`

<a id="f320"></a>
### F320 — th-eink

[picture](../frames/18-themes/F320-th-eink.png) · desktop 1440x900 · two-page spread · theme e-ink · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "e-ink"

**Shows.** E-ink mode: white screen, the spread drawn as two white pages inside a 1 px black frame with a 1 px gutter line, no shading, black text, margin numbers and underlines in black (AI underlines dotted). Same page in every theme: pages 2-3 of chapter 1 with six margin numbers and their underlined passages, running heads, folios, "14% of chapter".

**Code.** As [F316](#f316).

**Condition in code.** E-ink display profile on (`document.documentElement.dataset.eink === "true"`).

**Reach it.** Aa -> Advanced settings -> e-ink display (production's switch).

**Change.**

1. E-ink: no gradients, no shadows, no opacity fades, no motion (production already forces reduced motion in e-ink). 1 px black rules replace cloth and fold. AI marks are told from the reader's by a dotted underline instead of colour.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F316](#f316).

**Data.** None.

**Fixture.** `{"id": "F320", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "eink", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "marks": "moby-ch1-standard"}}`

<a id="f321"></a>
### F321 — th-dark-p

[picture](../frames/18-themes/F321-th-dark-p.png) · phone 390x844 · phone · theme Dark · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "Dark"

**Shows.** Phone in the Dark theme at the top of chapter 1: charcoal page, grey text, chapter head, "⁂ primer · summary" in grey, the engraved initial C in outline on charcoal; foot "page 1 of 20 · 0% of chapter".

**Code.** As [F316](#f316).

**Condition in code.** As F319 on the phone.

**Reach it.** Phone: t -> Appearance -> Dark.

**Change.**

1. Dark on the phone: same tokens as F319. The engraved initial inverts: charcoal square, grey rule and letter.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "page 1 of 20 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Wording rulings.** As [F316](#f316).

**Data.** None.

**Fixture.** `{"id": "F321", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "dark", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}}}`

<a id="f322"></a>
### F322 — th-eink-p

[picture](../frames/18-themes/F322-th-eink-p.png) · phone 390x844 · phone · theme e-ink · edition original-en · **restyle** · S1 core reading · compare: pixel

Caption on the board: "e-ink"

**Shows.** Phone in e-ink mode at the top of chapter 1: white page, black text, the tapered rule as a plain 1 px line, initial C in solid black; foot "page 1 of 20 · 0% of chapter".

**Code.** As [F316](#f316).

**Condition in code.** As F320 on the phone.

**Reach it.** Phone: t -> Appearance -> Advanced settings -> e-ink display.

**Change.**

1. E-ink on the phone: as F320. The pill is a 1 px outline, not a tint.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 20 · 0% of chapter" | new | As above. |

**Wording rulings.** As [F316](#f316).

**Data.** None.

**Fixture.** `{"id": "F322", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "eink", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}}}`

<a id="compare"></a>
## Compare (`compare`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F323](#f323) | cmp-c | Compare (two editions on one spread) | changed | S7 |
| [F324](#f324) | cmp-c-open | Compare (two editions on one spread) | changed | S7 |
| [F325](#f325) | cmp-c-next | Compare (two editions on one spread) | changed | S7 |
| [F326](#f326) | r8-cmp-na-d | two-page spread | restyle | S7 |

<a id="f323"></a>
### F323 — cmp-c

[picture](../frames/19-compare/F323-cmp-c.png) · desktop 1440x900 · Compare (two editions on one spread) · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Aligned paragraphs"

**Erratum.** Sea-green `#2b392a → #212c21` (the cloth table in `../build/data/cloth/cloth.json` wins for every book) (rule 2.7). See ../ERRATA.md.

**Shows.** Compare on desktop, chapter 1, paragraphs 2-4: left page labelled "ORIGINAL · 1851", right page "MODERN ENGLISH · AI"; each paragraph starts level with its twin, "¶2", "¶3", "¶4" at the gutter on both pages; header "Moby-Dick · Chapter 1 — Loomings · compare ∨"; foot "7% of chapter".

**Code.**

- app/src/lab/LabApp.tsx:759 desktopCompareActive, :1158-1160 desktopCompareEnabled (`prefs.compareOpen && prefs.primaryEdition !== prefs.compareEdition`), :2048 layout choice, :7074 command x "Compare editions"
- app/src/lab/LabApp.tsx:8233 `lab-compare-divider` (the vertical word "Compare"), :8495-8519 compare pane and its label ("Original · {edition label}")
- app/src/lab/labDesktopLayout.ts (layout "compare")
- app/src/lab/lab.css:7660-7668 (.lab-compare-divider)
- app/src/i18n/readerCopy.ts:61 sheet.layoutCompare, :64 sheet.layoutCompareHint, :79-82 sheet.compareNo*
- app/src/lab/LabApp.compareDefault.test.tsx, LabV2Compare.test.tsx, labCompare.test.ts and the compare acceptance scripts in app/scripts (check-reader-panels.mjs uses `?view=compare`)

**Condition in code.** `desktopCompareActive` (layout "compare") and `desktopCompareEnabled`.

**Reach it.** Aa -> Layout -> Compare (or press x).

**Change.**

1. Compare is the open book with the original on the left page and Modern English on the right. Each page has its label where the running head sits: "original · 1851" (left), "modern english · ai" (right), in spaced small caps.
2. Paragraph n starts at the same height on both pages; the left page dictates and the shorter side gets the extra space after its paragraph. A small grey "¶n" stands at the gutter edge of each page at each paragraph's first line.
3. Remove production's centre divider with the vertical word "Compare". The book's own fold is the divider.
4. Header: the edition part reads "· compare ∨" and opens the edition control. Foot: one progress line, centred under the gutter. No folios on the pages.
5. Page turn, selection, cards and notes behave as on the two-page spread; a selection on either page opens the bar for that page's edition (production `selectionPopup.side`).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "modern english · ai" | new | Replaces production "Modern English" plus the tag "AI-generated" (readerCopy.ts:88). Design wins (../DESIGN-RULES.md 15.6). |
| "compare" | production | app/src/i18n/readerCopy.ts:61 sheet.layoutCompare. production spells it "Compare" |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "7% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- Page labels follow readerEditionLabel(): "original · 1851", "modern english · ai". Production's label "Original · Original (1851)" goes.
- "· compare ∨" in the header is new copy (production: sheet.layoutCompare "Compare").

**Data.**

- Per paragraph: its height in each edition at the current type size (measured at layout time) to align paragraph starts. Production aligns by paragraph index already.

**Fixture.** `{"id": "F323", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "compare", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "compareWith": "modern-en", "cloth": {"top": "#24404d", "bottom": "#1a313b"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f324"></a>
### F324 — cmp-c-open

[picture](../frames/19-compare/F324-cmp-c-open.png) · desktop 1440x900 · Compare (two editions on one spread) · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Chapter opening"

**Erratum.** Sea-green `#2b392a → #212c21` (the cloth table in `../build/data/cloth/cloth.json` wins for every book) (rule 2.7). See ../ERRATA.md.

**Shows.** Compare at the chapter opening: both pages carry the full chapter head (label, "MOBY-DICK", rule, "CHAPTER 1.", "Loomings.", "⁂ primer · summary") and the engraved initial C; "¶1" at the gutter; foot "0% of chapter".

**Code.** As [F323](#f323).

**Condition in code.** `desktopCompareActive` (layout "compare") and `desktopCompareEnabled`.

**Reach it.** Aa -> Layout -> Compare (or press x).

**Change.** Everything under Change in [F323](#f323), then:

6. At a chapter opening both pages carry the chapter head and the initial, so paragraph 1 starts level.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "modern english · ai" | new | As above. |
| "compare" | production | app/src/i18n/readerCopy.ts:61 sheet.layoutCompare. production spells it "Compare" |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F323](#f323).

**Data.** As [F323](#f323).

**Fixture.** `{"id": "F324", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "compare", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "compareWith": "modern-en", "cloth": {"top": "#24404d", "bottom": "#1a313b"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f325"></a>
### F325 — cmp-c-next

[picture](../frames/19-compare/F325-cmp-c-next.png) · desktop 1440x900 · Compare (two editions on one spread) · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Next spread"

**Erratum.** Sea-green `#2b392a → #212c21` (the cloth table in `../build/data/cloth/cloth.json` wins for every book) (rule 2.7). See ../ERRATA.md.

**Shows.** Compare, next spread: paragraphs 5 and 6 aligned on both pages with "¶5" and "¶6" at the gutter; foot "14% of chapter".

**Code.** As [F323](#f323).

**Condition in code.** `desktopCompareActive` (layout "compare") and `desktopCompareEnabled`.

**Reach it.** As F323, then turn one page.

**Change.** Points 1–2 under Change in [F323](#f323).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "modern english · ai" | new | As above. |
| "compare" | production | app/src/i18n/readerCopy.ts:61 sheet.layoutCompare. production spells it "Compare" |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "14% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F323](#f323).

**Data.** As [F323](#f323).

**Fixture.** `{"id": "F325", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "compare", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 2}, "compareWith": "modern-en", "cloth": {"top": "#24404d", "bottom": "#1a313b"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f326"></a>
### F326 — r8-cmp-na-d

[picture](../frames/19-compare/F326-r8-cmp-na-d.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Not available for two versions"

**Erratum.** Appearance does not dim the page (rule 9.3). No padding, no line (rule 2.3). See ../ERRATA.md.

**Shows.** Two-page spread with the Appearance panel open: LAYOUT rows "Margin", "Two-page", "Compare" (checked) with their hints, THEME swatches, TEXT SIZE, "Advanced settings", "restore defaults", and at the foot the italic line "Compare isn’t available for these two versions: their paragraphs don’t line up." The page behind stays a normal two-page spread.

**Code.** As [F146](#f146), plus:

- app/src/i18n/readerCopy.ts:82 sheet.compareNoParagraphs "Compare isn’t available for these two versions: their paragraphs don’t line up."
- app/src/lab/sharedReader/crossEditionMarks.ts:33 carriesAcross() (`edition.aligned === false`)

**Condition in code.** Appearance open, Compare chosen, and the two editions are not aligned (`aligned === false` on either).

**Reach it.** A book whose compare edition is not paragraph-aligned (for example the Odyssey with Pope's verse): Aa -> Layout -> Compare.

**Change.**

1. When Compare cannot be shown, the reader stays in Two-page and the Appearance panel says why in one italic grey line at its foot (production string).
2. The frame draws the page dimmed behind this panel; Appearance does not dim the page (../DESIGN-RULES.md 9.3).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Appearance" | production | app/src/i18n/readerCopy.ts:37 menu.appearance |
| "LAYOUT" | production | app/src/i18n/readerCopy.ts:58 sheet.layout. production spells it "Layout" |
| "Flowing text with room for passage cards." | production | app/src/i18n/readerCopy.ts:62 sheet.layoutMarginHint |
| "Turn through two facing pages." | production | app/src/i18n/readerCopy.ts:63 sheet.layoutTwoPageHint |
| "Read compatible versions side by side." | production | app/src/i18n/readerCopy.ts:64 sheet.layoutCompareHint |
| "Book" | production | app/src/lab/labV2Sheet.ts:43 LAB_V2_THEMES |
| "Light" | production | app/src/lab/labV2Sheet.ts:44 LAB_V2_THEMES |
| "White" | production | app/src/lab/labV2Sheet.ts:45 LAB_V2_THEMES |
| "Dark" | production | app/src/lab/labV2Sheet.ts:46 LAB_V2_THEMES |
| "TEXT SIZE" | production | app/src/i18n/readerCopy.ts:71 sheet.textSize. production spells it "Text size" |
| "Advanced settings" | production | app/src/i18n/readerCopy.ts:55 sheet.advanced |
| "restore defaults" | production | app/src/i18n/readerCopy.ts:97 sheet.restore. production spells it "Restore defaults" |
| "Compare isn’t available for these two versions: their paragraphs don’t line up." | production | app/src/i18n/readerCopy.ts:82 sheet.compareNoParagraphs |

**Wording rulings.**

- The line is production's sheet.compareNoParagraphs, unchanged. Layout names and hints are production's sheet.layout* strings.

**Data.** None.

**Fixture.** `{"id": "F326", "book": "odyssey", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 1}, "compareWith": "verse-en", "steps": [{"do": "click", "target": "[data-testid=\"nr-header-aa\"]"}, {"do": "wait", "for": "[data-testid=\"nr-panel\"][data-panel=\"aa\"]"}]}}`

<a id="free"></a>
## Free mode & your own books (`free`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F327](#f327) | fr-margin-d | margin reader | restyle | S7 |
| [F328](#f328) | cmp-c | Compare (two editions on one spread) | changed | S7 |
| [F329](#f329) | fr-phone | phone | restyle | S7 |
| [F330](#f330) | pdf-prep-d | margin reader | changed | S7 |
| [F331](#f331) | pdf-scan-d | margin reader | changed | S7 |
| [F332](#f332) | own-tinct | margin reader | changed | S7 |
| [F333](#f333) | own-pages | own PDF, original pages | changed | S7 |
| [F334](#f334) | pdf-rotate-p | phone | changed | S7 |
| [F335](#f335) | pdf-quiz-wait | margin reader | changed | S7 |
| [F336](#f336) | pdf-quiz-graded | margin reader | changed | S7 |
| [F337](#f337) | pdf-quiz-score | margin reader | changed | S7 |

<a id="f327"></a>
### F327 — fr-margin-d

[picture](../frames/20-free/F327-fr-margin-d.png) · desktop 1440x900 · margin reader · theme Book · edition modern-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Original · Modern"

**Erratum.** No edition part in free mode; the switch "original · modern · both" names the edition (NEW-BEHAVIOUR.md N-66 (designer default)). See ../ERRATA.md.

**Shows.** Free mode in the margin reader, Modern English: header with ←, "Moby-Dick · Chapter 1 — Loomings", the switch "ORIGINAL · MODERN · BOTH" (MODERN underlined) and t; the sheet has the book title, "CHAPTER 1.", "Loomings.", the source line "Modern English made with AI from Herman Melville’s original", the initial C and the text; in the notes column the grey hint "Highlight any passage to have it explained, simplified, or to ask about it."

**Code.**

- app/src/lab/freeMode/freeMode.ts:1-30 (what free mode is: `/reader?book={id}&mode=free`), :114 FREE_MODE, :208-217 source line ("Modern English made with AI from {author}’s original")
- app/src/lab/freeMode/LabFreeMode.tsx:28-45 LabFreeModeEditions (`lab-free-editions`: Original · Modern · Both), :48 freeModeFolio(), :52-62 LabFreeModePhoneBand (`lab-free-band`, `lab-free-folio`)
- app/src/lab/LabChapterHeading.tsx:74 useFreeModeSourceLine() -> `lab-free-source`
- app/src/lab/LabApp.tsx:7938 `lab-free-back`
- app/src/lab/freeMode/freeMode.css
- app/src/lab/freeMode/freeModeChrome.test.tsx, freeModePosition.test.tsx, freeModeAi.test.tsx

**Condition in code.** `FREE_MODE` true (address has `mode=free` and the device has no session).

**Reach it.** Signed out: open /reader?book=moby-dick&mode=free.

**Change.**

1. Free mode keeps production's behaviour: no account, no narration, no Talk, no primer; only Original, Modern and (desktop) Both; a guest's ten AI actions on a selection.
2. Chapter head in free mode: no "⁂ primer · summary" line. In Modern English the source line stands under the chapter name in small italic grey: "Modern English made with AI from Herman Melville’s original" (production).
3. Desktop: the switch "ORIGINAL · MODERN · BOTH" sits at the right of the header before the t, in spaced small caps, the current one underlined. The header has no ▶ and no Aa. "Both" is Compare (F328).
4. The header's edition part is not shown in free mode: the switch names the edition (designer default; the frame still draws "· original · 1851 ∨").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "Modern English made with AI from Herman Melville’s original" | production | app/src/lab/freeMode/freeMode.ts:215 (template "Modern English made with AI from {author}’s original") |
| "Highlight any passage to have it explained, simplified, or to ask about it." | production | app/src/i18n/readerCopy.ts:243 start.firstHintDesktop |
| "original" | production | app/src/lab/freeMode/LabFreeMode.tsx:28-45 (switch label). production spells it "Original" |
| "modern" | production | app/src/lab/freeMode/LabFreeMode.tsx:28-45 (switch label). production spells it "Modern" |
| "both" | production | app/src/lab/freeMode/LabFreeMode.tsx:28-45 (switch label). production spells it "Both" |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- "original", "modern", "both" are production's switch labels in small caps.
- The source line and the hint are production strings (freeMode.ts:215, start.firstHintDesktop).

**Data.** None.

**Fixture.** `{"id": "F327", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "firstVisit": true}}`

- Address: /reader?book=moby-dick&mode=free.

<a id="f328"></a>
### F328 — cmp-c

[picture](../frames/19-compare/F323-cmp-c.png) · desktop 1440x900 · Compare (two editions on one spread) · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Both: Compare"

**Erratum.** Sea-green `#2b392a → #212c21` (the cloth table in `../build/data/cloth/cloth.json` wins for every book) (rule 2.7). The free-mode header: the switch with "both" underlined in place of "· compare ∨"; no ▶, no Aa (NEW-BEHAVIOUR.md N-66). See ../ERRATA.md.

**Shows.** Free mode, Both: the Compare spread of F323 (the frame is the same picture): original on the left page, Modern English on the right, "¶2"-"¶4" at the gutter, foot "7% of chapter".

**Code.** As [F327](#f327), plus:

- app/src/lab/LabApp.tsx:759 desktopCompareActive, :1158-1160 desktopCompareEnabled (`prefs.compareOpen && prefs.primaryEdition !== prefs.compareEdition`), :2048 layout choice, :7074 command x "Compare editions"
- app/src/lab/LabApp.tsx:8233 `lab-compare-divider` (the vertical word "Compare"), :8495-8519 compare pane and its label ("Original · {edition label}")
- app/src/lab/labDesktopLayout.ts (layout "compare")

**Condition in code.** `FREE_MODE` and the switch on "Both" (production: the reader's own Compare view).

**Reach it.** Free mode on desktop: click "BOTH".

**Change.** Points 1–3 under Change in [F323](#f323), then:

4. In free mode the header keeps the switch with "BOTH" underlined in place of "· compare ∨", and has no ▶ and no Aa (the frame draws the ordinary Compare header).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "modern english · ai" | new | Replaces production "Modern English" plus the tag "AI-generated" (readerCopy.ts:88). Design wins (../DESIGN-RULES.md 15.6). |
| "compare" | production | app/src/i18n/readerCopy.ts:61 sheet.layoutCompare. production spells it "Compare" |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "7% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- As F323.

**Data.** None.

**Fixture.** `{"id": "F328", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "compare", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"account": "guest", "place": {"page": 1}, "compareWith": "modern-en", "cloth": {"top": "#24404d", "bottom": "#1a313b"}}}`

- Address: /reader?book=moby-dick&mode=free.
- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f329"></a>
### F329 — fr-phone

[picture](../frames/20-free/F329-fr-phone.png) · phone 390x844 · phone · theme Book · edition modern-en · **restyle** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Phone"

**Shows.** Free mode on the phone, Modern English: top bar "Moby-Dick · 1 · Loomings ∨" and t (no ▶); chapter head with the source line over two lines; initial C and text; at the foot the band "ORIGINAL · MODERN" (MODERN underlined) with "1 / 15" at the right.

**Code.** As [F327](#f327).

**Condition in code.** `FREE_MODE` true (address has `mode=free` and the device has no session).

**Reach it.** Signed out: open /reader?book=moby-dick&mode=free.

**Change.** Points 1–2 under Change in [F327](#f327), then:

3. Phone: the switch is production's band at the foot: "ORIGINAL · MODERN" centred, the page count at the right. No "Both" on the phone.
4. The band shows "{page} / {pages}" of the chapter ("1 / 15"). Production shows the page number alone; add the total.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Modern English made with AI from Herman Melville’s original" | production | app/src/lab/freeMode/freeMode.ts:215 (template "Modern English made with AI from {author}’s original") |
| "original" | production | app/src/lab/freeMode/LabFreeMode.tsx:28-45 (switch label). production spells it "Original" |
| "modern" | production | app/src/lab/freeMode/LabFreeMode.tsx:28-45 (switch label). production spells it "Modern" |

**Wording rulings.** As [F327](#f327), plus:

- "1 / 15": the frame's form wins over production's single number (free mode keeps its own short foot; the ordinary foot "page 1 of 15 · 0% of chapter" is not used here).

**Data.** None.

**Fixture.** `{"id": "F329", "book": "moby-dick", "chapter": 1, "edition": "modern-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"account": "guest", "place": {"page": 0}}}`

- Address: /reader?book=moby-dick&mode=free.

<a id="f330"></a>
### F330 — pdf-prep-d

[picture](../frames/20-free/F330-pdf-prep-d.png) · desktop 1440x900 · margin reader · theme Book · edition tinct-text · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Preparing it"

**Shows.** An uploaded PDF being prepared: header "Field notes, 2026 · Preparing ∨" with no other controls; one sheet with "Field notes, 2026", "your PDF · 84 pages", three steps ("Opening the PDF…" done, "Checking the text and chapters…" current in italic, "Saving your Tinct book…" to come), a progress hairline, and the italic line "You can leave this page; the book appears on your shelf when it is ready."

**Code.**

- app/src/lab/userBook/UserBookReader.tsx (own-book reader shell; :415-420 conversion errors)
- app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx:356-358 conversion stages ("Opening the PDF…", "Checking the text and chapters…", "Preparing illustrations…", "Saving your Tinct book…", "Preparing pages {done} of {total}") and <progress>
- app/src/lab/userBook/userBookSource.ts:64-66 editions of a PDF: "Tinct text", "Original pages" / "Margin view (original pages)"
- app/src/lab/userBook/userBookStore.ts, pdfEdition.ts, ocrEdition.ts, scanRecognition.ts
- app/src/lab/sharedReader/pdf/PdfBookSwitcher.tsx:29, PdfOriginalSurface.tsx, PdfContinuousSurface.tsx, pdfOriginal.css
- app/src/lab/sharedReader/pdf/PdfRotateHint.tsx:24 "Turn your phone sideways to read the page larger."
- app/src/lab/sharedReader/pdf/*.test.tsx, app/src/lab/userBook/__fixtures__

**Condition in code.** `textBusy` with `textProgress.stage` "loading" | "scanning" | "images" | "saving" | "text".

**Reach it.** Add a PDF with a text layer and accept "make it a Tinct book"; the state lasts while it converts.

**Change.**

1. Show the conversion as a sheet: title, "your PDF · {n} pages" in italic grey, then production's stage lines as a list with a dot each (filled = done, filled and italic = current, hollow = to come), then a progress bar 440 px wide and 3 px high, then the fine line.
2. Stage lines are production's strings. Production shows one line at a time with a <progress>; list all that apply to this file ("Preparing illustrations…" only when the PDF has pictures).
3. Header: the title and "Preparing ∨" in the chapter position; no ▶, Aa or t until the book opens.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "your PDF · 84 pages" | new |  |
| "Opening the PDF…" | production | app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx:356 |
| "Checking the text and chapters…" | production | app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx:356 |
| "Saving your Tinct book…" | production | app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx:356 |
| "You can leave this page; the book appears on your shelf when it is ready." | new |  |
| "Preparing" | new |  |

**Wording rulings.**

- Stage lines are production strings.
- "your PDF · 84 pages" and "You can leave this page; the book appears on your shelf when it is ready." are new copy.
- "Preparing" in the header is new copy.

**Data.**

- none
- Page count of the PDF (production record `pages`).
- Whether leaving the page keeps the conversion running: not confirmed in the code read for this map. If it stops, drop the fine line's first half and keep the reader on the page (log in ../QUESTIONS.md).

**Fixture.** `{"id": "F330", "book": "own:field-notes-2026", "chapter": 1, "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {}}`

- Canned own book `canned/own/field-notes-2026.json`: {"kind": "pdf", "stage": "scanning", "pages": 84}.

<a id="f331"></a>
### F331 — pdf-scan-d

[picture](../frames/20-free/F331-pdf-scan-d.png) · desktop 1440x900 · margin reader · theme Book · edition pdf-pages · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A scan: its pages only"

**Erratum.** Production's sentence: "This PDF needs recognised text before it can become a Tinct book. You can keep reading its original pages." (rule 12.1). See ../ERRATA.md.

**Shows.** A scanned PDF with no text: header "Your books · Survey 1911 (scan) ∨"; one sheet with "Survey 1911 (scan)", "your PDF · 212 pages", the sentence "This PDF has no recognised text, so it opens as its original pages only." and the links "OPEN ITS PAGES · BACK TO YOUR BOOKS".

**Code.** As [F330](#f330).

**Condition in code.** Conversion answered `reason === "pages_only"` (UserBookReader.tsx:415).

**Reach it.** Add a scanned PDF with no text layer and no recognised text.

**Change.**

1. Replace production's inline error by a sheet: title, "your PDF · {n} pages", the sentence, then two links in teal small caps.
2. "open its pages" opens the Original pages edition; "back to your books" returns to the reader's own shelf in the library.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "your PDF · 212 pages" | new |  |
| "This PDF needs recognised text before it can become a Tinct book. You can keep reading its original pages." | production | app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx (text error "pages_only"). Production's sentence wins (../DESIGN-RULES.md 12.1). The picture draws "This PDF has no recognised text, so it opens as its original pages only.". |
| "open its pages" | new |  |
| "back to your books" | new |  |
| "Your books" | production | app/src/i18n/readerCopy.ts:44 menu.yourBooks |

**Wording rulings.**

- Sentence: production's "This PDF needs recognised text before it can become a Tinct book. You can keep reading its original pages." wins over the frame's wording (../DESIGN-RULES.md 12.1).
- "open its pages", "back to your books" and "Your books" are new copy.

**Data.** None.

**Fixture.** `{"id": "F331", "book": "own:survey-1911", "chapter": 1, "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {}}`

- Canned own book `canned/own/survey-1911.json`: {"kind": "pdf", "scan": true, "pages": 212, "textError": "pages_only"}.

<a id="f332"></a>
### F332 — own-tinct

[picture](../frames/20-free/F332-own-tinct.png) · desktop 1440x900 · margin reader · theme Book · edition tinct-text · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "As a Tinct book"

**Shows.** An uploaded PDF read as a Tinct book in the margin reader: header "Symposium · The Gathering ∨" with ▶, Aa, t; the sheet has "SYMPOSIUM", "CHAPTER 1.", "The Gathering.", the small-caps line "FROM YOUR PDF · PLATO, SYMPOSIUM", an engraved initial C and the text with two underlined passages; in the margin a collapsed explain note (1) and the reader's note (2, gold) "So the whole book is a report of a report."

**Code.** As [F330](#f330).

**Condition in code.** Own book, edition "Tinct text" (`isUserBookId(bookId)`, text edition).

**Reach it.** Open a converted PDF from your books.

**Change.**

1. An uploaded book reads exactly as a Tinct book in the margin reader: same sheet, chapter head, engraved initial, notes column, cards.
2. Under the chapter name, in place of "⁂ primer · summary", the source line "from your pdf · {author}, {title}" in spaced small caps; "⁂ primer · summary" follows on the next line when the book has AI turned on (designer default).
3. Header: title and chapter; no edition part (the two views of a PDF are switched with "back to the tinct book" / Book settings).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "from your pdf" | new | Running head of an uploaded PDF, followed by " · " and its author and title. |
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- "from your pdf · plato, symposium" is new copy.

**Data.**

- none
- Author and title of the uploaded book (production ownBookMetadata.ts).
- Engraved initial and cloth colour for an own book: generated as for any book (../DESIGN-RULES.md 2.7, 2.8); the cloth comes from the PDF's first page.

**Fixture.** `{"id": "F332", "book": "own:symposium", "chapter": 1, "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "own-symposium"}}`

- Canned own book `canned/own/symposium.json`: {"kind": "pdf", "edition": "text"}.

<a id="f333"></a>
### F333 — own-pages

[picture](../frames/20-free/F333-own-pages.png) · desktop 1440x900 · own PDF, original pages · theme Book · edition pdf-pages · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "As its original pages"

**Shows.** The same PDF as its original pages: white page images stacked as sheets with the cloth edge, page number "12" under the first; the link "← BACK TO THE TINCT BOOK" at the top left; in the margin a collapsed explain note (3) and the reader's note (4) beside the lines they belong to; header "Symposium · The Gathering ∨".

**Code.** As [F330](#f330).

**Condition in code.** Own PDF, edition `PDF_PAGES_EDITION_KEY` ("Margin view (original pages)").

**Reach it.** In a converted PDF: t -> Book settings -> Original pages.

**Change.**

1. Original pages keep production's behaviour (page images, selection on the page, margin cards beside the page). Restyle: each page is a sheet with the cloth edge at left and top, 28 px between sheets, the notes column at the right.
2. Add the link "← back to the tinct book" at the top left of the room (teal small caps); it switches to the Tinct text at the same place (production place hand-off, pdfOriginalPlace.ts / pdfReaderHandoff.ts).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "explain" | production | app/src/i18n/readerCopy.ts:128 bar.explain. production spells it "Explain" |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "back to the tinct book" | new |  |

**Wording rulings.**

- "back to the tinct book" is new copy; production names the two views "Tinct text" and "Margin view (original pages)" in Book settings, which stay.

**Data.** None.

**Fixture.** `{"id": "F333", "book": "own:symposium", "chapter": 1, "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"marks": "own-symposium"}}`

- Canned own book `canned/own/symposium.json`: {"kind": "pdf", "edition": "pages", "page": 12}.
- Original pages of an uploaded PDF, read in the margin layout (../DESIGN-RULES.md 4.8).

<a id="f334"></a>
### F334 — pdf-rotate-p

[picture](../frames/20-free/F334-pdf-rotate-p.png) · phone 390x844 · phone · theme Book · edition pdf-pages · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Phone: turn sideways for pages"

**Shows.** Phone upright on a pages-only PDF: top bar "Survey 1911 · Page 3 ∨" with ▶ and t; the page area is empty but for an outline of a phone on its side and the italic line "Turn your phone sideways to read the original pages."; no foot.

**Code.** As [F330](#f330).

**Condition in code.** Phone upright (`device.handheld && !device.landscape`) on a PDF's Original pages.

**Reach it.** Phone upright: open a scanned PDF.

**Change.**

1. On a phone held upright the original pages are not drawn. The page shows a 96 x 54 px rounded outline (a phone on its side) and one italic grey line. Turning the phone shows the pages in the margin layout (../DESIGN-RULES.md 4.4, 4.8).
2. Production draws the page upright and shows a once-per-book hint over it ("Turn your phone sideways to read the page larger."); replace both by this state.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "Turn your phone sideways to read the original pages." | new | Production's hint is "Turn your phone sideways to read the page larger." (PdfRotateHint.tsx:24), a dismissible hint over the pages. Here it is the whole state: the pages are not drawn on a phone held upright. |

**Wording rulings.**

- "Turn your phone sideways to read the original pages." replaces production's "Turn your phone sideways to read the page larger." (the state changed: the page is no longer drawn upright).
- Pill "Page 3 ∨" is production's page label.

**Data.** None.

**Fixture.** `{"id": "F334", "book": "own:survey-1911", "chapter": 1, "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 2}}}`

- Canned own book `canned/own/survey-1911.json`: {"kind": "pdf", "edition": "pages", "page": 3}.

<a id="f335"></a>
### F335 — pdf-quiz-wait

[picture](../frames/20-free/F335-pdf-quiz-wait.png) · desktop 1440x900 · margin reader · theme Book · edition tinct-text · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Writing questions…"

**Erratum.** Two: microphone and send (rule 11.10). See ../ERRATA.md.

**Shows.** Margin reader at the end of chapter 1 of an uploaded PDF (header "Moby-Dick · Chapter 1 — Loomings · your PDF ∨"): ⁂, "QUIZ ME · SUMMARY" (quiz me underlined), the next sheet starting "CHAPTER 2."; in the margin a card "⁂ quiz me ×" with "Writing questions…" and three waiting dots.

**Code.**

- app/src/lab/marginPhone/LabPhoneCards.tsx:257-340 quiz card (VERDICT_WORD, one open question at a time, typed answer, verdict, "Show answer", "Next question →", score, "Try another quiz")
- app/src/i18n/readerCopy.ts:207-219 quiz.* ("Right.", "Nearly.", "Not yet.", "Writing questions…", "Your answer", "Show answer", "Next question →", "Try another quiz", "{n} of {total}", "{right} of {answered}")
- app/src/lab/LabChapterEnd.tsx:30-50 (chapter-end actions: Summary, Quiz me, Next chapter), app/src/i18n/readerCopy.ts:250 end.quiz "Quiz me"
- app/src/lab/sharedReader/pdf/PdfOriginalReaderShell.tsx:746 (quiz on a PDF)
- app/src/lab/marginPhone/quizFollowups.test.tsx, app/src/lab/LabApp.tsx:7267

**Condition in code.** Own book (`isUserBookId(bookId)`) and the quiz card open (`phoneCard.kind === "quiz"`).

**Reach it.** In an uploaded PDF read as a Tinct book: scroll to the chapter end, click "quiz me".

**Change.**

1. Quiz me exists only for uploaded books. Remove it from every catalogue book: chapter start, chapter end and the More list (../DESIGN-RULES.md 8.5).
2. For an uploaded book the chapter-end line reads "quiz me · summary" (then "· next chapter →" when there is one), in teal small caps under the ⁂.
3. The quiz is production's: open questions, one at a time, a typed answer, a short reply with a quoted line. Never multiple choice. Restyle it as a margin card labelled "⁂ quiz me" with ×.
4. The answer field has two buttons, microphone and send (../DESIGN-RULES.md 11.10); the frame draws three.
5. Waiting: production's "Writing questions…" in the text face with the three-dot wait mark under it.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "quiz me" | production | app/src/i18n/readerCopy.ts:144 more.quiz. production spells it "Quiz me" |
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "Writing questions…" | production | app/src/i18n/readerCopy.ts:210 quiz.writing |
| "your PDF" | new | Header edition part. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.**

- All quiz strings are production's quiz.* strings; labels are set in small caps.
- Header edition part "your PDF ∨" is new copy.

**Data.** None.

**Fixture.** `{"id": "F335", "book": "own:moby-dick-pdf", "chapter": 1, "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"ai": {"kind": "quiz", "mode": "waiting"}, "quiz": {"status": "loading"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-chapter-end-quiz\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"quiz\"]"}]}}`

- The place is the last paragraph of the chapter: set `place.paragraph` to the chapter's last paragraph index from the edition file.
- Quiz for an uploaded PDF: `ai.kind` "quiz" with the `quiz` key; the steps click "quiz me" in the chapter-end line.
- Canned own book `canned/own/moby-dick-pdf.json`: {"kind": "pdf", "edition": "text"}.

<a id="f336"></a>
### F336 — pdf-quiz-graded

[picture](../frames/20-free/F336-pdf-quiz-graded.png) · desktop 1440x900 · margin reader · theme Book · edition tinct-text · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Nearly. Show answer · next question"

**Erratum.** Two: microphone and send (rule 11.10). See ../ERRATA.md.

**Shows.** The quiz card after an answer: "2 of 3", the question "Why does Ishmael never go to sea as a passenger?" in bold, the reader's answer "Passengers get seasick." in italic beside a grey rule, the reply "Nearly. His main reason is money: sailors are paid, passengers pay.", the links "SHOW ANSWER · NEXT QUESTION →", and the field "Your answer" with its buttons.

**Code.** As [F335](#f335).

**Condition in code.** Own book (`isUserBookId(bookId)`) and the quiz card open (`phoneCard.kind === "quiz"`).

**Reach it.** In an uploaded PDF read as a Tinct book: scroll to the chapter end, click "quiz me".

**Change.**

1. The quiz is production's: open questions, one at a time, a typed answer, a short reply with a quoted line. Never multiple choice. Restyle it as a margin card labelled "⁂ quiz me" with ×.
2. The answer field has two buttons, microphone and send (../DESIGN-RULES.md 11.10); the frame draws three.
3. Layout of a graded question: count in small caps, question in bold serif, the answer quoted in italic with a 1 px grey rule at its left, the verdict word in bold followed by the reply, then the two links in teal small caps, then the field.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "quiz me" | production | app/src/i18n/readerCopy.ts:144 more.quiz. production spells it "Quiz me" |
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "2 of 3" | production | app/src/i18n/readerCopy.ts:217 quiz.count |
| "Nearly." | production | app/src/i18n/readerCopy.ts:208 quiz.nearly |
| "show answer" | production | app/src/i18n/readerCopy.ts:213 quiz.showAnswer. production spells it "Show answer" |
| "next question" | production | app/src/i18n/readerCopy.ts:215 quiz.next. production spells it "Next question →" |
| "Your answer" | production | app/src/i18n/readerCopy.ts:212 quiz.yourAnswer |
| "your PDF" | new | Header edition part. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F335](#f335).

**Data.** None.

**Fixture.** `{"id": "F336", "book": "own:moby-dick-pdf", "chapter": 1, "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"ai": {"kind": "quiz", "mode": "done"}, "quiz": {"question": 2, "of": 3, "verdict": "nearly"}, "steps": [{"do": "click", "target": "[data-testid=\"nr-chapter-end-quiz\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"quiz\"]"}]}}`

- The place is the last paragraph of the chapter: set `place.paragraph` to the chapter's last paragraph index from the edition file.
- Quiz for an uploaded PDF: `ai.kind` "quiz" with the `quiz` key; the steps click "quiz me" in the chapter-end line.
- Canned own book `canned/own/moby-dick-pdf.json`: {"kind": "pdf", "edition": "text"}.

<a id="f337"></a>
### F337 — pdf-quiz-score

[picture](../frames/20-free/F337-pdf-quiz-score.png) · desktop 1440x900 · margin reader · theme Book · edition tinct-text · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Score · try another quiz"

**Shows.** The quiz card at the end: "3 OF 3 · 2 OF 3 RIGHT", the reply "Right. The “grand hooded phantom, like a snow hill in the air”." and the link "TRY ANOTHER QUIZ"; no field.

**Code.** As [F335](#f335).

**Condition in code.** Own book (`isUserBookId(bookId)`) and the quiz card open (`phoneCard.kind === "quiz"`).

**Reach it.** In an uploaded PDF read as a Tinct book: scroll to the chapter end, click "quiz me".

**Change.**

1. The quiz is production's: open questions, one at a time, a typed answer, a short reply with a quoted line. Never multiple choice. Restyle it as a margin card labelled "⁂ quiz me" with ×.
2. Score line: production's count and score joined: "{n} of {total} · {right} of {answered} right".
3. "try another quiz" starts a new set (production).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "quiz me" | production | app/src/i18n/readerCopy.ts:144 more.quiz. production spells it "Quiz me" |
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "3 of 3 · 2 of 3 right" | new |  |
| "Right." | production | app/src/i18n/readerCopy.ts:207 quiz.right |
| "try another quiz" | production | app/src/i18n/readerCopy.ts:216 quiz.another. production spells it "Try another quiz" |
| "your PDF" | new | Header edition part. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |

**Wording rulings.** As [F335](#f335), plus:

- The word "right" after the score is new copy (production prints "{right} of {answered}").

**Data.** None.

**Fixture.** `{"id": "F337", "book": "own:moby-dick-pdf", "chapter": 1, "layout": "margin", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"ai": {"kind": "quiz", "mode": "done"}, "quiz": {"question": 3, "of": 3, "right": 2, "done": true}, "steps": [{"do": "click", "target": "[data-testid=\"nr-chapter-end-quiz\"]"}, {"do": "wait", "for": "[data-testid=\"nr-card\"][data-kind=\"quiz\"]"}]}}`

- The place is the last paragraph of the chapter: set `place.paragraph` to the chapter's last paragraph index from the edition file.
- Quiz for an uploaded PDF: `ai.kind` "quiz" with the `quiz` key; the steps click "quiz me" in the chapter-end line.
- Canned own book `canned/own/moby-dick-pdf.json`: {"kind": "pdf", "edition": "text"}.

<a id="edges"></a>
## Edge cases (`edges`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F338](#f338) | e-numbered | two-page spread | changed | S7 |
| [F339](#f339) | e-argument | two-page spread | changed | S7 |
| [F340](#f340) | e-argument-p | phone | changed | S7 |
| [F341](#f341) | e-quote-p | phone | changed | S7 |
| [F342](#f342) | e-part | two-page spread | new | S7 |
| [F343](#f343) | e-verse | two-page spread | changed | S7 |
| [F344](#f344) | e-play-p | phone | changed | S7 |
| [F345](#f345) | e-letter-p | phone | changed | S7 |

<a id="f338"></a>
### F338 — e-numbered

[picture](../frames/21-edges/F338-e-numbered.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Numbered only"

**Erratum.** One format, style · year: "original · 1813", "butler · 1900", "original · 1674" (rule 9.1, 15.3). See ../ERRATA.md.

**Shows.** Pride and Prejudice, chapter 1, two-page spread: blank left page; right page "PRIDE AND PREJUDICE" over the rule, "CHAPTER 1.", "⁂ primer · summary", an engraved initial I, the text, folio 1; olive cloth; header "Pride and Prejudice · Chapter 1 · original 1813 ∨"; foot "0% of chapter".

**Code.**

- app/src/lab/LabChapterHeading.tsx:55-152 (heading, book opening, dividers)
- app/src/lab/labParagraphStyle.ts:119-140 looksLikeHeading(), :252 bookOpening(), :261 chapterDividers()
- app/src/lab/LabApp.tsx:7964-7970 header chapter label (`paintedChapterLabel`)
- app/src/lab/labContentsTree.ts:13-25 (chapter labels, section prefixes)

**Condition in code.** Chapter title is a number only ("Chapter 1").

**Reach it.** Open Pride and Prejudice, chapter 1, Two-page.

**Change.**

1. A chapter with a number and no name: the head is the book title, "CHAPTER 1." and the primer line; no italic name line and no gap left for one.
2. Header chapter line: "Chapter 1". Phone pill: "Chapter 1 ∨".
3. Header edition part: "original · 1813" (the frame omits the middle dot).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "original · 1813" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). One format for edition names: "style · year". The picture draws "· original 1813 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- "⁂ primer · summary" under every chapter head.
- Edition part "original · 1813" follows the one label format (style · year); the frame's "original 1813" loses.

**Data.** None.

**Fixture.** `{"id": "F338", "book": "pride-and-prejudice", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}}}`

<a id="f339"></a>
### F339 — e-argument

[picture](../frames/21-edges/F339-e-argument.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A long name set whole"

**Erratum.** One format, style · year: "original · 1813", "butler · 1900", "original · 1674" (rule 9.1, 15.3). "Book 17" alone (phone pill "Book 17 ∨"); the argument shows two lines, then "…", and opens on a click (rule 16.3). See ../ERRATA.md.

**Shows.** The Odyssey, Book 17, two-page spread: right page "THE ODYSSEY", "BOOK 17.", the argument in four lines of small italic grey ("Telemachus and his mother meet—Ulysses and Eumaeus come down to the town…"), "⁂ primer · summary", an initial W and the text; folio 337; header "The Odyssey · Book 17 — Telemachus and his mother meet… · butler 1900 ∨".

**Code.** As [F338](#f338).

**Condition in code.** Chapter name longer than 64 characters (`title.length > 64`, class `is-long-title`).

**Reach it.** Open The Odyssey, Book 17.

**Change.**

1. A chapter whose name is a long argument (a summary sentence): the head is the book title, "BOOK 17.", then the argument in small italic grey, centred, two lines, ending in "…"; a click on it shows it whole (../DESIGN-RULES.md 16.3). The frame sets more lines; the rule wins.
2. Header chapter line and phone pill use the number alone: "Book 17" / "Book 17 ∨". The frame's "Book 17 — Telemachus and his mother meet…" loses.
3. Rule to recognise an argument: the chapter name is longer than 64 characters (production's own `is-long-title` threshold, LabChapterHeading.tsx:87).
4. Header edition part: "butler · 1900" (translator and year in the one label format).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | As above. |
| "butler · 1900" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). One format for edition names: "style · year". The picture draws "· butler 1900 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F338](#f338), plus:

- Header: "Book 17" alone (rule 16.3).
- Edition part "butler · 1900": from the registry label "Butler (Prose, 1900)" through the one label format.

**Data.** None.

**Fixture.** `{"id": "F339", "book": "odyssey", "chapter": 17, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}}}`

<a id="f340"></a>
### F340 — e-argument-p

[picture](../frames/21-edges/F340-e-argument-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Phone"

**Erratum.** "Book 17" alone (phone pill "Book 17 ∨"); the argument shows two lines, then "…", and opens on a click (rule 16.3). See ../ERRATA.md.

**Shows.** The Odyssey, Book 17, phone: top bar "The Odyssey · Book 17 — … ∨"; "THE ODYSSEY", rule, "BOOK 17.", the argument in five lines of small italic grey, "⁂ primer · summary", initial W, text; foot "page 1 of 34 · 0% of chapter".

**Code.** As [F338](#f338).

**Condition in code.** As F339 on the phone.

**Reach it.** Phone: The Odyssey, Book 17.

**Change.** Points 1–3 under Change in [F339](#f339).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 34 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Wording rulings.** As [F338](#f338), plus:

- Pill: "Book 17 ∨" (rule 16.3); the frame's "Book 17 — … ∨" loses.

**Data.** None.

**Fixture.** `{"id": "F340", "book": "odyssey", "chapter": 17, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}}}`

<a id="f341"></a>
### F341 — e-quote-p

[picture](../frames/21-edges/F341-e-quote-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A long book title on two lines"

**Erratum.** Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `../build/DATA.md` § 1 (rule 2.8). "3 · A Case of… ∨" (rule 7.1). See ../ERRATA.md.

**Shows.** The Adventures of Sherlock Holmes, chapter 3, phone: top bar "Sherlock Holmes · A Case of Id… ∨"; the book title on two lines "THE ADVENTURES OF / SHERLOCK HOLMES", rule, "CHAPTER 3.", "A Case of Identity.", "⁂ primer · summary", initial M, text with the word "outré" in italic; foot "page 1 of 22 · 0% of chapter".

**Code.** As [F338](#f338).

**Condition in code.** Book title too long for one line at the title size; top bar too narrow for the full title and chapter name.

**Reach it.** Phone: The Adventures of Sherlock Holmes, chapter 3.

**Change.**

1. A long book title breaks onto two centred lines at a word boundary, balanced; it is never shrunk or truncated on the page.
2. Top bar: the book title is its short form, "Sherlock Holmes", from the `short` entry of the display-title table (`../build/DATA.md` § 9). A book with no `short` entry shows its title, cut with "…" where the bar is too narrow (designer default).
3. Pill: number first, then the name, truncating the name only: "3 · A Case of… ∨" (../DESIGN-RULES.md 7.1). The frame's pill has no number; the rule wins.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 22 · 0% of chapter" | new | Replaces production foot.chapterPages "{page} / {total} of chapter · {percent}%" (readerCopy.ts:255). Design wins (../DESIGN-RULES.md 7.3). |

**Wording rulings.** As [F338](#f338), plus:

- Pill "3 · A Case of… ∨" (rule 7.1).

**Data.**

- none
- The short title "Sherlock Holmes" for the phone top bar: the `short` entry in `../build/DATA.md` § 9.

**Fixture.** `{"id": "F341", "book": "adventures-of-sherlock-holmes", "chapter": 3, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}}}`

<a id="f342"></a>
### F342 — e-part

[picture](../frames/21-edges/F342-e-part.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A part title faces its chapter"

**Erratum.** The cloth table wins (rule 2.7). See ../ERRATA.md.

**Shows.** The Brothers Karamazov, two-page spread: the left page is a part title: "BOOK I" in spaced capitals, a rule, italic "The History of a Family.", "5 CHAPTERS · ABOUT 1 HOUR"; the right page is the chapter head ("THE BROTHERS KARAMAZOV", "CHAPTER I.", "Fyodor Pavlovitch Karamazov.", "⁂ primer · summary"), initial A, text, folio 3; dark red cloth; header "The Brothers Karamazov · Book I · Chapter I · original ∨".

**Code.** As [F338](#f338).

**Condition in code.** New for catalogue books: the open chapter is the first of a section in the book's `sections` tree. Production draws part title pages only for a reader's own books (`chapterDividers`).

**Reach it.** Open The Brothers Karamazov, Book I, Chapter I, Two-page.

**Change.**

1. When a chapter is the first of a part (a section in the book's contents tree), the left page of its opening spread is the part title: the part's number in spaced capitals, a tapered rule 38% of the measure wide (202 px on the spread) and 2.5 px high, the part's name in italic, and "{n} chapters · about {time}" in small caps.
2. Margin reader and phone: the part title is its own sheet / page before the chapter.
3. Header chapter line: "Book I · Chapter I". The edition part shows "original" when the edition has no year.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "5 chapters · about 1 hour" | new |  |
| "primer · summary" | new | As above. |
| "original" | production | app/src/lab/freeMode/LabFreeMode.tsx:28-45 (switch label). production spells it "Original" |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F338](#f338), plus:

- "5 chapters · about 1 hour" is new copy.

**Data.**

- none
- Part of each chapter: the book's `sections` tree (in the edition file; production contentsTree() reads it).
- Reading time of a part: words in the part / 250 words per minute, under 50 minutes "about {n} minutes" with n rounded to the nearest 5, else the nearest half hour ("about 1 hour", "about 1½ hours") (designer default).

**Fixture.** `{"id": "F342", "book": "brothers-karamazov", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "cloth": {"top": "#4a1c1a", "bottom": "#3b1615"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f343"></a>
### F343 — e-verse

[picture](../frames/21-edges/F343-e-verse.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "Verse keeps its lines"

**Erratum.** The cloth table wins (rule 2.7). Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `../build/DATA.md` § 1 (rule 2.8). One format, style · year: "original · 1813", "butler · 1900", "original · 1674" (rule 9.1, 15.3). See ../ERRATA.md.

**Shows.** Paradise Lost, two-page spread: the left page ends Book 1 in verse lines (running head "paradise lost", a small grey line number "780" in the outer margin), ⁂ and "summary", folio 46; the right page has "PARADISE LOST", "BOOK 2.", "⁂ primer · summary", an initial H three lines deep with the verse lines beside it, line number "10" in the margin, folio 47; header "Paradise Lost · Book 2 · original 1674 ∨".

**Code.**

- app/src/lab/LabChapterHeading.tsx:55-152 (heading, book opening, dividers)
- app/src/lab/labVerseLines.ts (verse line starts per paragraph; sidecar `/data/editions/{bookId}-lines.json`)
- app/src/lab/LabPassage.tsx:238-262 `.lab-verse-line`

**Condition in code.** A book in verse: its paragraphs carry line starts (labVerseLines) or are one line each.

**Reach it.** Open Paradise Lost, Book 2.

**Change.**

1. Verse keeps its lines: one line per verse line, ragged right, no justification, no hyphenation; a line too long for the measure turns over with a 1.4em indent (27.3 px at 19.5 px text).
2. The initial sits beside the first three lines; those lines start after it.
3. Every tenth line carries its number in small grey figures in the outer margin (designer default: only for books whose edition data has line numbers; Paradise Lost's text carries them).
4. Left page: the previous book ends with ⁂ and "summary" alone, since Book 2 faces it (rule 8.4).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "primer · summary" | new | As above. |
| "original · 1674" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). One format for edition names: "style · year". The picture draws "· original 1674 ∨". |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.**

- Edition part "original · 1674".

**Data.**

- Line numbers for verse books: present in the text of some editions (Paradise Lost prints "780" in the line); move them to the margin instead of the line.

**Fixture.** `{"id": "F343", "book": "paradise-lost", "chapter": 2, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "cloth": {"top": "#1f2230", "bottom": "#181a25"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f344"></a>
### F344 — e-play-p

[picture](../frames/21-edges/F344-e-play-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A play: no initial"

**Shows.** Hamlet on the phone: top bar "Hamlet · Act 1, Scene 1 ∨"; "HAMLET", rule, "ACT 1, SCENE 1.", italic "Elsinore. A platform before the castle.", "⁂ primer · summary", the stage direction "Enter Francisco and Barnardo, two sentinels." in centred italic, then speeches with the speaker in small caps and turned-over lines indented; no engraved initial; foot "page 1 of 18 · 0% of scene".

**Code.**

- app/src/lab/LabChapterHeading.tsx:55-152 (heading, book opening, dividers)
- app/src/lab/LabPassage.tsx:237-262 `.lab-verse-speaker`, `.lab-verse-dialogue`
- app/src/lab/labPrefs.ts:120, :244 shakespeareLayout "verse" | "flowing"
- app/src/lab/labVerseLines.ts
- app/src/i18n/readerCopy.ts:257 foot.chapterPercent

**Condition in code.** A play (`bookId` has a `-lines.json` sidecar; `prefs.shakespeareLayout === "verse"`).

**Reach it.** Phone: Hamlet, Act 1, Scene 1.

**Change.**

1. A play has no engraved initial. Head: play title, "ACT 1, SCENE 1.", the scene's place in italic, the primer line.
2. Stage directions: italic, centred, grey. Speeches: speaker in small caps followed by a full stop, the speech on the same line; turned-over lines indent 1.2em (22.8 px at 19 px text).
3. Foot unit: "scene" in place of "chapter" when the chapter title starts with "Act" or "Scene" ("page 1 of 18 · 0% of scene").

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 18 · 0% of scene" | new | The phone foot with the unit word for plays and letters. |

**Wording rulings.**

- "0% of scene": new unit word in production's foot string (foot.chapterPercent "{percent}% of chapter").

**Data.** None.

**Fixture.** `{"id": "F344", "book": "hamlet", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}}}`

<a id="f345"></a>
### F345 — e-letter-p

[picture](../frames/21-edges/F345-e-letter-p.png) · phone 390x844 · phone · theme Book · edition original-en · **changed** · S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases · compare: pixel

Caption on the board: "A letter: address and date first"

**Erratum.** Sea motifs are for Moby-Dick only; other books use vines, patchwork or rope by the rule in `../build/DATA.md` § 1 (rule 2.8). "page 1 of 8 · 0% of letter" (rule 7.3). See ../ERRATA.md.

**Shows.** Frankenstein, Letter 1, phone: top bar "Frankenstein · Letter 1 ∨"; "FRANKENSTEIN", rule, "LETTER 1.", "⁂ primer · summary", then "To Mrs. Saville, England." and "St. Petersburgh, Dec. 11th, 17—." in italic flush left, then an initial Y and the letter's text; foot "1 / 8 of letter · 0%".

**Code.** As [F338](#f338).

**Condition in code.** Chapter title starts with "Letter"; its first paragraphs are an address and a date line.

**Reach it.** Phone: Frankenstein, Letter 1.

**Change.**

1. A letter: the address and date lines come first, in italic, flush left, unjustified; the engraved initial opens the first paragraph of the letter's body, not the address.
2. Rule to find the lines: leading paragraphs shorter than 60 characters that end in a full stop and contain no verb-length sentence are address/date lines (designer default: at most two).
3. Foot: the one phone format with the unit "letter": "page 1 of 8 · 0% of letter". The frame draws another form ("1 / 8 of letter · 0%"); the format of ../DESIGN-RULES.md 7.3 wins.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "primer · summary" | new | As above. |
| "page 1 of 8 · 0% of letter" | new | Foot format with the unit word for letters. The foot format "page {n} of {total} · {percent}% of {unit}" wins over the format in the frame. The picture draws "1 / 8 of letter · 0%". |

**Wording rulings.** As [F338](#f338), plus:

- Foot "page 1 of 8 · 0% of letter" (../DESIGN-RULES.md 7.3) wins over the frame's "1 / 8 of letter · 0%".

**Data.** None.

**Fixture.** `{"id": "F345", "book": "frankenstein", "chapter": 1, "edition": "original-en", "layout": "phone", "theme": "book", "viewport": {"width": 390, "height": 844, "scale": 2}, "state": {"place": {"page": 0}}}`

<a id="own"></a>
## Each book its own (`own`)

| Frame | Name | Layout | Status | Slice |
|---|---|---|---|---|
| [F346](#f346) | ini-six | specimen sheet | new | S1 |
| [F347](#f347) | ini-ch1 | two-page spread | new | S1 |
| [F348](#f348) | ini-ch2 | two-page spread | new | S1 |
| [F349](#f349) | ini-ch3 | two-page spread | new | S1 |
| [F350](#f350) | cloth-six | specimen sheet | new | S1 |
| [F351](#f351) | cloth-how | specimen sheet | new | S1 |

<a id="f346"></a>
### F346 — ini-six

[picture](../frames/22-own/F346-ini-six.png) · desktop 1440x900 (specimen sheet, not a screen) · specimen sheet · theme Book · edition original-en · **new** · S1 core reading · compare: manual

Caption on the board: "Six chapters, six initials"

**Shows.** Specimen sheet, not a screen: six chapter openings of Moby-Dick, each with its initial at 3x and at reading size, and a one-line reason for the motif: chapter 1 "C" waves, chapter 2 "I" rope, chapter 3 "E" crossed harpoons, chapter 4 "U" patchwork, chapter 9 "F" rigging, chapter 12 "Q" shells.

**Code.**

- app/src/lab/LabChapterHeading.tsx:55-152 (chapter head; production has no initial)
- app/src/lab/LabPassage.tsx (first paragraph of a chapter)
- app/src/lab/LabDesktopPaginator.tsx, app/src/lab/labHearing.ts (pagination must measure the initial's float)
- ../build/data/initials/initials.json, initials.py, make.py (generated initials shipped with this package)

**Condition in code.** New: first paragraph of a chapter. Production starts the chapter with plain text.

**Reach it.** Not an app state. Compare by eye with F347-F349 and the built chapters 4, 9 and 12.

**Change.**

1. Every chapter opens with an engraved initial generated for that chapter: a dark square (71 px on the spread, 79 px in the margin reader and on a phone held sideways, 62 px on the phone upright), a paper double rule inside its edge, a line engraving that suits the chapter, and the letter in paper fill. Three text lines deep; the text wraps round it at 0.15 × its size.
2. The first letter of the chapter's text is drawn by the initial and removed from the first word ("C" + "all me Ishmael").
3. The drawings come from ../build/data/initials/ (one per chapter, same style); a chapter with no drawing uses the plain engraved letter.

**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Wording rulings.**

- No UI copy.

**Data.**

- One generated initial per chapter (letter + motif): ../build/data/initials/initials.json.

**Fixture.** `{"id": "F346", "chapter": 1, "edition": "original-en", "layout": "board", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {}}`

<a id="f347"></a>
### F347 — ini-ch1

[picture](../frames/22-own/F347-ini-ch1.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S1 core reading · compare: pixel

Caption on the board: "Chapter 1"

**Erratum.** Sea-green `#2b392a → #212c21` (the cloth table in `../build/data/cloth/cloth.json` wins for every book) (rule 2.7). See ../ERRATA.md.

**Shows.** Moby-Dick chapter 1 opening on the spread: blank left page; right page with the title, "CHAPTER 1.", "Loomings.", "⁂ primer · summary" and the initial C (waves) three lines deep; folio 1; foot "0% of chapter".

**Code.** As [F346](#f346).

**Condition in code.** New: first paragraph of a chapter. Production starts the chapter with plain text.

**Reach it.** Open chapter 1, Two-page.

**Change.** Everything under Change in [F346](#f346), then:

4. Not on plays (F344). At the largest text size the initial is two lines deep.

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "primer · summary" | new | Made from production's "Primer" (readerCopy.ts:173 card.primer) and "Summary" (readerCopy.ts:174 card.summary). Each word is its own link. |
| "original · 1851" | new | Edition name in the one format "style · year". From the registry label (bookRegistry.ts) through readerEditionLabel() (editionDifficulty.ts:132). Design wins (../DESIGN-RULES.md 9.1, 15.3). |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F346](#f346).

**Data.** As [F346](#f346).

**Fixture.** `{"id": "F347", "book": "moby-dick", "chapter": 1, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "cloth": {"top": "#24404d", "bottom": "#1a313b"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f348"></a>
### F348 — ini-ch2

[picture](../frames/22-own/F348-ini-ch2.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S1 core reading · compare: pixel

Caption on the board: "Chapter 2"

**Erratum.** Sea-green `#2b392a → #212c21` (the cloth table in `../build/data/cloth/cloth.json` wins for every book) (rule 2.7). See ../ERRATA.md.

**Shows.** Moby-Dick chapter 2 opening: the left page ends chapter 1 with ⁂ and "summary" (folio 10); the right page has "MOBY-DICK", "CHAPTER 2.", "The Carpet-Bag.", "⁂ primer · summary" and the initial I (rope); folio 11; header "Moby-Dick · Chapter 2 — The Carpet-Bag · original · 1851 ∨".

**Code.** As [F346](#f346).

**Condition in code.** New: first paragraph of a chapter. Production starts the chapter with plain text.

**Reach it.** Open chapter 2, Two-page.

**Change.** Points 1–2 under Change in [F346](#f346), then:

3. The left page's chapter end reads "summary" alone because the next chapter faces it (rule 8.4).

**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F346](#f346).

**Data.** As [F346](#f346).

**Fixture.** `{"id": "F348", "book": "moby-dick", "chapter": 2, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "cloth": {"top": "#24404d", "bottom": "#1a313b"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f349"></a>
### F349 — ini-ch3

[picture](../frames/22-own/F349-ini-ch3.png) · desktop 1440x900 · two-page spread · theme Book · edition original-en · **new** · S1 core reading · compare: pixel

Caption on the board: "Chapter 3"

**Erratum.** Sea-green `#2b392a → #212c21` (the cloth table in `../build/data/cloth/cloth.json` wins for every book) (rule 2.7). See ../ERRATA.md.

**Shows.** Moby-Dick chapter 3 opening: the left page ends chapter 2 with ⁂ and "summary" (folio 16); the right page has the title, "CHAPTER 3.", "The Spouter-Inn.", "⁂ primer · summary" and the initial E (crossed harpoons); folio 17.

**Code.** As [F346](#f346).

**Condition in code.** New: first paragraph of a chapter. Production starts the chapter with plain text.

**Reach it.** Open chapter 3, Two-page.

**Change.** Points 1–2 under Change in [F346](#f346).


**Copy.**

| String | Status | Source or note |
|---|---|---|
| "summary" | production | app/src/i18n/readerCopy.ts:174 card.summary. production spells it "Summary" |
| "primer · summary" | new | As above. |
| "original · 1851" | new | As above. |
| "Aa" | production | app/src/lab/LabApp.tsx:8011 (Aa button) |
| "t" | production | app/src/lab/LabSuperButton.tsx (the t mark) |
| "0% of chapter" | production | app/src/i18n/readerCopy.ts:257 foot.chapterPercent |

**Wording rulings.** As [F346](#f346).

**Data.** As [F346](#f346).

**Fixture.** `{"id": "F349", "book": "moby-dick", "chapter": 3, "edition": "original-en", "layout": "spread", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {"place": {"page": 0}, "cloth": {"top": "#24404d", "bottom": "#1a313b"}}}`

- `cloth` is the colour the frame was drawn with; the table in ../build/data/cloth/cloth.json is what the app uses (../build/DATA.md § 2).

<a id="f350"></a>
### F350 — cloth-six

[picture](../frames/22-own/F350-cloth-six.png) · desktop 1440x900 (specimen sheet, not a screen) · specimen sheet · theme Book · edition original-en · **new** · S1 core reading · compare: manual

Caption on the board: "Six books, six cloths"

**Shows.** Specimen sheet, not a screen: six small spreads, each in its book's cloth, with the cover thumbnail and the derivation under it: Moby-Dick "dark tone #1d201d → cloth #2b392a", Frankenstein "#557c77 → #39534f", Pride and Prejudice "#6a6535 → #5e592f", The Odyssey "edge #3a3533 → cloth #493c36", Crime and Punishment "#2a2417 → #413823", The Bible "edge #471718 → cloth #541c1c".

**Code.**

- app/src/data/bookRegistry.ts (`coverColor`, `coverAccent` per book)
- app/src/lab/LabApp.tsx:8277 (`ground={getBook(bookId)?.coverColor}`: production's only use of the cover colour in the reader)
- app/public/lab/library_2/ (cover images)
- ../build/data/cloth/cloth.json, cloth.py (derived cloth colours shipped with this package)

**Condition in code.** New: a cloth colour per book. Production has no cloth; it has `coverColor` in the registry.

**Reach it.** Not an app state. Compare by eye: open each of the six books in Two-page.

**Change.**

1. Each book has its own cloth colour, taken from its cover: if the outer 4% of the cover is dark, the cloth is that edge colour; otherwise the cover's dark tones are grouped and the largest group wins.
2. The colour is then made into cloth: lightness held between 16% and 24%, saturation at most 50%, and a slight fall from top to bottom (a two-stop vertical gradient).
3. Values per book are in ../build/data/cloth/cloth.json. Moby-Dick: linear-gradient(180deg, #2b392a, #212c21). No per-book manual overrides.
4. The cloth shows on the spread's board edges, on the margin reader's spine and sheet top, and as the audio ribbon's family colour.

**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Wording rulings.**

- No UI copy. The hex labels on the sheet are documentation.

**Data.**

- Cloth gradient per book: ../build/data/cloth/cloth.json (derived from the covers by ../build/data/cloth/cloth.py).

**Fixture.** `{"id": "F350", "chapter": 1, "edition": "original-en", "layout": "board", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {}}`

<a id="f351"></a>
### F351 — cloth-how

[picture](../frames/22-own/F351-cloth-how.png) · desktop 1440x900 (specimen sheet, not a screen) · specimen sheet · theme Book · edition original-en · **new** · S1 core reading · compare: manual

Caption on the board: "Taken from the cover"

**Shows.** Specimen sheet, not a screen: how the cloth is taken from the cover, for The Bible (edge band dark, so the cover's back colour #471718 is used), Frankenstein and Moby-Dick (edge light, so the dominant dark tone wins: swatches with their shares), each followed by the cloth swatch and a small spread in that cloth. Captions: "1 · The edge band (outer 4%) is dark, so the cloth is the cover’s own back colour." and "2 · Made into cloth: lightness held at 16–24%, colour at most 50%, a slight fall from top to bottom."

**Code.** As [F350](#f350).

**Condition in code.** New: a cloth colour per book. Production has no cloth; it has `coverColor` in the registry.

**Reach it.** Not an app state.

**Change.** Points 1–3 under Change in [F350](#f350).


**Copy.** No UI copy in this frame (book text, a motion still or a specimen sheet).

**Wording rulings.** As [F350](#f350).

**Data.** As [F350](#f350).

**Fixture.** `{"id": "F351", "chapter": 1, "edition": "original-en", "layout": "board", "theme": "book", "viewport": {"width": 1440, "height": 900, "scale": 1}, "state": {}}`

