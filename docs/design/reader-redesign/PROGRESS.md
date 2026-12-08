# Progress — the evidence for each slice

What this file is: the record of what each slice of the reader redesign built and how it was proved, written as the slice is done. Failures and skips are written down, not left out.
When to read it: before starting a slice (what the earlier ones left), and at the end of the project (the section "For the owner").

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

### Not done in S0, and where it is done

- A reader's own PDFs on the state page: the fixtures boot, but the Add-a-book stores are filled in S7 (Q-006).
- Routes that fail one chapter file: chapters ship in packs; S7 (Q-005).
- The new theme's first-paint colour in the head script: S1 (Q-008).
- `SESSION.md` gets a short reader-redesign note; it is not overwritten (other work is recorded there).

## For the owner

### How to turn the switch on (per device)

| Where | Turn on | Turn off |
|---|---|---|
| Desktop browser | Open `https://tinct.app/reader?newReader=1` | Open `https://tinct.app/reader?newReader=0` |
| Phone browser | Open `https://tinct.app/reader?newReader=1` | Open `https://tinct.app/reader?newReader=0` |
| Home-screen web app | Android: open the link in Chrome first. iPhone: tap the link from inside the home-screen app | Same with `newReader=0` |
| Android app | Install the review build (`tinct-android-review` artifact); it has the switch on | Use the Play Store app |

A private window starts with the switch off: use `…/reader?newReader=1` as its address. After S0 the switched-on reader still looks like today's: S0 builds no visible design. Which build is running: the reader root carries `data-build` with the switch on.

### Danish strings added (owner ruling, Q-001)

None in S0.

### Accepted differences, fixture changes

None in S0 (`states/fixture-changes.json` has no entry).

### Questions, by how much they are likely to matter to you

1. Q-001 — the new reader keeps the Danish interface (your ruling of 8 Dec 2026).
2. Q-006 — your own PDFs on the state page come in S7.
3. Q-002 — production test accounts are deleted with the Supabase admin API; the premium test account is made premium on its own test profile only.
4. Q-009 — sign-out keeping the switch is proved by the unit test and on production (R8).
5. Q-003, Q-004, Q-005, Q-007, Q-008 — state-page and build details.
