# Slice S6 — questions (to be merged into `../QUESTIONS.md` at release)

Format as in `../QUESTIONS.md`. Numbered Q-S6-nn so they never collide with the other slices built side by side.

## Q-S6-01 — Owner ruling: bundled releases
- Slice / frames: S6 · release
- What was unclear: `build/RELEASE.md` § 3 releases one slice at a time.
- What the package says: `build/RELEASE.md` § 3.
- What I chose: **Owner ruling, 8 Dec 2026** (Anders, "ok lets go"): Bundle A = S1; Bundle B = S2, S3, S5, S6; Bundle C = S4, S7. S6 stops at the review gate and ships with bundle B. The `DECISIONS.md` row is added by the first bundle PR after S1, as the brief says.
- Why: an owner ruling outranks the package.
- Cost to change later: small

## Q-S6-02 — The title page's cover is production's cover, not the frames' painting
- Slice / frames: S6 · F002, F005, F006, F013, F014 (and F271)
- What was unclear: the frames draw a painting with no title band on the left page (`reference/assets/5fd2621625ff.jpg`, 520 × 780). `build/DATA.md` § 11 and `states/NEW-BEHAVIOUR.md` N-48 name production's cover, `coverArtSrc(bookId)` = `/covers/v2/moby-dick.webp`, which since the cover change of 1 Dec 2026 is a painting over a title band ("Moby Dick · Herman Melville"). The repository has no painting-only copy of it.
- What the package says: DATA.md § 11 (source of the left page art) against the frames' pictures.
- What I chose: production's cover, as DATA.md § 11 says, in the drawn 1 px paper frame (390 × 585, rings as measured). The five frames therefore fail the picture test on the cover's area only (15.6 % of the frame; every assertion of each frame passes, and the right-hand page matches to the pixel). No accepted region is declared: the cover is 17.6 % of the frame, above the 15 % cap, and no erratum names it.
- Why: README § 4 — DATA.md names the source; a picture is not a source of content.
- Cost to change later: small (one image path, if the owner wants a painting-only cover per book; that is content work)

## Q-S6-03 — Whole-book line: when it shows
- Slice / frames: S6 · F002, F013, F016
- What was unclear: F002 (a first visit) has no "⁂ the whole book · primer · summary", F013 (a later visit) has it; no rule says why. F016 (phone, offline) has none.
- What the package says: rule 8.2 (the line's words); N-50 (a); prep-S6.md question 9 proposed "only from contents".
- What I chose: the line shows when production knows the reader has used the selection actions (`selectionActions === 'used'`, the same state that ends the first-visit hints) and the device is online (its two links open AI cards, which need the network). F002 and F016 have none; F013 has it.
- Why: README § 5 step 4 — the closest pattern is the first-visit hint, which F002/F013 differ by.
- Cost to change later: small

## Q-S6-04 — "introduction" at 40 % ink offline
- Slice / frames: S6 · F016, F271
- What was unclear: STATES.md F271 change 3 dims "introduction" (40 % ink, not a link) while the offline line shows; STATES.md F016 change 1 shows the title page "from cached intro data", and F016's picture (the owner's sample, phone) draws the introduction in full ink with its text. Both are rank 4 (README § 4).
- What I chose (changed 9 Dec): on the spread, while the offline line shows, the introduction's head is at 40 % ink (F271); on the phone page it is in full ink with its text (F016). When the introduction's file is not on the device at all, its head stands alone at 40 % on both.
- Why: README § 4: the two rank-4 rows hold for their own layouts; neither picture outranks them.
- Cost to change later: small

## Q-S6-05 — F271's picture is the older title page
- Slice / frames: S6 · F271
- What was unclear: F271 draws the lit bar, "Title page" in the foot, a "⁂ introduction" stub and no author block, at the book's reading place (y 97). Its erratum removes the bar and the foot; the rest of the picture is the older design.
- What I chose: the offline title page as F016 and F002 build it (full screen, book at y 90, the offline line under the opening line). F271's assertions pass except the dimmed head (Q-S6-04); its picture test fails (19 %), as any build of the current design must. Compared by eye against F002's geometry.
- Why: rule 15.2 and ERRATA F271.
- Cost to change later: small

