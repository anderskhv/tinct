# Coder brief: fast dark iteration, agent autonomy, markdown cleanup

**What changes:**
- Dark work (behind a flag, off for users) gets a light check per push, the full battery nightly, and one full run at "design approved".
- Agents decide alone about obsolete tests and ask Anders only about real risks.
- AGENTS.md becomes one short, current rulebook.

**Do not change release approval rules.** Anders's go-ahead per release still applies (AGENTS.md:83), except a clear P0 fix. Every merge to `main` is a release, so ship this work as 3 trains (one per phase), each with his go-ahead.

Line numbers are for `main` as of 11 Dec 2026. Snippets are untested; each step's acceptance check is the test.

## Phase 0: do first

0.1 **Run the old-reader guard by hand, three ways.** It has never run: `verify.yml:664` fires only on `reader-redesign/` branches. Run the block at `verify.yml:666-675` in the cloud environment, or in `~/Developer/Tinct` (it has book data), with these bases:
- **(a) harness:** `main^` against `main`;
- **(b)** one recent `nr/` PR: its merge base against its head;
- **(c) drift already merged:** the last `main` commit before slice S0 against `main`.

**Accept:** one message to Anders with the three results. For (c), name the PR behind each differing state. A difference from a non-redesign PR is information, not a breach.

0.2 **Don't touch the x-tinct-check tests alone.** These assert the bypass:
- `worker.voiceGuestTrial.test.ts:146-150`
- `worker.narrationListenTrial.test.ts:283-290`
- `worker.aiLedger.test.ts:170-174, :398-403`
- `worker.events.test.ts:193-200`
- `worker.social.test.ts:971`

Rewrite them only together with the security fix (`tinct-security-review.md`), after ask item 2. Add them to the protected list only after that.

## Phase 1: CI lanes

**Per push**

1.1 **Production reader flags in CI builds.** `.github/actions/prepare/action.yml:22` sets both reader flags from `app/release/*.json` (Appendix E1).
- **Accept:** verify-bundle passes on a PR, shared reader ON and new reader OFF. Fix any check that turns red, in the same PR.

1.2 **Registry `app/release/dark-features.json`** (Appendix E2). It is the truth; each rollout file's `phase` decides.
- **Accept:** `ci-suites.test.mjs` loads it.

1.3 **New `app/scripts/reader-states/suite.mjs`.** Every step at `verify.yml:511-519` and `:536-662` as `{name, group, cmd}`.
- Groups: `guard` (package checks, fixtures, `check-new-reader-off`, `check-new-reader-place`, `compare --boot`), `full` (the rest), `quarantine`.
- Supports `--shard n/4`, prints `::group::` per check, and writes a timing table to the step summary.
- **Accept:** the PR body diffs the step names; none lost.

1.4 **`verify.yml:498-683`.** Replace `new-reader` with:
- `nr-guard` (`--group guard`);
- `old-reader-unchanged` (the `:663-675` block, fonts `:527-535`, **no** `startsWith`);
- `nr-full` (`--group full`).

Add all three to `ci-summary` `needs` and `carries` (`:687`, `:700-701`).
- **Accept:** on a dark-only PR, `nr-full` is skipped as "not needed" and the other two are green.

1.5 **Lanes in `scripts/ci-suites.mjs`** (Appendix E3). `laneFor` runs first in `suitesFor` (`:68-78`). Add suites `darkguard`, `oldunchanged`, `nrfull` at `:14`, and print `lane=`.

| Lane | Changed files | Jobs |
|-|-|-|
| dark-only | All owned, or docs | `app`, `publication`, `reading-benchmark`, `nr-guard`, `old-reader-unchanged` |
| dark+shared | Owned plus others, none never-light | The above, plus `reader-panels`, `library`, `profile-flow-sql`, `page-layout`, `audio-and-menu` |
| full | Any never-light file, or none owned | Today's table plus `nr-guard`; no `nr-full` while the feature is dark |

Labels can only raise the level:
- `full-ci` runs everything.
- `changes-old-reader` runs the full lane without `old-reader-unchanged`. That release is outside the 7 Dec approval.

