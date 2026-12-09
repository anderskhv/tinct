# Prep for slice S6 (title page, opening, returning, continue-from, The End): build plan

Written 8 December 2026 on branch `reader-redesign/prep-s5-s6`, cut from `reader-redesign/s1-core-reading` before S1 landed. Nothing here touches `app/src/**`. The slice builder starts from this plan, then logs the questions at the end in `../QUESTIONS.md` (they are proposals until then).

## What is already done for S6

| Item | Where | State |
|---|---|---|
| Package updates 1 and 2 | `docs/design/reader-redesign/` (per `../UPDATES.md`) | Taken; the four package checks pass |
| Assertion files for the 38 app-screen frames judged in S6 | `build/compare/assertions/F002…F303.json` | Written from the skeletons per `../build/COMPARE.md` § 6, errata applied, validated against `assertions.schema.json`, the key lists of `compare.cjs` and the token names. The three `manual` frames (F001, F003: stills of the opening motion; F100: the public share page) need no file (`../build/COMPARE.md` § 5): compare them by eye and write one line each in `../PROGRESS.md` |
| Canned answer | `app/scripts/reader-states/canned/ai/explain-counterpane.json` | F054's explain answer, worded from the frame: "A quilt sewn from many small pieces of cloth, here odd shapes and colours." (`canned_files` in `states.json`) |
| Fixture and harness add-ons | `app/scripts/reader-states/fixtures.d/s6-opening.mjs`, `harness.d/s6-opening.js` | A shared passage (F098, F101): the fixture gives character offsets, production's share record gives word indices; S0's harness answered `fromWord 0, toWord 1` (the first word only). The add-ons count the words from the edition text (`fromWord 0, toWord 24` for both frames) and answer `/api/share/<id>` with them. `node --test scripts/reader-states/fixtures.test.mjs` passes (7 of 7) |

The title page's opening line was checked against the edition files: Modern English chapter 1 cut at the last whole word within 100 characters is "Call me Ishmael. Some years ago — never mind exactly how long — with little or no money in my purse" (99 characters), as the frames draw it. The author block's strings are in `app/public/lab/library_2/intro-data/moby-dick.json` (`name` "Herman Melville", `years` "1819–1891", `occupation` "American novelist, poet and former sailor").

## Frames and what each needs

38 app-screen frames are judged in S6, plus the 3 manual ones. Owner sample: F002, F006, F009, F012, F016, F039, F042, F045, F049, F052, F098, F271.

| Frames | State | Live code today (`19b8f1e`; find by name) | New-reader part |
|---|---|---|---|
| F001, F003 (manual) | Opening motion stills | `app/public/lab/library_2/app.js:406` `openBook()`, `motion.js` | M-01 (spread), M-02 (phone, one pane); the library's opening, branched on `newReaderEnabled()` (`../build/FLAG.md` row for `add-to-tinct.js`); reduced motion and e-ink cross-fade (F305) |
| F002, F004–F006, F009, F013 | Title page, desktop and phone; pointing at a pill; the whole-book line | Library intro overlay `renderIntro` (`app.js:450`), `renderOpening` (`:421`), `primerRow` (`:419-430`); `editionDifficulty()` (`editionDifficulty.ts:126`); `LabBookPrimerSheet.tsx:23-24` | `NrTitlePage` (new, `newReader/opening/`): full screen, no header, no foot; quiet ← (`nr-title-back`); pills write `prefs.primaryEdition` through `updatePrefs`; hover shows that edition's dots |
| F007, F008, F010–F012 | Introduction pages; chapter 1 after the introduction | primer-data `opening`, `structure`, `people` | Front matter paginated as a pseudo-chapter before chapter 1 with roman folios and the running head "introduction"; never a saved place (R-048); the top bar returns on the first turn inside chapter 1 |
| F014, F015, F016, F271 | Quiet lines on the title page: account, offline | `LabSavePlaceBox.tsx:205-225`; offline cache `labOfflineBook.ts:20`, `readOnline()` (`LabApp.tsx:521`) | `NrQuietLine` (shared with the foot lines below) under the opening line; "introduction" at 40% ink offline |
| F037–F041 | "finding your place…" and resolved | `initialResolving` (`LabApp.tsx:2109`), `lab.css:141` (page hidden) | Paint the device's place veiled (text opacity .32, blur 0.4 px), the line in the quiet-line slot; fade to ink over 240 ms (M-04). Override production's `visibility: hidden` from new scoped CSS on an added `nr-` class |
| F042, F043 | A late place moved the page | `shouldFollowLateCloudResume()` (`labPosition.ts:558-568`), `useLabPositionSync.ts:575-592` | Keep the painted place in memory; offer "moved to your latest place · continue from chapter 1" (phone: "… · chapter 1"); return via `goToChapter`/`goToParagraph` |
| F044–F047 | Further on this device | `lab-continue-further` (`LabApp.tsx:8652-8658`), `labFurtherPlace.ts:30-67` | Same slot; Bible "continue from Psalms 23" |
| F048, F049, F050 | After a jump: from contents, from notes & highlights | `:8659-8667`, `:8644-8651` | "continue from last position", "back to reading" |
| F051–F053 | Welcome back, signed out | `welcomeBackDue()` (`labSavePlace.ts:126`), `LabSavePlaceBox.tsx` | One line; now also on the spread |
| F054, F098, F101 | Arriving by a link | `labSceneHandoff.ts` (scene hand-over), `labReaderHandoff.ts:264` and `LabApp.tsx:2842-2859` (shared passage) | Take the hand-over in the edition the link names (R-153, designer default); the first visit goes on while the card shows; the shared passage in the full ochre stroke, not saved |
| F301–F303 | The End page | `LabChapterEnd.tsx:30-50` (Summary only) | `NrEndPage` (new): spread right-hand page facing the last text page with foot "100% of book"; margin reader's own sheet; phone the page after, no foot. Data per `../build/DATA.md` § 5 |

