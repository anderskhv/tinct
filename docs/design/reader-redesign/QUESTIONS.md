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
