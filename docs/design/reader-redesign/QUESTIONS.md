# Questions the build raised

What this file is: the coder's log of every point where the package was silent or contradictory, and the choice made.
When to write here: every time you decide something the package did not decide for you. You do not wait for an answer; you choose by the order in `README.md` → "When something is unclear", write it down, and keep building.

Format — one entry per question, newest last:

```
## Q-001 — <short title>
- Slice / frames: S3 · F142, F143
- What was unclear: <one or two sentences>
- What the package says: <file and rule numbers that came closest, or "nothing">
- What I chose: <the decision, exact values>
- Why: <which fallback step in README decided it>
- Cost to change later: small | medium | large
```

## Q-001 — Owner ruling: the new reader keeps the Danish interface
- Slice / frames: S0 onward · every frame with interface wording
- What was unclear: `DESIGN-RULES.md` 1.3 and `README.md` § 6 ("Show Danish anywhere in the reader") forbid Danish in the new reader, while today's reader speaks Danish to readers who chose Danish (#973: `app/src/i18n/readerCopy.ts`, `useReaderCopy.ts`, the Sprog choice). `build/TESTS.md` § 5 rule 2 says to give new rows English in their Danish slot.
- What the package says: `DESIGN-RULES.md` 1.3; `README.md` § 6; `build/TESTS.md` § 5 "Interface language".
- What I chose: **Owner ruling, 8 Dec 2026** (Anders: "we should definitely do Danish"; logged in `DECISIONS.md` the same day). The new reader keeps the Danish interface exactly as production does today. Every new or changed string goes through `READER_COPY` with an English entry and the Danish entry production would show (existing Danish reused for the same meaning; new Danish written in the style of `readerCopy.ts` and listed in `PROGRESS.md` → "For the owner"). With Sprog = English nothing Danish appears; book titles come only from `danishTitles.ts`. `app/src/i18n/readerCopy.newReader.test.ts` therefore asserts that every `nr.` row has a Danish entry, not that it equals the English. S0 adds no interface string.
- Why: an owner ruling outranks the package (`README.md` § 4 puts the owner's decisions first).
- Cost to change later: small

## Q-002 — Production test accounts: deleting them, and the premium account
- Slice / frames: S0 onward · `build/RELEASE.md` § 4 checks R6–R9
- What was unclear: `app/scripts/lib/testAccounts.cjs` `deleteTestAccount` needs a Worker admin token this session does not have; the package names no way to make a test account premium.
- What the package says: `build/RELEASE.md` § 0 and `build/RELEASE.md` § 4 rule 3 (test accounts from `testAccounts.cjs`, deleted afterwards; never a real person's account).
- What I chose: accounts are made with `createTestAccount` (`qa-<label>-<random>@test.tinct.app`) and deleted with the Supabase admin API (`DELETE <VITE_SUPABASE_URL>/auth/v1/admin/users/<id>` with the service key as `apikey` and `Authorization: Bearer`). A premium test account is the free test account with `profiles.subscription_status='active'` and a future `subscription_period_end`, set on that test profile only through PostgREST with the service key. No real account is read or changed; the key is never printed.
- Why: README § 5 step 4 (closest existing pattern: the same admin API `testAccounts.cjs` uses to create).
- Cost to change later: small

## Q-003 — State page offline: the app's own files still come
- Slice / frames: S0 · F016, F145 and the other `network: "offline"` frames
- What was unclear: `build/STATE-PAGE.md` § 3 says `network: "offline"` makes every request fail as a network error. Taken literally the book text cannot load, the old reader shows its load-error page and the harness must report a state error (`build/STATE-PAGE.md` § 4), although the offline frames draw the book open.
- What the package says: `build/STATE-PAGE.md` § 3 (`network`) and `build/STATE-PAGE.md` § 4 (the ready signal); the frames show the book with an offline line.
- What I chose: offline, the app's own static files (book text under `/data/`, covers, the library's data, `/lab/`) pass, as the reader's offline copy serves them on a device; every `/api/` route, Supabase and every other host fails as a network error.
- Why: README § 5 step 2 (the frames, ranked above the build docs' wording, show the book available offline).
- Cost to change later: small

## Q-004 — The state page's clock: `performance.now` stays real
- Slice / frames: S0 · every frame
- What was unclear: `build/STATE-PAGE.md` § 4 fixes `Date`, `Date.now` and `performance.now` at `state.now`. `performance.now` is a monotonic counter from page start, not a date; holding it still would stop every elapsed-time measurement in the reader (frame budgets, waits measured with it) and can hang a loop that waits for time to pass.
- What the package says: `build/STATE-PAGE.md` § 4, row `Date, Date.now, performance.now`; the same row keeps timers and animation frames real "so the app still runs".
- What I chose: `Date` and `Date.now` are fixed at `state.now`; `performance.now` stays real. Nothing printed on screen comes from `performance.now`, so every printed date and time is still stable.
- Why: README § 5 step 2 (the row's own purpose: stable printed dates, a running app).
- Cost to change later: small

## Q-005 — Chapter text ships in packs: routes that name one chapter file
- Slice / frames: S0 (recorded), judged in S7 · F272, F274
- What was unclear: the fixtures of F272 and F274 fail one chapter file (chapter files 2 and 12 of moby-dick-original-en). Since 2 Dec 2026 the build serves chapter-sharded editions as packs (the first pack of Moby-Dick holds chapters 1–13), so the reader never asks for a single chapter file and the route matches nothing.
- What the package says: `build/STATE-PAGE.md` § 3 (`routes`); `ERRATA.md` F272.
- What I chose: in S0 the harness applies routes exactly as written (both frames boot, showing the chapter normally). The slice that judges them (S7) makes a single-chapter route fail that chapter inside its pack, in the harness, and records it here.
- Why: README § 5 step 3; nothing in S0 judges these frames.
- Cost to change later: small

## Q-006 — A reader's own PDFs on the state page
- Slice / frames: S0 (recorded), built in S7 · F144, F330–F337
- What was unclear: `build/STATE-PAGE.md` § 4 fills the IndexedDB stores of Add a book from `canned/own/` for `own:<name>` books. The stores hold a converted book (its blob, chapters and conversion state) in the shape `app/public/lab/addbook` writes; the canned files give only title, stage and sections, and the PDF for `own-symposium` is one "the coder makes" (`states.json` `canned_files`).
- What the package says: `build/STATE-PAGE.md` § 2 (`canned/` row) and `build/STATE-PAGE.md` § 4 (IndexedDB row).
- What I chose: S0 writes the four `own/*.json` files as given and clears both IndexedDB stores at start. An `own:` fixture boots to the reader's own default (whatever production shows with no book named), which is what S0 asks (STATE-PAGE § 8 step 2). Filling the stores, the PDF file and the `?userBook=` address are built in S7, which judges these frames.
- Why: README § 5 step 3; S0 acceptance 3 asks only that every fixture boots.
- Cost to change later: medium

## Q-007 — The old-reader fixtures wait for the t mark to settle
- Slice / frames: S0 · O01–O18
- What was unclear: two takes of the same build differed in a few pixels of the t button on random states: the mark spins once 400 ms after the first page lays out (440 ms, `LabApp.tsx` "The first view"), and opening the t menu morphs the mark by script, not by a CSS animation the compare script can fast-forward.
- What the package says: `build/COMPARE.md` § 8 ("freeze it in the baseline fixture and take the baseline again").
- What I chose: every old-reader fixture starts with the step `{ "do": "wait", "ms": 3000 }`; O07 and O15 (t menu open) and O09 (narration starting) end with the same wait. With that, two takes agree on 18 of 18. Both builds read the same file, so the change cannot show as a difference itself.
- Why: COMPARE.md § 8.
- Cost to change later: small

## Q-008 — `data-new-reader` in the Android app, and the switched-on first paint
- Slice / frames: S0
- What was unclear: `build/FLAG.md` § 3 marks `<html>` from the reader's head script, which the Capacitor build does not include (`vite.config.ts` `reader-boot` plugin, `apply: () => !isCapacitor`); `build/FLAG.md` § 5 also asks the head script to paint the new theme's page colour with the switch on.
- What the package says: `build/FLAG.md` § 1, `build/FLAG.md` § 3 and `build/FLAG.md` § 5.
- What I chose: `main.tsx` also sets `data-new-reader="1"` on `<html>` when the switch is on (same decision, so the Android review build is marked too). The new theme's first-paint colour arrives with the first slice that draws the new page (S1): in S0 the switched-on reader still draws today's pages, so painting the new paper first would flash a colour the page then replaces.
- Why: README § 5 step 4 (closest pattern: the same attribute set where the app sets the theme).
- Cost to change later: small

## Q-009 — Sign-out keeping the switch (P14) in S0
- Slice / frames: S0 · `build/TESTS.md` § 3 P14
- What was unclear: TESTS § 6 lists P13 and P14 among S0's browser checks. Signing out in a browser needs a signed-in account against a real or faked Supabase sign-out.
- What the package says: TESTS § 3 P14; `build/FLAG.md` § 8 (`storage.newReader.test.ts`).
- What I chose: P14 is proved by the unit test of the sign-out path itself (`clearLocalUserData`, `app/src/services/storage.newReader.test.ts`) and in the browser on production with a real test account (`build/RELEASE.md` § 4 R8). `app/scripts/check-new-reader-place.mjs` runs P13 in the browser (desktop and phone, both directions).
- Why: README § 5 step 4 (the same proof RELEASE § 4 R8 uses).
- Cost to change later: small

## Q-010 — Owner ruling: slices after S1 are built in parallel
- Slice / frames: S1 onward
- What was unclear: `SLICES.md` ground rule 1 orders the slices S0 to S7, each finished before the next starts.
- What the package says: `SLICES.md` "Ground rules", rule 1.
- What I chose: **Owner ruling, 8 Dec 2026** (Anders: "ok go"; logged in `DECISIONS.md`). After S1, slices S2, S5, S6 and S7 are built in parallel on separate branches; S3 after S2; S4 after S3. Releases stay one at a time, each with full slice acceptance, every earlier slice re-passing, the old-reader baseline at 18 of 18 and an independent review. So that parallel branches add their own files instead of editing the same lines, S0's follow-up gives every slice its own place: `app/src/lab/newReader/<area>/` (core S1, panels S2, marking S3, ai S4, audio S5, opening S6, editions S7) with its own `styles.css`, imported once by `newReaderStyles.ts`; `app/src/i18n/newReaderCopy/s1.ts` … `s7.ts` for the `nr.` rows, joined into `READER_COPY` (a test fails on a key two slices share); `app/scripts/reader-states/harness.d/s<n>-<area>.js` for canned routes (registered through `window.__tinctStateHarness.route`) and `fixtures.d/s<n>-<area>.mjs` for what a slice's fixtures need resolved. Shared files a slice may still have to touch (`LabApp.tsx` branch points, `harness.js` core, `STATE-PAGE.md` § 6 ids) are merged in release order.
- Why: an owner ruling outranks the package (`README.md` § 4).
- Cost to change later: small

## Q-S1-01 — Where S1's code meets production, and the seam
- Slice / frames: S1 · every S1 frame
- What was unclear: `build/FLAG.md` keeps new code under `newReader/`, loaded through `import()`. Production files must still reach it (the chapter head and end are rendered by `LabPassage` and both paginators; the header, foot and book furniture by `LabApp`).
- What the package says: `build/FLAG.md` § 5 (branch points), Q-010 (one folder per slice).
- What I chose: one small file outside the folder, `app/src/lab/newReaderSeam.ts` (a React context with the seam and a getter for the loaded core module; types only from `newReader/`). `LabChapterHeading` and `LabChapterEnd` keep their exports and hand over to `NrChapterHead` / `NrChapterEnd` when the seam is present; `main.tsx` awaits the core before the first render with the switch on. Production elements under the switch keep their `lab-` classes (the paginators find `.lab-passage-header`, `.lab-chapter-end`) and are restyled from `newReader/core/styles.css`, scoped to `[data-new-reader="1"]`. Later slices add entries to `NrSeam` and draw into `NrHeader` `extra`, `NrFoot` `extra`, the seam's `headExtra`, and `NrPanelShell`.
- Why: README § 5 step 3 (production's engines stay); Q-010.
- Cost to change later: small

## Q-S1-02 — Chapter 1 on the right-hand page, and its blank left page
- Slice / frames: S1 · F020, F347
- What was unclear: production opens chapter 1 on the left-hand page of the spread; rule 5.3 opens it on the right with the left page blank. The skeletons of F020 and F347 have a text region on the blank page.
- What the package says: `DESIGN-RULES.md` 5.3.
- What I chose: the spread's opening flag (`openingOnRight`) is raised for page 0 of chapter 1 opened on the spread with the switch on; the first column moves to the right page by CSS, and the page turn moves by one page from there (production's carried-ending path). The blank page holds no book text, so the assertion files hold one text region (on the right page) and `count: 0` of `nr-text` on the left page.
- Why: rule 5.3 over the skeleton (COMPARE.md § 6: a skeleton box that disagrees with the package is wrong).
- Cost to change later: small

## Q-S1-03 — The head's and the chapter line's boxes
- Slice / frames: S1 · every frame with a chapter head
- What was unclear: the reference pages are in quirks mode; their boxes for the book title and "CHAPTER 1." are about 1.28 em high although the CSS sets them solid, so a build that draws the same glyphs in the same place has smaller boxes.
- What the package says: `reference/README.md` (quirks mode on purpose).
- What I chose: the glyphs are set solid where the frames put them (the pixel test proves it); the two lines carry .14 em of padding above and below, taken back by a relative shift and a negative margin, so their boxes are the frames' boxes and nothing moves.
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S1-04 — F061: the chapter's last page
- Slice / frames: S1 · F061 (fixture changed, `states/fixture-changes.json`)
- What was unclear: the fixture opened chapter 1 at paragraph 14, word 0, to show the last page. Production's paging keeps the chapter end with the last lines of a paragraph, so in the built page map paragraph 14 begins on the page before the last, and the reader opened there with no chapter end.
- What the package says: `build/COMPARE.md` § 7 (a fixture that does not describe its frame may change, with its reason).
- What I chose: `place` names the paragraph's last word (60), which stands on the last page on any page map. The end line, the quiet line and the account link are checked for text, x and size; their y follows the built page (flow, difference 2).
- Why: COMPARE.md § 7.
- Cost to change later: small

## Q-S1-05 — F023: the page turn caught mid-way
- Slice / frames: S1 · F023 (F238, F305 later)
- What was unclear: the picture draws leaf B (the new left page) about a fifth open; `spec/MOTION.md` M-06 has leaf A edge-on at 300 ms and leaf B starting there, which is the fixture's progress .5 of 600 ms, so a still at .5 shows no leaf.
- What the package says: MOTION.md M-06 (the table of times and the `turn` easing), STATE-PAGE.md § 3 (`motion`), COMPARE.md § 7 (fixture changes).
- What I chose: M-06 exactly: every part is a Web Animation 600 ms long (keyframe offsets .5). The fixture's motion now stands at 0.66 (`states/fixture-changes.json`): under the `turn` easing leaf B is 0.20 open there, the picture's 109 px at x 600.75, and "text region 4" is asserted at that box again (leaf B is laid before leaf A in the motion layer, so it is the fourth text region; while one leaf turns the other has no width). The quiet bar is centred on "Book · Chapter", as F022 and F023 draw it: the line slides by half the edition part's width, and the edition part slides with it and stays clickable. The held old left page prints folio 4 where the picture has 2: the frame's display pin (`pagination.folio` 4) holds one number for every folio on the screen (STATE-PAGE.md § 2), and printing the old page's own number under it would need a test-only branch. Without the pin (any reader) each leaf keeps the folio it was copied with.
- Why: the motion spec outranks a still drawn by hand (README § 4); the review asked for the picture's moment.
- Cost to change later: small

## Q-S1-06 — The quiet account line's centre in the margin reader
- Slice / frames: S1 · F019
- What was unclear: the reference sets the quiet line "keep your place on every device · create a free account" 31 px left of the text column's centre (its block has no auto margins), while the end line above it is centred.
- What the package says: `DESIGN-RULES.md` 8.3.
- What I chose: centred on the text column, like the end line and the hairline. The assertion holds its line and size, not its x.
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S1-07 — F272: a chapter still on its way
- Slice / frames: S1 · F272 (fixture changed); resolves Q-005 for F272
- What was unclear: the fixture held back chapter 2's file. Production loads a window of three chapters (`editionLoader.ts` `loadEditionWindow`), so chapter 2 arrives with chapter 1, and a hanging chapter 2 stops the book from opening at all; the build serves chapters in packs, so a route naming one chapter file matched nothing (Q-005).
- What the package says: `NEW-BEHAVIOUR.md` N-11, ERRATA F272, Q-005.
- What I chose: the route holds back chapter 3, which is what keeps chapter 2 waiting after the jump. The S1 harness add-on answers the edition's manifest with that chapter pointing at its own file again, so the route applies to the build too. The loading state: after 400 ms of waiting the left page shows the chapter's head (from the contents list) with a square for the initial and bars, the right page bars over its whole block; the bar names the chapter; folios and foot show. Until S2 mounts contents in `NrPanelShell`, production's contents panel carries `nr-panel` (on its header) and `nr-contents-row` (on each row's name, `data-label` the name alone) under the switch, so the fixture's steps reach it.
- Why: COMPARE.md § 7; N-11.
- Cost to change later: small

## Q-S1-08 — A phone held sideways on the state page
- Slice / frames: S1 · F026, F027
- What was unclear: `build/STATE-PAGE.md` § 3 gives `phone-sideways` the address `layout=phone`, and any layout in the address turns off production's rule that a phone held sideways (740 px and wider) reads the margin reader, so the phone reader opened.
- What I chose: the S1 harness add-on removes `layout=phone` for `phone-sideways` fixtures; the device (touch, short side under 500 px, landscape) decides, as on a real phone. Sideways: no header while reading (it returns on an upward scroll or at the top edge), no foot, the sheet from x 30 and `W − 234` wide with its text 50 px in and 40 px from its edge, text 17.5 px.
- Why: README § 5 step 3.
- Cost to change later: small

## Q-S1-09 — Letter keys on the state page (F036)
- Slice / frames: S1 · F036
- What was unclear: the fixture presses "f". Production's letter shortcuts belong to the desktop commands (`public/omarchy/experience.js`), which a reader opts into once (`tinct:desktop-commands:v1`); on a fresh profile "f" does nothing.
- What I chose: the S1 harness add-on opts in for a fixture whose steps press a letter or "?". Full screen with the switch on: no bar, no foot, the key hint once for 4 s under the book; production's exit hotspot stays (F036 "keep production's exit hotspot"), to be declared in F036's assertion file when it is judged (S4).
- Why: README § 5 step 3.
- Cost to change later: small

## Q-S1-10 — Long chapter arguments in the bar and the running head
- Slice / frames: S1 (core) · F339, F340 judged later
- What was unclear: rule 16.3 says the header uses "Book 17" alone when the chapter name is an argument, without saying when a name is one.
- What I chose: a name longer than 64 characters is an argument, the threshold STATES.md gives for F339 and F340 (production's `is-long-title`, `title.length > 64`, LabChapterHeading.tsx): the bar, the pill and the right running head use the unit alone. Running heads are one line and end in "…" inside the page margins. The head's two-line argument with "…" and its click to open is left to the slice that judges F339. (S1 first used 60, a number of its own; corrected after review.)
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S1-11 — The first-visit state before the first page
- Slice / frames: S1 · F017, F020, F024 (first-visit frames)
- What was unclear: a signed-in reader's first-visit hint arrives with the account read, after the first layout, and its arrival lays the chapter out again.
- What I chose: with the switch on, the first-visit state is part of the paginators' layout key (as production already does for the margin phone), and the root's `data-reader-ready` (the signal the checks wait for) waits until that state is known. The reader itself is revealed as before. (A wait for the book face before the first render was tried and dropped: it cost V3 about 10 % and the fault it was meant for was a stale fixture on the dev server.)
- Why: `AGENTS.md` reading-position invariants (never lose the place); README § 5 step 4.
- Cost to change later: small

## Q-S1-12 — Which Chromium judges the pictures
- Slice / frames: S1 · tooling
- What was unclear: `compare.cjs` launches `/opt/pw-browsers/chromium` when it exists (`chromiumPath()`), Playwright's own launcher a different build; the two lay text out a little differently, so pages break differently.
- What I chose: `app/scripts/reader-states/probe-state.mjs` (a hand tool) uses the same rule as `compare.cjs`. The frames match Chromium in its full headless mode to the pixel (`/opt` Chromium 1243 and Playwright 1.58.2's own full Chromium 1208 alike); Playwright's default headless shell sets text a little differently (S1's pixel frames fail by 0.2–0.8 % and boxes by 3–5 px). CI's job `new-reader` therefore gives `compare.cjs` the full Chromium of the pinned Playwright through `PW_CHROMIUM` (`chromium.executablePath()`), as COMPARE.md asks for "the Chromium version pinned by `app/package-lock.json`". The browser is half of it: the frames were drawn with Inter as the system font (`system-ui`, `sans-serif`) and unhinted greyscale text. The stock runner hints text (glyphs sit half a device pixel higher, phone frames failed at 0.27–0.39 %) and draws "←" in DejaVu (16.8 px wide, not 19). The job therefore installs `fonts-inter` and copies the two fontconfig files of the drawing machine, kept in `app/scripts/reader-states/fontconfig/`, before it judges anything.
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S1-13 — The copy test under the Danish ruling (Q-001)
- Slice / frames: S1 · every `nr.` row
- What was unclear: `build/TESTS.md` § 5 says a new string's Danish slot equals its English; the owner's ruling (Q-001) gives the new reader real Danish.
- What the package says: `build/TESTS.md` § 5 "Interface language", rule 2; outranked by Q-001.
- What I chose: `app/src/i18n/readerCopy.newReader.test.ts` requires a non-empty Danish entry for every `nr.` key and never that it equals the English (as S0 wrote it). S1 changes that test in one way only: a row with placeholders (`page {page} of {total} · …`) matches the copy list's filled-in strings, and a foot unit named by DESIGN-RULES 7.3 ("of act") counts as listed. `core.newReader.test.ts` adds that every S1 row gives its English with Sprog = English and its own Danish with Sprog = Danish. The S1 Danish strings are listed in `PROGRESS.md` → "S1 for the owner". Flagged in the S1 pull request.
- Why: an owner ruling outranks the package (README § 4).
- Cost to change later: small

## Q-S1-14 — A motion caught mid-way on a slow machine (F023)
- Slice / frames: S1 · F023 (M-06)
- What was unclear: STATE-PAGE.md § 3 (`motion`) has `compare.cjs` pause the motion after the steps, two frames, the fonts and the top bar; "if no animation is found the frame fails". The page turn runs 600 ms (MOTION M-06) and production's render of the turn holds the main thread for 100–250 ms of it, so on CI's runner the turn was sometimes over before it was caught (one run in five: "no running animation inside [data-motion="M-06"]"; the picture showed the finished turn).
- What I chose: the S1 state page add-on (`app/scripts/reader-states/harness.d/s1-core.js`) holds every animation made inside the fixture's `data-motion` element at its start; `compare.cjs` then sets it to its share of the length as before. The picture does not depend on the machine's speed; only the race is gone. The reader is unchanged.
- Why: README § 5 step 4; a still must not depend on the machine's speed.
- Cost to change later: small

## Q-S1-15 — Hyphenation off on the state page, and the pages the paginator measures
- Slice / frames: S1 · F020, F347, F349 (the chapter-opening pages on the spread)
- What was unclear: STATE-PAGE.md § 3 (`hyphenation`, default `false`) has the harness turn hyphenation off on `nr-text` and the words inside it, so that line breaks match the pictures. The paginators lay pages out in hidden measuring copies that carry no `nr-text`; those kept hyphenation. A page was measured hyphenated and painted unhyphenated, and the opening pages of chapters 1 and 3 got a fourteenth line below their column (757 against 752; F349's last line was clipped). Found in review.
- What the package says: STATE-PAGE.md § 3 (`hyphenation`): the rule is there "so line breaks match" the pictures.
- What I chose: the S1 harness add-on (`app/scripts/reader-states/harness.d/s1-core.js`) turns hyphenation off in the measuring copies too (`.lab-page-measure`, `.lab-native-page-flow`) whenever the harness turns it off on the painted text. The reader is unchanged: a reader's own pages hyphenate in both, as production does. `check-new-reader-typeset.mjs` asserts that no line of chapters 1–3's opening pages on the spread falls below its column, with production's hyphenation and with hyphenation off on painted and measured text alike.
- Why: README § 5 step 4; the state page must measure what it paints.
- Cost to change later: small

## Q-S1-16 — F272: the bars, the square, and STATES.md's prose
- Slice / frames: S1 · F272
- What was unclear: STATES.md's change for F272 says the bars run "full measure" and the square is "in the same colour"; the picture stops the three bars beside the initial at 62 % of the measure (853–1183 in a column of 770–1302) and draws the square darker than the bars (22 levels under the paper against 15). The frame's prose also still describes the old fixture: "its text never arrives" for chapter 2, and "Reach it" reads chapter 1 to its last spread, where the fixture now holds back chapter 3's file and reaches chapter 2 from contents (Q-S1-07).
- What the package says: STATES.md F272 (Shows, Errata, Reach it, Change 1); the picture.
- What I chose: the picture, as the review asked: the bars beside the square are 62 % of the measure, the others as STATES.md says; the square is `rgba(32,26,19,.12)` against the bars' `.08`. STATES.md is generated from the package and a slice does not edit its prose: the F272 prose is left as it stands, and this entry records where it is stale.
- Why: README § 5 step 4; the package is the designer's.
- Cost to change later: small

## Q-OR1-01 — Owner ruling: owner round 1, items 1–3 (size, chapter head, realism)
- Slice / frames: owner round 1 (after S6) · every spread, Compare and chapter-opening frame
- What was unclear: nothing; the owner ruled on 9 Dec 2026 from screenshot mock-ups. Item 2: the largest book (the mock-up b3-max (review folder feedback-book)). Item 3: chapter head option A (the mock-up d2-rule-under (review folder feedback-book)): the chapter line only, today's size, a short tapered rule under it; no book title on chapter openings. Item 1: the book made real, locked as round 3.1 with the headband removed (the review folder item1-realism-r31): cloth board ("ii+") in Book, Light and White, paper block ("i+") in Dark, lines in e-ink, a faint fold only on the phone. Not decided, not built: the ribbon marker and the reading lamp.
- What the package says: `DESIGN-RULES.md` 2.7, 3.2, 3.3, 5.1, 5.2, 5.3a, 6.3, 8.1 said otherwise before this round.
- What I chose: **Owner ruling, 9 Dec 2026 (owner round 1).** Built as ruled; the rules now read as above (2.9a, 2.10, 3.1b and 7.13 are new), with `tokens/`, `measurements.md`, `NEW-BEHAVIOUR.md`, `ERRATA.md` (F122, F123) and `DESIGNER-DEFAULTS.md` (D-180 retired) following.
- Why: an owner ruling outranks the package (`README.md` § 4).
- Cost to change later: medium (the look is one stylesheet, `app/src/lab/newReader/realism/styles.css`, with its SVG files)

## Q-OR1-02 — The largest book on a very wide window, and the foot's room
- Slice / frames: owner round 1 · every spread
- What was unclear: the mock-up drops today's 1312 px cap on the book's width, so on a 2560 px window a line would run past 100 characters. It also leaves the foot 4 px under the board; the owner asked for "a few px more", and a book 6 px shorter loses a line at 1440 × 900 and 1280 × 720.
- What the package says: nothing for windows wider than the mock-up's 1440.
- What I chose: width `min(W − 88, 1712 px)` (the same at every window up to 1800 px wide); height `H − 106` as ruled; the book 2 px higher (y 65, the board's top edge on the bar's bottom edge) and the foot 21 px under the book (8.5 px under the board, 4 px more than the mock-up). The page still holds 20 lines at 1440 × 900, 17 at 1280 × 720 and 11 at 1000 × 520, as in the mock-up.
- Why: README § 5 (keep the ruling's lines; the cap only bites where the mock-up was never looked at).
- Cost to change later: small

## Q-OR1-03 — Full screen, the title page and chapter 1 after it
- Slice / frames: owner round 1 · F002–F016, F036
- What was unclear: the size mock-up names the reading spread only. Today the title page, chapter 1 right after it and full screen place the same book 7 px higher (y 90).
- What the package says: `measurements.md` (title page y 90; full screen y 90).
- What I chose: those three use the same book, centred in the window (`(H − book height) ÷ 2`: y 53 at 1440 × 900), with the reader's page margins and text size. The book's height never changes when the bar comes back, so nothing is laid out again on the first turn.
- Why: README § 5; a book that changed height when the bar returns would move the reader's words under them.
- Cost to change later: small

## Q-OR1-04 — The audio ribbon on the larger spread
- Slice / frames: owner round 1 · F214 and the spread ribbon frames
- What was unclear: the ribbon stood 12 px under the book with the board growing 60 px to hold it; under the largest book only the foot line's 41 px remain, and Dark has no board any more.
- What the package says: rule 5.8 (the ribbon takes the foot line's place); `measurements.md` (ribbon y 829).
- What I chose: the ribbon stands 5 px under the pages (y 864 at 1440 × 900, 34 px high) and the board reaches down to the window's foot to hold it; in Dark, with no board, the ribbon is a strip of the charcoal cloth `#26282b` of its own, radius 3 px.
- Why: README § 5 step 1 (rule 5.8 decides: it takes the foot line's room).
- Cost to change later: small

## Q-OR1-05 — No book title on any chapter head, own books included
- Slice / frames: owner round 1 · F017, F024, F122, F123, F335–F337 and every chapter opening
- What was unclear: a reader's own book has no title page, and the review's README suggested chapter 1 "could keep it" there; the Bible's heads carried the biblical book's name.
- What the package says: the ruling: "No book title on chapter openings. The book title stays on the title page and in the left running head." CLAUDE.md: a reader's own book gets the same reading experience as a library book.
- What I chose: no chapter head carries a title, in any layout, for any book (the Bible's biblical book name stands on its half-title). The room above the chapter line is the head's padding, not a margin, so it can never run out through the phone page's column (the paginator warning in the feedback-book review README); checked: page 1 → page 2 on the phone continues word for word.
- Why: the ruling's wording; own books feel like the Tinct library.
- Cost to change later: small

## Q-OR1-06 — Frames the rulings redraw: structural, and the phone's fold
- Slice / frames: owner round 1 · 193 frames (list in `PROGRESS.md`, owner round 1)
- What was unclear: the frames still draw the old book, the old chapter head and flat phone pages. The larger book changes more than 15 % of every spread picture; the shorter head moves every chapter opening.
- What the package says: `build/COMPARE.md` § 5 difference 5: "A frame whose ruling changes more than 15 % of its picture is not declared this way: it is `structural`". A change of kind is a QUESTIONS entry.
- What I chose: under the owner's approval for this round's frame and assertion edits: a frame with an assertion file is `structural` when the build failed its picture test after the rulings (75 frames); a frame without one yet (judged in S3, S4, S7) is `structural` when it is a spread, Compare or tablet-flat frame or shows a chapter head (118 frames). Frames that still pass stay `pixel`. The phone's fold (rule 7.13) is declared once in `assertions/_accept.json` (two 16 px strips, 8.2 % of a phone frame), and every phone `pixel` frame with an assertion file gains a check that the reader marks the page's hand (`data-nr-leaf`). Box values in the assertion files follow the new geometry (the formulas in `measurements.md`; head parts as built); the book title's checks became count-0 checks (rule 5.3a).
- Why: COMPARE.md § 5 as written. Redrawing the 348 pictures from the reference pages would restore the pixel test and is the better long-term fix; it is a package job, not a build job. Accepted for now by the coordinator (9 Dec 2026, standing rule): the redrawing is part of the whole-project acceptance pass.
- Cost to change later: large (to redraw the frames)

## Q-OR1-07 — Book progress for the page stacks, and the phone page's hand
- Slice / frames: owner round 1 · every spread; every phone page
- What was unclear: the mock-up fixes progress at 4 % and draws a right-hand phone page only.
- What the package says: the round's README: "`--fb-p` wired to real book progress"; "the phone fold switching sides on left-hand pages".
- What I chose: progress is production's book page estimate (page n of N), or the state page's pinned book percentage, in 26 steps over a whole book (so the board changes size, and is painted again, at most 26 times in a book). A phone page is a right-hand page when it is the chapter's 1st, 3rd, 5th … page (spine on the left), otherwise a left-hand page (spine on the right).
- Why: README § 5 step 4.
- Cost to change later: small

## Q-OR1-08 — Nothing costly before the reader is ready
- Slice / frames: owner round 1 · TESTS.md V3, V4
- What was unclear: the realism look, drawn at once, held the first frame back (measured on one machine, 15 interleaved pairs: switch-on time 1.13–1.23 × switch-off against 1.02–1.09 × before the round). The cost was the SVG drawings (noise filters), the board's 0.5 px warp and weft, the two deep table shadows and the full-page fold gradients.
- What the package says: TESTS.md V3 (new ≤ old × 1.10); the owner round's brief: "the effects must not add work before ready".
- What I chose: the reader marks its root `data-nr-settled` in the first idle moment after it is first ready (at most 300 ms; set on the element, nothing renders again). The SVGs (leaf edges, tail, taper, weave), the warp and weft and the deep shadows wait for it; the deep shadows then fade in over 240 ms (none with reduced motion). Each fold gradient is sized to the strip it shades. After: switch-on ÷ switch-off 1.071 (before the round 1.094); CPU time to the ready mark, all renderer threads, median of 7: 1486 ms against 1444 ms before (+3 %, inside the run-to-run spread). The SVGs are separate files, never inlined (`vite.config.ts`).
- Why: README § 5; TESTS.md V3 budget.
- Cost to change later: small

## Q-OR1-09 — Which part of the book is its own compositing layer (readability first)
- Slice / frames: owner round 1 · page turn (M-06)
- What was unclear: the brief asks for the big shadows on their own layer so page turns do not paint them. A first build promoted the whole book (board, block, pages); Chrome's layer tree (CDP `LayerTree`, each layer's command log) showed the text then in a layer of its own with no opaque paper under it, where Chromium cannot draw subpixel (LCD) text. With nothing promoted, the text is already in a composited layer (the reader overlaps fixed parts of the page), but together with its paper.
- What the package says: nothing. The coordinator's ruling (9 Dec 2026): readability is the owner's first goal; the promoted layer holds only the book's background, the text stays unpromoted above it.
- What I chose: `will-change: transform` on the board (`.nr-book > .nr-cloth`, in Dark the shadow caster) and on the deep shadows (`.nr-book::after`) only; the paper, the fold and the text are not promoted. Checked on the built page, Light and Dark: the text's layer holds the text (806 runs) and its paper (2 paper fills), as with nothing promoted; `getComputedStyle` of the passage, the page wrap and the book: `will-change: auto`, `transform: none`. Raster time over three turns at 1440 × 900, quiet machine: Book 912 ms with no layer, 300 ms with the whole book, 321 ms with this; Dark 378, 310, 314 ms. Headless Chromium draws greyscale text even with `--enable-lcd-text`, so LCD itself could not be seen here; the layer tree is the proof.
- Why: the coordinator's ruling; measured.
- Cost to change later: small (two selectors in `app/src/lab/newReader/realism/styles.css`)

## Q-OR1-10 — The foot line's hover
- Slice / frames: owner round 1 · the spread's foot
- What was unclear: the dotted underline under "34% of chapter" on hover is to go; the foot is still a button.
- What the package says: rule 5.8 (a click switches chapter and book progress).
- What I chose: no underline; the pointer cursor and one step stronger grey on hover (`--nr-chrome` in place of `--nr-chrome-2`: lighter on the Book and Dark rooms, darker on Light and White, the same black in e-ink).
- Why: the round's instruction ("keep a quiet hover cue").
- Cost to change later: small

## Q-OR1-11 — Where the opening runs, and how the library hands it over
- Slice / frames: owner round 1, item 11 · F001–F004
- What was unclear: the build plan splits the motion between the library (the lift) and the reader (the swing) at a still frame, so that the library fades while the reader loads. A page that has navigated stops drawing, so the library cannot keep fading once the reader's page has come.
- What the package says: MOTION M-01, M-02 (as rewritten for the ruling); the build plan in the owner-round review folder item11-opening.
- What I chose: the reader's page draws the whole motion from its first frame (`newReader/opening/openingRun.ts`). The library navigates at the tap with a cross-document view transition: its picture stays on top as the transition's old image and fades into the reader's room over the ruling's 820 ms, under the book, which has a layer of its own. Where the browser has no cross-document view transition the library first dims to the room itself (240 ms, the cover kept on top) and the reader's first frame is that same picture. The library draws nothing else of the motion, so there is one geometry function (`openingScene.ts`), held to the reader's formulas by a unit test and to the reader's own pixels by `scripts/check-new-reader-opening.mjs`. The shelf's cover leaves the library's picture only when the reader moves it: with reduced motion, or a cover that settles, the picture keeps it (a cover motion that comes too late to start draws the cover still in its place and settles it away with the picture).
- Why: the ruling's timeline (room fade to 820 ms over a swing from 400 ms) needs the library's picture in the reader's page; README § 5 step 4, the closest pattern.
- Cost to change later: medium

## Q-OR1-12 — Prefetch on hover, not prerender
- Slice / frames: owner round 1, item 11
- What was unclear: the prototype's defaults prerender the reader on hover (Chrome, Edge) so that the swing starts on time.
- What the package says: the build plan allows "prerender or preload on hover".
- What I chose: prefetch only (the reader's page by speculation rules, and the title page's three files). A prerendered reader is a running reader: it would boot with whatever book was open last and could write a place or a preference for a book the reader never opened (AGENTS.md, position invariants). When the reader is not ready at 400 ms the closed book waits for it, as the plan says; after 1.5 s from the tap the book settles in (c).
- Why: the reading position comes first (DESIGN-RULES 18.1).
- Cost to change later: medium (prerender needs a reader that boots read-only until it is shown)

## Q-OR1-13 — The margin reader and Compare have no spread to land on
- Slice / frames: owner round 1, item 11 · F002
- What was unclear: on desktop the reader's default layout is the margin reader (production: two-page only when chosen, or on an iPad lying flat). The landing [title page | chapter 1] needs a left page.
- What the package says: rule 15.2 (as rewritten) and MOTION M-01 describe the spread; nothing for a layout with no left page.
- What I chose: in the margin reader and in Compare the first opening lands on the first spread of the title page and introduction (the title page on its left page, no cover), as before the ruling but without the cover, and the board swings onto it; chapter 1 follows by the page turn. In the two-page layout it lands on [title page | chapter 1].
- Why: README § 5 step 4 (the closest pattern: the front matter's own spread has the same geometry as the reader's). **Needs the owner's decision** if the margin reader should land differently.
- **Answered** (owner ruling 10 Dec 2026 on item 11: "No the margin reader should open the margin reader not the two page spread - and show it as two 'pages'", the two pages one under the other; 10 Dec 2026): the margin reader and Compare land in their own layout, with the bar, the title page's sheet over the next page's, scrolling; never a spread (DESIGN-RULES 15.2, MOTION M-02a). Compare has no sheet of its own, so its front matter stands on the margin reader's sheet geometry; chapter 1 then opens in Compare.
- Cost to change later: small

## Q-OR1-14 — The landing's title page leaves out the opening line
- Slice / frames: owner round 1, item 11 · F002
- What was unclear: rule 15.3 put the opening line (chapter 1's first words) on the title page; on the landing chapter 1's first words face it.
- What the package says: the approved prototype's title page has author, title, subtitle, pills and difficulty only.
- What I chose: the prototype's title page, centred on chapter 1's left page, plus the whole-book line and the quiet line where production shows them (N-50). The opening line stays on the phone's title page and on the front matter of the margin reader and Compare.
- Why: the owner approved the prototype "as prototyped".
- Cost to change later: small

## Q-OR1-15 — Own books and direct links
- Slice / frames: owner round 1, item 11
- What was unclear: the plan gives (c) to direct links and to own books without a cover, and the cover motion to own books with one.
- What the package says: DESIGN-RULES 15.1a (as rewritten).
- What I chose: a reader's own book never starts from the shelf's first opening (it opens from My shelf as a book being read, or from Add a book by a direct link), so it gets (c): the reader's first page fades in and rises 10 px when the reader opens at a book's start with no opening over it. The cover motion for an own book with a cover is not built.
- Why: production has no first opening of an own book from the shelf.
- Cost to change later: medium

## Q-OR1-16 — The hand-off check's measure
- Slice / frames: owner round 1, item 11
- What was unclear: the plan asks that the last frame of the motion and the first frame of the reader differ by "about zero".
- What I chose: `scripts/check-new-reader-opening.mjs` fails when more than 3 % of pixels differ at all (16 levels) or more than 0.3 % differ by more than 96 levels (something moved or is missing). The board's inside is the reader's own left half drawn in a 3D layer, where the browser antialiases glyph edges a little differently: measured on the built check, the spread differs in 0.3–0.6 % of pixels (the title's edges; at most 0.04 % over 96 levels) in light and dark; the phone is identical (0 %).
- Why: measured.
- Cost to change later: small

## Q-PH-1 — A late reader still gets the cover (rule 15.1a), pending the owner
- Slice / frames: owner feedback 10 Dec 2026 ("on phone I still dont see any animations"), M-01, M-02
- What was unclear: rule 15.1a settled every opening whose reader was not ready 1.5 s after the tap; on the owner's iPhone it was always later, so he never saw the cover.
- What I chose: the 1.5 s now only decides whether the cover motion starts. Once it has started it finishes: the closed book (on the phone the full-screen cover) waits for the reader and swings when it is ready, up to 4 s after the tap (`OPENING_LATE_MS`; proposed at 2.8 s, raised to 4 s on the lead's recommendation, 10 Dec 2026); later than that the book settles in (c). Also: the reader's head scripts and the 2× covers are now kept by the browser (they were revalidated on every load), and the library warms the opening script, so the tap no longer pays serial round trips before the first frame; and a phone window whose toolbar grew or shrank between the library and the reader no longer refuses the opening (the height may differ by up to 30 %).
- Why: the owner's words; measured on a throttled phone profile (PR notes).
- Cost to change later: small (one constant)



## Q-ACC-01 — The whole-project compare: pixel frames whose pictures the rulings changed
- Slice / frames: whole-project acceptance, item 2 · F039, F040, F041, F043, F045, F046, F050, F052, F053, F054, F101, F223, F226, F227, F234, F237, F244, F245, F247, F266, F302, F303; F233, F236
- What was unclear: these frames are `pixel` and their pictures predate the rulings of 9 and 10 Dec 2026 (the phone bar and page, the margin reader's wider text, the book margins, sentence case, the book made real). Updates 3, 5, 6 and 7 redrew such regions from the built reader; these were never redrawn. F054 is the one spread frame still `pixel` (every other spread frame became `structural` with #1006), and the rulings changed nearly all of its picture. F233 and F236 stopped in their fixture steps; their fixtures are corrected in `UPDATES.md` update 9 and they now fail on pixels only.
- What the package says: `build/COMPARE.md` § 5 (a ruling that changes more than 15% of a picture makes the frame `structural`; a change of kind is a question) and `UPDATES.md` update 3 (redraw only the ruling's regions).
- What I chose: checks corrected (update 8); pictures, kinds and the two fixtures left as they are. Redrawing the reading area of these frames from the built reader, or making F054 `structural`, was not allowed to this agent.
- Why: a redraw this large, or a change of kind, needs the owner's or the coordinator's go-ahead.
- Cost to change later: small (per frame: the region and a rerun)
- **Answered, 10 Dec 2026: owner approval** (Anders, relayed by the coordinator after side-by-side sheets): the 21 pictures replaced by today's build, F054 `structural`; F233 and F236 replaced under the same approval (`UPDATES.md` update 10).

