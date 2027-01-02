# Tinct Agent Instructions

## Automatic book-task routing — approved 2026-09-24

Requests to **add, onboard, prepare, translate, modernize or repair a book** activate the [content-only book workflow](books/BOOK-TASK-WORKFLOW.md), even when this session starts at the repository root. Read it and its required strategy references before editing. A request to add or finish a book is not authorization to change code, integrate the app, merge to main or deploy.

This is task-specific: Claude may implement and release code when Anders explicitly assigns a coding/release task, following current repository rules and serialized release ownership. Do not infer that assignment from a book request.

> **Language scope — 2026-09-21:** English is the current delivery strategy. Danish is no longer a launch, publication, translation, audio, QA or marketing requirement; older Danish tasks below are superseded. Keep future localization straightforward without starting another language rollout. See [the approved language strategy](STRATEGY.md#language-scope). Existing assets and historical findings are preserved; this note does not change shipped behavior.

## Scope

This repository is Tinct, a deep-reading platform for public-domain texts. It includes a React/Vite app, book edition data, QA tooling, Cloudflare deployment, Supabase auth/storage, Stripe billing, R2 audio, and Capacitor Android.

Use this file as the Codex source of truth. Older `CLAUDE.md` files may contain useful history, but they also include Claude-specific workflow rules that do not apply to Codex.

## Directories

- Git root: the current checkout root (`git rev-parse --show-toplevel`).
- App root: `app/` under that checkout.
- Book factory: `books/` under that checkout.
- QA tooling: `qa/` under that checkout.
- User-provided screenshots: `/Users/andershvelplund/Documents/Screenshots`. When Anders says to review or see screenshots, look there first.

### Cloud-first operation — approved September 16, 2026

New coding, tests, builds and generated assets belong in the Tinct cloud
coding environment. GitHub Actions remains the production release route.
The historical `/Users/andershvelplund/Documents/Projects/Tinct` tree and its
Documents siblings are preservation sources, not development destinations.
Do not install dependencies, build, fetch Git objects, create worktrees, or
write generated assets there. Read-only migration inspection and narrow
migration documentation updates are permitted. Do not delete historical files
until their unique contents and recovery have been verified.

For an explicitly needed local fallback, use the existing
`/Users/andershvelplund/Developer/Tinct` checkout outside iCloud; do not create
another full copy. A local fallback still requires the Mac to remain awake.
Existing tasks are not automatically migrated when a cloud environment is
created: preserve their unfinished work and resume it from remote branches.
Cloud setup and full migration are complete only after recorded remote
verification; do not infer completion from these instructions.

Run `git` commands from the repository root. Run `npm`, `npx`, Vite, and Wrangler commands from `app/`.

For a quick cross-workstream overview, read `PIPELINES.md` or run:

```bash
bash scripts/tinct-status.sh
```

For the post-travel resume plan across architecture, APK, SEO, and content,
read `docs/two-month-project-pipeline-2026-06-17.md` first. It is the current
high-level project pipeline as of the June 17, 2026 shutdown checkpoint.

For book publication/WIP inventory, do not answer from memory or stale markdown.
Run the current-file inventory instead:

```bash
python3 books/wip_inventory.py
python3 books/wip_inventory.py --audio   # when audio/R2 status matters
```

Interpretation rules:
- Published/live books are only entries in `app/src/data/bookRegistry.ts` `BOOKS`.
- Staged books are `Book` constants not included in `BOOKS`.
- Loose books are edition files with no registry constant.
- Ignore duplicate junk files such as `* 2.json` and `.bak` unless the app references them.

## Hard Rules

- Approved work continues through diagnosis, implementation, deployment, actual
  acceptance, correction of failures, and retest. Resume unfinished acceptance
  after interruptions and continue an approved reader queue without per-stage
  root or user handoffs. Routine environment repair and agent-created checkpoints
  are not user blockers. Stop only when the work is complete, an explicit budget
  or material token/spend limit is reached, or a genuine user decision or access
  dependency is required. Preserve scope, safety, pacing, and one serialized
  deployment owner. When a genuine blocker exists, every report to Anders includes
  a concise `Needs your decision` line with the concrete choice and recommendation;
  do not invent blockers or re-ask for already approved work.
- **One release owner, release trains (Anders, 3 Nov 2026).** Claude owns merging to `main` and dispatching deploys; any other agent (Codex included) pushes its branch or PR and leaves the release to Claude. Changes that are ready ship together in one release train (one CI run, one deploy), not one release per change. Since 13 Nov 2026 merging to `main` deploys by itself (Deploy flow below), so merging is the release decision: no dispatch is needed, and merges made while a deploy runs release together as the newest commit. A repair release accepts the version the last fully accepted repair release left live (deploy.yml `record-accepted`), so a waiting change no longer needs re-pinning after every release; the hand pin in `app/scripts/release-tools.cjs` still counts. Adding or changing a Worker secret or variable in the Cloudflare dashboard ("Add variables and deploy") makes a new live version that no release accepted, so the next repair release stops at "Require the accepted reader"; when that version serves the last accepted bundle unchanged, re-pin it there (9 Nov 2026, Google sign-in secrets).
- **Ask before every release; release in buckets (Anders, 20 Nov 2026; replaces "deploy-after-verify, do not ask first").** Merging to `main` deploys, so a merge needs Anders's go-ahead for that release. The only exception is a clear P0 bug fix (users blocked, data or reading position lost, signed-in users on the landing page): release it and tell him at once. Ready work waits in a release bucket: PRs whose CI is green, listed for Anders with what each changes and its risk; he says when a bucket ships. Release one bucket at a time, never while a deploy runs. After `npm run build` and `npm run verify-bundle` pass, the release is the merge: the GitHub Actions deploy workflow (Node 24.13.0) runs the release described under Deploy flow. `npm run deploy` from `app/` remains only for the migrations fallback and emergencies. Never run raw `wrangler` (deploy, versions, rollback); use the npm scripts. Never deploy from a dirty or unreconciled local checkout. Never deploy secrets. Never skip verify-bundle.
- Do not call Anthropic APIs during development. The production reader chat may use Claude, but development content generation must happen in the agent conversation and be written to files.
- Since 2026-10-08 Claude owns integration and publication as well as book
  content; Codex is retired. The notes below that address Codex now apply to
  the agent doing the coding/integration task.
- While Anders assigns content work to Claude, the coding agent owns code and technical
  pipelines only. It does not author or semantically approve translations,
  character copy, narration, or other book content.
- Do not run `generate-editions.cjs` for development work.
- Keep app, content, and audio work separated as described in `docs/workflow-boundaries.md`.
- Preserve user changes. Never revert, reset, or clean unrelated files unless Anders explicitly asks.
- Prefer narrow fixes over broad rewrites, especially in reader, pagination, sync, auth, billing, and storage code.
- If a change touches position, pagination, sync, or chapter navigation, trace the actual data flow before patching.
- Automated browser checks must use an isolated headless context with audio muted or disabled. Do not take focus, navigate shared personal browser tabs, request microphone access, or produce audible playback. Physical or audible UI testing requires an explicitly agreed testing window.

### Small spend never blocks (Anders, 2027-01-01)

"Never stop deploy because of small amounts, less than 50 USD." A cost under $50 (a check's API or service use, an eval through the `Claude (grant)` workflow, a raised check-only pool) needs no yes: spend it, finish the task or release, then tell Anders what it cost. Over $50, ask first. This does not lift the zero-Anthropic-spend rule for development outside the grant workflow, and reader- or guest-facing limits still need Anders.

## Privacy

The notice at `app/public/privacy.html` (tinct.app/privacy) is a promise to
readers; code must keep it true. Most work never touches it: books, editions,
narration text, reader layout, styling and navigation need no privacy check.
This section applies only when a change alters **what personal data is
collected, where it is sent, how long it is kept, or who can see it**.

When a change does that, keep the notice true in the same PR: if
`privacy.html` no longer describes what the code does (a new analytics field,
storage key holding reader data, email type or provider), update it and say so
in the PR body. Routine accuracy edits need no approval; a new category of
personal data, a new third party, or anything the notice calls significant goes
to Anders first (the notice promises readers an email about significant
changes).

Standing commitments (changing any of these is Anders's decision):

- No selling or sharing reader data for advertising, no ads, no tracking
  cookies, no third-party analytics or advertising scripts. Analytics are
  first-party only.
- Reader data goes only to the providers the notice names: Supabase, Cloudflare,
  Anthropic (including Chat's web search), xAI, OpenAI (source checks in
  Talk, Fact-check and PDF Ask, and Chat's until its web search is on), Stripe, Brevo and Google
  sign-in. AI calls send only what the feature needs (passage, messages,
  recent reading history), never opt into provider training, and OpenAI
  requests ask not to store. Narration requests carry book text only.
- Talk uses the microphone only while a conversation is open; Tinct stores no
  audio, only the transcript in chat history. No new Android permissions; no
  location, contacts, photos or camera.
- Usage records hold counts and cost, never message content. Anonymous usage is
  keyed by an IP-derived code, never the raw IP (short-lived rate-limit keys
  may use it).
- Optional email goes only to `profiles.email_opt_in = true`; the sign-up
  checkbox stays unticked by default. Service emails (password reset,
  issue-report replies) are exempt.
  News about Tinct (announcement campaigns such as `new-design-2026-12`)
  goes to every account holder except the unsubscribed (`email_opt_out_at`)
  and test accounts, one per address, always with a personal unsubscribe
  link and the one-click headers (Anders, 30 Dec 2026). Which templates may
  reach readers at all is `LIFECYCLE_ALLOWED_TEMPLATES` (empty by default).
- Sign-out clears reader data and the device id from the browser
  (`clearLocalUserData`).
- Every per-user store is covered by account export and deletion
  (`app/src/worker/routes/adminAccounts.ts`, `docs/account-deletion.md`). A new
  table, Durable Object field, KV/R2 key or Stripe object holding per-user data
  must be added to both in the same PR. New Supabase tables holding user data
  get row-level security limited to the owner.
- Retention follows the notice; do not keep data longer or add storage that
  bypasses the cleanup.

Agents and real reader data: do not read production user rows, analytics,
chats or exports without Anders's approval for that task; test with synthetic
or own test accounts. Never commit reader data, emails or exports to this
public repo, and never paste them into outside services. Aggregate numbers
Anders asks for are fine. Anders's own account is the exception (his standing
permission, 2026-10-10): his reading figures, profile and stats are not secret
to agents and may be read whenever useful, as ground truth for checking what
the app shows. That covers his account only, never another reader's, and his
data still never goes into the repo or outside services.

Our own testing must never count as readers (since 2026-10-10). A production
test account is created only with `app/scripts/lib/testAccounts.cjs`
(`qa-<label>-<random>@test.tinct.app`, `profiles.is_test`), never by signing
up through the live form with another address. Every script or agent browser
that reaches production uses `app/scripts/lib/internalTraffic.cjs`:
`markInternal` on the browser before any navigation (it also adds
`x-tinct-check: 1` to the page's `/api/` calls) and `checkHeaders` /
`checkFetch` for direct API calls. `src/scripts.internalTraffic.test.ts`
fails CI for a script under `app/scripts/` that targets production without it.

## Verification

For app changes, use:

```bash
cd app
npm run build
npm run verify-bundle
```

After those gates pass, release by merging to `main`; GitHub Actions (Node 24.13.0) does the rest.

### New pages: light lane (Anders, 2026-11-19)

A new standalone page (a landing or demo page such as `/try`, `/modern-english`, `/byob`) that does not
change the reader's position, sync or edition code ships in a light lane:

- **Approval is the go.** Once Anders approves the design (mockup) and it is built, it ships. Do not ask for a
  second "go", and do not queue it behind content batches or other releases: it goes next.
- **Checks are proportionate:** the page's own unit test (render, links, noindex if unlisted), `npm run build`
  and `npm run verify-bundle`, and one screenshot pass at 390, 980 and 1440 (light and dark if the page has
  both) against a local build with `/api/**` stubbed. CI runs as usual; no extra device sweeps, multi-engine
  QA marathons or new e2e suites before the first release.
- **Fix forward.** Polish found after release ships as small follow-ups, not as a gate on the first release.
- **Still applies:** never lose reading position, privacy, zero Anthropic API spend in development, and the
  full lane for anything touching `src/lab/labPosition*`, sync, editions or the reader core.

### Deploy flow (staged release)

`.github/workflows/deploy.yml` runs on every push to `main` (and manually). **A merge to `main` is the release** (Anders, 13 Nov 2026): while `app/release/shared-reader-rollout.json` is `repair-pending` the push releases as the approved repair of exactly that commit (same accepted-reader pin, exact-SHA and reader-ON checks as a dispatch with `release_phase=repair`, `approved_repair_release=true`, `approved_source_sha=<sha>`, which still works for a re-run by hand); the floor and reader phases stay manual dispatches. Releases are serialized (`deploy-tinct-production`): a started run is never cancelled, and GitHub keeps only the newest waiting run, so a burst of merges releases only the newest commit.

0. `gate`: **CI once.** When a `verify` run that passed tested this exact tree (its `ci-summary` uploads `verified-tree-<tree>`; a squash merge of a pull request whose CI ran against the current `main` has the same tree), the deploy job skips its own `npm test`. Build, verify-bundle, the deploy, every acceptance group and the automatic rollback always run. The merge's own `verify` run on `main` repeats nothing either when a run passed *every* suite on this exact tree (`fully-verified-tree-<tree>`, `scripts/ci-full-pass.mjs`, 27 Dec 2026); a pull request that needed only some suites does not count, and the nightly run always runs everything. **Page lane** (Anders, 19 Nov 2026): a push whose every change since the nearest first-parent `main` commit with such a verified tree (at most 20 back) is a standalone page (`try.html`, `lab/try/`, `modern-english*`, `privacy.html`; never `landing.html`, whose signed-in redirect is P0, or `/byob`, which hands off to sign-in), that page's own unit test (`src/<page>Page.test.ts`) or docs (root `*.md`, `docs/` writing outside `docs/margin/`, Markdown under `research_notes/`) deploys at once without waiting for `verify` on main; the rules are `scripts/release-lane.mjs`, and a new standalone page joins the lane only by adding it there with a test. The deploy job then runs `npm test` and everything after it as on the full path. Otherwise a push waits (up to 45 min) for `verify` on its own commit and deploys only if it passed, then runs `npm test` too; a dispatch runs `npm test` at once. A push whose commit is no longer the head of `main` cancels its own run. The run summary names the path taken.
   **Staging rehearsal** (Anders, 30 Dec 2026): before production is touched, the `stage` job runs `npm test` (unless CI once), builds the release once (`npm run build`, `verify-bundle`) and deploys that `dist/` with `npm run deploy:staging` to the Worker `tinct-staging` on workers.dev (`app/wrangler.jsonc` `env.staging`: its own Durable Objects, rate-limit KV, check pools and private-file bucket; shares the public recordings and Supabase as production's checks do; no cron; low spend ceilings; only test accounts are signed in and every event is internal, `src/worker/lib/staging.ts`). `staging-checks` then runs **every** acceptance group, both browsers, against it with the same steps as production (`steps: *acceptance-steps`). Only if all pass does `deploy` run, and it deploys exactly the staged files (`scripts/staged-dist.mjs`: `npm run deploy` and `release:upload` check commit and every file's hash and build nothing). A staging failure ends the run red with production untouched: fix it like any failed check (test or code?), no rollback involved. `workflow_dispatch` `mode=staging-only` (any branch) is the dry run: staging only, its own concurrency group, never production. `skip_staging` (dispatch only) is for an emergency when staging itself is broken; production acceptance and rollback still run. Staging Worker secrets come from the `SUPABASE_SERVICE_ROLE_KEY` and `XAI_API_KEY` Actions secrets on every staging deploy; it gets no Stripe, email or Google keys and a placeholder Anthropic key. Acceptance scripts take the target from `TINCT_ORIGIN`; canonical and share-image URLs always name `https://tinct.app`.
   **Pre-flight** (Anders, 30 Dec 2026): last in `gate`, before anything deploys (staging included), `app/scripts/check-headroom.mjs` checks that one full acceptance (every group, both browsers) fits in what is left today of every cap check traffic runs into: the check listening pool, the check Talk pool and the signed-out AI ceiling (today's counters from production's `GET /api/release/check-pools`, release-signed with the `XAI_API_KEY` Actions secret, counters only), and the narration ensure rate against the inline audio check's pacing. Limits come from the checkout being deployed. A cap without headroom fails the run there and names itself; fix it in the bundle. A new check-traffic cap joins `app/scripts/lib/checkHeadroom.mjs` with its test. Staging has its own pools (its own rate-limit KV, the same check-only limits in code), so a release's two acceptances, staging then production, never share a pool.
1. `npm test` (in `stage`; skipped on the CI-once path).
2. Choose mode. **Direct is the default**: `npm run deploy`, then acceptance on production (the check groups run side by side in their own jobs, on the deploy job's exact `dist/`; PR CI runs only the suites a change needs, see `scripts/ci-suites.mjs`, and `ci-summary` is the one check to wait for). The version serving production is recorded first, and if any acceptance step fails after the deploy the workflow runs `npm run rollback` to it automatically (the job still ends red). Staged releases (steps 4–7) run only when requested with `mode=staged`: Cloudflare does not create preview URLs for a Worker with Durable Objects, and Tinct's Worker has four, so the staged path cannot test before promote today. Staged requests still fall back to direct when the Durable Object `migrations` or `app/wrangler.jsonc` changed. A migration change cannot be rolled back across; review it as such.
3. Record the version now serving production (used for rollback).
4. `npm run release:upload`: build, verify-bundle, clean-main check, then `wrangler versions upload`. The new version serves **no** traffic and gets a preview URL (`https://<8-char-version>-tinct.<subdomain>.workers.dev`).
5. Wait until the preview serves the exact built bundle, then run the pre-promote checks against it. Acceptance scripts read the target from `TINCT_ORIGIN` (default `https://tinct.app`), so one variable retargets them.
   Pre-promote: `smoke-test.sh`, Android publication, Omarchy, inline audio loading, reader panels, reader feedback, book transition, Shakespeare layout, hyphenation, Lighthouse and Symposium publication. These exercise the Worker, assets and reader, which the preview shares with production (same bindings, secrets and data).
6. Any failure before promotion stops the job. Production is untouched.
7. `npm run release:promote -- <version-id>` sends 100% of traffic to the version; the job waits for production to serve the new bundle.
8. Post-promote checks against `https://tinct.app`: smoke test, brand metadata (canonical URLs name the production host), production sign-in (Supabase redirect allow-list, cookies), Grok microphone recovery (only with `[reader-voice-qa]` in the commit message) and public library (hardcoded to production).
9. If any step after promotion fails, the job runs `npm run rollback -- <previous-version-id>` and still finishes red. Fix forward and push again.

Preview URLs are enabled in code (`"workers_dev": true, "preview_urls": true` in `app/wrangler.jsonc`), but Cloudflare returns none for a Worker with Durable Objects (confirmed on the first staged run, 2026-09-30). A staged request that gets no preview URL warns and deploys directly (after restoring the files the upload's build regenerated), so releases never stall. Staged becomes useful if the Durable Objects move to their own Worker.

### Cache tags

`app/public/lab/addbook` (the margin reader and Add a book) is the only source of those pages; the old `addbooks/web/src` mirror is gone. Its `?v=` tags are all the literal `?v=__TINCT_BUILD__`: never hand-bump them. `npm run build` (`scripts/stamp-lab-entry-tags.cjs`) replaces it with the build's `index-*.js` hash (new on every build), which Add a book keeps except on references to a built `/lab` entry or a file on a chain to one, and `verify-bundle` fails if a placeholder is left in `dist/`. Everywhere else in `dist/` (library_2, `tinct-ui.css`, `/omarchy`, the pages), every `?v=` on a reference to a `/lab` or `/omarchy` js/css file in dist is replaced with a tag derived from that file's content, up the chain to the pages, and `verify-bundle` fails on any tag that does not match (6 Nov 2026: unbumped hand tags kept library_2/reviewed-introductions.js stale). The hand tags in `public/` are development values only; no need to bump them. Tags written in compiled code (`src/`, the Worker) are not rewritten and still need bumping.

Book data (`/data/editions/*.json`, chapter manifests and packs) is asked for under each file's content tag (11 Dec 2026): the build writes `assets/edition-versions-<tag>.json` (`scripts/edition-versions.ts`) and each manifest's `fileVersions` (`scripts/chapter-packs.ts`); the reader reads them through `src/data/editionVersions.ts` and `editionUrls.ts`. Never hand-tag book data: a file the map does not name keeps the build version, and `verify-bundle` (`scripts/check-edition-versions.cjs`) fails on any tag that does not match dist. A content-tagged `/data` URL is kept a year (`dataJsonCacheControl`), another tag thirty days, an untagged one revalidates. The service worker keeps `/library` stale-while-revalidate in a per-deploy cache (`public/sw.js`, WARM_LIBRARY from the reader).

### Rollback

```bash
cd app
npm run rollback                    # production returns to the previous deployment
npm run rollback -- <version-id>    # or to a specific version (`npx wrangler versions list` shows ids)
```

This wraps `wrangler rollback --yes` with the `.env` credential. Cloudflare refuses a rollback across a Durable Object migration; after a migration deploy, fix forward instead. Never run raw `wrangler`.

`npm run deploy` (build, verify-bundle, wrangler deploy) is the only approved direct deploy path. Do not run raw `wrangler deploy`.

**Deploy without your Mac:** add `CLOUDFLARE_API_TOKEN` (Workers deploy token) to GitHub Actions secrets and/or Cursor Cloud environment secrets. See `docs/cloud-deploy.md` and `.github/workflows/deploy.yml`.

### 3D book remote off switch (2 Jan 2027)

The 3D book is on by default where it is supported (desktop and tablet layouts with WebGL 2 on a hardware renderer; not phones, e-ink, reduced motion, software renderers or automated browsers: `src/lab/book3dSeam.ts` `book3dSupported`, `src/lab/book3dDrawsWell.ts`). `?book3d=0` turns it off for one device, `?book3d=1` on. To switch it **off for everyone without a release** (something wrong with the 3D book):

```bash
cd app
npm run switch:book3d -- off      # everyone gets the flat book
npm run switch:book3d -- status   # on / off
npm run switch:book3d -- on       # back to the default (removes the key)
```

It writes the KV key `switch:book3d` (value `off`) in production's `RATE_LIMIT` namespace with the `.env` / Actions Cloudflare credential (`scripts/release.sh switch-book3d`; `TINCT_SWITCH_ENV=staging` turns staging's). **Fallback, dashboard:** Cloudflare → Storage & databases → Workers KV → the production namespace bound as `RATE_LIMIT` (id `a050ad22456246a7a2c2507ed8948e62`) → add entry, key `switch:book3d`, value `off`; delete the entry to turn it back on. Either way no Worker version is made, so the next repair release's accepted-reader pin is not disturbed (unlike a dashboard variable).

- **Takes effect** within about 2 minutes: KV's spread (up to 60 s) plus the Worker's 60 s edge copy of `GET /api/reader-switches` (`src/worker/routes/readerSwitches.ts`) and the browser's 60 s. A reader already in a book keeps what is on the screen until the next page load.
- **On the device:** the first visit after "off" shows the flat book (the 3D stage waits for the answer; the first paint never does); "off" is then kept (`tinct:book3d-remote-off`), so later visits fetch nothing of the 3D book and ask again each time; "on" clears it.
- **Fails safe:** an answer that cannot be read (error, offline, over 3 s) is the default. The switch beats the default and anything a device kept; only `?book3d=1` in the address itself beats it, so a fix can be tried on production and the acceptance checks that ask for the 3D book still run while it is off.
- Checks: `check-new-reader-book3d-default.mjs` (verify), `src/lab/book3dSwitch.test.ts`, `src/worker/routes/readerSwitches.test.ts`.

### Completion checklist (mandatory unless Anders says local-only)

Do not ask Anders to verify production. Do ask before releasing (Hard Rules: release buckets). When app/lab work is done:

1. **Tests** — `npm test` (or focused `src/lab/` when lab-only).
2. **Build gates** — `npm run build` + `npm run verify-bundle` from `app/`.
3. **Bucket, then deploy** — open the PR, get CI green and put it in the release bucket for Anders. When he says ship, merge to `main` (GitHub Actions release), one bucket at a time. A clear P0 fix ships without waiting. Use `npm run deploy` from `app/` only for the migrations fallback or an emergency, when the Cloudflare token is in the environment. When the change alters behaviour a check script asserts, update that check in the same PR.
4. **Confirm deploy** — the release is done only when the `deploy` workflow the merge started has concluded green (every `checks` group green, the `rollback` job skipped). Never report a release live from production fetches alone: on 19 Nov 2026 fetches made minutes before an automatic rollback were reported as a live release. If it rolled back, report that with the failing check, and release nothing else until it is fixed (a run cancelled as superseded deployed nothing, so follow the newer one; a run cancelled as superseded deployed nothing, so follow the newer one). Ignore non-blocking **Workers Builds: tinct** Cloudflare dashboard failures when GitHub `deploy` passed.
5. **Production verify on tinct.app** — open `https://tinct.app/reader` (mobile viewport ~390×844; `?layout=phone|desktop` forces a layout), not localhost only. Confirm:
   - JS bundle filename in HTML/Network matches the new `assets/index-*.js` from the deploy.
   - The specific change you shipped (e.g. Genesis 1 page 1: no mid-sentence cut, ink clears pagination bar).
   - Save a screenshot to walkthrough artifacts when visual.
6. **Report to Anders** — bundle hash, deploy run status, what you checked on production, and artifact path. Tell him private/incognito only if he wants to double-check on his phone.

Current caveat: plain `npx tsc --noEmit` is not a clean repo gate; it reports existing unrelated errors in legacy/worker files. Prefer the project build and focused tests until the TypeScript baseline is cleaned up.

## Voice (Talk)

Talk runs on xAI Grok native speech-to-speech (`grok-voice-latest`, voice `altair`)
over one browser WebSocket; see `docs/voice-grok-2026-09-18.md`.

- Worker secret `XAI_API_KEY` mints single-use client secrets at
  `/api/voice-session` (signed-in, charged). A signed-out guest's Talk trial
  (one a day per IP, two minutes, reserved against the guest AI ceiling) gets
  a ticket from `/api/lab-voice-session` for the Worker relay
  `/api/lab-voice-relay`, which connects to xAI with the key and closes the
  call at two minutes (`app/src/worker/lib/talkTrial.ts`). Never put the key in
  browser assets or logs.
- The runtime prompt is `GROK_VOICE_INSTRUCTIONS` in
  `app/src/voice/grokConfig.ts`. Keep it minimal; add a constraint only for a
  demonstrated issue. Reference text (position, excerpt, recent turns) is data
  appended under its own header, never instructions.
- No user-facing model selection or comparison lab. Rollback is a revert of the
  Grok commit; `OPENAI_API_KEY` remains for source research (Talk, Fact-check,
  PDF Ask, and typed Chat while `CHAT_WEB_SEARCH` is off).
- Chat's web search (1 Jan 2027): with the Worker var `CHAT_WEB_SEARCH=1`, the
  book reader's Chat/Ask for signed-in readers uses Anthropic's `web_search`
  server tool (max 2 per answer, $10 per 1,000 searches, the source-research
  rate limit) in place of the OpenAI source search, and answers end with a
  "Sources" line of the cited sites. Off by default: an admin must first turn
  web search on for the organisation in the Anthropic Console. `chat.ts`
  `webSearchRule`, `companion/webSources.ts`.
- Real-provider check (bounded, a few cents): build, `npx wrangler dev` with
  `app/.dev.vars` holding `XAI_API_KEY`, then
  `node scripts/grok-voice-smoke.mjs http://127.0.0.1:8787 <question.wav> [resume.wav]`
  from `app/`. Headless, fake microphone, muted output. Against production use
  `https://tinct.app`. Mocked tests alone do not prove the provider connection.

## Narration and text publication

The authoritative runtime and approved next rollout are documented separately in
[Audio architecture](docs/audiobook-architecture-2026-09-21.md). The Grok implementation and release acceptance are recorded in
[Grok narration release](docs/grok-narration-2026-09-23.md). The production
configuration selects Grok for English narration and, since 2026-11-06, Danish
narration of the offered Danish editions (streamed only, `language: "da"`; see the
architecture doc's voice contract); historical Google/Bella
paths remain rollback code and must not be selected as a failed-Grok fallback.

- Accepted text repairs ship with required character-card compatibility. Legacy
  Kokoro recordings, manifests and timing regeneration are not release
  prerequisites. A text-only release does not authorize GPU/TTS spend or voice
  changes.
- The separately approved Grok rollout uses Ara/Helios defaults and optional
  Orion/Eve, with five-minute openings in the two defaults for the ten exact
  books/default English editions in the architecture plan. Talk voices are a
  separate contract and remain unchanged.
- Preserve exact text/provider/model/voice/settings cache identity, timing
  validation, shared reuse, bounded scheduling, deduplication and spending
  ceilings. Follow the approved Play-only scheduling and preparation limits.
- Do not resume a Kokoro/RunPod backlog from historical notes. Retire legacy
  selection paths only through the approved migration; retain assets for
  rollback until acceptance and an exact cleanup inventory.
- Keep credentials in Worker/GitHub secrets and never print them. Real-provider
  generation and smoke checks require the audio task's explicit scope and budget;
  the authorized text release itself performs none.
- Historical Fish pilot and Kokoro documents remain evidence, not current
  provider or publication instructions. Follow the root cloud-first release
  and isolated, muted browser verification rules.

## Public URLs

Readers only ever see `/` and `/library` (the library), `/reader`, `/sign-in`, `/read/{bookId}` (SEO pages), `/admin/metrics`, `/byob` (reading your own books) and `/preparing` (adds a text or file kept on /byob after sign-in, then opens the reader; 5 Nov 2026), `/your-reading` (the reader's own reading time; served only while the Worker var `SOCIAL_READING_TIME` is `"1"`, otherwise left to the usual 404), and API/asset paths. A book link (`/read/{bookId}`, the URL that is shared, or `/library?book={bookId}`) shows that book in the library hero from the first paint, or in focus on a returning reader's desk, and opens nothing by itself; only `view=book-detail` (in-app links) opens its introduction. The Worker builds `/read/{bookId}` from the library page plus the generated `book.html`'s search head and text (`app/src/worker/lib/bookLibraryPage.ts`); signed-in readers are sent to `/library?book={bookId}`. Since 19 Nov 2026 (`docs/seo-brief-2026-11-19.md`) a signed-out `/read/{bookId}` for a book with chapter pages or scene pages is instead the book page: its first chapter (or scene) under a slim header with the chapter list below (page 0 of the book's first chapter pack, or `seo/book-pages/{play}.html`; `serveReadingBookPage` in `app/src/worker/routes/seo.ts`); other books keep the library page. Those pages keep the visitor's text choice (`tinct-read-view:{bookId}`) and place (`tinct-read-place:{bookId}`) in this browser's localStorage only, never the reader's position. Since 1 Dec 2026 each book offered in modern Danish has the same kind of page in Danish at `/nudansk/{slug}` (its /nudansk link) with `/nudansk/{slug}/kapitel-{n}` (or a play's `akt-{a}-scene-{s}`), served from the chapter packs (`app/src/seo/danishPages.ts`); their saved place is `tinct-read-place:da:{bookId}`. Never link, redirect, `location.assign` or pass a return URL to an asset-folder page such as `/lab/library_2/`, `/lab/sign-in/` or `/lab/phone`. One exception: `/lab/addbook/` is no longer a destination (2026-10-08: its `js/route.js` sends every visit to My shelf, `/library#my-shelf`, where "My private uploads" lists a reader's own books and the + adds one in place); it remains only as the PDF reader for one kept book (`/lab/addbook/?open=<key>`), so the sign-in page still accepts it as a return target (`labSignInReturn.ts`). Link a reader's own books to My shelf (`USER_BOOKS_SHELF_URL`), never to Add a book. The Worker serves `/library` and `/sign-in` from static assets with the URL unchanged, and answers the old `/lab` page URLs with a 308 to the canonical page (`legacyLabPageRedirect` in `app/src/lab/labRoute.ts`). `/reader?layout=phone|desktop` forces a layout for QA. The `/lab` namespace is free for future experiments. Supabase OAuth/email callbacks still name `/lab/sign-in` (the redirect the Worker forwards); move them to `/sign-in` once that URL is on Supabase's redirect allow-list. Google sign-in can instead run on tinct.app (`app/src/lab/googleSignIn.ts`, `app/src/worker/routes/googleAuth.ts`, 9 Nov 2026): `/auth/google/callback` is Google's redirect_uri and only redirects to `/sign-in?callback=google` with the answer in the fragment; it is on only while the Worker secrets `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET` are both set, and Supabase's own Google flow is used otherwise.

Search surface (SEO Week 1, 10 Dec 2026): `/sitemap.xml` is a sitemap index of `/sitemap-core.xml` (static pages, hubs, every `/read/{bookId}`), `/sitemap-priority.xml` (chapter and scene pages of the proven-demand books, `PRIORITY_BOOKS` in `app/scripts/generate-sitemap.cjs`), `/sitemap-chapters.xml` (the other chapter and scene pages) and `/sitemap-nudansk.xml`, each with content-hash `<lastmod>` only. Read the URL set through `app/scripts/lib/sitemapFiles.cjs` (`readSitemapXml`, `fetchSitemapXml`), never by parsing `sitemap.xml` alone. The deploy's `indexnow` job submits only pages new or changed since the last submission (the `indexnow-state` artifact); `npm run indexnow -- --all` or `--urls-file=` submit by hand; the key file is `app/public/{INDEXNOW_KEY}.txt`. `/library?book={id}` stays noindex with its canonical on `/read/{id}`; `/read/{bookId}/themes` and `/cast` answer 410, `/summary` and `/chapters` 301 to the book page.

The legacy React reader (`app/src/App.tsx`, `useReadingPosition`, `useReadingLog`, `readerSession`) was deleted on 2026-09-30. The live reader is `app/src/lab/LabApp.tsx` at `/reader`. The invariants below are the behavioural contract the old code enforced; they now apply to the lab position and sync code.

## Reader And Position Invariants

High-risk files (trace the data flow and run the matching tests before editing): `app/src/lab/LabApp.tsx`, `labPosition.ts`, `labPositionStore.ts`, `useLabPositionSync.ts`, `labReaderHandoff.ts`, `useLabReadingYear.ts` and `labReadingYear.ts`, `useLabHighlights.ts`, `useLabListen.ts`, `app/src/services/storage.ts`, `app/src/services/supabaseStorage.versioning.ts`, and the `/api/lab-position` route in `app/src/worker.ts`. Their tests sit beside them (`labPosition*.test.ts`, `useLabPosition*.test.tsx`, `labReadingYear.test.ts`, `supabaseStorage.versioning.test.ts`); run `npm test` from `app/` before and after.

These are production-critical:

- Position writes must keep `bookId`, `chapterNumber`, page, and paragraph data as a coherent tuple.
- The lab position store (`labPositionStore.ts`, synced by `useLabPositionSync.ts`) is the only source for persisted position tuples. Render state in `LabApp.tsx` must not be used as the persisted content tuple. Position is keyed per biblical book, local is truth and cloud is a signed-in backup (see the header of `labPosition.ts`).
- Any code path that changes `currentBookId` must re-derive chapter and saved position for the new book.
- Position writes must be suspended while overlays/auth/onboarding/loading states can expose stale reader state.
- Reading history/progress writes (including the reading-year data in `useLabReadingYear.ts`) must require a ready same-book location before touching `reading-log:*` or `progress:*`.
- User-data writes are versioned through `commit_user_data`; deletes are tombstone writes (`value: null`) so other devices receive the change.
- Backward chapter writes require a recent user-navigation signal.
- Listening is reading. While the reader follows the voice, its place is saved as it reads on (each page the voice reaches, each paragraph in the Margin reader), whenever audio stops without the reader's own Pause button (lock screen, headphones, a call) and, in the same turn, when the page is hidden. Never only at Play and Pause: a locked phone or a discarded tab then reopens the book where Play was pressed (26 Nov 2026). Rules in `labListenPlace.ts`; `scripts/check-listen-keeps-place.mjs` proves them in a browser.
- Positions loaded from storage/cloud must be validated against the actual book structure.
- Position writes must skip during the render where `bookId` just changed but chapter/paragraph state still belongs to the previous book.
- Chapter advance opens an unseen chapter at page 1 in Read and Compare. In desktop Read, when the outgoing right leaf already displayed the next chapter's opening, a forward page turn continues at the first unread source word (Anders, 2026-09-26). Never skip text that was not actually displayed.
- Chapter retreat opens the previous chapter at the last page.
- Read/Compare paragraph sync is chapter-scoped. A sync signal from chapter N must never apply to chapter N+1.
- On mobile, hidden Read/Compare views must not commit shared `currentPage` or `totalPages`.
- Reader page/chapter navigation must not open Chat, Feed, or Cast.
- Chat history is book-scoped. Every persisted chat message must carry the `bookId` it was created under, and chat persistence must reject messages whose `bookId` does not match the target `chat-history:{bookId}` store.

If a rule seems redundant, write or run a focused regression before removing it. These rules exist because similar bugs have repeatedly returned.

## Bug Fix Protocol

For non-trivial bugs:

1. Reproduce or identify the concrete bad writer/path first.
2. Make the smallest fix that establishes an invariant.
3. Add or update a regression test when practical.
4. Build and verify before reporting done.
5. If two attempts fail, stop and instrument instead of trying a third guess.

## Smooth releases (Anders, 2026-12-30)

"I want smooth releases." On 30 Dec 2026 two releases rolled back for reasons that had nothing to do with their code: R3 hit the 60/min narration rate limit, and R4 ran out of the daily listening allowance for Tinct's own checks (12 h). The next deploys would have waited hours for a reset. A release must never be stopped by our own caps, our own runners or our own test bookkeeping.

**1. Pre-flight before every merge to `main`.** The release owner writes, in the bundle PR, the headroom each production check will need, for one full acceptance (every check group, both browsers):
- every rate limit and per-day pool that check traffic (`x-tinct-check: 1`) touches: narration ensure per minute, the check listening pool (`rl:listen-trial:<day>:check`), guest/check AI budgets, email and lifecycle limits, and any new one in `src/worker`;
- today's usage so far, from deploy runs already made today.

If any lacks headroom, fix it **in the same bundle**. Never merge into a known wall, and never wait for a daily reset.

**2. Our checks are never throttled by product caps.** Check-only pools are sized for a heavy release day (at least 6 full acceptances plus scheduled audits). Any new cap, rate limit or budget in the Worker must say how check traffic is treated: exempt, or its own pool sized as above. It needs a unit test. Raising a *check-only* pool is a release-plumbing fix, not a threshold change. Reader- and guest-facing limits still need Anders.

**3. One bundle, not a queue.** When Anders says ship, everything with green CI goes out in one bundle: one merge, one deploy, one acceptance. Split a bundle only for a stated risk, such as a migration, a payment or email change, or a reading-position change. Serial deploys multiply runner waits, pool usage and rollback chances.

**4. Runners first.** Before merging, cancel queued PR `verify` runs that aren't part of the bundle, so acceptance gets runners at once. Each bundle's own CI covers them later. Push once; no speculative pushes while a release is in flight. Runner budget (measured 31 Dec 2026): the account ran 40 Linux jobs at once on 30 Dec and only 20 on 31 Dec (5 macOS). One pull request's full `verify` holds 29 for about 24 min (`new-reader` in 17 parts packed by measured time to about 20 min each, `scripts/ci-shards.mjs`; 14 parts until 2 Jan 2027, when the long-note, big-Ask and Define checks were added, then 16, and 17 with the 3D-book-default check; a part over its budget fails the `app` job's test, and `--pack` repacks); a deploy holds at most 7 (its acceptance groups). So one full `verify` can already fill the runners, and a deploy waits until a part ends (at most about 21 min): hence this rule. A failed part is rerun alone with Re-run failed jobs (about 21 min), never the whole run.

**5. Rollbacks not caused by code get fixed, not waited out.** If a rollback's cause is a cap, a runner or test bookkeeping, fix that cause and re-release the same bundle at once. Never re-run acceptance jobs on a rolled-back run: production serves the previous version, so they would test the wrong release. Start a fresh deploy.

**6. Known local-load timing tests** (e.g. the epub "converts in reasonable time" test) are judged by running them alone on the same head. A pass alone plus a pass on `main` is the evidence; the threshold is never changed.

## Two release tracks (Anders, 2027-01-01)

Every release takes one of two tracks. Both end the same way: done means the deploy run is green (every `checks` group passed, `rollback` skipped), and Anders is told.

**Track 1: Standard** (the default for features, design and feedback rounds)
1. **Agreed.** The change and its "Tests this changes" list are written down. UI-heavy work gets a mockup Anders approves.
2. **Built.** Each item is its own pull request and passes its own `verify` once (about 45–50 min, items in parallel).
3. **Rehearsal.** Items go to the rehearsal copy (`tinct-staging`, `mode=staging-only`) one at a time or in batches of up to 5, and every acceptance group runs there. A failing item drops out and goes back to step 2; the rest carry on. Anders sees screenshots, videos or the rehearsal copy itself.
4. **Anders's yes.** One list: what is in the bundle, each item's risk, and what the rehearsal showed.
5. **Full release.** Pre-flight headroom, one merge, the staged deploy (rehearsal of the exact same files, then production and its checks), per "Smooth releases".
- At most two full releases a day, at fixed slots (for example 10:00 and 16:00 Copenhagen). Anything not ready waits for the next slot.
- Anders's feedback goes into one numbered running list. Each round gets one message: what changed and where to look.
- Target: 95% of full releases pass first time. Each miss gets a written cause and a rule in this file.

**Track 2: Fast** (something broken or wrong for readers with a small fix; never features or design)
- A test that reproduces the bug, then the fix. Its `verify`, a quick yes from Anders, then the normal staged release (about 1.5 h in all).
- **Complete breaks** (site down, books won't open, a lost reading place): release with `skip_staging` (production acceptance and rollback still run), then tell Anders at once. This is the P0 exception in `CLAUDE.md`.
- A fast release jumps the queue but never starts while another deploy runs.

## Tests this changes (approved by Anders 2026-12-30)

Part of every code change and every release. It exists because release 5 (spoken chapter names, 30 Dec 2026) was rolled back twice: the change made a chapter name play before the text, and an audio acceptance check still assumed the first request was text. Nobody asked which checks the change would break until production did.

**Before writing code**, fill in the PR's "Tests this changes" section (`.github/pull_request_template.md`):

1. What will a reader notice that is different?
2. Which existing checks assert the old behaviour? Search the checks for the screens, timings, requests and text the change touches.
3. For each: will it change, and what still protects the reader afterwards (usually a moved or new check)?

**When a check fails**, write the answer to "is the test wrong or the code?" on the PR, with evidence, before changing anything:

- Code wrong: fix the code.
- Test wrong: say why its assumption is out of date and show the reader is still protected. Never edit a check only to get green. Never loosen a threshold, timeout or assertion to pass. Reading-position tests still need Anders's yes.
- "Flake" is not an answer; find the timing or state that differs.

**Timing:** run touched checks locally with realistic delays (slow responses), not only instant local loads, whenever a change adds or reorders requests.

**Review:** the second review checks this section and rejects a PR whose checks were edited without an explanation in it.

## Product And UX Notes

- **Own books: same experience as the library (Anders, 11 Nov 2026).** PDFs, EPUBs and pasted text must feel the same to the reader as Tinct library books: same primer structure, chapter pills, cards, t menu, settings and gestures. A feature built for one is built for the other in the same change, or the gap is named in the report. Expected differences only: library books carry extra editions (Modern English, translations, narration); a PDF opens as its original pages by default. A separate own-book variant of a feature (a different primer, a different card) is a bug to remove, not a design.

- Tinct should feel warm, literary, clean, and focused.
- Design system: build UI from `app/public/lab/tinct-ui.css` (`tui-` classes, `--tui-*` tokens); rules in `docs/design-system.md`, live reference at `/lab/design-system.html`.
- Anders prefers faithful previews of the actual result. Before presenting a
  faithful design preview, inspect the current phone and desktop components,
  styles and relevant state; preserve their surrounding copy, controls and
  layout unless the approved change says otherwise. Match the target viewport
  and theme, label placeholder or estimated data, and state intentional
  differences and verification limits. If the current UI cannot be inspected,
  label the work clearly as a rough concept sketch rather than implying fidelity.
- Reading position is sacred. View, edition, language, font, and layout changes must not lose the reader's place.
- The library taxonomy is Houses -> Shelves -> Books. Every production book must be classified into this taxonomy when it is added or registered.
- Default reader is a single edition. Split/Compare is opt-in and should sync roughly by paragraph/sentence within the same chapter.
- Mobile has five tabs: Read, Compare, Chat, Feed, Cast. Read and Compare are separate mounted reader views.
- Do not change the reader UX paradigm, pricing, content strategy, database schema, or external dependencies without asking Anders.

## Browser Cache Guidance For Anders

Anders's keyboard layout makes the usual browser shortcut unreliable. Do not default to telling him `Cmd+Shift+R`.

Recommended cache-busting guidance:

1. Open a private/incognito window.
2. In Chrome with DevTools open: right-click reload -> Empty Cache and Hard Reload.
3. In Safari: Develop -> Empty Caches, then reload.

For embedded iframes, private/incognito is the most reliable option.