Read labels from `PR_LABELS` (`toJSON(github.event.pull_request.labels.*.name)`). Don't add `labeled` triggers: any label change would cancel the run.
- **Accept:** `ci-suites.test.mjs` covers the study's 12 merges:
  - `03dde2d7` (`labReaderHandoff.ts`) → full;
  - `2b4a8713` → dark+shared;
  - `efa12926` → full;
  - phase `released` → no dark lane;
  - `full-ci` raises.

1.6 **Margin gate.** `ci-suites.mjs:27`: replace `FULL` with `SUITES.filter(s => s !== 'margin')`.
- **Accept:** `--files app/src/lab/LabApp.tsx` prints `margin=false`.

1.7 **Lanes on push, and verify once per tree.**
- `ci-suites.mjs:80-84`: on push, diff `$GITHUB_EVENT_BEFORE..HEAD`, or run everything if `before` isn't an ancestor. Narrow PR and push at `:89-91`.
- In `changes`, skip every job when a **successful `verify.yml` run of this repo** recorded this tree. Reuse the filter at `deploy.yml:113-118`, not an artifact count.
- Add `actions: read` (`:20-21`), and `skip != 'true'` in every job's `if` (including `:62`, `:403`, `:457`).
- Write `lane=` as line 2 of `verified-tree.txt` (`:719`). Remove `:14-15`.
- **Accept:** after a green, up-to-date PR merges, the push run takes under 3 min. The second merge of a burst runs its lane. Deploy still takes "CI once".

1.8 **Dark-only merges skip the gate wait.**
- `release-lane.mjs:27-39` returns `lane=dark` for dark-only.
- `deploy.yml:155`: `grep -Eqx 'lane=(page|dark)'`; reword `:157-159`.
- `deploy.yml:174-181` unchanged.
- **Accept:** `release-lane.test.mjs` has a dark-only case and a dark+shared case.

1.9 **Production switch check.** In the `production` group of `deploy.yml` (near `:667`), add `bash scripts/retry-once.sh node scripts/check-new-reader-off.mjs`.
- **Accept:** green on the next deploy.

1.10 **Side workflows.**
- Delete `shakespeare-speakers.yml:11-19` (the push leg).
- Drop `macos-14` at `reader-spread.yml:20`.
- Add `'!app/src/lab/newReader/**'` to the PR paths of `shakespeare-speakers`, `reader-spread` and `verify-chapter-preview`.
- Add `concurrency` with `cancel-in-progress` to the 19 PR workflows that lack it.
- Delete the 15 campaign workflows and their scripts and tests (review §3b).
- **Accept:** `grep -rn "cursor/\|codex/" .github` returns 0; `actionlint` clean.

Expected (inferred from measured job times):

| Lane | Wall | Job-min |
|-|-|-|
| dark-only | about 11 min | about 30 |
| dark+shared, or full while dark | about 14 min | about 95 |
| today | 37.6 min | about 145 |

**Nightly**

1.11 **Keep the cron at `verify.yml:16-18`** (everything on `main`, including `nr-full`). Add `.github/workflows/nightly.yml` at 04:30 UTC (Appendix E4). It:
- dispatches `verify.yml` with no inputs on open PRs whose last run recorded a dark lane;
- runs the post-deploy scripts against `https://tinct.app`, plus all Shakespeare editions;
- runs quarantined tests, report-only;
- keeps **one** `nightly` issue (job, step, link, "red since <date>"), closed on the next green night. No job waits on another run.
- **Accept:** a dispatch on a red branch opens the issue; a green one closes it.

**Release candidate** (only after Anders says "design approved")

1.12 **RC prep and run.**
- (a) Shard `nr-full` 4 ways (`--shard N/4`, balanced by timings). After the flip it is the per-PR reader suite.
- (b) Branch `rc/new-reader-on` with **only the flip**:
  - `new-reader-rollout.json` set to `"released"`;
  - `FLAG.md` §9 R1;
  - the two default tests.

  1.1 then builds the reader on, and `verify-bundle.cjs:171-174` passes. Never build it on with a flag while the registry says `dark`: that fails by design.
