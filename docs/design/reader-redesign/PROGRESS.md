# Progress — the evidence for each slice

What this file is: the record of what each slice of the reader redesign built and how it was proved, written as the slice is done. Failures and skips are written down, not left out.
When to read it: before starting a slice (what the earlier ones left), and at the end of the project (the section "For the owner").

## Package updates taken

| Update | Taken | Commit | Checks after |
|---|---|---|---|
| 1 — the curved join between the top bar and every desktop panel (8 Dec 2026) | During S1, on `reader-redesign/s1-core-reading`, with the exact paths and command of `UPDATES.md` update 1 | `0918cb3591` | `check-refs.py` 0 problems; `validate-fixtures.mjs` 0 problems; `make-states-md.py --check` status 0; `make-skeletons.cjs --check` 351 checked, 0 differ, 0 spaced differently |
| 2 — the bar and its panel are exactly the same colour (8 Dec 2026) | During S1, after update 1, with the exact paths and command of `UPDATES.md` update 2 | `926934fc7b` | the same four checks: 0 problems, 0 problems, status 0, 351 checked / 0 differ / 0 spaced differently |

What update 2 changed in the build: the shell's shadow is cut at the bar's bottom edge (`clip-path: inset(0 -140px -140px -140px)`), and while a desktop panel is in the shell the whole bar is `--nr-panel`, with no shadow, opacity, filter or blend of its own (rules 9.2a, 9.2c). `app/scripts/check-new-reader-panel-shell.mjs` lays the shell into the reader (switch on, built `dist`) in the Book and the Dark theme at the three places the package measures (contents F112, the edition panel F295, the t menu F155) and reads the screen: the pixels 2px above and 2px below the panel's top edge are identical (Book 243,239,230 both; Dark 38,40,43 both), the joins are 16 × 16 at y 56 with the panel's colour 4px out and the page 14px out, and the t menu has the left join only: 24 of 24 checks pass. Phone panels do not use this shell (bottom sheets and the t menu are S2's, rules 7.5, 7.6), so the phone half of the TESTS.md S2 check runs with S2's panels. None of the 79 frames of update 2 is judged in S1 and S1 has no assertion file for one of them.

What update 1 changed in the build: S1 builds no panel body, so no desktop panel had been built with square corners. S1 now builds the one desktop panel shell (`app/src/lab/newReader/core/NrPanelShell.tsx`), which draws the joins of rule 9.2b itself (`nr-panel-join`, 16 × 16, left first; a panel flush with the window's right edge has the left join only and a square foot corner there), so the panels of S2, S5 and S7 cannot be mounted without them. `NrPanelShell.test.tsx` holds the package's three checks at 1440 wide (F112, F295 both sides; F155 left only). None of the 78 frames of update 1 is judged in S1, and no S1 assertion file is for one of them; the `nr-panel-join` checks in their skeletons and the pixel test of `build/TESTS.md` (S2 panel check) are kept for S2.

## S0 — foundations

Branch `reader-redesign/s0-foundations`, cut from `origin/main` at `b351fa5` (main had moved past `19b8f1e`; code was found by name). The package folder was brought across alone, and the three package checks printed `0 problems`, `0 problems` and exit status 0 on the fresh checkout.

### What S0 built

| Part | Where |
|---|---|
| The switch | `app/src/lab/newReader/newReaderFlag.ts` (the one decision), `app/src/newReaderActivation.ts`, `app/scripts/build-new-reader-activation.mjs` (emits `dist/lab/new-reader-activation.js`), `app/release/new-reader-rollout.json` (`{ "phase": "dark" }`), `tinct:new-reader` in `PRESERVED_KEYS`, the head script (`readerBootEntry.ts`) marking `<html>` before the first paint, `main.tsx` passing `newReader` to the three shared-reader mounts (the free-mode mount through its own `FREE_MODE && newReader ?` branch, so the old mount line is byte for byte as before), `LabApp` and `UserBookReader` props, `data-new-reader="1"` and `data-build` on the reader root with the switch on |
| The release gate | `app/scripts/verify-bundle.cjs`: the emitted switch's default must match the rollout phase (proved to refuse a default-on build: "NEW READER GATE: phase "dark" needs NEW_READER_DEFAULT === false"), and no `__tinctFixture` in any dist page, script or stylesheet |
| Tokens | `app/src/lab/newReader/tokens.css`, the package's `tokens.css` with the same values, loaded only with the new reader's lazy chunk (`newReaderStyles.ts`, requested by `LabApp` only when the switch is on) |
| Fonts | The tokens name EB Garamond (already self-hosted in `public/fonts/tinct-fonts.css`, linked from the reader page) and the system UI face; no new font file. The token test asserts both |
| The state page | `app/scripts/reader-states/`: `serve.mjs`, `fixtures.mjs`, `harness.js` (storage, router, sockets, media, clock, device APIs, ready signal), `canned/own/*.json` and `canned/audio/silence.wav` as the package gives them, `fixtures.test.mjs`, `debug-state.mjs` (a hand tool), and the dev-server insertion in `vite.config.ts` |
| Production checks | `app/scripts/check-new-reader-production.mjs` (RELEASE.md § 4 R5, R7–R9 with a test account) |
| CI | Job `new-reader` in `.github/workflows/verify.yml` (package checks, fixtures test, switch check, place check P13, compare self-test, boot check, old reader unchanged on `reader-redesign/` pull requests), the `newreader` suite in `scripts/ci-suites.mjs`, `ci-summary` judging it; the Android review build gets `VITE_NEW_READER_DEFAULT` and `VITE_SHARED_READER_DEFAULT` |

### S0 acceptance

| # | Item | Evidence |
|---|---|---|
| 1 | The switch works as `build/FLAG.md` § 8 tests it; the release gate is in place | `newReaderFlag.test.ts` (8 cases), `newReaderBoot.test.ts` (the shipped head script, 6 cases), `storage.newReader.test.ts`, `readerInitialGraph.test.ts` extended: pass. `node scripts/check-new-reader-off.mjs`: `20 of 20 checks passed` (desktop and phone: off by default with no attribute and no request for the new chunk; `newReader=1` marks `<html>` and the root, leaves the address, survives a reload; `newReader=0` turns it off). Gate: see above |
| 2 | The tokens are in the app's new-reader CSS with the same values | `tokens.newReader.test.ts`: every custom property of all five blocks (Book, Light, White, Dark, e-ink) equal |
| 3 | Every fixture validates and boots | `validate-fixtures.mjs`: `351 frame fixtures and 18 old-reader fixtures checked; … 0 problems`. `fixtures.test.mjs`: 6 of 6. Boot check on the final build: `boot: skipped 9 manual frame(s), which are not app screens: F001, F003, F074, F075, F076, F100, F346, F350, F351` / `boot: 0 of 342 fixture(s) failed the boot check` |
| 4 | The harness writes every canned file the package gives | `canned/own/field-notes-2026.json`, `field-notes.json`, `survey-1911.json`, `symposium.json` (equal to `canned_files`, asserted by `fixtures.test.mjs`), `canned/audio/silence.wav` (1 s of silence, asserted). Canned AI and chat answers are due in the slices that judge them |
| 5 | Compare runs locally and in CI; old-reader baseline green; package checks in CI | `compare.cjs --self-test`: `self-test passed`. Old-reader baseline (`build/COMPARE.md` § 8), base `b351fa5e3f8f94aae4f332c1af91dcaf0dfda0eb`: `saved 18 screenshot(s)`, then `18 pass, 0 fail, 0 manual` for the second take and `18 pass, 0 fail, 0 manual` for this build against the baseline. The three package checks are the first steps of job `new-reader` |
| — | Every slice: switch off = unchanged | Baseline above; `npm test` 808 of 809 files green before the one fix below, then the affected groups re-run green (see "Suites"); V1: switch off, gzip JavaScript and CSS before ready, base 777,935 B, this build 778,334 B: **+399 B** (budget 15 KB), the new chunk not requested |
| — | Every slice: the place is never lost | Position unit group unedited and green within `npm test`. `node scripts/check-new-reader-place.mjs` (P13): `24 of 24 checks passed` (desktop and phone, switch on → off and off → on: both open at paragraph 12, the stored place keeps its shape). P14: `storage.newReader.test.ts`, and R8 on production (QUESTIONS Q-009) |
| — | Every slice: questions logged | `QUESTIONS.md` Q-001 to Q-009 |

### Suites

- `npm test` (Vitest, 810 files): first full run 1 failure, `src/lab/freeMode/freeMode.test.ts` "is served first in the reader bundle, as a guest", which asserts the free-mode mount line of `main.tsx` word for word. The test was not touched: the mount line is back byte for byte and the switched-on free mode has its own branch before it. The affected groups (`src/lab/freeMode`, `src/lab/marginPreview`, the `main.tsx` source tests, `readerInitialGraph`) then 28 of 28 files green. The full suite runs again in CI on the pull request.
- `npm run build` and `npm run verify-bundle`: pass (`✓ state page: no __tinctFixture in dist`, `✓ new reader switch: phase "dark", build default off`).

### Old-reader fixtures changed for the baseline (`build/COMPARE.md` § 8)

The t mark spins once 400 ms after the first page lays out, and opening the t menu morphs it by script; two takes of the same build differed there in a few pixels on random states. Every fixture O01–O18 now starts with `{ "do": "wait", "ms": 3000 }`; O07 and O15 (t menu open) and O09 (narration starting) also end with it. After that two takes agree on 18 of 18 (QUESTIONS Q-007). The first CI run of the pull request (run 48017249822) still caught the spin on O12, the Bible, after a 1.5 s wait on the slower runner (`17 pass, 1 fail`, 0.01% of pixels, all on the t mark); the wait is now 3 s.

### Release (`build/RELEASE.md` § 3 and `build/RELEASE.md` § 4)

| Step | Record |
|---|---|
| Pull request | #978, `Reader redesign S0: foundations (switch off)`; CI on its last commit `24bfbd4`: `verify` success (every job, `new-reader` included: package checks, fixtures, switch, P13, self-test, `boot: 0 of 342`, old reader 18 of 18 in CI). The first CI run (`47ad354`) failed only "Old reader unchanged" on O12 (the t mark's spin, see above); fixed before merge. Path workflows: Shakespeare, Chapter Preview, Direct reader audio cache: success. Reader spread flow: the Ubuntu job success, the macOS job cancelled at start, as on every `main` run of that workflow since at least 3 Dec 2026 (pre-existing). Android APK acceptance on the pull request: builds, e-ink check and APK compile passed with both switches on; the emulator stage is the known stall (`nativeFailureState unavailable`), the run was cancelled |
| Merge | Squash merge `8b8814c13ad82142071aeb022fd64159dc53fcbd` on 8 Dec 2026, base `b351fa5` (no deploy was running; branch up to date) |
| Deploy | Run 48022582005 (https://github.com/anderskhv/tinct/actions/runs/48022582005): **success**. Every `checks` group green (library, publication, page-layout, layout-and-source, audio-smoke, reader-panels, production); `rollback` skipped |
| R1, R2 | The deploy's own acceptance and smoke test: green inside the run |
| R3 | `https://tinct.app/reader` serves `assets/index-QVLYKSpL.js`, the bundle the deploy built; `https://tinct.app/lab/new-reader-activation.js` is served |
| R4 | `TINCT_ORIGIN=https://tinct.app node scripts/check-new-reader-off.mjs`: `20 of 20 checks passed against https://tinct.app` (no attribute and no new chunk with the switch off, desktop and phone; on and off as expected) |
| R5, R7–R9 | `TINCT_ORIGIN=https://tinct.app node scripts/check-new-reader-production.mjs --shots …/progress/s0`: `22 of 22 production checks passed`. R5: ready with the switch on, parameter gone, no page error, desktop and phone (`data-build` `mxegi4ub`). R7: test account `qa-new-reader-s0-…@test.tinct.app`, Moby-Dick chapter 1 paragraph 9 on, after a reload, and with the switch off: paragraph 9 each time, desktop and phone. R8: signed out through t › Profile › Settings › Sign out: `tinct:new-reader` still `'1'`, session, highlights and chat gone. R9: the test account deleted (HTTP 200) |
| R6 | S0 builds no reader feature. Screenshots of the switched-on (today's) reader and of the place kept with the switch off: `progress/s0/r5-desktop-switch-on.png`, `r5-phone-switch-on.png`, `r7-desktop-switch-off.png`, `r7-phone-switch-off.png` |
| Android | `android-apk.yml` dispatched on `main` at `8b8814c` (run 48025245997, https://github.com/anderskhv/tinct/actions/runs/48025245997); the artifact `tinct-android-review` is uploaded by that run whatever the emulator stage does |

Found on production, outside this project (same with the switch off): after a sign-out from inside the reader, the device's `tinct-lab-position` record still holds the signed-out reader's Moby-Dick place (highlights, chat and the session are gone). The production check prints it as a note. Not changed here (S0 must not change the old reader); reported for a separate fix.

### Not done in S0, and where it is done

- A reader's own PDFs on the state page: the fixtures boot, but the Add-a-book stores are filled in S7 (Q-006).
- Routes that fail one chapter file: chapters ship in packs; S7 (Q-005).
- The new theme's first-paint colour in the head script: S1 (Q-008).
- `SESSION.md` got a short reader-redesign note in #978; it is not overwritten (other work is recorded there).

## S1 — core reading

Branch `reader-redesign/s1-core-reading`, started from `6dc1598` (the S0 release record on top of `origin/main` `8b8814c`, which was still the newest main). Built in `app/src/lab/newReader/core/`, with S1's words in `app/src/i18n/newReaderCopy/s1.ts`, S1's state-page add-on in `app/scripts/reader-states/harness.d/s1-core.js`, and the branch points listed in Q-S1-01. Package updates 1 and 2 were taken during the slice (table above).

### What S1 built

- **The seam** (`app/src/lab/newReaderSeam.ts`, `core/seam.ts`): the switched-on reader loads the core before its first render; `LabChapterHeading` and `LabChapterEnd` hand over to the new head and end; `LabPassage` names the book text (`nr-text`, `nr-paragraph`). Extension points for S2–S7: `NrSeam` entries, `NrHeader` `extra`, `NrFoot` `extra`, the seam's `headExtra`, `NrPanelShell`.
- **The bar** (`NrHeader`): desktop "← · Moby-Dick · Chapter 1 — Loomings · original · 1851 ∨ · ▶ · Aa · t", phone "Moby-Dick · [1 · Loomings ∨] · ▶ · t"; the quiet state of M-09 (a page turn, 3 s of rest, a downward scroll in the margin reader; back on the top 56 px, focus, a press, an upward scroll, an open panel), centred on "Book · Chapter" when quiet; no bar while reading on a phone held sideways or in full screen; `aria-expanded` on its panel controls.
- **The spread** (`NrSpreadBook`): cloth board, block, two leaves with running heads and folios, chapter 1 on the right-hand page with a blank left page (rule 5.3), production's page buttons restyled (rule 5.8).
- **The page turn** (`NrLeafTurn`, M-06): 600 ms, leaf A folds, leaf B unfolds, the old left page held; backward mirrored; reduced motion a 200 ms cross-fade; e-ink none. Every source (keys, click, swipe, narration) goes through production's `goToPage`.
- **The margin reader**: one sheet per chapter with its cloth along the spine and top, 28 px of room between sheets, the text column at 620 px, fades top and bottom, no minimap; phone held sideways reads it (Q-S1-08).
- **The phone page**: 22 lines of 28.5 px from y `T + 62`, the head inside the page's column, production's native paginator.
- **The foot** (`NrFoot`): "14% of chapter" under the book, "page 1 of 20 · 0% of chapter" on the phone, production's toggle to book progress.
- **The chapter head and end** (`NrChapterHead`, `NrChapterEnd`): book title and rule, "CHAPTER 1.", "Loomings.", "⁂ primer · summary", the first-visit hint (spread under the primer line, phone, sheet), the engraved initial (three lines deep, first letter drawn by it; no initial for a play or a set-apart first line, DATA.md § 1); "⁂ / summary · next chapter →" ("next chapter →" left out when the next chapter faces it), and for a signed-out reader the quiet line "keep your place on every device · create a free account".
- **A chapter on its way** (`NrLoadingLeaf`, N-11): after 400 ms the head from the contents list, a square for the initial and bars; the text replaces them with no motion.
- **Full screen** (F036): no bar, no foot, the key hint "j · k turn the page · f leaves full screen · ? all keys" once for 4 s; production's exit hotspot kept.
- **Themes**: Book, Light, White, Dark, e-ink on every S1 surface (the root names e-ink too, so the e-ink token block wins over the theme block).
- **Initials and cloth**: the package's `initials.json` (one request, 14 KB gzip) and `cloth.json` (in the chunk), byte for byte (`core.newReader.test.ts`); the generator's check runs in CI.
- **The desktop panel shell** (`NrPanelShell`, updates 1 and 2): joins and one colour; mounted by S2 onward.

### S1 acceptance

| # | Item | Evidence |
|---|---|---|
| 1 | Every frame judged in S1 passes | `compare.cjs --base http://127.0.0.1:3210/reader --slice S1` on the production build served by `serve.mjs`, judged by Playwright 1.58.2's full Chromium with the frames' fonts (Inter, unhinted; as CI now does, Q-S1-12; F023's turn held for its still, Q-S1-14), three runs in a row: **13 pass, 0 fail, 3 manual** (16 frames; `report/results.json` totals `{"frames":16,"pass":13,"fail":0,"manual":3}`). Pixel frames, picture difference (strict %): F017 0.010, F019 0.011, F020 0.000, F024 0.001, F061 0.001, F321 0.000, F322 0.001, F347 0.000. Structural frames (every assertion passes): F023, F058, F272, F348, F349. Manual: three lines below. No earlier slice judges frames. |
| 2 | I looked; the owner can look | Every S1 frame opened side by side in the report and on the contact sheet, committed as `progress/contact-S1.jpg`. Visible differences accepted: listed under "For the owner" |
| 3 | Rules hold | The rules of `DESIGN-RULES.md` on initials, cloth and text sizes (2.x), the spread (5.x), the margin reader (6.x), the phone (7.x) and the chapter end (8.x), 9.1, 9.2b, 9.2c, 16.3 (in part, Q-S1-10), 17.1–17.3 and MOTION M-06, M-09, M-07's replacement by production on the phone, are covered by the assertion files of the 13 judged frames, `core.newReader.test.ts` (21), `NrPanelShell.test.tsx` (3), `check-new-reader-typeset.mjs` (20 of 20), `check-new-reader-s1.mjs` (29 of 29), `check-new-reader-panel-shell.mjs` (24 of 24) |
| 4 | Switch off = unchanged | Old-reader baseline (COMPARE § 8), base `6dc1598` built in a second tree (its missing `newReader/audio/styles.css`, which this slice adds, copied in so it builds): `saved 18 screenshot(s)`; second take `18 pass, 0 fail, 0 manual`; this build against it `18 pass, 0 fail, 0 manual`. `check-new-reader-off.mjs`: 20 of 20. V1: switch off, gzip JS and CSS before ready, base 780,748 B, this build 783,293 B: **+2,545 B** (budget 15 KB), the new chunk not requested |
| 5 | The place is never lost | Position unit group unedited, green in `npm test`. `check-new-reader-place.mjs`: P13 (S0, desktop and phone) and S1's P1, P2, P3, P9, P11, P12 in the spread, the margin reader and the phone page: see "Suites" for the count |
| 6 | Suites green | See "Suites" |
| 7 | Released dark | Released 8 Dec 2026 after the independent review ("ready after fixes"; every fix in "Fixed after review" below): merge `df05a4f`, deploy run 48177995027 green, rollback skipped; production checks below |
| 8 | Questions logged | `QUESTIONS.md` Q-S1-01 to Q-S1-16 |

### Manual frames (compared by eye)

- **F346** (six initials): the built openings of chapters 1, 2, 3, 4, 9 and 12 draw C waves, I rope, E crossed harpoons, U patchwork, F rigging and Q shells, as the specimen sheet; three lines deep, the first letter removed from the word ("C" + "all me Ishmael", "Q" + "ueequeg was a native"); where the first word is the letter alone, the word and its space go ("I" + "stuffed a shirt", chapter 2), on its own page and where chapter 2 opens on the facing page of chapter 1's last spread (F058). Corrected after review: on the facing page the letter was drawn twice and the line indented, and "stuffed" stood a space to the right; both are asserted now (F019, F058, F348). Same drawings as the sheet.
- **F350** (six cloths): the cloth table gives Moby-Dick #2b392a → #212c21, Frankenstein #39534f, Pride and Prejudice #5e592f, The Odyssey #493c36, Crime and Punishment #413823, The Bible #541c1c, as the sheet (asserted in `core.newReader.test.ts`); the spreads of Moby-Dick, Pride and Prejudice, The Odyssey and The Bible looked at in Two-page show their cloth on the board edges. The Bible's edition part reads "berean" where the erratum of F350/F351 asks "Berean Standard": left to S7 (editions), which judges the Bible frames.
- **F351** (how the cloth is taken): the table is the package's `cloth.json` byte for byte; The Bible's edge colour #471718 gives cloth #541c1c, Moby-Dick's dominant dark tone #1d201d gives #2b392a, as the sheet shows.

### Built in S1, judged later (looked at, not judged)

F018, F021, F022, F025, F028–F031, F316–F319: the page, bar, foot and themes are S1's and match; the remaining differences are S3's marks and margin numbers and S4's cards. F026, F027 (phone sideways): the margin reader at the sideways geometry; the notes column and margin numbers are S3's. F036 (full screen): picture difference 0.14 %, the one patch is production's exit hotspot, to be declared when F036 is judged (S4). F320 (e-ink spread): S3's marks. For S4, from the review: on F026 (phone sideways) the sheet's cloth edge stands at x ≈ 24 where the picture has it at about 30.

### Suites

| Suite | Result |
|---|---|
| `npm test` (vitest, whole app) | 811 files passed, 1 skipped; 10,247 tests passed, 6 skipped |
| `npm run build` (`CI=true`), `npm run verify-bundle` | green; "new reader switch: phase \"dark\", build default off" |
| `check-new-reader-off.mjs` | 20 of 20 |
| `check-new-reader-place.mjs` | 66 of 66 (P13 desktop and phone both ways; P1, P2, P3, P9, P11, P12 in the spread, the margin reader and the phone page; P9 in the two paged layouts). P3 changes the stored preferences and reloads. P11: the stored record beyond the chapter is kept until the next write exactly as the old reader keeps it (position code unchanged), and the reader opens at a valid place |
| `check-new-reader-s1.mjs` | 29 of 29: A1, A2, A4, A9, A10 in three layouts; A6; V4 first frame 36 ms, no long task (a turn copies only the turning page's column); V2 +34.1 KB gzip; V3 on 885 ms vs off 857 ms (×1.03, median of nine interleaved; the initials table is fetched beside the core chunk); V9 initials one request of 14,165 B gzip, the cloth no request, the initial's square reserved at 71 px |
| `check-new-reader-typeset.mjs` | 20 of 20 (a play has no initial and keeps its speakers and verse lines; prose pages end on a filled line; no word outside its column; spread and phone; the opening pages of chapters 1–3 on the spread hold no line below their column, with hyphenation and without, Q-S1-15) |
| `check-new-reader-panel-shell.mjs` | 24 of 24 (joins and one colour, Book and Dark, F112, F295, F155 positions) |
| Package checks | `check-refs.py` 0 problems; `validate-fixtures.mjs` 0 problems; `make-states-md.py --check` status 0; `make-skeletons.cjs --check` 351 checked, 0 differ |
| Every fixture boots (`compare.cjs --boot`) | `boot: 0 of 342 fixture(s) failed`. CI's first run found two phone fixtures (F046, F246) that never got ready: a chapter whose first word is one letter ("I stuffed…") had that word hidden by the initial's `::first-letter` in the phone paginator's column-flow preflight, which places every word by its box, so the page map was never published. The preflight keeps the letter now (styles.css) |
| `scripts/initials/make.py --check` | runs in CI (Python 3.12; the sandbox's Python is older); the app's copy equals the package's file byte for byte (`core.newReader.test.ts`) |

### Fixed after review

The independent review of PR #980 asked for nine changes; all are in the merged pull request.

1. F058: chapter 2's opening on the facing page drew its first letter twice and indented its first line (the selectors missed `.lab-next-chapter-opening`). Fixed and asserted (no indent; "stuffed" first).
2. F020, F347, F349: the chapter-opening page got a 14th line below its column. Cause: the state page turned hyphenation off on the painted text only, so pages were measured hyphenated (Q-S1-15). The S1 harness add-on turns it off in the measuring copies too; `check-new-reader-typeset.mjs` asserts chapters 1–3's opening pages on the spread, with and without hyphenation.
3. F023: the still stands at 0.66 of M-06, where leaf B is a fifth open as the picture draws it (fixture change, Q-S1-05); leaf B's box is asserted again; picture difference 0.05 %. The held page keeps the pinned folio 4 (the display pin holds one number per frame).
4. Q-S1-10: a long argument is a chapter name over 64 characters, production's `is-long-title` threshold.
5. A first word that is the initial's letter alone ("I stuffed…") goes with its space; "stuffed" is asserted at the line's start in F019, F058, F348.
6. F272: the bars beside the initial stop at 62 % of the measure; the square is a shade darker than the bars (Q-S1-16).
7. The build's sitemap by-products are reverted.
8. STATES.md's stale F272 prose is left (a package file) and recorded in Q-S1-16.
9. For S4: F026's sheet cloth edge at x ≈ 24, the picture's about 30 (under "Built in S1, judged later").

After the fixes, locally and in CI (run on `8af48fe`): compare S1 **13 pass, 0 fail, 3 manual**; boot 342 of 342; old-reader baseline 18 of 18 both takes; `check-new-reader-off.mjs` 20 of 20; place 66 of 66; typeset 20 of 20; s1 29 of 29 (V4 first frame 30.5 ms, no long task; V2 +34.3 KB; V3 727 ms on against 676 ms off); panel shell 24 of 24. Contact sheet `progress/contact-S1.jpg` redrawn.

### Release of S1 (`build/RELEASE.md` § 3 and `build/RELEASE.md` § 4)

| Step | Result |
|---|---|
| Pull request | #980, `reader-redesign/s1-core-reading`, CI green on `8af48fe` (the macOS WebKit job is cancelled by the workflow itself, on `main` too) |
| Merge | Squash merge `df05a4f20b7af8d159a1fdb33aec06435f3bc971` on 8 Dec 2026; no deploy was running; the branch already held the newest `main` (`8b8814c`) |
| Deploy | Run 48177995027 (https://github.com/anderskhv/tinct/actions/runs/48177995027): **success**. Every `checks` group green (publication, reader-panels, layout-and-source, audio-smoke, library, production, page-layout); `rollback` skipped |
| R1, R2 | The deploy's own acceptance and smoke test: green inside the run |
| R3 | `https://tinct.app/reader` serves `assets/index-CVpy4nZg.js`, the bundle the deploy built (its log names the same file); `https://tinct.app/lab/new-reader-activation.js` is served |
| R4 | `TINCT_ORIGIN=https://tinct.app node scripts/check-new-reader-off.mjs`: `20 of 20 checks passed against https://tinct.app` |
| R5, R7–R9 | `TINCT_ORIGIN=https://tinct.app node scripts/check-new-reader-production.mjs --shots …/progress/s1`: `22 of 22 production checks passed`. R5 ready with the switch on, parameter gone, no page error, desktop and phone (`data-build` `mxfa7yfa`). R7 Moby-Dick chapter 1 paragraph 9 on, after a reload, and with the switch off, desktop and phone. R8 signed out through t › Profile › Settings › Sign out: the switch still `'1'`, session, highlights and chat gone. R9 the test account deleted (HTTP 200). The check's first run failed R8 at its first click: it pressed the old reader's `lab-super`, which the new bar replaces with `nr-header-t` (same menu, Profile row present); the check now presses whichever t is drawn (`check-new-reader-production.mjs`, a check change, flagged in the release-record pull request). No test account was left behind (the admin list holds no `qa-new-reader` account) |
| R6 | `check-new-reader-typeset.mjs` against production: 20 of 20. `check-new-reader-s1.mjs` against production: 25 of 29, every A check passing; V2 and V9 read the decoded size of Cloudflare's brotli responses (curl: the initials table is 5,976 B brotli, 12,373 B gzip, within V9's 100 KB), and V4 measured 116 ms on this machine at load 27 on 4 cores (CI on the merged build: 30.5 ms, no long task). Screenshots `progress/s1/r6-desktop-opening.png`, `r6-desktop-after-turn.png`, `r6-phone-opening.png`, `r6-phone-after-turn.png` (switch on, production) and R5/R7's `r5-*`, `r7-*` |
| Android | `android-apk.yml` dispatched on `main` at `df05a4f` (run 48183701354, https://github.com/anderskhv/tinct/actions/runs/48183701354); the artifact `tinct-android-review` comes from that run |

Found on production, outside this project (as in S0, switch on and off alike): after a sign-out from inside the reader the device's `tinct-lab-position` record still holds the signed-out reader's Moby-Dick place. Reported, not changed.

### Not done in S1, and where it is done

- The head's two-line argument with "…" and its click (rule 16.3, F339, F340): the slice that judges them (S7). The bar and running heads already use "Book 17" alone (Q-S1-10).
- Phone panels and every panel body: S2, mounted in `NrPanelShell` on desktop.

## For the owner

### How to turn the switch on (per device)

| Where | Turn on | Turn off |
|---|---|---|
| Desktop browser | Open `https://tinct.app/reader?newReader=1` | Open `https://tinct.app/reader?newReader=0` |
| Phone browser | Open `https://tinct.app/reader?newReader=1` | Open `https://tinct.app/reader?newReader=0` |
| Home-screen web app | Android: open the link in Chrome first. iPhone: tap the link from inside the home-screen app | Same with `newReader=0` |
| Android app | Install the review build (`tinct-android-review` artifact); it has the switch on | Use the Play Store app |

A private window starts with the switch off: use `…/reader?newReader=1` as its address. After S0 the switched-on reader still looks like today's: S0 builds no visible design. Which build is running: the reader root carries `data-build` with the switch on.

### The release of S0

Live on 8 Dec 2026: merge `8b8814c`, deploy run 48022582005 green, rollback skipped. Expected `data-build` on the reader root with the switch on: `mxegi4ub`. A tab open before the release: close it and open `https://tinct.app/reader` again. If something still looks old: a private window with `https://tinct.app/reader?newReader=1`; in Chrome with DevTools open, right-click reload, "Empty Cache and Hard Reload"; in Safari, Develop, Empty Caches.

### The release of S1

Live on 8 Dec 2026: merge `df05a4f`, deploy run 48177995027 green, rollback skipped. Expected `data-build` on the reader root with the switch on: `mxfa7yfa`. With the switch on you now see the new reading page: the bar, the book on its cloth with the page turn, the margin reader's sheets, the phone page, the chapter heads with their initials. A tab open before the release: close it and open `https://tinct.app/reader` again. If something still looks old: a private window with `https://tinct.app/reader?newReader=1`; in Chrome with DevTools open, right-click reload, "Empty Cache and Hard Reload"; in Safari, Develop, Empty Caches. Android review build: run 48183701354, artifact `tinct-android-review`.

### Danish strings added (owner ruling, Q-001)

None in S0.

### Accepted differences, fixture changes

None in S0 (`states/fixture-changes.json` has no entry).

### Questions, by how much they are likely to matter to you

1. Q-001 — the new reader keeps the Danish interface (your ruling of 8 Dec 2026).
1. Q-010 — after S1, slices S2, S5, S6 and S7 are built in parallel (your ruling of 8 Dec 2026), each slice in its own files.
2. Q-006 — your own PDFs on the state page come in S7.
3. Q-002 — production test accounts are deleted with the Supabase admin API; the premium test account is made premium on its own test profile only.
4. Q-009 — sign-out keeping the switch is proved by the unit test and on production (R8).
5. Q-003, Q-004, Q-005, Q-007, Q-008 — state-page and build details.

### S1 for the owner

**Danish strings added in S1** (owner ruling, Q-001; `app/src/i18n/newReaderCopy/s1.ts`):

| Key | English | Danish |
|---|---|---|
| nr.editionModern | modern english · ai | moderne engelsk · ai |
| nr.menuName | Tinct menu: chat, talk, settings | Tinct-menu: chat, tal, indstillinger |
| nr.hintPhone | hold any passage to highlight or ask | hold på et tekststykke for at markere eller spørge |
| nr.keepPlace | keep your place on every device · create a free account | behold din plads på alle enheder · opret en gratis konto |
| nr.footChapter | page {page} of {total} · {percent}% of chapter | side {page} af {total} · {percent} % af kapitlet |
| nr.footScene | page {page} of {total} · {percent}% of scene | side {page} af {total} · {percent} % af scenen |
| nr.footAct | page {page} of {total} · {percent}% of act | side {page} af {total} · {percent} % af akten |
| nr.footLetter | page {page} of {total} · {percent}% of letter | side {page} af {total} · {percent} % af brevet |
| nr.footBook | page {page} of {total} · {percent}% of book | side {page} af {total} · {percent} % af bogen |
| nr.fullScreenKeys | j · k turn the page · f leaves full screen · ? all keys | j · k blader · f forlader fuld skærm · ? alle taster |

**Accepted differences in S1** (each in an assertion file, each proved by an assertion):

- Every spread frame: production's previous-page and next-page buttons beside the book (rule 5.8; `assertions/_accept.json`, two 44 × 64 px regions at the window's left and right edges, also for Compare).
- F020: the first-visit hint stands under "⁂ primer · summary" (erratum F020, rule 5.3b): the picture's place above the book title and the built place are both declared (2.8 % of the frame); the hint's colour is asserted as `--nr-hint` and its place under the primer line.

**Fixture changes in S1** (`states/fixture-changes.json`):

- F061: "The frame is the chapter's last page: its end line and the quiet account line. The place named paragraph 14, word 0; production's paging keeps the chapter end with the last lines of the paragraph, so on the built page map paragraph 14 begins one page before the last and the reader opened there, without the end. The place now names the paragraph's last word (60), which stands on the last page on any page map. QUESTIONS.md Q-S1-04."
- F272: "The frame is chapter 2 still on its way after a jump from contents. Production loads a window of three chapters (editionLoader.ts loadEditionWindow: the chapter and its two neighbours), so chapter 2 arrives with chapter 1 when the book opens, and a route that holds back chapter 2's file stops the book from opening at all. Jumping to chapter 2 loads the window 1-3, and chapter 2 waits for chapter 3: the route now holds back chapter 3's file, which is what keeps chapter 2 on its way. QUESTIONS.md Q-005, Q-S1-07."
- F023: "The frame is the page turn caught mid-way: the held page on the left and leaf B, the new left page, about a fifth open (its text region 109 px wide at x 600.75). The motion stood at progress 0.5, where MOTION.md M-06 has both leaves edge-on at 300 ms, so no leaf showed. Under M-06's `turn` easing (cubic-bezier(.45,0,.55,1)) leaf B is 0.20 open at progress 0.66, which is the picture: the motion now stands at 0.66. QUESTIONS.md Q-S1-05."

**S1 questions, by how much they are likely to matter to you:** Q-S1-05 (the page turn's still now stands at 0.66 of M-06, where leaf B is a fifth open as the picture draws it; a fixture change); Q-S1-02 (chapter 1 opens on the right-hand page); Q-S1-10 (a chapter name over 64 characters is an argument: "Book 17" alone in the bar); Q-S1-08 (a phone held sideways reads the margin reader on the state page too); Q-S1-04, Q-S1-07 (two more fixture changes); Q-S1-16 (F272's bars and square follow the picture where STATES.md's words differ); Q-S1-13 (the copy test asks for real Danish, your ruling); Q-S1-01, Q-S1-03, Q-S1-06, Q-S1-09, Q-S1-11, Q-S1-12, Q-S1-14, Q-S1-15 (build details).

