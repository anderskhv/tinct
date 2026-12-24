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

### S0 for the owner

No Danish strings, accepted differences or fixture changes in S0 (`states/fixture-changes.json` had no entry).

### S0 questions, by how much they are likely to matter to you

1. Q-001 — the new reader keeps the Danish interface (your ruling of 8 Dec 2026).
1. Q-010 — after S1, slices S2, S5, S6 and S7 are built in parallel (your ruling of 8 Dec 2026), each slice in its own files.
2. Q-006 — your own PDFs on the state page come in S7.
3. Q-002 — production test accounts are deleted with the Supabase admin API; the premium test account is made premium on its own test profile only.
4. Q-009 — sign-out keeping the switch is proved by the unit test and on production (R8).
5. Q-003, Q-004, Q-005, Q-007, Q-008 — state-page and build details.

## S1 — core reading

Branch `reader-redesign/s1-core-reading`, started from `6dc1598` (the S0 release record on top of `origin/main` `8b8814c`, which was still the newest main). Built in `app/src/lab/newReader/core/`, with S1's words in `app/src/i18n/newReaderCopy/s1.ts`, S1's state-page add-on in `app/scripts/reader-states/harness.d/s1-core.js`, and the branch points listed in Q-S1-01. Package updates 1 and 2 were taken during the slice (table above).

### What S1 built

- **The seam** (`app/src/lab/newReaderSeam.ts`, `core/seam.ts`): the switched-on reader loads the core before its first render; `LabChapterHeading` and `LabChapterEnd` hand over to the new head and end; `LabPassage` names the book text (`nr-text`, `nr-paragraph`). Extension points for S2–S7: `NrSeam` entries, `NrHeader` `extra`, `NrFoot` `extra`, the seam's `headExtra`, `NrPanelShell`.
- **The bar** (`NrHeader`): desktop "← · Moby-Dick · Chapter 1 — Loomings · original · 1851 ∨ · ▶ · Aa · t", phone "Moby-Dick · [1 · Loomings ∨] · ▶ · t"; the quiet state of M-09 (a page turn, 3 s of rest, a downward scroll in the margin reader; back on the top 56 px, focus, a press, an upward scroll, an open panel), centred on "Book · Chapter" when quiet; no bar while reading on a phone held sideways or in full screen; `aria-expanded` on its panel controls.
- **The spread** (`NrSpreadBook`): cloth board, block, two leaves with running heads and folios, chapter 1 on the right-hand page with a blank left page (rule 5.3), production's page buttons restyled (rule 5.8).
- **The page turn** (`NrLeafTurn` and `NrLeafCurl`, M-06): since the owner ruling of 10 Dec 2026, 620 ms, one leaf curling over the spine in perspective (text panel flat, margins bending, lift and settle, moving light, a soft shadow beneath); it was 600 ms of two flat halves. The old left page held; backward mirrored; reduced motion a 200 ms cross-fade; e-ink none. Every source (keys, click, swipe, narration) goes through production's `goToPage`.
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

### S1 for the owner (details)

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

## Owner round 1 (9 Dec 2026) — the book made real, the largest book, the chapter head

Built on `nr/owner-book` from your rulings of 9 Dec 2026 (items 1–3); the switch stays off. What was built, the evidence (compare, the switch-off baseline, V2–V4, contrast under the text, 2× crops) and every package file this round changed: `progress/owner-round-1.md`. Questions: Q-OR1-01 to Q-OR1-10 in `QUESTIONS.md`.

### Owner round 1 for the owner