- (c) Pin old-reader checks to `newReader=0`. Don't retire them.
- (d) `gh workflow run verify.yml --ref rc/new-reader-on`, plus the dispatchable side workflows. Fix until green.
- **Accept:** one green full run, all shards. Then ask Anders, with:
  - the run links;
  - what readers will see (`FLAG.md` §9);
  - a date;
  - how rollback works.

**Flip and after**

1.13 **Flip** (only with his go-ahead).
- After `deploy.yml:266`, export `VITE_NEW_READER_DEFAULT=1` when the phase is `released`. Ship this in an earlier train; it is inert while the phase is `dark`.
- The 1.9 check asserts "on".
- Add group `new-reader-live` (`check-new-reader-production.mjs`) at `deploy.yml:474/:476`.
- Merge the RC.
- **Accept:** deploy green, rollback skipped.

1.14 **After the flip:**
- Keep the `newReader=0` checks for at least 14 days (`FLAG.md` §9). Removing the old reader and those checks is Anders's call.
- In that same change, drop `new-reader` from `dark-features.json`.

## Phase 2: agent rules

2.1 **Paste Appendix A** in place of `AGENTS.md:72-81` and `:357`, and `CLAUDE.md:67-69`.

2.2 **Ledger.** One file per entry, `app/test-ledger/YYYY-MM-DD-<slug>.tsv`, so there are no merge conflicts. Line format:

`date  test  update|quarantine|delete  reason  fails_on_main(y|n)  covered_by  commit/PR`

- Treat `app/test-ledger/` as docs in `ci-suites`.
- Quarantine a unit test with `it.skipIf(!process.env.RUN_QUARANTINED)` and `// quarantine: <file>`.
- Quarantine a browser check by moving it to `suite.mjs` group `quarantine`, which runs nightly.

2.3 **`app/protected-tests.txt`.** One path per line with its minimum `expect(` count (Appendix B). Never-light.

2.4 **`scripts/check-ledger.mjs` in the `app` job.** It fails on:
- (a) a quarantine marker with no ledger file;
- (b) a test or check deleted in the diff with no ledger file;
- (c) a quarantine older than 14 days;
- (d) a protected file that is missing, skipped, or below its `expect(` count.
- **Accept:** four fixture cases in `check-ledger.test.mjs`.

2.5 **Fix the rules in Appendix D** (26 rows, about 23 distinct rules). Do rows 1-2 first: they cause most of the "is this test still relevant?" questions.

2.6 **Nested rule files.**
- Delete `app/AGENTS.md`.
- Fold `qa/CLAUDE.md`'s edition format into `qa/AGENTS.md`, fix its paths, delete `qa/CLAUDE.md`.
- Merge `books/CLAUDE.md` into `books/AGENTS.md`, then set `books/CLAUDE.md` to `@AGENTS.md`.
- Rename `archive/old-docs/AGENTS.md` to `AGENTS.old.md`.
- **Accept:** the only rule files left (outside node_modules) are at the root, `qa/` and `books/`.

## Phase 3: markdown cleanup (one PR, one release)

3.1 **AGENTS.md to Appendix C:** ≤150 lines, about 3k tokens. Today it is 37 KB, about 9.2k tokens, and up to 16k with the files it points to.
- Deploy narrative (`:190-224`) → `docs/release.md`; staged steps (`:198-206`) → one sentence.
- Voice and Narration (`:242-295`) → their docs.
- Public URLs (`:297-303`) → `docs/public-urls.md`.
- **Accept:** `wc -l` ≤ 150, and the PR body maps every old section to its new home.

3.2 **`CLAUDE.md` = `@AGENTS.md`.** Move its SQL, design, cache and product sections into AGENTS.md.

3.3 **Apply `tinct-markdown-classification.tsv`.** It covers 381 files in the code-only copy: 165 archive, 26 archive later, 11 merge, 2 delete.
- `git mv` the archive set to `docs/archive/`.
- Root `archive/` → `docs/archive/old/`; `artifacts/` (174 run outputs) → `docs/archive/artifacts/`.
- `reader-redesign/progress/` waits until the old reader is removed.
- `books/` (748 files) is out of scope, apart from 2.6.