## Q-S6-06 — Title pages in the margin reader
- Slice / frames: S6 · no frame
- What was unclear: no frame draws the title page in the margin reader or sideways.
- What I chose: a window 900 px wide or more shows the desktop title spread (F002); a narrower one, the phone's one-page form (F004).
- Why: README § 5 step 4 — the closest drawn desktop form.
- Cost to change later: small

## Q-S6-07 — The quiet lines' words: statement and action rows
- Slice / frames: S6 · F014–F016, F042–F053, F271
- What was unclear: the package lists each quiet line as one string ("moved to your latest place · continue from chapter 1"); the action is a separate element and the place a value ("chapter 1", "Psalms 23").
- What I chose: one row for the statement and one for the action, stored in sentence case and drawn in lower case by CSS, the place's own words kept in their case (`NrCased`). `readerCopy.newReader.test.ts` now also reads the parts of a listed string between " · ", the frames' `content` lists, `build/DATA.md` and `DESIGN-RULES.md` as the package's wording, and takes `{place}`, `{title}`, `{date}` as the book's own words. **Test change, flagged in the PR**: it widens where the English may be found; every row must still be the package's wording.
- Why: TESTS.md § 5 (sentence case stored, CSS case); README § 5 step 4.
- Cost to change later: small

## Q-S6-08 — A late place: when an answer is "late"
- Slice / frames: S6 · F037–F043
- What was unclear: R-053 waits for the account's place "at most 3000 ms"; production's reader (`resolveBeforePaint: true`) waits without a limit and moves the page whenever the answer comes while the page is still resolving, so its "late" path (`shouldFollowLateCloudResume`) seldom runs.
- What I chose, with no change to position code: (a) while the account's place is awaited, the device's place is painted under the veil (opacity .32, blur .4 px) with "finding your place…"; after the first cloud wait with no answer the veiled page is the reader at rest. (b) The answer to the head script's request (`readerBootEntry.ts`, sent as the page arrives) counts as late when, at the moment it arrived, the reader had already stopped waiting and shown this device's place (its position no longer resolving), and it arrived after the reader opened; then the page moves as production moves it and "moved to your latest place · continue from chapter N" offers the painted place, in memory only. A move back to an earlier chapter is production's "further on this device" instead. Without the head script's request no late line is offered. (Changed 9 Dec: the first version compared the answer's time with 2.7 s, nine tenths of the wait; on a loaded machine an answer that came before the reader opened was measured late, and F038/F041 flipped. The rule now reads the reader's own state, not a clock.) (c) The state page holds a delayed answer (`cloudPlace.delay` > 0, F042, F043) until the reader has settled on its own place, then runs harness.js's delay (`harness.d/s6-opening.js`), so the frames are the same on any machine; the reader's own wait is unchanged.
- Why: R-150, N-52; README § 6 (no change to position code).
- Cost to change later: small

## Q-S6-09 — The state page: three harness add-ons (S6's own file)
- Slice / frames: S6 · F037–F047, F051–F053, F301–F303
- What was unclear: three things the harness wrote did not reach the reader as production's would.
- What I chose, in `harness.d/s6-opening.js`: (1) a fixture with an account place hands the book over with `resumeLatest`, as the library's Continue does, so the reader waits for the account; (2) a fixture with `lastReadAt` writes the device's reading memory in its stored form (a map by id with `v`), which the reader parses — `harness.js` wrote a list, read as no memory; (3) The End's fixtures get the Worker's two social marks (`tinct-social`, `tinct-friends`) so production's finished card is offered, and an empty leaderboard answer for the warm-up it then makes.
- Why: STATE-PAGE.md § 3 (the state is set from outside, as production would have it).
- Cost to change later: small

