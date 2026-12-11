# Tests — what must stay green and what each slice adds

What this file is: the existing test suites that guard the reader, the rules for not breaking them, and the tests you must add in each slice.
When to read it: in slice S0, before opening any pull request, and when `../SLICES.md` acceptance 5 and 6 ask for "the tests named in `build/TESTS.md`".
Everything here was read from the repository at `origin/main` commit `19b8f1e` (3 Dec 2026). Paths are in the Tinct repository.

## 0. Four rules

1. **The existing suites test the old reader and stay as they are.** With the switch off they must pass unedited. Never change an existing test, check script or expected value to make a redesign pull request green. One exception: an entry in `../states/NEW-BEHAVIOUR.md` that names the test and the change. There are two: N-39 (the tool-count assertions in the voice tests gain the one new tool `go_to_chapter`) and N-45 (`app/scripts/check-narration-gaps.mjs` learns the one allowed two-second gap at a chapter's end). Make exactly the named change and nothing else in that file. (`CLAUDE.md` "Reading-position invariants": "never change a test to match new behaviour".)
2. **The new reader gets its own tests,** in new files named `…newReader…` or `check-new-reader-….mjs`. Where an old check proves a behaviour the new reader must also have (the place is kept, a card does not move the page, audio keeps the place), copy the check, turn the switch on, and re-target it at the new reader's `data-testid`s (`STATE-PAGE.md` § 6).
3. **No test may spend money or make noise.** No Anthropic, xAI or narration call; no real account; headless, muted, no microphone (`AGENTS.md` Hard Rules). Unit tests already cannot reach the network (`app/src/test/noNetwork.ts`, set up in `app/vitest.config.ts`). Browser checks stub every `/api/` route, as `app/scripts/check-reader-panels.mjs:69-90` does.
4. **A slice is not done while anything in § 1, § 2 or § 3 is red,** even if the failure looks unrelated. If a suite was already red on `main` before your branch, prove it (link the failing run on `main`), note it in `../PROGRESS.md`, and carry on.

## 1. What runs on every pull request (`.github/workflows/verify.yml`)

Wait for the one check named **`ci-summary`**. It judges the jobs below. `scripts/ci-suites.mjs:14-60` decides which jobs a change needs; **any change under `app/src/lab/` runs all of them** (rule at `:27`), so every redesign pull request runs everything.

| Job | What it runs (from `app/`) | What it protects |
|---|---|---|
| `app` | `python3 ../scripts/check-docs.py` (relative links in changed `docs/**.md` must resolve — this package included); `npm test` (Vitest: 805 test files, 397 of them under `src/lab/`); `npm run build`; `npm run verify-bundle` | Unit behaviour of everything; the production bundle carries its settings and no secrets |
| `reader-panels` | `node scripts/check-reader-panels.mjs`, `check-reader-feedback.mjs`, `check-book-transition.mjs`, `check-follow-request-t-dot.mjs`, `check-free-mode-t-menu.mjs` | Selection, cards, panels, the t menu, the library-to-book transition, free mode |
| `library` | `check-sign-in.mjs`, `check-profile-flow.mjs`, `check-library-public.mjs`, `check-library-shelf-remove.mjs`, `check-compare-pair-kept.mjs`, `check-byob-entry.mjs`, `check-shared-reader-paste.mjs` | Sign-in, library, Compare keeping its pair, own books |
| `page-layout` (3 parts) | `check-desktop-feedback.mjs`, `check-shakespeare-layout.mjs`, `check-hyphenation-hardening.mjs`, `check-page-break-lines.mjs`, `check-reader-margin-refinements.mjs`, `check-reader-selection-release.mjs`, `check-reader-mobile-chat-cards.mjs`, `check-book-scroll-speed.mjs`, `check-phone-card-steady.mjs`, `check-book-scroll-open-place.mjs`, `check-listen-from-here.mjs`, `check-listen-keeps-place.mjs`, `check-switcher-resumes-latest.mjs`, `check-continue-further.mjs`, `check-resume-across-languages.mjs`, `check-nudansk-opens-danish.mjs`, `src/lab/sharedReader/pdf/pdfOriginalSelection.browser.mjs`, `check-shared-reader-pdf-original.mjs` (three modes) | Pagination, verse and play layout, hyphenation, the margin reader, where a book opens, listening keeps the place, PDFs |
| `margin-layout` (4 shards) | `npm run check:margin` (`scripts/margin-check.mjs`) | The margin reader's layout, keys and actions over a stress matrix |
| `audio-and-menu` | `check-inline-audio-loading.mjs`; `READER_MENU_ONLY=1 node scripts/check-reader-panels.mjs` | Audio loading states; the compact menu |
| `publication` | `check-chapter-pages.mjs`, `check-danish-pages.mjs`, `check-book-publication.cjs` | Public book and chapter pages (not the reader; must not change) |
| `reading-benchmark`, `profile-flow-sql` | Offline benchmark and SQL checks | Not affected by the redesign; must stay green |

The redesign adds one job to this list, `new-reader` (§ 7). The existing job `reader-panels` is its pattern and stays as it is.

Pull-request CI builds with the shared reader's default **off**; the browser checks add `&sharedReader=1` themselves. Releases build with it on (`RELEASE.md` § 1). Your new checks must do the same: always pass `sharedReader=1` explicitly, never rely on the default.

### Run them locally

```
cd app
npm ci
npm test                                  # all unit tests
npx vitest run src/lab/labPosition        # one group
npm run build && npm run verify-bundle
npx playwright install chromium           # once
node scripts/check-reader-panels.mjs      # each browser check is a plain node script; it serves dist itself
```

## 2. Workflows that start when reader files change

These are separate from `verify.yml` and also must be green on a redesign pull request.

| Workflow | Starts on | Runs |
|---|---|---|
| `.github/workflows/reader-spread.yml` | Any pull request touching `app/src/lab/**` | `check-opening-highlights.cjs`, `check-audio-spread.cjs`, `check-reader-spread.cjs`, `check-reader-resize.cjs` in Chromium and WebKit, on Ubuntu and macOS |
| `.github/workflows/reader-position-store.yml` | Position-store files | `check-reader-position-store.mjs` |
| `.github/workflows/reader-device-sync.yml` | Sync files | `check-reader-device-sync.mjs`, `check-split-user-data-sync.mjs` |
| `.github/workflows/cross-chapter-highlights.yml` | Highlight files | `check-cross-chapter-highlights.mjs` (Chromium and WebKit) |
| `.github/workflows/eink-browser.yml` | E-ink files | `check-eink-browser.mjs` |
| `.github/workflows/android-apk.yml` | `app/android/**`, `app/capacitor.config.ts`, or by hand | Builds the review APK and runs the native checks (`FLAG.md` § 4) |

After a release, `.github/workflows/deploy.yml` runs its acceptance groups against production (`RELEASE.md` § 3).

## 3. The place is never lost — the tests that prove it

Losing a reader's place is this product's worst failure (`AGENTS.md` "Reader And Position Invariants", lines 303–326; `CLAUDE.md` "Working rules" and "Reading-position invariants"). The new reader shares the old reader's position code and must not fork it.

**High-risk files** (`AGENTS.md:305`): `app/src/lab/LabApp.tsx`, `labPosition.ts`, `labPositionStore.ts`, `useLabPositionSync.ts`, `labReaderHandoff.ts`, `useLabReadingYear.ts`, `labReadingYear.ts`, `useLabHighlights.ts`, `useLabListen.ts`, `app/src/services/storage.ts`, `app/src/services/supabaseStorage.versioning.ts`, and the `/api/lab-position` route in `app/src/worker.ts`. Before editing any of them: trace the data flow, run the tests below, edit, run them again. The redesign should need **no** edit to the position store, the sync hook or the Worker route; if you find yourself editing one, stop and write a `../QUESTIONS.md` entry first.

### Existing tests that must pass, unedited

| Kind | Files |
|---|---|
| Unit (Vitest, in `app/src/lab/`) | `labPosition.test.ts`, `labPositionOwnership.test.ts`, `labPositionStore*.test.ts`, `labPositionWriteClient.test.ts`, `useLabPositionSync.test.tsx`, `useLabPositionAuthGate.test.tsx`, `labReaderHandoff*.test.ts`, `labListenPlace.test.ts`, `labEditionSwitch.test.ts`, `labReadingYear.test.ts`, `useLabReadingYear.*.test.ts` |
| Unit (elsewhere) | `app/src/services/supabaseStorage.versioning.test.ts` |
| Browser | `check-book-scroll-open-place.mjs`, `check-listen-keeps-place.mjs`, `check-listen-from-here.mjs`, `check-switcher-resumes-latest.mjs`, `check-continue-further.mjs`, `check-resume-across-languages.mjs`, `check-reader-device-sync.mjs`, `check-split-user-data-sync.mjs`, `check-reader-resize.cjs`, `check-reader-spread.cjs` |

Command for the unit group: `cd app && npx vitest run src/lab/labPosition src/lab/useLabPosition src/lab/labReaderHandoff src/lab/labListenPlace src/lab/labEditionSwitch src/lab/labReadingYear src/lab/useLabReadingYear src/services/supabaseStorage.versioning`.

### The invariants, and the new-reader test each one needs

Each row is one test case in the new browser check `app/scripts/check-new-reader-place.mjs` (switch on; pattern: `check-reader-panels.mjs` `boot()`; it reads the reader root's `data-place` attribute, as `check-reader-panels.mjs:182,230` does, and the position writes the stubbed `/api/lab-position` received). Run every case in three layouts: `spread` at 1440×900, `margin` at 1440×900, `phone` at 390×844.

| # | Invariant (`AGENTS.md:309-322`) | New-reader case: open Moby-Dick chapter 1 at paragraph 6, then … | Must hold |
|---|---|---|---|
| P1 | A saved place is one coherent tuple: book, chapter, page, paragraph | … turn two pages | Every write carries the same `bookId` and a `chapterNumber`/paragraph that exist in that book |
| P2 | View changes keep the place | … change layout spread → margin → spread; phone upright → sideways → upright; resize the window 1440→1100→1440 | The first visible paragraph is paragraph 6 (or the paragraph reached) each time |
| P3 | Appearance changes keep the place | … change theme, font, text size (smallest, largest), line spacing, margins, alignment | Same paragraph at the top; no write to an earlier chapter |
| P4 | Edition changes keep the place | … switch original → modern → original (aligned editions) | Same paragraph index; the "made in the original" note rule of `DATA.md` § 6 |
| P5 | Opening anything does not move the page | … open and close each panel (contents, reading now, edition, Aa, t), a card from a margin number, the selection bar, chat, the audio ribbon, Talk | `data-place` identical before and after; zero position writes caused by opening or closing |
| P6 | No writes while something covers the reader | … with a panel open, the sign-in sheet open, or a book still loading, wait 6 s and hide the tab | No position write during that time |
| P7 | No cross-book write | … switch to another book from "reading now" | No write carries the new `bookId` with the old chapter or paragraph |
| P8 | Backward chapter writes need the reader's own navigation | … let a late answer from `/api/lab-position` report chapter 1 after the reader has reached chapter 3 | The place stays in chapter 3; no write for chapter 1 without a click on previous or contents |
| P9 | Chapter advance and retreat | … turn past the last page; then turn back | Next chapter opens at its first unread word; previous chapter opens at its last page; no text is skipped |
| P10 | Listening is reading (`AGENTS.md:316`, `labListenPlace.ts`) | … play narration across a page turn, then pause by the stubbed media element (not the pause button), then hide the page | A write for each page the voice reached; a write on that stop; a write when hidden |
| P11 | A stored place is validated against the book | … start with a stored place whose paragraph index is beyond the chapter | The reader opens at a valid place and removes the bad record |
| P12 | Returning opens at the place, first paint | … reload | The first laid-out page contains paragraph 6; no flash of page 1 (assert the first `data-reader-ready` paint) |
| P13 | Old and new reader share one place | … read to paragraph 12 with the switch on, reload with `newReader=0`; then the reverse | Both open at paragraph 12. No stored record differs in shape between the two. |
| P14 | Sign-out keeps the switch and clears reading data | … sign out | `tinct:new-reader` remains; highlights and place keys are gone (`FLAG.md` § 3) |

P2–P5 are the "layout, theme, font, edition, panel and card changes at a known place return to the same paragraph" of `../SLICES.md` acceptance 5. A slice adds the cases for the surfaces it builds; the table in § 6 says which.

## 4. Accessibility

What exists: no accessibility library is in the repository (no axe, pa11y or jest-axe in `app/package.json`). Accessibility is checked by hand-written assertions inside browser checks, for example the keyboard-focus check in `check-reader-panels.mjs:44-51`; the reader's CSS has about 20 `prefers-reduced-motion` rules.

What you do: write `app/scripts/check-new-reader-a11y.mjs` with plain Playwright assertions. **Do not add a dependency** (adding one needs the owner: `AGENTS.md` "Product And UX Notes", last line).

| # | Check | How | Pass |
|---|---|---|---|
| A1 | Every control has a name | For every `button`, `[role=button]`, `a[href]`, `input`, `[role=slider]`, `[role=tab]`, `[role=menuitem]` visible in each state of the slice: accessible name from `aria-label`, `aria-labelledby` or text | Non-empty, and equal to the name in `../spec/INTERACTION.md` |
| A2 | State is announced | `aria-expanded` on every control that opens a panel; `aria-pressed` on toggles; `aria-current` on the current chapter; `aria-valuenow`/`aria-valuetext` on the audio slider (production's text is "N of M seconds, estimated total", `app/src/lab/LabApp.tsx:8749-8760` — keep that wording) | Present and correct in both states |
| A3 | Keyboard reaches everything | `Tab` from the top of the page through every control in visual order; `Shift+Tab` back; `Escape` closes the topmost panel or card and returns focus to the control that opened it | No control skipped; no focus trap except inside a modal sheet; focus returns |
| A4 | Focus is visible | After `Tab`, the focused element matches `:focus-visible` and has the focus ring from `../tokens/tokens.css` (frame F304) | Computed outline or box-shadow equals the token |
| A5 | Text contrast | A 20-line WCAG contrast function in the script, on the computed colour and background of every text element with a `data-testid` | Body and UI text ≥ 4.5:1; text of 24 px and larger ≥ 3:1. **Exception by owner decision:** the resting AI layer (AI margin numbers, collapsed AI notes, the first-visit hint) is deliberately pale (`../DESIGN-RULES.md` 2.5). Skip elements marked `data-kind="ai"` in their resting state, assert the exception by name, and do not raise their contrast. |
| A6 | Reduced motion | Open the context with `reducedMotion: 'reduce'`; run the opening, a page turn and a panel opening | No transform animation longer than 1 ms; pages cross-fade (frame F305); nothing is unreachable |
| A7 | Text sizes | The `largest` and `smallest` runs of `compare.cjs --audit-all` (`COMPARE.md` § 9) | The command prints `audit: 0 problem(s) in 3 runs`. A problem is an element with a test id clipped by its container or by the window, or two text boxes in the same container that intersect. A card or panel lying over the page is not an overlap. The table in `COMPARE.md` § 9 says exactly when each is counted (frames F306, F307) |
| A8 | Touch targets on phone layouts | Bounding box of every control | At least 44×44 CSS px, or the size `../tokens/measurements.md` gives when it is smaller by design (then assert that size exactly and list the control in `../PROGRESS.md`) |
| A9 | Landmarks and headings | One `main`; the header is `banner` or a labelled `navigation`; panels are `dialog` or `region` with a name; book text is not inside a control | Exactly as stated |
| A10 | Screen-reader order of book text | DOM order of paragraphs equals reading order in spread, margin and phone layouts; margin numbers do not interrupt a sentence for a screen reader (they are `aria-hidden` or come after the paragraph) | DOM text of a page equals the book's text for that page |

## 5. Performance budget

What exists: there is no Google Lighthouse run in this repository (the word "Lighthouse" in `verify.yml` is the book *To the Lighthouse*). Performance is guarded by:

| Existing guard | Where | Budget it holds |
|---|---|---|
| First-page module graph | `app/src/readerInitialGraph.test.ts` (unit) | Listed modules are reached only by `import()` |
| Chapter hand-off | `app/scripts/check-book-scroll-speed.mjs` (CI, `page-layout`) | Main thread held under 200 ms |
| Page-turn latency | `app/scripts/check-page-turn-latency.cjs` (on demand) | Prints latency per turn |
| Reader open speed | `app/scripts/check-shared-reader-speed.mjs` (on demand) | Prints time to ready |

What you add: `app/scripts/check-new-reader-speed.mjs`, run in CI in the new job (§ 7). It measures the old reader and the new reader **in the same run on the same machine** (so the budget is a ratio, not a number that depends on the runner), five times each, median, CPU throttled 4× through the DevTools protocol, phone viewport 390×844 and desktop 1440×900, Moby-Dick chapter 1 from the built `dist`.

| # | Measure | Budget (designer default) |
|---|---|---|
| V1 | Switch **off**: JavaScript and CSS requested before `data-reader-ready` | No request for the new reader's chunk (`app/scripts/check-new-reader-off.mjs`, `FLAG.md` § 6), and at most 15 KB gzip more in total than the commit before S0, at every slice. Measure on the two builds of `COMPARE.md` § 8 (the base commit on port 3211, the current build on port 3210): with the switch off, add up the gzip transfer sizes of every `.js` and `.css` response up to `data-reader-ready`, and take the difference. The number of files is not compared. The 15 KB is for the part that cannot be lazy: `newReaderFlag.ts`, the branch points in existing files, and the `nr.` rows of `READER_COPY`. Record the measured figure in `../PROGRESS.md` at every slice. |
| V2 | Switch **on**: extra gzip bytes before `data-reader-ready` (new chunk + new CSS) | ≤ 120 KB |
| V3 | Navigation start → `data-reader-ready="true"` | New ≤ old × 1.10 |
| V4 | Page turn: key press → next page painted (time to the first frame of the turn) | First frame within 100 ms; main thread never held longer than 50 ms during the turn animation |
| V5 | Opening a panel, card or the ribbon: click → first frame | Within 100 ms |
| V6 | Selection bar: mouse up → bar visible | Within 100 ms |
| V7 | Chapter hand-off (existing `check-book-scroll-speed.mjs` budget, re-targeted) | Main thread held under 200 ms |
| V8 | Opening motion (`../spec/MOTION.md`) on the throttled phone | No frame longer than 50 ms; total duration within ± 10 % of the specified duration |
| V9 | Engraved initial and cloth (`DATA.md` § 1–2) | The cloth needs no request (it is in the new-reader chunk). The initials table is one request of at most 100 KB gzip, made once per session, and the chapter opening never shifts when it arrives: the initial's box is reserved before the drawing loads. |

If a budget fails, fix the cause. Do not raise the budget; a budget you believe is wrong is a `../QUESTIONS.md` entry and stays red.

### Interface language

`app/src/i18n/readerCopy.test.ts:15-22` requires every row of `READER_COPY` (`app/src/i18n/readerCopy.ts:25`) to have an English and a Danish text, and `app/src/lab/LabApp.danishInterface.test.tsx` renders the reader in Danish. The redesign's copy exists in English only (`../README.md` § 6).

Rule:

1. Every new string of the new reader is a new row in `READER_COPY`, read through `readerText()` like every other reader string. There is no second copy table.
2. Write the English text in `en` and the same English text in `da`. Do not translate. Do not remove or weaken `readerCopy.test.ts` or `LabApp.danishInterface.test.tsx`.
3. Where the new reader words a string differently from production, add a new row and leave the old row as it is: the old reader still uses it. New rows have keys that start with `nr.` (designer default).
4. A reader whose interface is Danish therefore sees English for the new strings. List this in `../PROGRESS.md` → "For the owner".
5. Store no word in capitals. `readerCopy.test.ts:33-38` fails a `da` text that has a word of three or more capital letters, other than "PDF" and "AI". Where the screen shows capitals or small caps ("THE END", "SHARE AS IMAGE"), store the string in sentence case and let CSS set the case (`../states/STATES.md`, "Copy rules that hold in every frame", row Case).
6. Add a unit test `app/src/i18n/readerCopy.newReader.test.ts`: the English text of every `nr.` row appears in the package's copy list (the `copy[].text` strings with status `new` in `../states/states.json`, and the strings in `../spec/`), and its `da` text equals its `en` text. The comparison is letter for letter with capitals set aside (lower-case both sides; designer default), and only here: the copy list gives a string as the screen shows it, in lower case where the design has small caps and in capitals where it has capitals, while the row stores it in sentence case (item 5). The text checks of `compare.cjs` are exact, capitals included (`COMPARE.md` § 6, "Capitals and small caps").

## 6. What each slice adds

"Compare" means `compare.cjs --slice Sn` green: that command runs the frames whose `judged_in` field in `../states/states.json` is Sn, with an assertion file for every one of them (`COMPARE.md`). A frame whose `slice` is Sn and whose `judged_in` is a later slice is built in Sn as far as Sn's features go and is not part of Sn's Compare; `compare.cjs --home Sn` runs those frames for your own use and proves nothing. "Place cases" are rows of § 3. Every slice also re-runs all earlier slices' Compare and the old-reader baseline (`COMPARE.md` § 8, which has the commands). The baseline is 18 pictures of the old reader built from the commit the slice starts from; that build is made in a second working tree and served by the slice's own `serve.mjs` (`--dist`), so it needs no harness of its own, in S0 too. It is taken twice; a state that differs between the two takes has something unfrozen in it (a clock, an animation): freeze it in the baseline fixture and take the baseline again until two takes agree.

| Slice | Unit tests (Vitest, beside the code in `app/src/lab/newReader/`) | Browser checks (`app/scripts/`) |
|---|---|---|
| **S0** | `newReaderFlag.test.ts`; `storage.newReader.test.ts`; `readerInitialGraph.test.ts` extended; `readerCopy.newReader.test.ts`; token test: every custom property in `../tokens/tokens.css` exists in the app's token CSS with the same value, per theme | `check-new-reader-off.mjs` (`FLAG.md` § 8); `reader-states/fixtures.test.mjs` (`STATE-PAGE.md` § 8); `verify-bundle.cjs` guards (switch default; no `__tinctFixture` in `dist`); every one of the 351 fixtures validates (`validate-fixtures.mjs`), and every fixture of an app screen passes the boot check, `compare.cjs --boot`, whose last line is `boot: 0 of 342 fixture(s) failed the boot check` (the 9 `manual` frames are not app screens; the line before names them as skipped; `STATE-PAGE.md` § 8); the harness has written every canned file whose content the package gives: the `own/*.json` files (their content is in `canned_files` of `../states/states.json`) and `audio/silence.wav` (`STATE-PAGE.md` § 2), while the canned AI and chat answers, which you word from the frames, are each due in the slice that first judges a frame using it (`../SLICES.md`, S0 item 4); old-reader baseline green; P13, P14 |
| **S1** | Initial motif rule and fallback (`DATA.md` § 1); cloth table covers every registry book and Moby-Dick equals the rule (`DATA.md` § 2); header text builder (title · chapter · edition) for long names; progress foot text | Compare S1; `check-new-reader-place.mjs` P1, P2, P3, P9, P11, P12 in all three layouts; `check-new-reader-typeset.mjs`: copies of `check-shakespeare-layout`, `check-hyphenation-hardening`, `check-page-break-lines` cases against the new page (verse keeps lines, a play has no initial — frame F344, pages end on a filled line); A1–A4, A6, A9, A10 for S1 surfaces; V1–V4, V9 |
| **S2** | Contents model (rows, ✓ from `finished`, Bible levels); search result ordering; preference writes are additive (old reader reads a `tinct-lab-prefs` written by the new one, and the reverse) | Compare S2; place case P5 for every panel; `check-new-reader-panels.mjs`: each panel opens as the paper strip from its control, with its joins (`DESIGN-RULES.md` 9.2b) and in exactly the bar's colour (`DESIGN-RULES.md` 9.2c): for every open panel under a bar, desktop and phone, in a screenshot at device scale 1 the pixels 2px, 8px and 20px above the panel's top edge and the pixels 2px and 8px below it, taken at three x positions over the panel that hold no text or icon, are all identical (difference 0 in every channel), and the computed background colours of the bar, the panel and each `nr-panel-join` are equal; the joins: for every open desktop panel one `nr-panel-join` 16 by 16 px against each side of the panel that is not the window's edge, its top at the bar's bottom edge, and none on a side that is the window's edge; in a screenshot the pixel 4px outside the panel's side and 4px below the bar has the panel's colour, and the pixel 14px outside and 14px below does not. Owner ruling 9 Dec 2026 (owner round 1), scenario 5: the bar and every panel are `--nr-bar` (Book rgb(233,227,213), Dark rgb(34,35,39)), the bar has a 1px hairline the panel covers where they meet, so a panel's top edge and its joins' tops stand 1px above the bar's bottom edge (y 55 on desktop), and the joins carry the hairline along their curve: their inner pixel is read 2px outside the side and 2–3px below the panel's top edge. Each panel closes on `Escape`, outside click and its own control, focus returns; A1–A5, A7, A8 for panels; V5 |
| **S3** | Highlight strength and colour stored as additive fields, old reader still shows the highlight; margin-number ordering; undo window; share-image text | Compare S3; P5 for the selection bar and every card; `check-new-reader-marking.mjs`: select → highlight → note → remove → undo, in three layouts, highlights survive reload and edition switch between aligned editions (`check-opening-highlights.cjs`, `cross-chapter-highlights.yml` cases re-targeted); V6 |
| **S4** | Allowance and guest-limit text from fractions (`DATA.md` § 8); streaming reducer (waiting → streaming → done → error); chat is book-scoped (`AGENTS.md:322`) | Compare S4; P5, P6 for cards, chat and Talk; `check-new-reader-ai.mjs` with canned answers only: each action renders, a failed answer shows its notice and a retry, the eleventh guest action gets the quiet line where it was asked, the typed question stays in the field and no account sheet opens (frame F275; `../DESIGN-RULES.md` 12.3), `used_up` pauses AI and reading carries on; assert **zero** requests left the page for an AI host (`window.__tinctStates.blocked` empty and Playwright saw no external request) |
| **S5** | Time text `m:ss / m:ss` from the timeline (`DATA.md` § 4); skip amounts 30 s desktop, 15 s phone; the eleven speeds 0.5× to 3× in steps of 0.25 (`../ERRATA.md`) | Compare S5; P10 and P5 for the ribbon; `check-new-reader-audio.mjs`: copies of `check-listen-keeps-place`, `check-listen-from-here`, `check-inline-audio-loading`, `check-audio-spread` cases with the switch on, silent media stub; chapter-end rest and continuation; guest trial end |
| **S6** | The End figures and their omission rules (`DATA.md` § 5); "continue from" and "back to reading" line builders; title-page data (difficulty dots, `DATA.md` § 3) | Compare S6; P12 and P8 with a slow and a hanging `/api/lab-position` ("finding your place"); `check-new-reader-opening.mjs`: library → opening motion → the landing (the title page facing chapter 1; the phone on chapter 1), the last frame of the motion against the reader's first (pixel diff, spread and phone, Light and Dark), a book already begun opening at its place with no title page, the switch off, reduced motion, frame timing reported (owner ruling 9 Dec 2026, owner round 1, item 11); V8 |
| **S7** | Edition-switch note (`DATA.md` § 6); Bible reference parsing reuse; own-book and PDF adapters render through the same new components | Compare S7; P4 and P7; copies of `check-compare-pair-kept`, `check-shared-reader-pdf-original`, `check-free-mode-t-menu` cases with the switch on; tablet layouts in P2; `compare.cjs --audit-all` (`COMPARE.md` § 9) printing `audit: 0 problem(s) in 3 runs`; the full A1–A10 and V1–V9 over every surface |

The default desktop layouts (owner ruling, Anders, 10 Dec 2026; `../DESIGN-RULES.md` 4.1, 4.1a): `labDesktopLayout.test.ts` and `openingScene.newReader.test.ts` (unit); `check-new-reader-default-layouts.mjs` (a fresh desktop reader opens a library book in the spread and an own PDF in the margin reader on its original pages; a stored choice wins in both; Aa lists Two-page first; the place is kept) and `check-new-reader-opening.mjs` case 1c (a fresh desktop reader lands with the two-page opening).

## 7. Wiring the new checks into CI (slice S0)

1. `scripts/ci-suites.mjs`: add `'newreader'` to `SUITES` (`:14`) and a rule so that `app/scripts/check-new-reader-*.mjs`, `app/scripts/reader-states/**` and `docs/design/reader-redesign/**` (other than `.md` and pictures) run the `newreader` suite. Changes under `app/src/lab/` already run everything, and so does any file the rules do not classify (`ci-suites.mjs:66-67`). Update `scripts/ci-suites.test.mjs` to match (it is run by the `app` job).
2. `.github/workflows/verify.yml`, four edits (line numbers are of that file at commit `19b8f1e`):
   1. In the job `changes`, add the output `newreader: ${{ steps.suites.outputs.newreader }}` beside the eight that are there (`:33-40`). Without it the new job is skipped on every run and `ci-summary` stays green.
   2. Add one job named `new-reader`. Its pattern is the existing job `reader-panels` (`:100-139`), which you do not change: `needs: changes`, `if: ${{ needs.changes.outputs.newreader == 'true' }}`, `runs-on: ubuntu-24.04`, `timeout-minutes: 60`, default working directory `app`, `actions/checkout@v4` with `fetch-depth: 2`, then `./.github/actions/prepare` with `id: prepare`. Its steps, each with the `if:` the steps of `reader-panels` carry: `node --test scripts/reader-states/fixtures.test.mjs`; `node scripts/check-new-reader-off.mjs`; one step per other `check-new-reader-*.mjs` script that exists so far (§ 6); then the compare steps of `COMPARE.md` § 10, copied as written there. The last step uploads `app/artifacts/new-reader` and the folders your checks write under `app/artifacts/`.
   3. Add `new-reader` to the `needs` of `ci-summary` (`:490`).
   4. In `ci-summary`'s judging step add `'new-reader': on('newreader')` to `carries` (`:503-504`), so that a skipped `new-reader` job fails the summary whenever the change needed it.
   5. The first three steps of the job `new-reader` are the package checks of `../README.md` § 9, run from the repository root (`working-directory: .`): `python3 -I docs/design/reader-redesign/build/check/check-refs.py`, `node docs/design/reader-redesign/build/check/validate-fixtures.mjs` and `python3 -I docs/design/reader-redesign/build/check/make-states-md.py --check`. Each must exit with status 0 (`../SLICES.md`, S0 acceptance 5).

   This is the only CI job the redesign adds, and `new-reader` is its only name (`COMPARE.md` § 10 and `FLAG.md` § 8 use the same).
3. Do not add the new checks to `.github/workflows/deploy.yml`'s production groups: production is built with the switch off, and the state page does not exist there. What runs against production after a release is in `RELEASE.md` § 4.

Changing `.github/` runs every suite (`ci-suites.mjs:22`); that is expected.

## 8. Before you say a slice is done

| Check | Command or place | Must be |
|---|---|---|
| Unit tests | `cd app && npm test` | 0 failures |
| Build and bundle | `npm run build && npm run verify-bundle` | Pass; read the output for stack traces even when the exit code is 0 |
| Build from committed files only | `git stash -u && npm run build && git stash pop` | Pass (an untracked file that `src/` imports breaks the release build) |
| Compare, this slice and all earlier ones | `compare.cjs --slice Sn` for this slice and each earlier one (`COMPARE.md` § 2) | 0 fail; the contact sheet committed as `docs/design/reader-redesign/progress/contact-S<n>.jpg` |
| Old reader unchanged | `COMPARE.md` § 8, the procedure | Its three lines: `saved 18 screenshot(s)`, then `18 pass, 0 fail, 0 manual` for the second take and again for this build against the baseline; the base commit's hash in `../PROGRESS.md` |
| New checks of the slice (§ 6) | `node scripts/check-new-reader-*.mjs` | Pass |
| Position group | § 3 command, plus `check-new-reader-place.mjs` | Pass |
| `ci-summary` and the § 2 workflows on the pull request | GitHub | Green |
| After release | `RELEASE.md` § 4 | Green on production |