Every rule the slice must tick: `../DESIGN-RULES.md` 15.1–15.10, 1.2a, 5.3, 8.2, 12.2, 17.3, 18.1; `../spec/INTERACTION.md` R-046 to R-056, R-146 to R-154; `../spec/MOTION.md` M-01 to M-05, M-26; `../states/NEW-BEHAVIOUR.md` N-19 (b, c), N-48 to N-54; `../build/DATA.md` § 3, `../build/DATA.md` § 5, `../build/DATA.md` § 9 and `../build/DATA.md` § 11, with their unit tests; `../build/TESTS.md` § 6 row S6 (P12 and P8 with a slow and a hanging `/api/lab-position`; `check-new-reader-opening.mjs` library → motion → title page → first page, with and without reduced motion; V8).

## Components to build (new, under `app/src/lab/newReader/opening/`)

| Component | Does |
|---|---|
| `NrTitlePage` | Author in spaced caps, title, subtitle, pills, dots, opening line, whole-book line (not on a first opening, as F002 draws), quiet line, author block (portrait 56 × 70, phone 48 × 60; "the author", name, years, the italic one-line note, the biography paragraph), then "INTRODUCTION" and the introduction. Left page: the cover in a 1 px paper frame |
| `NrFrontMatter` | Paginates title page + introduction with the existing paginators as a pseudo-chapter; roman folios; running head "introduction"; chapter 1 then opens on a right-hand page (rule 5.3, F008) |
| `NrQuietLine` | One slot: italic serif statement in meta grey, the action in small caps (`--nr-quiet-link-room` on the spread's dark room, `--nr-accent` on paper), `aria-live="polite"`, one line at a time by R-154's priority; withdraws on turn, scroll on, chapter change or use |
| `NrFindingPlace` | The veil and the line while the place resolves; nothing written meanwhile |
| `NrEndPage` | `../build/DATA.md` § 5 figures with their omission rules; links: production's whole-book Summary, production's finished card share (`useFinishedCard.ts`; omitted for a guest), the library |
| Library opening (rule 1.2a) | `motion.js`, `app.js` and the `add-to-tinct.js` plumbing of `../build/FLAG.md`; a "first opening" field on `tinct:lab-reader-handoff` (`labReaderHandoff.ts:15`); start the title page's fetches when the motion starts |

Styles in `newReader/opening/styles.css`, tokens only (`--nr-meta`, `--nr-ink`, `--nr-accent`, `--nr-pill-on-fill`, `--nr-paper`, `--nr-r-pill`, `--nr-quiet-link-room`, `--nr-type-quiet-*`).

## Test ids the assertion files use (new, per `../build/STATE-PAGE.md` § 6 "add more as frames need them")

Title page: `nr-title-back` (the quiet ←, name `top.backToLibrary`), `nr-title-author`, `nr-title-title`, `nr-title-subtitle`, `nr-title-opening`, `nr-whole-book-line` (with `nr-primer-line-primer` and `nr-primer-line-summary` inside), `nr-author-block`, `nr-author-label`, `nr-author-name`, `nr-author-years`, `nr-author-note`, `nr-author-portrait`, `nr-intro-head`, `nr-intro-section` with `data-section="structure" | "people"`. `nr-edition-pill` carries `aria-pressed` (true on the chosen edition).

Quiet lines: `nr-notice` with `data-notice="account" | "offline" | "finding-place" | "late-place" | "further-place" | "last-position" | "back-to-reading" | "welcome-back"` and `aria-live="polite"`; its link `nr-notice-action`. On the spread and the phone the notice stands inside `nr-progress` (the skeletons assert the whole line on `nr-progress`); in the margin reader it stands alone at the foot of the window.

The End: inside `nr-end-page`: `nr-end-heading`, `nr-end-book`, `nr-end-dates`, `nr-end-counts`, `nr-end-action` with `data-action="summary" | "share" | "library"`.

F054 uses card ids S4 owns: `nr-card-label`, `nr-card-body`, `nr-card-input`. If S4 names them otherwise, change F054's selectors to S4's names and note it.

## Words (English + Danish, owner ruling 8 Dec 2026)

Reuse: `top.backToLibrary` (the ←'s name), `card.primer`, `card.summary` (the whole-book line's links), `start.firstHintDesktop` (F054's hint), `foot.bookPercent` ("100% of book"). New rows in `app/src/i18n/newReaderCopy/s6.ts`, stored in sentence case:

| Key | en | da |
|---|---|---|
| `nr.title.difficulty` | Difficulty {dots} | Sværhedsgrad {dots} |
| `nr.title.wholeBook` | The whole book | Hele bogen |
| `nr.title.theAuthor` | The author | Forfatteren |
| `nr.title.introduction` | Introduction | Indledning |
| `nr.title.structure` | Structure | Opbygning |
| `nr.title.peopleIdeas` | People & ideas | Personer og idéer |
| `nr.title.accountLine` | An account keeps your place on every device | En konto husker dit sted på alle dine enheder |
| `nr.title.createOne` | Create one | Opret en |
| `nr.title.offline` | Offline · this book opens when you’re connected | Offline · bogen åbner, når du er på nettet |
| `nr.title.downloadedBooks` | Your downloaded books | Dine hentede bøger |
| `nr.place.finding` | Finding your place… | Finder dit sted… |
| `nr.place.moved` | Moved to your latest place | Flyttet til dit seneste sted |
| `nr.place.continueFrom` | Continue from {place} | Fortsæt fra {place} |
| `nr.place.chapter` | Chapter {n} | Kapitel {n} |
| `nr.place.further` | Further on this device | Længere fremme på denne enhed |
| `nr.place.lastPosition` | Continue from last position | Fortsæt fra seneste sted |
| `nr.place.backToReading` | Back to reading | Tilbage til læsningen |
| `nr.place.welcomeBack` | Welcome back | Velkommen tilbage |
| `nr.place.whereYouLeft` | You’re where you left off on this device | Du er, hvor du slap, på denne enhed |
| `nr.place.createAccount` | Create a free account | Opret en gratis konto |
| `nr.end.theEnd` | The end | Slut |
| `nr.end.begun` | Begun {date} | Begyndt {date} |
| `nr.end.finished` | Finished {date} | Færdig {date} |
| `nr.end.readOn` | Read on {date} | Læst {date} |
| `nr.end.chapters` | {n} chapters | {n} kapitler |
| `nr.end.chapter` | 1 chapter | 1 kapitel |
| `nr.end.highlights` | {n} highlights | {n} fremhævninger |
| `nr.end.highlight` | 1 highlight | 1 fremhævning |
| `nr.end.notes` | {n} notes | {n} noter |
| `nr.end.note` | 1 note | 1 note |
| `nr.end.hours` | {n} hours listened | {n} timers lytning |
| `nr.end.hour` | 1 hour listened | 1 times lytning |
| `nr.end.summary` | Summary of the book | Resumé af bogen |
| `nr.end.share` | Share: finished {title} | Del: har læst {title} |
| `nr.end.backToLibrary` | Back to the library | Tilbage til biblioteket |

Every Danish string above is new: list them in `../PROGRESS.md` → "For the owner". Dates in Danish use the reader's locale ("14. november").

## Checks to run in S6

`compare.cjs --slice S6` and every earlier slice; the three manual frames by eye; `check-new-reader-opening.mjs`; place cases P8 and P12 with a slow and a hanging `/api/lab-position`; no place write while the title page, the introduction, the veil or The End is in front (R-048; read `window.__tinctStates.positionWrites`); unit tests of `../build/DATA.md` § 3, `../build/DATA.md` § 5 and `../build/DATA.md` § 11 (dots, End figures and omissions, the 100-character cut, a book with no subtitle, rating, portrait or primer data); V8 for the motion; the old-reader baseline; the library unchanged with the switch off (`../build/FLAG.md` § 6).

## Open questions, each with the proposed decision (README § 5)

1. **The skeletons' `nr-title-page` box is the reference's strip** (x 770 or 26, width 2488 or 1472; x −514 and −352 … −1108 after turns). It describes how the reference page scrolls a strip, not the design. Proposal: the files keep the x of the first title page (F002, F004, F005, F006, F009, F013–F016) and drop the width; on the introduction pages (F007, F010–F012) they assert only that the sequence is there.
2. **Arrival frames F048 and F241** (ERRATA "judged on its subject's parts only"): the chapter opens on the left-hand page. The files move the chapter head and initial to the left page (x 138, as F054 draws an arrival), drop the end of the previous chapter, and read the folio pin as the opening page's folio: F048 57/58, F241 11/12 (as F037's pin 43 is its left page). Proposal: keep; correct the folios if the pin proves to mean otherwise, and log it.
3. **F240** (subject: the chapter's end): whether chapter 2 faces it depends on pagination, so "summary" or "summary · next chapter →" (rule 8.4). The file asserts the chapter-end line and its "summary" only. Proposal: keep.
4. **F043 and F046**: the skeletons hold the foot line with a `pattern`; `pattern` is for page numbers only. The chapter is the fixture's, so the files assert the exact strings "moved to your latest place · chapter 1" and "continue from chapter 5". Proposal: keep.
5. **F008**: the left page facing chapter 1 is blank or the introduction's last page, by pagination (ERRATA). The file drops the left running head and folio and asserts chapter 1 on the right with no top bar. Proposal: keep.
6. **F271**: with no top bar (erratum) the book sits as on F002 (y 90), not at the frame's y 97. The file drops the y of the book, pages and text regions and the boxes of the title parts. Proposal: keep; compare its picture by eye against F002's geometry.
7. **"INTRODUCTION", "STRUCTURE", "PEOPLE & IDEAS"** are uppercase on screen (measurements: `uppercase`), stored in sentence case. The skeletons read them lowercase (textContent). Proposal: `text` uppercase, `domText` sentence case, as the files do.
8. **The italic author line's source.** `../build/DATA.md` § 11 names `author.biography`; the frame's one-line italic note is `author.occupation` ("American novelist, poet and former sailor"), and the paragraph under it is `biography`. Proposal: show both, occupation as the note (asserted), biography as the paragraph.
9. **Whole-book line on a first opening.** F002 (first opening) has none; F013 (a later visit) has it. No rule says why. Proposal: show it only when the title page is reached from contents (not on the first opening); not asserted either way except in F013.
10. **Quiet-line notice names** (`data-notice` values above) are new. Proposal: keep these names; "late-place" is the name the fixtures of F042 and F043 already wait for.
11. **"continue from Psalms 23" in Danish.** Never invent Danish book titles (`danishTitles.ts` only). Proposal: biblical book names stay as production shows them in the Bible's contents for the chosen translation; only "continue from" is translated.
12. **"9 hours listened"** needs listening time in the reading-time ledger; the fixture gives `listen` seconds. Proposal: build `../build/DATA.md` § 5 as written; the files assert the full counts line of the copy list.
13. **Shared passage mark kind.** F098/F101 paint the shared passage for the visit without saving it (`LabApp.tsx:2842-2859`). The files assert one `nr-mark` with `data-kind="highlight"`. Proposal: keep; it is not counted in notes & highlights.
14. **`../build/TESTS.md` § 5 items 2 and 6 (`da` equals `en`)** are overridden by the owner's Danish ruling (as in prep-S5.md question 9).