## Q-S6-10 — The End on a full last spread, and in the margin reader
- Slice / frames: S6 · F301, F302
- What was unclear: rule 15.10 / N-54 put The End on the right-hand page facing the last text page. When the last text page is itself a right-hand page, there is no facing page; and the margin reader's "own sheet" has no frame of its own content geometry.
- What I chose: on the spread The End stands on the empty right-hand page of the last spread (the chapter's own end line stands down beside it, as F301 draws); a full last spread has no End page (no blank page is added, rule 5.3). On the phone it is the page after the last. In the margin reader it is a sheet after the last chapter's sheet. F302's fixture scrolls to paragraph 2 without naming the chapter, so the state page lands in chapter 134 and the sheet is out of view: F302 fails; the sheet was checked by hand at the end of the book.
- Why: README § 5 step 4.
- Cost to change later: small

## Q-S6-11 — Frames judged in S6 that need parts other slices build
- Slice / frames: S6 · F047, F050, F054, F098, F101, F039, F045, F052
- What was unclear: with slices built side by side (Q-010), some frames judged in S6 show parts S2, S3, S4 or S7 build: F050 (notes & highlights tab, S2), F054 (the Explain card, S4), F098 and F101 (the shared passage's mark and margin numbers, S3), F047 (the Bible's edition name and Psalm titles, S7). F039, F045 and F052 (margin reader) are also held by the margin fixtures' scroll, which lands in another chapter or before the margin text is laid out.
- What I chose: S6 builds its own part of each (the line "back to reading", the hand-over taken by the reader, the Bible's "continue from Psalms 23" wording); these frames pass once the slices they need are in the same bundle. Listed as failing in `S6.md` with the reason.
- Why: README § 5; the owner's ruling on parallel slices.
- Cost to change later: small

## Q-S6-12 — The header play control's `data-state`
- Slice / frames: S6 · every S6 frame with the bar
- What was unclear: the S6 assertion files check `nr-header-play[data-state="play"]`, which S5 adds with its stop state.
- What I chose: one attribute in S1's header, `data-state` = the icon drawn (`play` | `pause`); S5's "stop" replaces it when bundled (a one-line merge).
- Cost to change later: small

## Q-S6-13 — The opening motion's hand-over to the reader
- Slice / frames: S6 · F001, F003 (manual)
- What was unclear: M-01/M-02 end on the title page, which is the reader's page, a full page load away from the library.
- What I chose: with the switch on, a cover in the library runs M-01 (spread) or M-02 (phone) in the library page — the closed book flies to the title page's right-hand page and its cover swings open onto the left, over the room fading in — and the reader then loads straight onto its title page at the same geometry. A book already begun opens straight at the place (15.7). Reduced motion and e-ink: a 200 ms fade. Any click, key or wheel finishes it. With the switch off the library's code path is unchanged (`openBook` branches on `newReaderOn()` first thing).
- Why: rule 1.2a, 15.1, 15.1a; N-49.
- Cost to change later: medium

## Q-S6-14 — Words without a package string
- Slice / frames: S6
- What I chose: the difficulty dots' accessible name is "Difficulty 2/5" (the row "Difficulty" and the figure) rather than a new sentence; the cover and the portrait are decorative (`alt=""`), the title and the author's name stand beside them.
- Why: README § 6 (no new wording beyond the package's).
- Cost to change later: small

## Q-S6-15 — F100, the shared passage's public page, is not restyled
- Slice / frames: S6 · F100 (manual)
- What was unclear: F100 restyles the `/q/{id}` page, which the Worker serves (`app/src/worker/routes/share.ts`) to anyone who opens a shared link, outside the reader and outside the new reader's per-device switch.
- What the package says: STATES.md F100 "Change" 1 and 2; FLAG.md: nothing changes with the switch off.
- What I chose: not built in S6. A visitor's browser has no switch, so any change to that page is a change for every visitor on release, which the switch rule forbids before the new reader is on by default. The arrival from that page into the reader at the passage (F101) is built.
- Why: FLAG.md (switch off = unchanged) outranks a frame.
- Cost to change later: small (one Worker template, restyled when the new reader becomes the default)

## Q-S6-16 — Which library openings count as a first opening
- Slice / frames: S6 · F001–F006 · N-49
- What was unclear: N-49 opens the title page when a book has no place on this device. The library's hand-off (`readerDestination`) always names a place: for a book with none, chapter 1's first word.
- What the package says: N-49, rule 15.1.
- What I chose: the library marks the hand-off as a first opening when its place is the first chapter's first word (paragraph 0, word 0, page 0), and the reader opens the title page for that hand-off only. A reader whose account then answers with a place further on has the title page closed and goes there (the late-place line follows its own rule, Q-S6-08). A device that had opened the book and never left its first word sees the title page again, which is where that reader is anyway.
- Why: without it the title page never showed from the library (found in the end-to-end check from the library, 9 Dec).
- Cost to change later: small

## Q-S6-17 — compare.cjs: `state.scroll` without a chapter scrolled to the wrong chapter
- Slice / frames: S6 · F039, F052, F302 (margin reader)
- What was unclear: STATE-PAGE.md § 3 gives `scroll` an optional `chapter` "when the paragraph is not in the fixture's chapter", so without it the paragraph is the fixture's chapter's. `compare.cjs` looked for the first `[data-testid="nr-paragraph"][data-paragraph="n"]` in the document. The margin reader lays out the chapters before the reader's (S1's BookScrollReader), so paragraph n of an earlier chapter came first: F052 scrolled to chapter 2, F302 to chapter 134.
- What I chose: `compare.cjs` (`scrollTo`, and the `scroll` step) adds the fixture's chapter to the selector when `scroll.chapter` is absent and that chapter has the paragraph; otherwise it behaves as before. No frame, fixture or threshold changed. Flagged in the pull request as a change to the package's tool.
- Why: STATE-PAGE.md § 3 (ranked spec of the tool) over the tool's code.
- Cost to change later: small

## Q-S6-18 — The margin reader while the place is found, and its quiet line
- Slice / frames: S6 · F039, F045
- What was unclear: production mounts no margin reader while the place resolves (`initialResolving`), so F039's veiled page (N-51) had nothing to veil; and production's `onUserBrowse` clears "Continue from chapter N" on any scroll, where MOTION M-26 and rule 15.8 withdraw a line on scrolling on, and F045 shows the line after the fixture's scroll.
- What I chose: with the switch on, the margin reader is mounted while the place resolves (its place reports are refused until the place is known, `continuousReady`, unchanged), so the device's place is painted under the veil; the quiet line stays at the foot of the margin reader until it is used or the chapter is left. The line stands on the room's band (reference `.mql8`: 54 px, the room's colour from 40 %), 16 px. Switch off: unchanged.
- Why: N-51, M-26, rule 15.8 and the frames F039, F045 over production's behaviour, which the design changes here.
- Cost to change later: small

## Q-S6-19 — F301: the two differences left after the build, both outside S6's reach
- Slice / frames: S6 · F301 (spread, The End), blocks 0.52 % against 0.5 %, text region 1 mean colour 8.68 against 6
- The differing pixels, found: (1) the bar's chapter. ERRATA.md row "F301, F302" makes it "Epilogue — The Drama’s Done" where the picture keeps "Epilogue"; the 16-block patch is that text, and F301's assertion file declares no accepted region for it. (2) The left page. The frame draws the epilogue's last paragraph ("It so chanced… another orphan.") whole, 20 lines from its first word. Production's paginator (S1, unchanged) starts that paragraph on the epilogue's opening page and ends it on the last page with 10 lines, so the left page holds half the ink; the text region (a flow region) is judged by mean colour.
- What I chose: nothing faked. The header follows the erratum; the page is the paginator's.
- For the owner: either an accepted region for the bar's chapter and a flow allowance for the last page in F301's assertion file (package change), or F301 is judged by eye. The End itself (the right page) matches.
- Cost to change later: small
