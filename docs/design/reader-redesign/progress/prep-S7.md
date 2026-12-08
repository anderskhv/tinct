# Prep for slice S7: Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases

What this file is: the build plan for S7, written before S1 landed, so that S7 can be built quickly once S1 is in (owner ruling Q-010: S7 is built in parallel with S2, S5, S6 after S1). It changes no reader code. The slice builder moves the open questions below into `QUESTIONS.md` when S7 starts.
Branch: `reader-redesign/prep-s3-s7` (from `reader-redesign/s1-core-reading`, with package updates 1 and 2 taken exactly as `UPDATES.md` says).

## 1. What is ready on the branch

| Item | Where | State |
|---|---|---|
| Package updates 1 and 2 | `docs/design/reader-redesign/` | Taken; the three package checks and `make-skeletons.cjs --check` pass |
| Assertion files for all 64 frames judged in S7 | `build/compare/assertions/F032–F035, F117–F127, F132, F133, F177, F273, F274, F287–F300, F304–F310, F323–F345.json` | Complete per `COMPARE.md` § 6; schema- and key-checked; every selector parses; every `nr-panel-join` check kept (F117–F123, F132, F177, F293, F295, F326) |
| Canned AI answer `ai/explain-purse.json` | `app/scripts/reader-states/canned/ai/` | F033's explain answer, from `canned_files` |
| Canned chat `chat/moby-ch1-2-turns.json` | `app/scripts/reader-states/canned/chat/` | Two exchanges worded from F179/F189; production's `ChatConversation[]` under `conversations`. First judged in S4 and S7: written here because S7 may land first; S4 reuses it |
| Canned quiz `ai/default-quiz.json` | `app/scripts/reader-states/canned/ai/` | F335–F337: `text` is the companion `quiz` JSON (`parsePhoneQuiz`), `checks` the `quiz_check` answers (`parsePhoneQuizMark`) |
| Harness add-on | `app/scripts/reader-states/harness.d/s7-editions.js` | Puts `state.chat` into the per-book local mirror `tinct:chat-history:{bookId}`; answers `quiz_check` from `checks` by `state.quiz.verdict` (or `right` when done). Needs no S1 code |
| Fixture add-on | `fixtures.d/s7-editions.mjs` | Left empty: harness.js already resolves own books, text sets, `ai` and `chat` files |

## 2. How the assertion files were made

From each skeleton: errata applied, the minimum of `COMPARE.md` § 6 added, skeleton keys removed. Errata applied to skeleton values:

| Frames | Correction (rule) |
|---|---|
| F117–F123, F132 | Header edition "· Berean Standard ∨" (9.1) |
| F126, F127 | Every read chapter has its ✓, computed from `state.finished` (Psalms start at chapter 479, Proverbs at 629) (10.1) |
| F177 | Hamlet: "· original ∨" (15.6a); running heads and folios of the picture are Moby-Dick's, so only their boxes are asserted; "14% of chapter" stays (5.8) |
| F293, F294 | The Bible at Tobit 1: title "The Bible", running heads "the bible" / "tobit 1"; production's labels "World English Bible, Catholic Edition", "King James Version (1611)" |
| F295 | "· original · 1851 ∧" while the edition panel is open (9.1) — the skeleton already has it |
| F300 | Progress line "modern english is ready · switch" (12.1) |
| F304 | Focus ring 2px solid, offset 2px, `--nr-focus-ring-on-dark` on the dark bar (17.1) |
| F326 | The fixture's own book: The Odyssey, "· butler · 1900 ∨"; running-head texts not asserted |
| F327, F328 | Free mode: no edition part; the switch "original · modern · both" (N-66) |
| F329 | "page 1 of 15 · 0% of chapter" (7.3) |
| F330, F331 | "Field notes, 2026 · Preparing" with no ∨; "Survey 1911 (scan) · Original pages"; production's scan sentence (4.8, 12.1) |
| F335–F337 | "Symposium · The Gathering ∨", no edition part (4.8) |
| F338, F339, F342, F343 | Style · year: "original · 1813", "butler · 1900", "garnett · 1912", "original · 1674" (15.6a); F339 header "Book 17", F340 pill "Book 17 ∨" (16.3); F341 pill "3 · A Case of… ∨" (7.1) |
| F345 | "page 1 of 8 · 0% of letter" (7.3) |