3.4 **Do not move:**
- `docs/terms-draft-2026-10-05.md`, `docs/margin/**`, `docs/design/approved-prefaces/*`;
- `docs/design/reader-redesign/**` (read by `check-refs.py`, `make-states-md.py` and tests);
- `docs/paste-text/cases/**` (fixtures), `app/public/**/ATTRIBUTION.md`;
- `docs/seo-chapter-pages-brief-2026-11-16.md` (3 code files cite it).

**Update in the same PR:**
- `verify.yml:76-77`;
- `check-docs.py:34` and `tinct-status.sh:34,73` (PIPELINES.md);
- `verify-bundle.cjs:77`;
- every citation the tsv `note` column flags.

3.5 **Delete 36 check scripts.** From the review's 72 "unreferenced" scripts, delete the 36 that nothing names. **Keep the 27 named in the redesign package.** Log them in one ledger file.

**Phase 3 accept:**
- `npm test`, `check-docs.py` and `check-refs.py` pass;
- `grep -rn` on each old path returns 0 outside `docs/archive`;
- `docs/archive/` is in a root `.ignore`.

## Ask the owner (one message, after Phase 0)

1. **The 7 Dec standing approval for switch-off releases** (`OWNER-APPROVALS.md:9`, `DECISIONS.md:852`) conflicts with "ask before every release" (AGENTS.md:83), and agents asked anyway (S6). Keep it or retire it? Extend it to future dark features?
   - **Recommended:** keep it for the new reader only. It covers dark-only and dark+shared trains with `old-reader-unchanged` green. Each future dark feature gets its own decision row.
   - **If retired:** every dark merge waits for you.
2. **x-tinct-check:** rewrite the 6 tests together with the security fix, so the header counts only for reserved test accounts? It touches auth. **Recommended:** yes.
3. **Delete the retired issue-report routes** (`worker.ts:513-523` plus 4 test files)? This also removes the filter injection. **Recommended:** yes, unless you use `/admin/issues` by hand.
4. **Remove the Cursor Cloud setup** (`.cursor/`, `AGENTS.md:25-42, :224`)? **Recommended:** yes.
5. **Go-ahead to release this work as 3 trains** (CI, rules, docs), each after a green full CI run? **Recommended:** yes. Step 1.12 onward waits for "design approved".

---

## Appendix A: paste into AGENTS.md

