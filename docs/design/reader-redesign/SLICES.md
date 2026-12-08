# Slices — the order of work and what "done" means

What this file is: the eight slices the build is cut into, their order, and the acceptance test for each.
When to read it: before starting, and at the start and end of every slice.
The release loop for a slice is `build/RELEASE.md`.

## Ground rules

1. Work the slices in order, S0 to S7. Finish a slice before starting the next. A slice is finished when every acceptance item below holds, or when every item except item 7 holds and the slice is marked "ready, waiting for release" (`build/RELEASE.md` § 0; `build/RELEASE.md` § 10).
2. Every frame has two slice fields in `states/states.json`.
   - `slice` is the frame's home slice. In that slice you build everything of the frame that the slice covers.
   - `judged_in` is the first slice in which everything the frame shows exists. The frame must pass the compare script from that slice on. It is never earlier than `slice`.
   - For most frames the two are the same. Where they differ, the field `judged_in_why` says what the frame shows that a later slice builds. Example: F018 is a reading page of S1 that shows highlights (S3) and a saved AI card (S4). You build the page in S1 without them, add the highlights in S3 and the card in S4, and the frame is judged in S4.
   - A slice's acceptance counts the frames judged in it and the frames judged in every earlier slice. It never counts a frame judged in a later slice, so no slice waits for a later slice.
3. Everything ships to production behind the switch described in `build/FLAG.md`, switched **off**. With the switch off, a reader must see and experience exactly today's reader: same pixels, same behaviour, same stored data. You turn the switch on only by hand, on a device: the owner's devices, your own test browser, and the state page (`build/FLAG.md` § 4). You never turn it on by default and you never remove the old look. The owner does both, later.
4. A slice is built against the state page (`build/STATE-PAGE.md`): every frame is reachable there by its frame id.
5. The fixtures and the pictures are the test. You change the build to fit them. You never edit a frame, a reference page or `states/states.lock.json`. The only way to change a fixture is an entry in `states/fixture-changes.json` with the reason; the compare script prints every entry at the top of its report, and you list each one in `PROGRESS.md` → "For the owner".
6. You do not stop to ask design questions. `README.md` § 5 says what to do instead.

## The slices

What each slice builds:

| Slice | What it builds |
|---|---|
| **S0** | The switch; tokens wired in as CSS custom properties; fonts; the state page; the compare script running in CI and locally against the state page; the package checks in CI. No visible design yet. |
| **S1** | Two-page spread, margin reader, phone page, phone sideways; header in all states; the page turn; progress foot; full screen; chapter head and chapter end, with the account line for signed-out readers (`DESIGN-RULES.md` 8.3); a chapter still loading; themes; engraved initials; cloth colours; the default reading face and text sizes. |
| **S2** | Paper-strip panels with the curved joins between bar and panel (`DESIGN-RULES.md` 9.2b); contents (rows, ✓, Dark); notes & highlights tab; search; reading now; Aa (Appearance, Advanced, Font); t menu; Book settings; phone full-page contents, phone t menu, bottom-card sheets; empty lists. |
| **S3** | Selection bar; More list; highlighter with two strengths and colours; your notes; margin numbers; cards opening from numbers; dense and long notes; remove with undo; define; the share-as-image dialog. |
| **S4** | Explain, Evaluate, Counterpoint; ask in every layout; primer and summary cards; catch me up; chat in the t menu; Talk and all its states; dictation; AI settings; waiting, streaming, failures, offline; guest limit, allowance, top-ups. |
| **S5** | Cloth ribbon; loading and paused; word-by-word trail; speed tray; Audio settings; header stop; back to the voice; chapter-end rest and continuation; guest limits; narration errors; audio offline. |
| **S6** | Opening motion to the title page; merged title page and introduction; author block; the quiet offline line; returning straight to the place; "finding your place"; continue-from and back-to-reading lines; arriving by a shared link and the shared page; The End page. |
| **S7** | Tablet upright and flat, narrow window; the Bible (contents levels, search, text pages, translations); plays in Advanced; pages that fail; changing edition mid-book; Modern English being written; accessibility; Compare; free mode; uploaded PDFs including their quiz; long names, parts, verse, plays, letters. |

How many frames each slice builds and judges, and the frames the owner looks at. Each frame's entry in `states/STATES.md` names its `slice` and its `judged_in`.