Bible chapter rows are found by `data-label^="<the words the frame prints>"`: a row's name is the chapter's first line cut with "…", so the prefix holds whether the cut is made in markup or by CSS.

Text size follows `measurements.md` "Text size": 19.5px (spread, Compare, tablet flat, tablet upright, one pane), 21.5px (margin), 19px (phone), 41.8px at setting 2.2 (F306), 15.2px at 0.8 (F307).

## 3. Frames and rules → live code → new code

| Frames | What to build | Live code (`file:line` at 19b8f1e) | New code (in `app/src/lab/newReader/editions/` unless said) |
|---|---|---|---|
| F032–F035 | Tablet upright: one tall paged page, cards as on the spread; tablet flat: spread scaled to the height; narrow window ≤1100px: one centred page (DR 4.2, 4.5, 4.6; N-05, N-62) | `lab/labDesktopLayout.ts:55-80` `readerDeviceClass()`, `:101-102`; `LabDesktopPaginator.tsx`; `labChrome.ts:141-157` | Layout classes in S1's `core/` geometry (formulas of `measurements.md` § 1); S7 adds the three device cases |
| F117–F127 | Bible contents one level at a time: crumbs (phone short names, R-204), "your place · Psalm 23 ↩", top view with testament headings, group view with the next group row, book view with head, count, "other books ∨", chapter rows titled by their first line, ✓, ochre dash, current row 6th (8th on phone) (DR 10.5; N-15; R-200–R-204) | `lab/LabContentsV2.tsx:401-427`, `labContentsTree.ts:13` `contentsTree()`, `LabApp.tsx:8924-8966` | `NrBibleContents` inside S2's contents panel shell (same `ContentsNode` data) |
| F132, F133 | Bible reference search: "GO TO" group with the matched chapter first (↵) and its neighbours, "VERSES IN PROVERBS 28 · 28 verses", foot line (N-17) | `LabContentsV2.tsx:406`, `LabApp.tsx:947`, `labContents.ts:63` `searchContents()` | `NrBibleSearchGroups`; reuse production's reference parser |
| F177, F326 | Advanced with "Plays: Verse lines / Flowing text"; Appearance with Compare greyed and its reason line (DR 9.3, 9.6) | `LabV2Sheet.tsx:336`, `:364-450`, `labPrefs.ts:120`, `:244` | rows in S2's Aa panels |
| F273, F274 | A page that fails: one sentence in ink, one italic line, text links (DR 12.2; N-64) | `LabApp.tsx:8206-8220` `lab-reader-load-error`, `:2499`, `:2590`, `:5009`, `:5088` | `NrLoadError` (edition) and `NrChapterError` (chapter) |
| F287–F292 | Bible text: verse numbers small in the line in `--nr-accent`, verse 1 unnumbered, poetry set as poetry, chapter head with the biblical book's name; half-title between two books (DR 16.2; N-57, N-58) | `data/bookRegistry.ts:132-183`, `data/bibleEditionChapters.ts`, `LabPassage.tsx:173` `.lab-verse-mark` | `NrVerse`, `NrHalfTitle` |
| F293, F294 | Main version panel: "Doesn't include this book" under translations without the book, greyed (DR 16.2) | `LabV2Sheet.tsx:265-275` | rows in S2's Main version panel |
| F295–F297 | Edition control panel: two rows with difficulty dots, "You stay on this paragraph."; after the switch the note says "made in the original · 1851" (DR 15.9; N-55, N-56; `DATA.md` § 6) | `LabV2Sheet.tsx:265-275`, `editionDifficulty.ts:126`, `labEditionSwitch.ts`, `crossEditionMarks.ts` | `NrEditionPanel`; `madeIn()` wording per `DATA.md` § 6 rule 2 |
| F298–F300 | Modern English being written: wait page, "read the original meanwhile"; ready line in the progress line "modern english is ready · switch" (N-53) | `LabModernWait.tsx:26-79`, `LabApp.tsx:8235`, `:8250` | `NrModernWait`, `NrModernReady` |
| F304–F310 | Focus ring on keyboard focus only; t's name + tooltip; reduced motion cross-fades; largest text (two-line initial, hyphens); smallest text; phone keyboard-up sheets (DR 17.1–17.5; N-65; R-085, R-174) | `LabSuperButton.tsx:53`, `:128`; `LabApp.tsx:1013-1061`; `labPrefs.ts:40-42`; `labChrome.ts:309-312`, `:549-629`; `LabPhoneCard.tsx` | focus-ring rules in the slice stylesheet, `NrKeyboardSheet` behaviour in S4's sheet shell |
| F323–F326, F328 | Compare as an aligned spread: original left, modern right, page labels, paragraph n level on both pages, one folio under the gutter (DR 16.1; N-59) | `LabApp.tsx:759`, `:1158-1160`, `:8233`; `labDesktopLayout.ts` | `NrCompareSpread` (pagination driven by the left page) |
| F327–F329 | Free mode: header switch "original · modern · both" in place of ▶ and Aa, no edition part; phone switch at the foot; no primer line, no narration, no Talk (DR 16.2a; N-66) | `freeMode/freeMode.ts:1-30`, `LabFreeMode.tsx:28-45`, `LabChapterHeading.tsx:74` | `NrFreeSwitch` |
| F330–F337 | Uploaded PDFs: preparing stages, scan with pages only, as a Tinct book in the margin reader with "from your pdf · plato, symposium", original pages with "back to the tinct book", phone rotate line, Quiz me (open questions, mic + send only) (DR 4.8, 8.5, 11.10; N-63) | `userBook/UserBookReader.tsx`, `pdf/PdfOriginalReaderShell.tsx:356-358`, `userBookSource.ts:64-66`, `LabPhoneCards.tsx:257-340`, `LabChapterEnd.tsx:30-50` | `NrPdfStatus`, `NrQuizCard` |
| F338–F345 | Edge cases: number-only chapters, long arguments (two lines, "…", click expands; header "Book 17"), long titles on the phone pill, part title pages, verse with line numbers, plays (no initial), letters (DR 16.3, 7.1a; N-61) | `LabChapterHeading.tsx:55-152`, `labParagraphStyle.ts:119-140`, `LabApp.tsx:7964-7970`, `labVerseLines.ts`, `LabPassage.tsx:237-262` | `NrChapterArgument`, `NrPartTitle` (in S1's chapter head) |

Rules to tick off in S7: DESIGN-RULES 4.2, 4.5–4.9, 7.1a, 7.3, 7.11, 9.1, 10.5, 12.2, 15.6–15.6b, 15.9, 16.1–16.4, 17.1–17.6; INTERACTION R-085, R-174, R-180 and the Bible rows R-200–R-204; NEW-BEHAVIOUR N-05, N-10, N-15, N-17, N-53, N-55–N-66; `DATA.md` § 6.

Tests to add (TESTS.md row S7): edition-switch note wording and visibility (`DATA.md` § 6 "Tests"); Bible reference parsing reuse; own-book and PDF adapters through the same new components; P4, P7; copies of `check-compare-pair-kept`, `check-shared-reader-pdf-original`, `check-free-mode-t-menu` with the switch on; tablet layouts in P2; `compare.cjs --audit-all`; A1–A10 and V1–V9. Compare's "paragraph n starts at the same height" cannot be written as an assertion (a check compares one element with the package, not two elements); write it as a browser test reading both `nr-paragraph` boxes.

## 4. Test ids the assertion files use beyond STATE-PAGE § 6

Add to § 6 in the S7 PR (`nr-tooltip`, `nr-scrim` are shared with S3: whichever lands first adds them, between the over-page markers).

| Area | Ids and attributes |
|---|---|
| Contents (Bible) | `nr-contents-heading`, `nr-contents-heading-count`, `nr-contents-your-place`, `nr-contents-row-status`, `nr-contents-row-range`, `nr-contents-row-page`, `nr-contents-row-number`, `nr-contents-row-tick`, `nr-contents-row-percent`, `nr-contents-book-title`, `nr-contents-book-count`, `nr-contents-other-books`; `aria-current="true"` on the current row |
| Search | `nr-search-back`, `nr-search-group` with `data-group="go-to" \| "verses"`, `nr-search-group-title`, `nr-search-group-count`, `nr-search-result` (`aria-selected` on the matched one), `nr-search-result-label`, `nr-search-enter`, `nr-search-verse`, `nr-search-foot` |
| Settings | `nr-panel-title`, `nr-panel-back`, `nr-settings-section`, `nr-setting` with `data-setting`, `nr-setting-value`, `nr-setting-option` with `data-option` (`aria-pressed`, `aria-disabled`), `nr-setting-option-label`, `nr-setting-option-hint`, `nr-setting-note`, `nr-restore-defaults`, `nr-version-row`, `nr-version-label`, `nr-version-missing` |
| Editions | `nr-edition-row`, `nr-edition-label`, `nr-edition-note`, `nr-edition-source`, `nr-card-made-in`, `nr-modern-wait-label`, `nr-modern-wait-title`, `nr-modern-wait-count`, `nr-modern-wait-note` |
| Errors | `nr-chapter-error`, `nr-error-title`, `nr-error-line`, `nr-error-action` with `data-action` |
| Bible and edges | `nr-verse-number` with `data-verse`, `nr-verse-line`, `nr-line-number`, `nr-half-title`, `nr-half-title-name`, `nr-half-title-full`, `nr-half-title-count`, `nr-chapter-argument` (`aria-expanded`), `nr-part-title`, `nr-part-title-count`, `data-lines` on `nr-initial` |
| Free mode, PDF, quiz | `nr-free-switch`, `nr-free-option` with `data-option`; `nr-pdf-status-head`, `nr-pdf-stage`, `nr-pdf-status-note`, `nr-pdf-status-line`, `nr-pdf-action` with `data-action`, `nr-pdf-source`, `nr-pdf-pages`, `nr-pdf-rotate`, `nr-margin-note-label`, `nr-margin-note-text`; `nr-quiz-count`, `nr-quiz-question`, `nr-quiz-answer`, `nr-quiz-verdict`, `nr-quiz-feedback`, `nr-quiz-action` with `data-action` |
| Cards, a11y | `nr-card-label`, `nr-card-body`, `nr-card-quote`, `nr-ask-button`, `nr-close`, `nr-chat-question`, `nr-tooltip`; `data-motion="fade"` on `nr-book` under reduced motion |

## 5. Strings (English + Danish, owner ruling Q-001)

New and changed strings go in `app/src/i18n/newReaderCopy/s7.ts`. Book data stays data: biblical book and group names, translation names, edition labels ("original · 1851", "modern english · ai", "Berean Standard") come from the registry as today and are not copy rows.

Reused as they are: `sheet.mainVersion` Hovedudgave, `sheet.missingBook` Indeholder ikke denne bog, `sheet.advanced`, `sheet.text`, `sheet.alignment`, `sheet.justified`, `sheet.lineSpacing`, `sheet.paragraphSpacing`, `sheet.margins`, `sheet.shakespeareLayout`, `sheet.verseLines`, `sheet.flowingText`, `sheet.layout*` and hints, `sheet.theme*`, `sheet.textSize`, `sheet.compareNoParagraphs`, `sheet.originalPages`, `edition.original|modern|both`, `quiz.*` (writing, yourAnswer, showAnswer, next, another, right, nearly, notYet, count), `end.quiz`, `card.followPlaceholder`, `start.firstHintDesktop`, `card.tryAgain`.

| Key | en | da |
|---|---|---|
| `nr.bible.yourPlace` | your place · {place} | dit sted · {place} |
| `nr.bible.books` | {n} books | {n} bøger |
| `nr.bible.ofRead` | {n} of {total} read | {n} af {total} læst |
| `nr.bible.read` | read | læst |
| `nr.bible.chapters` | {n} chapters | {n} kapitler |
| `nr.bible.chaptersRead` | {n} chapters · {m} read | {n} kapitler · {m} læst |
| `nr.bible.psalmsRead` | {n} psalms · {m} read | {n} salmer · {m} læst |
| `nr.bible.otherBooks` | other books | andre bøger |
| `nr.bible.oldTestShort` / `newTestShort` | Old Test. / New Test. | Gl. Test. / Ny Test. |
| `nr.search.goTo` | Go to | Gå til |
| `nr.search.versesIn` | Verses in {chapter} | Vers i {chapter} |
| `nr.search.verses` | {n} verses | {n} vers |
| `nr.search.all` / `book` / `chats` | All / Book / Chats | Alle / Bog / Chats |
| `nr.edition.difficulty` | difficulty {dots} | sværhed {dots} |
| `nr.edition.stay` | You stay on this paragraph. | Du bliver på dette afsnit. |
| `nr.error.edition` | This edition is temporarily unavailable. | Udgaven er midlertidigt utilgængelig. |
| `nr.error.editionKept` | Your place and your notes are kept. | Dit sted og dine noter er gemt. |
| `nr.error.chooseEdition` | choose another edition | vælg en anden udgave |
| `nr.error.library` | return to the library | tilbage til biblioteket |
| `nr.error.chapter` | That chapter is temporarily unavailable. | Kapitlet er midlertidigt utilgængeligt. |
| `nr.error.chapterKept` | Your current reading place has been preserved. | Dit læsested er bevaret. |
| `nr.error.backToChapter` | back to chapter {n} | tilbage til kapitel {n} |
| `nr.modern.writing` | Writing this page. About {n} minutes. | Skriver siden. Cirka {n} minutter. |
| `nr.modern.progress` | {done} of {total} paragraphs in this chapter written | {done} af {total} afsnit i kapitlet er skrevet |
| `nr.modern.readOriginal` | read the original meanwhile | læs originalen imens |
| `nr.modern.notice` | You’ll see a note when Modern English is ready here. | Du får besked her, når den moderne engelske udgave er klar. |
| `nr.modern.ready` | modern english is ready | moderne engelsk er klar |
| `nr.modern.switch` | Switch | Skift |
| `nr.a11y.tName` | Tinct menu: chat, talk, settings | Tinct-menu: chat, tal, indstillinger |
| `nr.foot.ofLetter` / `ofScene` / `ofAct` | of letter / of scene / of act (unit words of the S1 foot) | i brevet / i scenen / i akten |
| `nr.part.length` | {n} chapters · about {h} hour | {n} kapitler · cirka {h} time |
| `nr.pdf.head` | your PDF · {n} pages | din PDF · {n} sider |
| `nr.pdf.opening` / `checking` / `saving` | Opening the PDF… / Checking the text and chapters… / Saving your Tinct book… | Åbner PDF’en… / Tjekker tekst og kapitler… / Gemmer din Tinct-bog… |
| `nr.pdf.leave` | You can leave this page; the book appears on your shelf when it is ready. | Du kan godt forlade siden; bogen kommer på din hylde, når den er klar. |
| `nr.pdf.preparing` | Preparing | Forbereder |
| `nr.pdf.scan` | This PDF needs recognised text before it can become a Tinct book. You can keep reading its original pages. | PDF’en skal have genkendt tekst, før den kan blive en Tinct-bog. Du kan blive ved med at læse de originale sider. |
| `nr.pdf.openPages` | open its pages | åbn siderne |
| `nr.pdf.backToBooks` | back to your books | tilbage til dine bøger |
| `nr.pdf.source` | from your pdf · {author}, {title} | fra din pdf · {author}, {title} |
| `nr.pdf.backToTinct` | back to the Tinct book | tilbage til Tinct-bogen |
| `nr.pdf.rotate` | Turn your phone sideways to read the original pages. | Vend telefonen på tværs for at læse de originale sider. |
| `nr.quiz.score` | {n} of {total} · {right} of {answered} right | {n} af {total} · {right} af {answered} rigtige |

## 6. Open questions with the proposed decision (README § 5) — to QUESTIONS.md when S7 starts

| # | Question | Proposed decision | Step |
|---|---|---|---|
| S7-1 | Production strings hard-coded in English (load errors `LabApp.tsx:2590`, `:5009`; `MODERN_WAIT_COPY`; PDF stages; search scopes): Danish slot? | Write Danish (table above); the owner's ruling asks for Danish | 5 |
| S7-2 | Edition labels and Bible names in Danish? | No: they are book data from the registry, not interface; they read as production reads them today | 3 |
| S7-3 | Quiz frames show Moby-Dick questions in a Symposium PDF (fixture `own:symposium`); no frame prints questions 1 and 3 | Keep the frames' words (structural frames); questions 1 and 3 worded from Moby-Dick chapter 1's own text in `ai/default-quiz.json` | 4 |
| S7-4 | How does F336 reach question 2 with the typed answer "Passengers get seasick."? `state.quiz` names the state; no fixture step types the answers | Add after-boot steps in `harness.d/s7-editions.js` (the harness comment allows them): answer question 1, then type and send question 2's answer; F337 answers all three. No fixture change | 4 |
| S7-5 | F309: does the reader load the canned thread from the local mirror when signed in (the account copy is per chapter, `chat-history:{bookId}:{chapter}` via `commit_user_data`)? | The add-on seeds the mirror; if the account read wins, also answer the user-data read for that row from `R.chat`. Verify on the state page | 4 |
| S7-6 | Bible chapter rows: is `data-label` the full first line or the cut one? | The full name; assertions match by prefix (`data-label^=`) so either holds | 5 |
| S7-7 | F177, F326: the pictures' running heads and folios belong to Moby-Dick | Assert boxes only; the texts come from the fixture's book (erratum F177) | 2 |
| S7-8 | Keyboard frames (F308–F310): the keys belong to the device | Not asserted; set `viewport.clip` to the area above the keyboard as F309's fixture note says, via `fixture-changes.json` if it needs a fixture change | 1 |
| S7-9 | Compare: "paragraph n at the same height on both pages" is not expressible as one assertion | Browser test comparing the two `nr-paragraph` boxes per paragraph (§ 3) | 4 |
| S7-10 | F274 shows the chapter error inside the reader, not production's whole-page error | `nr-chapter-error` for the chapter, `lab-reader-load-error` (existing) for the edition (F273) | 3 |
| S7-11 | F305: how does an assertion see a cross-fade? | `data-motion="fade"` on `nr-book` when `prefers-reduced-motion` (or e-ink) is set; plus no `nr-page-curl` | 4 |
| S7-12 | New test ids (§ 4) are not in STATE-PAGE § 6 | Add them in the S7 PR (STATE-PAGE § 6 allows it) | 4 |
| S7-13 | `chat/moby-ch1-2-turns.json` is first judged in S4 and in S7, which are built in parallel | Written here; whichever slice lands second reuses it unchanged | 4 |
