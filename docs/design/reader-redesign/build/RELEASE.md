# Release — getting each slice to production, switched off

What this file is: the loop you follow to release each slice: branch, pull request, CI, the release itself, checks on production, rollback, and what "done" means.
When to read it: before the first pull request of slice S0, and at the end of every slice (`../SLICES.md` acceptance 7).
It follows the repository's own rules. `AGENTS.md` on `origin/main` is the repository's rulebook. `CLAUDE.md` on `origin/main` is a short file that points to `AGENTS.md`; three of its sections add rules for this work: "Hard bans", "Working rules" and "Reading-position invariants". The package branch carries an older, longer `CLAUDE.md`; it is not the rulebook, and the first-day checkout does not bring it across (`../README.md` § 9). Where this file and `AGENTS.md` differ, `AGENTS.md` wins and you note the difference in `../QUESTIONS.md`.

Facts below were read from `origin/main` at commit `19b8f1e` (3 Dec 2026). `AGENTS.md` changes often: re-read its "Hard Rules" and "Deploy flow" sections before your first release.

## 0. What you need before you can release, and what to do without it

Check these four on the first day (`../README.md` § 9). Releasing needs all four.

| You need | Used for |
|---|---|
| The right to push branches and to merge pull requests into `main` | § 3 steps 5 and 8 |
| Sight of the `deploy` workflow's result (the GitHub Actions run and its jobs) | § 3 step 9 |
| Three production test accounts: a guest (no account), a free account and a premium account. `app/scripts/lib/testAccounts.cjs` makes and deletes the two signed-in ones; it needs the service credentials in your environment | § 4 checks R6–R9; the final read-through (`../SLICES.md`, whole-project acceptance 4) |
| The right to dispatch `.github/workflows/android-apk.yml` | § 3 step 11 |

If one of them is missing, that is not a reason to stop and not a question to ask:

1. Build every slice and prove it on the state page: every acceptance item of `../SLICES.md` except item 7.
2. Open the slice's pull request if you can push; do not merge.
3. Mark the slice "ready, waiting for release" in `../PROGRESS.md` and name the missing item in "For the owner".
4. Go on with the next slice on a branch cut from this slice's branch (§ 10).

## 1. How releases work in this repository today

| Fact | Source |
|---|---|
| **A merge to `main` is the release.** `.github/workflows/deploy.yml` runs on every push to `main`. There is no separate deploy step. | `AGENTS.md` "Deploy flow"; `deploy.yml:1-63` |
| **Every release needs the owner's go-ahead**, given per release bucket (for this project it is given in advance: § 2). The only exception is a clear P0 fix (readers blocked, data or reading position lost, signed-in readers on the landing page). | `AGENTS.md` Hard Rules, "Ask before every release; release in buckets (Anders, 20 Nov 2026)". `CLAUDE.md` "Deploy" says the same. |
| Ready work waits in a **release bucket**: pull requests with green CI, listed for the owner with what each changes and its risk. One bucket ships at a time, never while a deploy runs. | Same rule |
| There is **no preview or staging address**. Cloudflare gives no preview URL to a Worker with Durable Objects, and Tinct's Worker has four. The first place a build can be tried on the real domain is production. | `AGENTS.md` "Deploy flow", step 2 and the note after step 9 |
| The deploy workflow records the version now live, deploys, runs acceptance groups against production side by side, and **rolls back automatically** if any fails (the run still ends red). | `deploy.yml` groups at `:474-476`: `reader-panels`, `page-layout`, `layout-and-source`, `publication`, `audio-smoke`, `library`, `production`; `rollback` job near `:835` |
| Releases are serialized: one at a time; after a burst of merges only the newest commit deploys. | `deploy.yml:73-75` (`concurrency: deploy-tinct-production`) |
| While `app/release/shared-reader-rollout.json` is `{"phase":"repair-pending"}` (it is, today) every push to `main` builds with `VITE_SHARED_READER_DEFAULT=1`, and a local `npm run deploy` is refused by `app/scripts/release-tools.cjs:76-96` (`assertReleaseCommand`). | `deploy.yml:212,263-265`; `app/scripts/check-release-activation.mjs:7-13` |
| `npm run deploy` from `app/` exists only for the Durable Object migration fallback and emergencies. **Never run raw `wrangler`** (deploy, versions, rollback). | `AGENTS.md` Hard Rules; `app/package.json:17` |
| The Android app carries its own copy of the web files. A website release does not change it. | `app/capacitor.config.ts` (`webDir: 'dist'`) |
| Development must not call Anthropic APIs. | `AGENTS.md` Hard Rules; `CLAUDE.md` "Hard bans" |