<!-- slice-table:start -->
| Slice | Frames built in it | Frames judged in it | Built in it, judged later |
|---|---|---|---|
| S0 foundations | 0 | 0 | S0 builds the switch, the tokens and the state page; it has no frame |
| S1 core reading | 32 | 16 | S4: F018, F021, F022, F025–F031, F036, F316–F320 |
| S2 panels | 48 | 41 | S3: F137–F140; S4: F134–F136 |
| S3 selecting, highlights, notes, cards, share | 30 | 15 | S4: F063, F064, F067, F069, F070, F077–F083, F085–F087, F091–F093, F097 |
| S4 AI | 87 | 125 | none |
| S5 audio | 49 | 49 | none |
| S6 title page, opening, returning, continue-from, The End | 41 | 41 | none |
| S7 Bible, Compare, edition switch, free mode, PDFs, tablet, accessibility, edge cases | 64 | 64 | none |

| Slice | The 12 frames the owner looks at |
|---|---|
| S1 | F017, F019, F020, F023, F024, F058, F061, F321, F322, F347, F348, F349 |
| S2 | F111, F114, F128, F141, F144, F148, F151, F154, F158, F161, F165, F311 |
| S3 | F065, F066, F068, F071, F072, F073, F084, F099, F137, F138, F139, F140 |
| S4 | F018, F036, F069, F087, F097, F135, F180, F190, F201, F211, F261, F282 |
| S5 | F168, F213, F217, F221, F225, F229, F233, F237, F242, F247, F251, F265 |
| S6 | F002, F006, F009, F012, F016, F039, F042, F045, F049, F052, F098, F271 |
| S7 | F032, F117, F122, F126, F274, F291, F296, F300, F309, F325, F331, F341 |
<!-- slice-table:end -->

Each of the two count columns adds up to 351. `python3 -I docs/design/reader-redesign/build/check/make-states-md.py --slices` prints the two tables between the marker lines from `states/states.json`, and `check-refs.py` fails when they differ from what stands here. If the tables and `states/states.json` ever disagree about a frame, `states.json` wins.

Two commands select frames by slice (`build/COMPARE.md` § 2):

| Command | Selects | Use |
|---|---|---|
| `compare.cjs --slice Sn` | The frames whose `judged_in` is Sn | The acceptance run of slice n |
| `compare.cjs --home Sn` | The frames whose `slice` is Sn | Work in progress only. It proves nothing and is never an acceptance run |

## Acceptance — slice S0

S0 has no frames. It is done when all of these are true, and items 4, 6, 7 and 8 of the list for every slice hold.

1. The switch works as `build/FLAG.md` § 8 tests it, and the release gate in `verify-bundle.cjs` is in place.
2. The tokens of `tokens/tokens.css` are in the app's new-reader CSS with the same values (`build/TESTS.md` § 6, row S0).
3. Every one of the 351 fixtures validates (`build/check/validate-fixtures.mjs` prints `0 problems`) and passes the boot check: `compare.cjs --base http://127.0.0.1:3210/reader --boot` prints `boot: 0 of 342 fixture(s) failed the boot check` (`build/STATE-PAGE.md` § 8; the 9 manual frames are skipped and counted on the line before). The boot check opens every state and waits for its ready signal. It runs no steps and compares nothing, because the things the steps click are built in later slices. A fixture fails it on a state-page error, a blocked request or a page error. The page shows whatever the reader shows today for that book and place. No frame has to look right, and no frame has to pass the compare script.
4. The harness writes every canned file whose content the package gives: the `own/*.json` files (their content is in `canned_files` of `states/states.json`) and `audio/silence.wav` (`build/STATE-PAGE.md` § 2). Mark sets and text sets are already in `states/states.json`. Only the canned AI and chat answers, which you word from the frames, are not due in S0: each is due in the slice that first judges a frame using it.
5. The compare script runs locally and in CI against the state page and writes its report; the old-reader baseline of `build/COMPARE.md` § 8 is green; the three package checks of `README.md` § 9 run in CI.

## Acceptance — every slice S1 to S7

A slice is done when all of these are true. Record the evidence in `PROGRESS.md` (create it at the package root; one section per slice).

1. **Every frame judged in the slice passes, and every frame judged earlier still passes.** `build/compare/compare.cjs --slice Sn` passes every frame whose `judged_in` is Sn. The same command for each earlier slice (`--slice S1` up to the slice before this one) still passes every frame. What "passes" means depends on the frame's `compare` field in `states/states.json`:

   | `compare` | Passes when |
   |---|---|
   | `pixel` | The three picture measurements are within their thresholds (`build/COMPARE.md` § 4), every kind of declared difference is within its area cap (`build/COMPARE.md` § 5), **and** every assertion for the frame passes (element present, exact copy string, computed values equal to tokens) |
   | `structural` | Every assertion for the frame passes. The picture is shown in the report and is not judged |
   | `manual` | You compared it by eye and wrote one line in `PROGRESS.md` |

   A frame whose erratum changes more than 15% of its picture is `structural`, because the pixel test caps accepted regions at 15% of the frame. Their rows in `ERRATA.md` say so. An erratum therefore never asks for more change than the compare script allows. More frames are `structural` or `manual` for another reason; `build/COMPARE.md` § 5 lists every one with its reason. The `compare` field in `states/states.json` says which test every frame gets. Do not change a frame's `compare` field.