```markdown
## Deciding alone, and when to ask

Default: decide, do it, log it, keep going. Ask Anders only about the items under "Always ask".

### Tests: decide alone
You may update, quarantine or delete any test or check not in `app/protected-tests.txt`.
- **Your own diff made it fail:** it is not obsolete. Either the behaviour change is intended (update the test in
  the same PR and name the behaviour change in the PR body) or it is a bug (fix the code).
- **It fails on `main` too, is flaky (fails then passes on the same tree), or tests removed behaviour:**
  quarantine or delete it.
- Old-reader tests are not obsolete while the old reader ships or is the rollback reader (14 days after a flip at least).
- Log one file per change in `app/test-ledger/` (format in the file header). Quarantine lasts 14 days: then restore or
  delete. Quarantined tests run nightly, report-only.
- Adding `continue-on-error`, `|| true`, a retry or a looser tolerance to a gate counts as weakening: ledger entry,
  and for a protected test, ask.
- When you report CI green, say which lane ran (dark-only, dark+shared, full).
- Read open `nightly` issues at session start; fix or quarantine before new dark work.
- Dead code, routes, workflows and scripts that nothing reaches: delete them with their tests, one PR, ledger entry.

### Protected
Never weaken, skip or delete without asking: files in `app/protected-tests.txt` (security, auth, money, privacy,
reading position, the dark switch, release gates). Making them stricter needs no ask.

### Always ask
1. Auth, sessions, secrets, tokens, CI permissions, row-level security, any permission rule.
2. Paid AI or narration: spend, ceilings, limits, pools, a new provider or model, real-provider calls beyond an approved budget.
3. Deleting or migrating user data; database schema; payments, prices, Stripe.
4. What personal data is collected, where it goes, how long it is kept, who sees it (Privacy).
5. Weakening a protected test; editing `app/protected-tests.txt`, `app/release/*.json`, or removing entries from `NEVER_LIGHT`.
6. Turning a dark feature on for any reader but Anders; removing the feature it replaces.
7. Production releases: Anders's go-ahead per release, except a clear P0 fix (release, then tell him at once).
8. New runtime dependencies; a Durable Object migration; an Android Play release; removing a user-facing feature;
   changing the reading UX paradigm, pricing or content strategy.

### How to ask
One message, when everything not blocked is done. Header `Needs your decision (n)`; per item: the question in one
line, the options, your recommendation, and what stays in place if he says nothing. Silence is never yes. Keep
working on everything else. Never re-ask what is already approved.

### When stuck
Two failed attempts at a bug: stop guessing, instrument, write what you learned in the PR. Tell Anders only if it
blocks a release or is under "Always ask".
```

## Appendix B: starting `app/protected-tests.txt`

Record the current `expect(` count beside each path when creating the file.
- **Position and sync:**
  - `src/lab/labPosition*.test.ts`, `useLabPosition*.test.tsx`, `labReaderHandoff*.test.ts`;
  - `src/services/storage*.test.ts`, `supabaseStorage*.test.ts`, `labReadingYear.test.ts`.
- **Worker money, access and privacy:**
  - `worker.aiAllowance`, `worker.billing`, `worker.chatRateLimit`, `worker.chatGuestGates`, `worker.googleAuth`;
  - `worker.adminAccounts`, `worker.adminMetrics`, `worker.adminPositionHistory`, `worker.accountCards`;
  - `worker.regionGate*`, `worker.editionAudioHolds`, `worker.userBooks*`;
  - `src/worker/lib/*.test.ts`, `src/worker/routes/*.test.ts`, `scripts.internalTraffic.test.ts`.
- **Dark switch:** `readerInitialGraph.test.ts`, `lab/newReader/newReaderFlag.test.ts`, `services/storage.newReader.test.ts`, `scripts/check-new-reader-off.mjs`, `docs/design/reader-redesign/build/compare/old-reader.json`.
- **Release gates:** `scripts/verify-bundle.cjs`, `check-release-activation.mjs`, `check-sign-in.mjs`, `check-edition-holds-production.cjs`, `fixtures/profile-flow-grant.sql`.
- **Added only after the Phase 0.2 rewrite:** `worker.voiceGuestTrial`, `worker.narrationListenTrial`, `worker.aiLedger`, `worker.events`, `worker.social`.
- **Never added:** `worker.issueReview`, `worker.issueReports`, `worker.issueStatus`, `worker.adminIssues` (to be deleted).
- `scripts/ci-suites.test.mjs` and `release-lane.test.mjs`: protected against delete or skip only. Edits need a ledger entry, not an ask.

## Appendix C: target AGENTS.md (≤150 lines)

1. What Tinct is, where things are, Node 24.13 (`.nvmrc`), run npm from `app/` (10 lines)
2. Never: no Anthropic API in development, no raw `wrangler`, no `generate-editions.cjs`, no secrets or reader data in the repo, isolated muted browsers, test accounts plus `markInternal` (10)
3. Deciding alone, and when to ask (Appendix A) (40)
4. Releasing: go-ahead per release plus P0 (AGENTS.md:83 core, unchanged), trains, lanes and what each proves, done = deploy green with rollback skipped, rollback command, details in `docs/release.md` (15)
5. Reader and position invariants plus high-risk files (`:305-328`, nearly unchanged) (20)
6. Privacy commitments (`:114-141`, condensed) (20)
7. Working method: reproduce first, verification means running it, own books = library books, design-system pointer (8)
8. Talking to Anders: SQL hand-over format, cache advice, faithful mockups for UI work (8)
9. Pointers: `DECISIONS.md` (grep, never read whole), `app/release/dark-features.json`, `app/test-ledger/`, `app/protected-tests.txt`, `books/AGENTS.md`, `docs/cmo-memory.md` (marketing), audio/voice docs, `docs/account-deletion.md` (10)

**DECISIONS.md:**
- Add a "Standing rules" table at the top (the 20-30 rows still in force).
- Move rows older than 90 days to `docs/decisions/2026-H2.md`.
- From now on, log only owner rulings and rule changes.

## Appendix D: current rules to delete or replace

| # | Where | Now | Do |
|-|-|-|-|
| 1 | `CLAUDE.md:65` | "never change a test to match new behaviour" | Delete; Appendix A "your own diff" |
| 2 | `docs/design/reader-redesign/build/TESTS.md:9` | "Never change an existing test, check script or expected value to make a redesign pull request green" | "Protected and old-reader tests stay unchanged while the old reader ships; others follow AGENTS.md" |
| 3 | `app/AGENTS.md:16-20` | "deploy by default … Do not ask first … `npm run deploy`" | Delete the file |
| 4 | `app/AGENTS.md:31-35, 60` | high-risk list names deleted `App.tsx`, `useReadingPosition.ts` | Same file, deleted |
| 5 | `AGENTS.md:15` | "Use this file as the Codex source of truth" | Delete |
| 6 | `AGENTS.md:72-81` | the old "Approved work continues … Needs your decision" rule | Appendix A |
| 7 | `AGENTS.md:173` | "After those gates pass, release by merging to `main`" | "…the PR goes in the release bucket" |
| 8 | `AGENTS.md:166-173, :231` | local `npm run build` + `verify-bundle` before release | "CI is the gate. Locally: `npx vitest related <files>`; build only with book data" |
| 9 | `AGENTS.md:82` vs `build/RELEASE.md:72` | "release trains" vs "Do not batch slices" | Trains allowed; dark+shared merges one per deploy |
| 10 | `build/RELEASE.md:57` | branch `reader-redesign/s<N>-…` | Delete; the registry decides |
| 11 | `build/RELEASE.md:62` | "Never merge red" | Keep, and add "obsolete or flaky: AGENTS.md ledger" |
| 12 | `CLAUDE.md:61`, `AGENTS.md:338`, `build/RELEASE.md:110` | "two failed attempts … tell Anders" | Appendix A "When stuck" |
| 13 | `CLAUDE.md:67-69` vs `AGENTS.md:357` | two different ask lists | Appendix A "Always ask" |
| 14 | `AGENTS.md:328` | "write or run a focused regression before removing" | Scope to "the invariants above and their protected tests" |
| 15 | `AGENTS.md:52-54` | June pipeline doc "is the current high-level project pipeline" | Delete |
| 16 | `AGENTS.md:46` | "read `PIPELINES.md`" (last updated 24 Sep) | Delete; merge into BACKLOG.md |
| 17 | `CLAUDE.md:88` | "log decisions … including ones made alone" | Owner rulings and rule changes only |
| 18 | `build/RELEASE.md:68, :177`; `SESSION.md:4` | "update `SESSION.md`"; header April | Drop the step; merge SESSION.md into BACKLOG.md |
| 19 | `qa/CLAUDE.md:7, 11-14, 75` | "Group CEO"; paths under `Documents/Projects/Tinct` (forbidden by `AGENTS.md:27-34`) | 2.6 |
| 20 | `AGENTS.md:25-42, :224`; `verify.yml:14` | Cursor Cloud setup | Ask item 4 |
| 21 | `docs/shared-reader-consolidation-2026-10-23.md:76` | "Do not weaken tests or call them harmless without diagnosis" | Archive (3.3) |
| 22 | `AGENTS.md:233` | duplicated clause "a run cancelled as superseded …" | Delete the duplicate |
| 23 | `archive/old-docs/AGENTS.md` | a full old rulebook auto-loaded in that folder | 2.6 rename |
| 24 | `AGENTS.md:198-206` | staged-release steps that cannot run with Durable Objects | One sentence |
| 25 | `AGENTS.md:356` | "Mobile has five tabs: Read, Compare, Chat, Feed, Cast" | Check against `LabApp`; fix or delete |
| 26 | `OWNER-APPROVALS.md:9` vs `AGENTS.md:83` | standing approval vs ask-every-release | **Don't edit either.** Ask item 1 |

## Appendix E: snippets

**E1: prepare action, before `Build`**
```yaml
    - name: Production reader flags (app/release/*.json)
      shell: bash
      working-directory: app
      run: |
        p=$(node scripts/release-tools.cjs push-release-phase | sed 's/^phase=//')   # confirm it runs off main
        if [ "$p" = repair ] || [ "$p" = reader ]; then echo VITE_SHARED_READER_DEFAULT=1 >> "$GITHUB_ENV"; fi
        if [ "$(node -p "require('./release/new-reader-rollout.json').phase")" = released ]; then echo VITE_NEW_READER_DEFAULT=1 >> "$GITHUB_ENV"; fi
```

**E2: `app/release/dark-features.json`**
```json
{ "features": [ { "id": "new-reader", "rollout": "app/release/new-reader-rollout.json",
  "owned": ["^app/src/lab/newReader/", "^app/src/i18n/newReaderCopy/", "^app/src/.*\\.newReader\\.test\\.tsx?$",
            "^app/scripts/check-new-reader-[A-Za-z0-9-]+\\.mjs$", "^app/scripts/reader-states/",
            "^docs/design/reader-redesign/"] } ] }
```

**E3: `scripts/ci-suites.mjs`**
```js
const read = p => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'))
const DARK = read('app/release/dark-features.json').features.filter(f => read(f.rollout).phase === 'dark')
const OWNED = DARK.flatMap(f => f.owned.map(p => new RegExp(p)))
const DOCS = [/^[^/]+\.md$/, /^docs\/(?!margin\/).+\.(md|png|jpe?g|gif|svg|webp|txt)$/, /^app\/test-ledger\//]
export const NEVER_LIGHT = [/^\.github\//, /^scripts\//, /(^|\/)package(-lock)?\.json$/, /^supabase\//, /^app\/release\//,
  /^app\/(vite\.config|tsconfig|wrangler\.jsonc|index\.html|vitest)/, /^app\/src\/worker/, /^app\/public\/sw\.js$/,
  /^app\/public\/(privacy|landing)\.html$/, /^app\/scripts\/(lib\/|verify-bundle|release)/, /^app\/protected-tests\.txt$/,
  /^app\/src\/lab\/(labPosition|useLabPositionSync|labReaderHandoff|useLabReadingYear|labReadingYear|useLabHighlights|useLabListen)/,
  /^app\/src\/services\/(storage|supabaseStorage)/, /^app\/src\/.*(auth|billing|stripe|signIn)/i]
export function laneFor(files, labels = []) {
  if (labels.includes('full-ci')) return 'full'
  const code = files.filter(f => !DOCS.some(p => p.test(f)))
  const owned = code.filter(f => OWNED.some(p => p.test(f)))
  const rest = code.filter(f => !owned.includes(f))
  if (!owned.length || rest.some(f => NEVER_LIGHT.some(p => p.test(f)))) return 'full'
  if (labels.includes('changes-old-reader')) return 'full'
  return rest.length ? 'dark-shared' : 'dark-only'
}
```

**E4: `nightly.yml` skeleton**
- `on: schedule 30 4 * * *` and `workflow_dispatch`
- permissions: `contents: read`, `actions: write`, `issues: write`
- Jobs:
  - `dark-prs`: `gh pr list --state open --json headRefName`, then for each branch whose last verify run's `verified-tree.txt` says `lane=dark-*`: `gh workflow run verify.yml --ref <branch>`;
  - `live`: prepare (`build: 'false'`), then the post-deploy scripts with `TINCT_ORIGIN=https://tinct.app`;
  - `quarantine`: `RUN_QUARANTINED=1 npx vitest run`, `continue-on-error`;
  - `report` (`needs` all, `if: always()`): reads today's `verify` runs via `gh run list --created`, then opens, updates or closes the `nightly` issue.

**Not now:** a per-PR static preview on Cloudflare Pages. `app/public` alone has 18,923 files and Pages allows 20,000. It would need an assets-only Worker with a reduced book set, and a token: ask first.