Consequence for this project: the switch (`FLAG.md`) is what makes releasing safe, and the owner's go-ahead is what makes releasing allowed.

## 2. The owner's go-ahead

Releases of this project are "dark": the switch is off for everyone, and `FLAG.md` § 6 proves the old reader is unchanged. The owner gave a standing go-ahead for exactly that kind of release on 7 December 2026.

1. The go-ahead is approval 1 in `../OWNER-APPROVALS.md`. It is also a row in `DECISIONS.md` (repository root), dated 2026-12-07, whose Decision text starts **"Reader redesign: switch-off releases are approved in advance"**.
2. Before your first merge, check that the row is in `DECISIONS.md` on your branch. If it is not, copy both rows from `../OWNER-APPROVALS.md` into it unchanged, in the pull request of slice S0 (`../README.md` § 9). They are the owner's words, not yours.
3. Each slice's release then needs no further question. You still follow every step of § 3 and still never release while a deploy is running.
4. The standing go-ahead never covers: turning the switch on by default, removing the old reader, an Android Play release, a database change, a new dependency, a privacy-notice change, or any pull request in which the old-reader baseline (`COMPARE.md` § 8) is not 18 of 18. Each of those is the owner's decision every time.

## 3. The loop for one slice

| Step | What you do | Done when |
|---|---|---|
| 1. Branch | `git switch -c reader-redesign/s<N>-<two-words>` from the newest `main` (or from the previous slice's branch if that slice is not merged yet). One branch per slice. Use `git -C <repo root> …`; never `cd <path> && git …`. | Branch exists |
| 2. Baseline | Take the old-reader "before" snapshot on the base commit (`COMPARE.md` § 8). | 18 screenshots saved |
| 3. Build the slice | Against the state page, frame by frame. Commit when the build passes and the change is verified locally. Small commits; each one builds. | Slice acceptance 1–3, 5, 8 in `../SLICES.md` |
| 4. Verify locally | The table in `TESTS.md` § 8, top to bottom. Then open the built reader yourself (`node scripts/reader-states/serve.mjs`, and the plain `/reader` with stubs) with the switch on and off, desktop and phone viewport, and use the slice's features. "Verification means running it" (`CLAUDE.md` "Working rules"). | Every row passes; you looked |
| 5. Pull request | One pull request per slice into `main`, squash merge. Title: `Reader redesign S<N>: <name> (switch off)`. Do not write `@name` mentions. Body: what the slice adds behind the switch; the compare totals (pass / fail / manual) with the report artifact; the old-reader baseline result; new tests; every accepted difference; every `../QUESTIONS.md` entry of the slice; "Changes for readers with the switch off: none." | Opened |
| 6. CI | Wait for `ci-summary` and the path-triggered workflows (`TESTS.md` § 1–2). Fix failures in the branch. Never merge red. Never re-run a failing check hoping it passes without reading why it failed. | All green |
| 7. Privacy and decisions | § 7 and § 8 below, in the same pull request. | Checked, logged |
| 8. Release | With the go-ahead of § 2: check that no `deploy` run is in progress (`gh api repos/<owner>/<repo>/actions/workflows/deploy.yml/runs?per_page=5`), update the branch to the newest `main`, wait for green again, then squash-merge. The merge is the release. | Merged |
| 9. Watch the deploy | Follow the `deploy` run the merge started until it **concludes**. It is live only when every `checks` group is green and the `rollback` job was skipped. Do not report a release from fetching production pages alone (`AGENTS.md` Completion checklist 4: on 19 Nov 2026 pages fetched minutes before an automatic rollback were reported as live). | Run green, rollback skipped |
| 10. Check production | § 4. | All rows pass |
| 11. Android review build | Dispatch `.github/workflows/android-apk.yml` on the merge commit (`FLAG.md` § 4). | Artifact link saved |
| 12. Record | In `../PROGRESS.md` under the slice: pull request, merge commit, deploy run link, bundle file name (`assets/index-<hash>.js`), production checks done, screenshots, APK artifact link, accepted differences. Update `SESSION.md` (repository root) at the end of the working session. | Written |

A slice may ship as more than one pull request if it is large; then each pull request follows steps 5–10 and each leaves `main` releasable with the switch off.

Do not batch slices into one release, and do not release two redesign pull requests while one deploy runs: with one change per release, an automatic rollback points at one cause.

## 4. Checks on production after each release

Production is built with the switch off. You check both positions.

Rules for anything you run against `https://tinct.app`:

1. Headless, muted, isolated browser context (`AGENTS.md` Hard Rules).
2. Mark the browser as Tinct's own traffic: `markInternal` from `app/scripts/lib/internalTraffic.cjs` (sets `tinct:internal`, adds `x-tinct-check: 1`).
3. No real person's account. Signed-in checks use a test account from `app/scripts/lib/testAccounts.cjs` (`qa-<label>-<random>@test.tinct.app`) and delete it afterwards.
4. **Stub the AI, Talk and narration routes in the browser** (`page.route` for `/api/lab-chat`, `/api/chat`, `/api/lab-chapter-notes`, `/api/lab-catch-up`, `/api/lab-recap`, `/api/lab-voice-*`, `/api/voice-session`, `/api/narration/*`, `/api/dictation`) with the same canned answers the state page uses. The page, its assets, the Worker's HTML, book text, covers and position sync are real; nothing that costs money is called. The deploy workflow's own checks do the same.
5. Do not tell the owner to verify production for you (`AGENTS.md` Completion checklist).

| # | Check | Switch | How | Pass |
|---|---|---|---|---|
| R1 | The deploy's own acceptance | off | Step 9 above | Green, no rollback |
| R2 | Smoke test | off | Runs inside the deploy (`app/scripts/smoke-test.sh`). Re-run by hand only if the run was interrupted: `cd app && ./scripts/smoke-test.sh https://tinct.app` | All checks pass |
| R3 | The new bundle is what is served | off | Fetch `https://tinct.app/reader`, read the `assets/index-<hash>.js` name, compare with the deploy run's build output | Same hash |
| R4 | Old reader untouched | off | `node scripts/check-new-reader-off.mjs` with `TINCT_ORIGIN=https://tinct.app` (the script takes its origin from `TINCT_ORIGIN`, like the existing acceptance scripts, `deploy.yml:213-215`); desktop and phone | No `data-new-reader`; no new chunk requested; reader ready |
| R5 | New reader loads | on | Open `https://tinct.app/reader?newReader=1&layout=desktop` and `&layout=phone` (390×844) with the stubs of rule 4; wait for `[data-testid="lab-root"][data-new-reader="1"][data-reader-ready="true"]` | Ready, no page error, parameter gone from the address |
| R6 | The slice's features work on production | on | Run the slice's `check-new-reader-*.mjs` scripts with `TINCT_ORIGIN=https://tinct.app` and the stubs; then drive the slice's main path yourself once on desktop and once at phone size and save screenshots under `docs/design/reader-redesign/progress/s<N>/` | Pass; screenshots saved |
| R7 | The place survives on production | on, then off | With a test account: open a book, read to a known paragraph with the switch on, reload; set `newReader=0`, reload | Same paragraph both times |
| R8 | Sign-out keeps the switch | on | Sign the test account out | `tinct:new-reader` still `'1'`; reading keys gone |
| R9 | Clean up | — | Delete the test account (`deleteTestAccount`) | Deleted |

The compare script is **not** run against production: the state page does not exist there.

Project acceptance 4 in `../SLICES.md` (reading a whole chapter on production using explain, chat and audio) needs real AI answers and real narration, which cost money on the production API. The owner approved this spend on 7 December 2026 (`../OWNER-APPROVALS.md`, approval 2; the `DECISIONS.md` row text starts **"Reader redesign: final acceptance may use real AI and narration"**). Do the read-through with real calls, within this budget for the whole project: at most 20 AI actions, at most 6 minutes of narration, and at most one Talk session of 2 minutes. Set the internal mark so the cost is logged as check traffic (`app/public/lab/internal-traffic.js:4-5`). Everything else in the project — every compare run, every test, every slice check — uses the stubs of rule 4 and never a paid call. If the budget runs out before the read-through is complete, finish it with stubs and say so in `../PROGRESS.md` → "For the owner".

## 5. If something goes wrong

| Situation | Do |
|---|---|
| The deploy run rolled back by itself | Production is on the previous version. Report it with the failing check, release nothing else, fix on a branch, go through the loop again (`AGENTS.md` Completion checklist 4). |
| The deploy is green but you find the **old** reader broken afterwards | This is a P0 for real readers. Roll back first, diagnose second (`AGENTS.md` "Rollback"): revert the merge commit on `main` through a pull request and merge it (a P0 fix needs no prior go-ahead; tell the owner at once). If the Cloudflare token is in your environment, `cd app && npm run rollback` returns production to the previous version faster; then still revert on `main` so the next push does not bring the fault back. |
| The **new** reader is broken on production, old reader fine | Not a P0: only devices where the switch was turned on by hand can see it (the owner's, and your own test browser; `FLAG.md` § 4). Fix forward in the next pull request. Tell the owner in `../PROGRESS.md` which build to avoid testing. |
| A Durable Object migration or `app/wrangler.jsonc` change seems needed | It is not needed for this project. Stop and write a `../QUESTIONS.md` entry; Cloudflare cannot roll back across a migration (`AGENTS.md` "Rollback"). |
| Two attempts at the same bug failed | Follow `AGENTS.md` "Bug Fix Protocol" and `CLAUDE.md` "Working rules": stop, add logging at every stage, read the real browser console, write down what you tried. Do not try a third variation of the same idea. |
| CI is red for a reason that is not yours | Prove it on `main` (link the red run), note it in `../PROGRESS.md`, keep working; do not merge until `main` is green again. |

## 6. Making sure the owner sees the new build

The reader's service worker fetches `/reader` from the network on every navigation and uses its cached copy only when offline (`app/public/sw.js:151-169`); `app/src/utils/registerReaderOffline.ts` updates the worker and activates a waiting one. JavaScript and CSS files have content-hashed names. So a normal reload gets the new build. Two cases need care:

| Case | What to tell the owner (in `../PROGRESS.md` → "For the owner") |
|---|---|
| A tab that was already open before the release | "Close the tab and open `https://tinct.app/reader` again." |
| Anything that still looks old | In this order (`AGENTS.md` "Browser Cache Guidance For Anders"; `CLAUDE.md` "Browser cache advice"): 1. open a private or incognito window and go to `https://tinct.app/reader?newReader=1` (a private window has empty storage, so the address must carry the switch); 2. in Chrome with DevTools open, right-click the reload button → "Empty Cache and Hard Reload"; 3. in Safari, Develop → Empty Caches, then reload. **Never tell the owner to press Cmd+Shift+R**; his keyboard layout makes that shortcut unreliable. |
| The Android app | "Install the review build from this link" (the `tinct-android-review` artifact). The Play Store app does not change. |

So that the owner (and you) can tell which build is running without developer tools: with the switch on, put the build version (`__BUILD_VERSION__`, defined in `app/vite.config.ts:79-81`) as `data-build` on the reader root. It is an attribute, not visible text. In "For the owner", give the expected value for each release.

## 7. Privacy

`app/public/privacy.html` is binding on the code (`AGENTS.md` "Privacy", lines 98–161; `CLAUDE.md` "Data and privacy").

| If the slice … | Then |
|---|---|
| only changes how existing data is shown (layout, panels, cards, themes, The End page computed from existing records — `DATA.md` § 5) | No privacy step. Say "Privacy: no change to what is collected, stored or shared" in the pull request. |
| adds a preference or a per-device flag stored in the browser | Covered by the notice's browser-storage paragraph. Make sure sign-out treats it correctly (`FLAG.md` § 5, Data). No notice change. |
| stores a **new kind** of personal data, sends data to a **new provider**, keeps data **longer**, or shows a reader's data to **someone else** (for example a share that includes more than the reader chose) | Stop. This needs the owner (`AGENTS.md` Privacy: "new data categories or providers go to Anders"). Write the `../QUESTIONS.md` entry, build the slice without that part, and carry on. If the owner approves later: update `app/public/privacy.html` in the same pull request as the code, and extend the account export and deletion coverage (`app/src/worker/routes/adminAccounts.ts`, `docs/account-deletion.md`). |
| adds an analytics event or a property to one | That is new data about a reader's behaviour: same row as above. The redesign needs none; do not add any. In particular, do not record which reader (old or new) a person uses. |

The rule behind every row: nothing in this build records anything about a reader that production does not record today.

The design in this package was made to need no privacy-notice change. If you find you need one, you have probably taken a wrong turn; re-read `DATA.md`.

## 8. Logging decisions

`DECISIONS.md` (repository root) is the live decision log. Format: `| Date | Decision | Category | Escalated? | Reasoning |`. Categories: `architecture`, `design`, `content`, `deploy`, `delete`, `scope`, `external`, `spend`.

| When | Row |
|---|---|
| Slice S0 merged | `architecture` — "Reader redesign ships behind the device switch `tinct:new-reader` (`?newReader=1`), default off; see docs/design/reader-redesign/build/FLAG.md" — Escalated? No |
| Each slice released | `deploy` — "Reader redesign S<N> released switched off, commit <sha>" — Escalated? No |
| Every choice you made that a later session must not undo (a structural decision, a rule you derived) | `design` or `architecture`, with the `../QUESTIONS.md` id in Reasoning |
| Anything you escalated | The row, with Escalated? Yes |

Log at the moment of the decision, not at the end (`CLAUDE.md` "Decisions"). Day-to-day design questions go to `../QUESTIONS.md`, not `DECISIONS.md`; only decisions that bind future work go to both.

## 9. Android

| Question | Answer |
|---|---|
| Does a slice release change the Play Store app? | No. Nothing in this project publishes to Play until the owner orders the rollout (`FLAG.md` § 9, step R3). |
| How does the owner test in the app? | The review build with the switch on by default, installed beside the Play app (`FLAG.md` § 4). |
| What must every slice check for the app? | The `android-apk.yml` run on the slice's commit is green: it builds the native bundle (`npm run build:android`), runs `scripts/android/check-eink.mjs`, compiles the debug APK and runs `scripts/android/check-native.mjs` on an emulator, offline. |
| Native differences to respect | No service worker in the app (`registerReaderOffline` does not run on native); bundled assets, so no network for app files; safe-area insets; the hardware back button closes the topmost panel or card first, then leaves the book (same order as `Escape` on desktop); narration runs through `NativeNarrationService` (`app/android/app/src/main/AndroidManifest.xml`). The new reader must work with `CAPACITOR=true` builds: no absolute `https://tinct.app` asset URLs, no reliance on the service worker. |
| E-ink devices | The e-ink theme is a design theme (`../DESIGN-RULES.md` § 3; frames F320, F322). `eink-browser.yml` and `check-eink.mjs` must stay green; add the new reader's e-ink states to `check-new-reader-a11y.mjs` (no animation, no gradient that dithers). |

## 10. What "done" means

### A slice is done when

All eight acceptance items in `../SLICES.md` hold. In release terms, item 7 "Released dark" means: steps 1–12 of § 3 are complete, the deploy run is green with no rollback, checks R1–R9 pass, and `../PROGRESS.md` has the record. If a slice cannot be released yet (a deploy is running, `main` is red for a reason that is not yours, one of the four items of § 0 is missing, or the slice needs one of the decisions listed in § 2 point 4), the slice is "ready, waiting for release": everything except steps 8–11, the pull request green and in the bucket. Carry on with the next slice on a branch cut from this slice's branch; do the remaining steps for every waiting slice, one release at a time in slice order, as soon as the block is gone.

### The project is done when

1. Every item of "Acceptance — the whole project" in `../SLICES.md` holds.
2. All eight slices are released dark, in order, each with its own green deploy.
3. On production with the switch off: the old-reader checks pass and the bundle-size measure V1 (`TESTS.md` § 5) is within budget against the commit before S0.
4. On production with the switch on: R5–R8 pass for every slice's features on the final build.
5. The final Android review build is linked.
6. `../PROGRESS.md` ends with "For the owner": how to turn the switch on per device (copy the table from `FLAG.md` § 4), how to be sure of seeing the newest build (§ 6), the ten things most worth looking at, every accepted difference, the `../QUESTIONS.md` entries sorted by how much the owner is likely to care, what R1 of the rollout will change for readers beyond looks (`FLAG.md` § 9), and any release still waiting, with the reason.
7. `DECISIONS.md` and `SESSION.md` (repository root) are up to date.

You do not turn the switch on for readers, you do not remove the old reader, and you do not publish the Android app. You report that the work is ready for the owner's test.