- The book is the largest the window allows: 20 lines a page at 1440 × 900, 17 at 1280 × 720, 11 at 1000 × 520 (was 7); book text 10 % larger on a window at least 860 px high.
- Chapter heads carry no book title; a short tapered rule stands under the chapter line.
- The book looks real (your round 3.1, without the headband): cloth board in Book, Light and White, paper block in Dark, lines in e-ink, a faint fold on the phone. Under the text the page keeps its colour: contrast moves by at most 0.9 % (today up to 18.6 %).
- The finest drawings (leaf edges, the cloth's weave, the deep shadows) appear a moment after the page, so opening the reader is not slower; the deep shadows fade in.
- The foot line keeps no underline on hover; it turns one step stronger grey.
- 193 frames still draw the old book or the old head, so they are now judged by their measured parts, not by the picture (Q-OR1-06). Redrawing those pictures would bring the picture test back.
- Pictures: `progress/owner-round-1-desktop.jpg`, `progress/owner-round-1-phone.jpg`, `progress/owner-round-1-crops.jpg`.

## Owner round 1, item 8: speed S5 and Audio settings (owner ruling 9 Dec 2026, owner round 1)

Branch `nr/owner-audio-speed`. Built behind the switch only (`?newReader=1`); the old reader is unchanged.

- **One speed control** (`app/src/lab/newReader/audio/NrSpeedControl.tsx`): one row, "Speed" and the chosen speed in a soft pill with its neighbours peeking (0.75× [1×] 1.25×), figures in the system UI font with tabular figures. A tap on a neighbour steps to it, a swipe scrubs through the eleven speeds, ← ↓ / → ↑ step, Home and End go to the ends; screen readers meet one slider with its value as text ("1.25 times"). Light and Dark from the panel's tokens; in the ribbon from the cloth's.
- **The ribbon's speed tray** (`NrSpeedTray.tsx`) holds the same row on a tab of the cloth standing on the ribbon's top edge (its right side 14 px inside the ribbon's right end, clear of the spread's folio). It stays open while the reader steps; Escape (focus back on the chip), a press outside or the chip closes it. The chip now toggles the tray closed too (production's outside-press handler in `LabApp.tsx` closed it on the chip's own press and the click reopened it).
- **Audio settings**: "Audiobook · Original" (the edition the narration reads, named plainly; "Modern English" for Tinct's) in place of "Audiobook version / Follow main version"; the speed row in place of the "SPEED" list; no "Every voice is AI narration." (the ribbon's "AI narration" stays). Book settings' row "Main version" reads "Edition"; the audiobook picker's title is "Audiobook" and its follow choice "Same as the text". The Main version picker's own title is item 10's and is left as it is.
- **Package edits** (owner approval in the ruling): `DESIGN-RULES.md` 13.2 amended; `ERRATA.md` rows for F168–F170, F228–F232, F250, F251 and F161, F162, F165; `spec/INTERACTION.md` R-137, R-158; `spec/MOTION.md` M-24; `states/NEW-BEHAVIOUR.md` N-22, N-42; `tokens/measurements.md` (two notes); `states/states.json` copy, changes and errata of those frames, and `compare` `structural` for F168, F169, F170, F250, F251, F231, F232 (each changes more than 15 % of its picture; `build/COMPARE.md` structural table); `states/STATES.md` regenerated; the assertion files of all thirteen frames.

**Danish strings added** (`app/src/i18n/newReaderCopy/s5.ts`):

| Key | English | Danish |
|---|---|---|
| nr.audio.audiobook | Audiobook | Lydbog |
| nr.audio.modernEnglish | Modern English | Moderne engelsk |
| nr.audio.sameAsText | Same as the text | Samme som teksten |
| nr.speed.valueText | {speed} times | {speed} gange |

Removed: `nr.audio.everyVoiceAi` ("Every voice is AI narration." / "Alle stemmer er AI-oplæsning."). Reused: `top.edition` (Edition / Udgave), `edition.original` (Original), `sheet.speed` (Speed / Hastighed).

**Accepted differences added**: F228, F229, F230: the picture's column tray and the built tab, each with its shadow (5.8 %, 8.9 %, 7.3 % of the frame with the earlier regions); F161, F162, F165: the row word "Edition" where the picture has "Main version" (one 100 × 29 px region).

## For the owner

- F297 and F306 (23 Dec). Only the old progress caption at x 124, y 804, 142 × 14 px differs from the reference. The checks require the centred numeral, its size and colour, the collapsed button and the complete chapter progress in its accessible name.

- F120 and F121 (20 Dec). The reference shows keyboard focus on the current chapter. Mixing keyboard focus and a pointer click alone can leave focus on the container. Keep the click and panel check, close with Escape, then use Enter on the restored trigger and require visible focus on the current row.

- F106, F110, F277 and F308 (20 Dec). The phone now fits another line. Page index 3 starts at “absent-minded”, after the requested selection. The fixtures now open paragraph 4 at “There is magic in it.” so the original character range 192–213 is visible. The selection, quote and checks are unchanged.

Written on 11 Dec 2026 for Anders. It replaces the version of 9 Dec. Read sections 1, 2, 5 and 6 first (about five minutes). Sections 3, 4 and 7 are full lists, folded away. Section 9 lists the audit marks.

**Where it stands.** All eight slices and owner rounds 1 to 4 of 9–10 Dec are on `main`. The new reader is switched off for everyone except devices where you turn it on. The full compare of 10 Dec passes: 342 frames pass, 0 fail, 9 compared by eye (`progress/acceptance/`). Two project checks are not met yet:

- **The audit** (Dark, largest and smallest text) finds 0 problems in Dark but cannot run 77 steps at the other two sizes. That needs your choice (section 6, item 3).
- **The production read-through** found 18 bugs and lost the place once, on a Bible edition change. 15 are fixed and on `main` (#1043, #1040). Bug 15 is left for you, and bugs 14 and 17 are still open (section 6). The record is in #1037.
- **The second production read-through** (READ-THROUGH-2 on `nr/bug-triage`) failed on the margin reader, on two new bugs in the Psalm steps. Both are now fixed: bug A (a Psalm opened at its first word showed the top of the Book of Psalms, and the first scroll moved the place to Psalm 1) was fixed in #1048, and bug B (verse lines beside the initial drawn under it) is confirmed fixed on production (triage, 11 Dec 2026: `check-new-reader-margin-bible.mjs` against tinct.app, 20 of 20). The triage (BUG-TRIAGE on `nr/bug-triage`) found bug 14 to be a 6 s blank on the Bible's first opening; it, the narration ribbon's "Cancel" flash (16a) and a return that skipped a page are fixed on `nr/triage-fixes`.

### 1. Turning the new reader on and off

Do it once per device and browser.

| Where | On | Off |
|---|---|---|
| Desktop or phone browser | `https://tinct.app/reader?newReader=1&sharedReader=1` | `https://tinct.app/reader?newReader=0` |
| Home-screen web app | Android: open the link in Chrome first, then the app. iPhone: tap the link from inside the home-screen app (send it to yourself in a note) | The same, with `newReader=0` |
| Android app | No current review build. The newest one (run 48278639294, 9 Dec) has none of rounds 1–4, and later builds fail at the APK step. Use the phone's browser | Use the Play Store app |

- **What is remembered:** `newReader=1` or `0` is saved on that device and browser. It stays through visits, sign-in and sign-out. `sharedReader=1` is not saved. Production already has the shared reader on, so it only makes the link safe.
- **Everyone else:** production builds have the new reader off. Nobody sees it unless they open the link. Turning it on for everyone is your decision (section 5).
- **A private window** starts with the switch off. Use the full link as its address.
- **To tell which reader you are in:** the new reader's top bar has no notebook button.
- **If something looks old:** close the tab and open the link again. If that fails, use a private window. In Chrome with DevTools open, right-click reload and choose "Empty Cache and Hard Reload". In Safari, choose Develop, then Empty Caches.

### 2. Ten things most worth your eyes

1. **Room round the book.** Desktop spread, Moby-Dick chapter 1. The board stands 24 px under the bar, with an equal band and the foot line at the bottom. A page holds 20 lines at 1440 × 900. Look closely at the linen board in the Book theme.
2. **The page curl.** Same place: press → and watch one leaf curl over the spine. Read on past the end of chapter 1. The page turns into chapter 2 instead of jumping, and the bar and % change only when the leaf lands.
3. **The opening.** From the library, tap a book you have never opened. Desktop: the cover lifts into the closed book and opens on the title page, facing chapter 1. Margin reader: a stack of sheets lands and its front sheet curls over. Phone: the cover fills the screen and swings away, then you page through the title page, Structure, People & ideas and the introduction. The author block is skipped.
4. **The phone page.** Phone, Moby-Dick chapter 1. The bar is the page's own paper and greys out after the first turn. A page has two more lines than before (25 on a 390 × 844 screen).
5. **Compare.** Desktop: press the edition part of the bar, then "Read both side by side". The chooser comes pre-filled, so one press on Compare opens it. Leave by the same panel's last line, "Read one edition".
6. **Notes and Ask in the margin.** Spread: click in a page's outer margin to start a note. The card reads "Note" with a ×, and delete and "⁂ Ask" are at its foot. Then select a passage and Ask a question. The answer gets a margin number, survives a reload, and reopens from that number.
7. **Contents and Notes & highlights.** Open Contents: no dotted leaders, the current chapter in bold with its %, quiet counts of your marks. Open Notes & highlights: each entry has a small label (Note, Highlight, ⁂ Explain). Every menu now has the t menu's size.
8. **The Bible's editions.** Any layout, Psalm 23 in Berean Standard. Switch to King James and reload: you should be on the same verse. Then Compare Berean Standard with World English. Psalm lines start at the text edge, ragged right.
9. **Your own book.** Add an EPUB or paste a text with chapters. Above chapter 1 you get "⁂ the whole book · primer · summary", as a library book has on its title page. Separately, a book joins Continue in the library only after 3 page turns. Turn 2, go back and it is not there. Turn 3 and it is.
10. **Speed.** Phone: turn pages and open panels; both should feel instant. Rest 2 seconds near a chapter's end, then turn: the next chapter is already laid out. Measured gains: phone first frame 193 → 113 ms, panels 130–210 → 20–70 ms, crossing a chapter about 1.7 → 0.35 s.

### 3. Every accepted difference from the design package

Each one is a place where the build differs from the designer's picture on purpose. The full rulings are in `ERRATA.md`, `UPDATES.md` and `build/COMPARE.md` § 5.

<details>
<summary>Your rulings that replace the pictures (9–10 Dec)</summary>

- Top bar: the round-1 bar ("Original · 1851 ∨" in sentence case, the panel's colour, no line under it). The margin reader's bar hides while you scroll down (F018). The dimmed header never moves (F022).
- Phone bar: the page's paper, greying out after the first turn. 25 phone frames repainted (update 7).
- t menu 232 px with 35 px rows. One control in a panel head (← or ×). Sentence-case section labels. Reading now in 52 px rows (update 3).
- Spread book: the largest the window allows, then the margins of 10 Dec (`H − 145` × `W − 128`, 20 lines). Chapter head with no book title, over a short tapered rule (update 4, Q-OR1-01).
- The book made real: a photographic linen board in Book, Light and White, a paper block in Dark, a faint fold on the phone.
- The page turn is one leaf curling over the spine (M-06, variant C). A turn into another chapter turns the page.
- Margin reader: text 744 px wide on a 936 px sheet, notes closer to it. The chapter head is 84 px below the sheet's top.
- Phone page: two more lines (text block from y 102).
- Opening: the cover lifts into the closed book. The spread lands on the title page facing chapter 1. The phone lands on the title page and pages forward. The margin reader's stack of sheets. "Introduction" in the bar while you are in the front matter.
- No author block after the title page, for now (update 6). The library's flap is the old design and is unchanged.
- Speed is one row ("Speed" and a pill, neighbours peeking). Audio settings reads "Audiobook · Original". Book settings says "Edition" (F168–F170, F228–F232, F250, F251, F161, F162, F165).
- Layouts: Two-page first in Aa. The default is the spread on the desktop and the margin reader for your own PDF (F326, F146, F147).
- Compare is never greyed out. The edition panel is in sentence case. The compare flow is as in item 5 of section 2. Free mode's "Both" puts your main edition on the left (F328, Q-S7-22).
- No capitals anywhere in chrome or cards ("Note", "Explain", "Primer · Summary", "Undo").
- One note card everywhere: "Note" and ×, delete in the foot before "⁂ Ask" (F079, F081). Show page is in More only for your own PDF.
- Menus at the t menu's scale. Contents with no leaders or bar, and counts of your marks. Notes & highlights entries labelled (update 5).
- F310: the note field has no quoted line. F333: production's PDF notes column.
- Your margin numbers are a darker gold and "Note" is a darker label, to pass WCAG AA (updates 11, 12).
- A note card dims the spread like every card (rule 5.6, over F084's picture).
- No first-visit hint after the first Explain (F054; your ruling of 16 Nov).

</details>

<details>
<summary>Where production's words or behaviour win over the picture</summary>

- Words: "Disconnected" (F258, F260), "audio couldn't start · retry" (F264), "switch" (F300), the PDF sentence (F331), "daily narration limit reached" with no link (F262). The Bible editions' full names (F293, F294).
- The End counts the edition's real chapters ("136 chapters"). Hours listened show only when recorded (F301–F303).
- Previous and next page buttons stay under the spread, restyled. Book text is hyphenated as production does it.
- A chat thread stands at its newest line (F189, F196, F257, F286). Earlier messages fold only beyond 40 (F178, F197). The wait shows three dots and one status line (F094, F195).
- Contents search shows the rows production finds (F128–F130). The long notes list shows the fixture's generated entries (F137, F138).
- An AI answer is saved when it arrives, so its margin number appears at once (F033, F054, F091, F095, F103). A note is saved as you type it, in gold (F078).
- Modern English is sold only for a book you added (F167, F298–F300). A PDF's own pages are drawn as the PDF (F333, F334).
- The keyboard is the phone's own and is not drawn (F308–F310).

</details>

<details>
<summary>Where the picture was wrong and the rule wins</summary>

- Cloth colours come from the cloth table (Moby-Dick is sea-green). Sea motifs on initials are for Moby-Dick only.
- Dark uses its own tokens, with no teal (F114–F118, F216–F218, F230, F232).
- Small drawing slips: the primer ⁂ size, the head rule's opacity, the book's shadow, the focus ring, the "AI use" row's padding.
- One format for every edition part (style · year), pill ("1 · Loomings ∨"), foot line ("page 1 of 8 · 0% of letter") and primer line ("⁂ primer · summary").
- ■ stops narration where pictures drew ‖. "back to the library". A Bible header names the translation.
- Every read chapter shows its ✓, even when its title is cut. A wash covers whole words only. No trail before the voice starts.
- Each frame shows its own book, chapter and edition where the picture borrowed Moby-Dick (F139, F144, F177, F197, F293, F294, F301, F302, F335–F337).
- Phone text is justified on every page (F061, F062). A long chapter argument shows two lines (F339, F340).
- Chapter sides follow the real pagination (F008, F272, F287, F339 and the chapter-end frames).
- One percentage per place (F186, F192). The chooser lists only notes that start on the clicked line (F082). A card that is still waiting is a fresh one (F108, F252, F268).
- A chapter that opens on the left gets its head and initial there (F122, F123). Bible sheets follow the rules (F117–F121, F132).

</details>

<details>
<summary>Frames judged by their measured parts, not their picture</summary>

236 of the 351 frames are `structural` in the final run: the report shows the picture, but only the checks pass or fail. The reasons:

- 75 frames are judged this way because your round-1 rulings redrew most of their picture (Q-OR1-06). Every spread frame is one of them, F054 included since 10 Dec.
- Stills from the middle of a motion (F023, F238, F243, F305).
- Your rulings that remove dimming (F177, F326) or the speed list (F168–F170, F231, F232, F250, F251).
- Pages whose side depends on the pagination (F008, F048, F058, F059, F203, F240–F242, F272, F287, F289, F339, F343, F348, F349).
- Content from another source: search and the notes list (F130, F137, F138), the chat thread (F189, F196, F257, F286), added books (F167, F298–F300), PDF pages (F333, F334), the quiz's own book (F335–F337), the keyboard (F308–F310).

</details>

<details>
<summary>Pictures replaced from the built reader</summary>

- Updates 3, 5, 6 and 7 redrew only the regions your rulings changed, from the built reader: the bar, the panels, the title page and the phone page. Every other pixel is still the designer's.
- Update 10, with your approval after side-by-side sheets: F039–F041, F043, F045, F046, F050, F052–F054, F101, F223, F226, F227, F233, F234, F236, F237, F245, F247, F266, F302, F303 replaced whole.

</details>

The audit marks (designed clipping and overlaps) are listed in section 9.

### 4. Every fixture change (`states/fixture-changes.json`)

There are 77 entries. Each one changes how a frame's state is reached, never what it should look like. Entries with the same reason are grouped.

<details>
<summary>All 77 entries</summary>

- F291, F111, F114, F128, F131, F134, F137, F139, F141, F311, F313, F182, F039, F052, F302, F237, F236, F117–F121, F132: the margin reader's scroll now names its chapter. Reason: the whole-book scroll found an earlier chapter's paragraph first.
- F117–F121, F132, F182, F234–F236: a focus step brings the bar back before a click. Reason: the margin bar now hides on scroll (round 1).
- F018: the last 25 px are scrolled as a separate step. Reason: the bar hides only on the reader's own scrolling.
- F061, F062: the place names the paragraph's last word. Reason: its start falls a page before the chapter's end.
- F272: the route holds back chapter 3, not 2. Reason: production loads three chapters at once.
- F023, F238: the turn is caught at 0.66, later 0.432. Reason: the frame's moment of the flat turn, then of the curled turn.
- F243: the phone slide (M-07) is caught at 0.45. Reason: the fixture named the spread's turn.
- F150, F151, F154: Advanced settings opens before Font. Reason: Font lives under Advanced.
- F159, F160: wait 6 s for the follow-request dot. Reason: production asks after 4 s.
- F142–F145: wait for Reading now's rows to be named. Reason: their names arrive with the catalogue.
- F007: turn back from the landing. Reason: the introduction is one turn back (round 1).
- F015, F016: open at the landing and turn back to the title page. Reason: the phone's opening of round 1.
- F290: open Matthew 1 and turn back. Reason: that is how Malachi's end faces Matthew's half-title.
- F297: the place is page 2, not page 3. Reason: the phone's page map breaks earlier.
- F255: wait about 20 s for the failed account write. Reason: production batches account writes.
- F254: wait for the "interrupted" line. Reason: production retries once first.
- F089, F079, F086, mark set moby-ch1-a, F027: notes and answers carry the frames' own words.
- F082: note 2 starts one word earlier, at "by". Reason: the larger book moved the line.
- F305: the place is page 1. Reason: the larger book moved the mark.
- F084: the note starts at "tied to counters". Reason: on the smaller book of 10 Dec it still crosses the fold.
- F070, F094, F095: the place is page 3. Reason: their passage moved to the next spread.
- F072, F073: the highlights moved onto one page. Reason: the phone page has two more lines.
- F081: the place is page 1. Reason: the same.
- F233: the scroll puts the spoken word half under the ribbon. Reason: the wider margin text.
- F330: wait for the second conversion stage. F335: wait for the arrival motion to end. F336, F337: the harness answers the quiz, and the steps wait for the verdict.

</details>

### 5. Waiting for your release go-ahead

No slice is "ready, waiting for release": S0–S7 and rounds 1–4 are live, switched off. These are waiting for you:

| PR | What it changes | Who sees it | State |
|---|---|---|---|
| #1044 | Speed quick wins: hashed book files, a smarter offline worker, character cards checked later, Compare's second edition loaded after the first page | New reader, plus invisible request changes for everyone | CI was still running at the time of writing. Risk low to medium (the offline worker) |
| #990 | Narration reads each chapter's title aloud (your ruling of 9 Dec) | Everyone | Green |
| #979 | Sign-out leaves no reading place in the browser (`privacy.html` promises this) | Everyone | Two CI jobs red. Needs `main` merged in and a rerun |
| #1037 | The read-through record and screenshots (docs only) | Nobody | Green |

Several PRs of round 2 (#1016–#1032) still show as open on GitHub. Their work reached `main` inside #1014, so they can be closed.

**Turning the new reader on for everyone (step R1 of `build/FLAG.md` § 9) is your decision.** Beyond the looks, R1 removes the features in `DESIGN-RULES.md` § 14: the notebook button, the Cast gallery, Quiz me in books, the "Ask about this chapter" bar, the minimap, listen-from-here discs, reading-angle cards and acclaim quotes, "Show compare" and Premium marks. Danish readers keep Danish: every new string has a Danish entry (Q-001).

### 6. Your decisions, most important first

1. **Turning it on for everyone.** See section 5. I recommend waiting for item 3 below and the repeated Psalm read-through.
2. **The speed items** of the performance review that #1044 left out:
   - (a) Data addresses carry the build version, so every deploy makes readers download books again.
   - (b) 72 books are not split into chapters, so their first page waits for the whole book. This is a book-pipeline decision.
   - (c) About 120 KB (compressed) of the first download is not needed for the first page. Split it?
   - (d) An offline copy of `/library` would make "back to the library" instant. It means the worker keeps a short-lived copy of the page, which is a design decision.
3. **The audit's 77 steps** (50 at the largest text size, 27 at the smallest). Each one pins a page or scroll measured at the normal size, so at another size the thing it clicks is not there. Two choices:
   - Let the agents change those fixtures' places. That means 77 more entries in section 4.
   - Or add a harness rule that keeps each step's target in view at any size. The fixtures stay as they are.
   Neither changes the reader.
4. **Compare's page number** is centred on the fold, so the left page cuts it in half, as the design draws it (F323–F325, F328). Say if you want it whole; it then moves off the page.
5. **The chat panel on the desktop** (read-through bug 15). In the margin reader it covers 40 px of blank sheet, with no text under it. On the spread it covers most of the right page, as F184 draws it. No change was made, because where chat sits is your call.
6. **A clean-up on `main` can delete real one-word gold highlights** (Q-S3-15). `ownTextMarksSync` can write before it first reads. Fix it as its own PR?
7. **Read-through bugs not yet fixed.** Bug 14: opening the Bible from the library shows blank linen for several seconds. Bug 17, typography: a paragraph wraps beside the initial, some pages end short, folios carry a thousands comma ("1,436"), a mark's underline breaks while the voice plays. Tell us if any of these should come before release.
8. **The shared-passage page** (Q-S6-15). Every visitor sees the Worker's page. Restyle it now, or when the new reader becomes the default?
9. **Part lengths** (Q-S7b-13). Only "about 1 hour" has wording. What should "about {n} minutes" and "about {n} hours" say? Until then, other lengths show the chapter count alone.
10. **Your own book's title page and the phone's library flap.** Nothing is open. An own book has no title page, and its whole-book line stands above chapter 1. The flap belongs to the old design and is unchanged. Say if you want either changed.

### 7. Everything else in `QUESTIONS.md`

Every other entry records a choice already made or ruled on. None waits for you. One line each, the ones you are likeliest to care about first.

<details>
<summary>Decided entries</summary>

- Q-001: the new reader keeps the Danish interface (your ruling of 8 Dec).
- Q-010: slices after S1 were built in parallel and released one at a time (your ruling).
- Q-OR1-01: your round-1 rulings on size, chapter head and realism are built as ruled.
- Q-ACC-01: 23 pictures replaced from the build, and F054 made structural (your approval of 10 Dec).
- Q-PH-1: once the cover motion starts it finishes. The closed book waits up to 4 s for the reader (confirmed 10 Dec).
- Q-OR1-13: the margin reader and Compare open in their own layout, never a spread (your ruling of 10 Dec).
- Q-OR1-14: the landing's title page leaves out the opening line. It stays on the phone, margin and Compare title pages.
- Q-OR1-15: your own books open with a short fade and rise, not the cover motion.
- Q-OR1-02: on a very wide window the book stops at 1712 px wide.
- Q-OR1-03: full screen, the title page and chapter 1 share one centred book, so nothing is laid out again.
- Q-OR1-04: the audio ribbon stands 5 px under the pages. In Dark it is a strip of charcoal cloth.
- Q-OR1-05: no chapter head carries the book's title, your own books included.
- Q-OR1-07: the page stacks grow with book progress in 26 steps. A phone page's spine side alternates.
- Q-OR1-08: the finest drawings wait until the reader is ready, so opening is not slower.
- Q-OR1-09: only the board and the deep shadows get their own layer, so text stays sharp.
- Q-OR1-10: the foot line darkens one step on hover, with no underline.
- Q-OR1-11: the reader draws the whole opening, and the library fades into it.
- Q-OR1-12: hover prefetches the reader but never pre-runs it, so no place can be written early.
- Q-S1-02: chapter 1 starts on the right-hand page, facing a blank page.
- Q-S1-04: the chapter's last page shows the end line and the account line.
- Q-S1-06: the quiet account line is centred on the text column.
- Q-S1-10: a chapter name over 64 characters is an argument. Bars use the unit alone, and running heads end in "…".
- Q-S1-11: the reader is marked ready only once the first-visit state is known.
- Q-S1-05, Q-S1-14: the mid-turn still is held at its moment, whatever the machine's speed.
- Q-S1-03, Q-S1-16: the chapter head's boxes and F272's loading bars match the pictures.
- Q-OR1-06: 75 frames are judged by parts after round 1 (see section 3).
- Q-OR1-16: the opening hand-off check allows 3 % small and 0.3 % large pixel differences.
- Q-002: production test accounts are made and deleted by script.
- Q-008: the Android review build is marked as the new reader.
- Q-009: sign-out keeps the switch. A unit test and production check R8 prove it.
- Q-S1-01: the new reader meets production in one small file, `newReaderSeam.ts`.
- Q-S1-13: the copy test requires a Danish entry for every new string.
- Q-003 to Q-007, Q-S1-07 to Q-S1-09, Q-S1-12, Q-S1-15: how the state page and checks hold things still (offline files, the clock, chapter packs, own PDFs, waits, a phone held sideways, letter keys, the Chromium that judges, hyphenation while measuring).

</details>

Per-slice questions are in `progress/S2-questions.md` to `progress/S7b-questions.md`. The Danish strings each slice added are listed in its record in `progress/`.

### 8. Where the detail is

- The full compare: `progress/acceptance/` (`results.json`, `index.html`, `contact-sheet.jpg`).
- The read-through: the file READ-THROUGH.md in the acceptance folder on #1037 (`nr/acceptance-readthrough`), not yet on `main`.
- Each slice's record and contact sheet: S1 in this file, the others in `progress/S2.md` … `progress/S7b.md`, and `progress/contact-S*.jpg`. Owner round 1 and the opening: `progress/owner-round-1.md`, `progress/owner-opening.md`.
- Every ruling with its date: `DECISIONS.md` (repository root), rows of 9–10 Dec 2026.

### 9. Audit marks (`build/COMPARE.md` § 9)

The audit counts a part with a test id as a problem when its container cuts it, and two text boxes in one container as a problem when they lie on each other. Where that is the design, the part carries a mark. Every use:

`data-audit="clip-ok"` (the clipping is designed):

1. **Front matter's column window** (`opening/NrFrontMatter.tsx`, `.nr-front-clip`, phone page and spread). The title page and introduction are one flow in columns; the window shows one page, and the pages either side are cut by design.
2. **Margin notes column** (`marking/NrMarginNotes.tsx`, `nr-margin-notes`; also the sideways phone's bare numbers). The column moves with the text, so a note at the window's edge is cut there as its line is. F018 draws note 5 cut at the foot.
3. **Speed control** (`audio/NrSpeedControl.tsx`, `nr-speed-control`). This is a window on the track: the steps beyond the neighbours are cut by design.
4. **The More card's quote** (`marking/NrMoreList.tsx`, `nr-more-quote`). Two lines, then "…" (F068).
5. **Contents row titles** (`panels/NrContents.tsx` `.nr-c-tt`, `editions/NrBibleContents.tsx` `.nr-bc-tt`) **and Bible search results** (`editions/NrBibleSearch.tsx`). A long title ends in "…" on one line (F113, F126, F127, F132, F133).
6. **The ribbon's label** (`audio/NrRibbon.tsx`, `nr-ribbon-label`). A chapter name too long for the phone's ribbon ends in "…" (#988; F246 shows "The Car…").
7. **The slid-away bar** (`core/NrHeader.tsx`, margin reader and sideways phone, only while quiet). The bar slides up out of the window by design (rule 6.8, M-09, ERRATA F018), so its parts lie above the window. F018's assertions still count its words as present.
8. **Compare's one folio** (`core/NrSpreadBook.tsx`, compare only). It is centred under the gutter and the left page cuts it at the fold, as F323–F325 and F328 draw it. You may want it whole: say so and it moves out of the page.

`data-audit="over-ok"` (a text box designed to lie on another):

1. **Stacked margin numbers** (`marking/NrMarginNumbers.tsx`). Notes that start on one line share one place (F082). Every number after the first is marked.
2. **The quiz verdict** (`editions/NrQuizCard.tsx`). "Nearly." runs in at the head of the feedback's first line, so the feedback's wrapped box lies around it (F336, F337).
3. **The Bible contents' cut ✓** (`editions/NrBibleContents.tsx`). Where the phone's "…" cuts the ✓, the ✓'s box lies on the line's end (F127).

Fixed rather than marked: the title page's title box no longer lies on the subtitle (F002 and others; line height 1.2 with margins that keep the glyphs in place). Reading now's Library row no longer reaches past the phone card's padding (F143–F145). A Bible version name wraps on the desktop instead of losing its end (F293). On the phone, the load error and the Modern English wait are no taller than the page at the largest type (F274, F299). A card in the notes column stays below the window's top while its line is in view (F089 at the smallest type). In Dark, the reader's own margin note uses the dark ink; it was the Book theme's near-black and could hardly be seen (F018 by eye).