2. **You looked, and the owner can look.** For every frame judged in the slice you opened the compare report and viewed design and built side by side yourself. A passing score does not replace this. List in `PROGRESS.md` any frame where you accepted a visible difference, with the reason. Commit the contact sheet the run wrote (`build/compare/report/contact-sheet.jpg`) as `docs/design/reader-redesign/progress/contact-S<n>.jpg`. Twelve of the frames judged in each slice carry `owner_sample: true` in `states/states.json`. They come first and larger on the sheet, and they are the frames the owner will look at. `compare.cjs --slice Sn --sample` runs those twelve alone.
3. **Rules hold.** Every rule in `DESIGN-RULES.md`, `spec/INTERACTION.md` and `spec/MOTION.md` that touches the slice is implemented and has a test or a recorded manual check. Rules are numbered so you can tick them off.
4. **Switch off = unchanged.** With the switch off, the existing acceptance suites pass, and the compare run of the old reader shows no difference against the baseline (`build/COMPARE.md` § 8): 18 pictures of the old reader built from the commit the slice starts from, in a second working tree, served by the slice's own `serve.mjs --dist`. The baseline is taken twice. A state that differs between the two takes has something unfrozen in it (a clock, an animation): freeze it in the baseline fixture and take the baseline again, until two takes agree on all 18 states.
5. **The place is never lost.** The position tests named in `build/TESTS.md` § 3 pass, plus the new ones the slice adds (layout, theme, font, edition, panel and card changes at a known place return to the same paragraph).
6. **Suites green.** Everything `build/TESTS.md` lists as required is green.
7. **Released dark.** The slice is released per `build/RELEASE.md` with the switch off, the smoke test passes on production, and you exercised the slice on production with the switch on in your own test browser (desktop and phone viewport). When one of the four things `build/RELEASE.md` § 0 lists is missing, this item is replaced by: the slice is marked "ready, waiting for release" in `PROGRESS.md`, with the missing thing named.
8. **Questions logged.** Every decision you had to make yourself is in `QUESTIONS.md` with the choice you made.

## Acceptance — the whole project

You are done, and only then report to the owner, when:

1. All eight slices meet their acceptance.
2. A full compare run over all 351 frames passes; its `results.json` is committed and its HTML report attached, as `build/COMPARE.md` § 7 says.
3. The audit of every state in the Dark theme, at the largest text size and at the smallest text size finds nothing: `compare.cjs --audit-all` prints `audit: 0 problem(s) in 3 runs` (`build/COMPARE.md` § 9). A problem is an element with a test id that is clipped by its container or by the window, or two text boxes in the same container that intersect. A card or a panel lying over the page is not an overlap. `build/COMPARE.md` § 9 has the table that says exactly when each is counted; that table decides.
4. You have read one whole chapter of Moby-Dick and one Psalm on production with the switch on, in each of: margin reader, two-page spread, phone upright — using selection, a note, an explain, chat, audio, a layout change, a theme change and an edition change — and the place was never lost. On the spread the read-through includes two chapter ends: read on past one that stands on a left-hand page and see the next chapter open on the facing right-hand page; read on past one that stands on a right-hand page and see the next chapter open on the left-hand page of a new spread (rule 5.3). Real AI and real narration are approved for this read-through only, within the budget in `build/RELEASE.md` § 4 (at most 20 AI actions, 6 minutes of narration and one 2-minute Talk session in total; `OWNER-APPROVALS.md`, approval 2). Record what you did. When a production test account or the right to release is missing (`build/RELEASE.md` § 0), do the same read-through on the state page with canned answers and say so in "For the owner".
5. `PROGRESS.md` ends with a section "For the owner": how to turn the switch on (per device), the ten things most worth their eyes, every accepted difference, every entry of `states/fixture-changes.json`, any slice still "ready, waiting for release" with the missing thing, and the contents of `QUESTIONS.md` sorted by how much the owner is likely to care.

The owner's own test is then short: turn the switch on, read a chapter on phone and desktop, review your "For the owner" section. Build so that this finds nothing.
