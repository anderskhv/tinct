# Tinct reader redesign — handover package

What this is: everything needed to build the new Tinct reader without asking anyone a design question. The design is final. Your job is to build it exactly, prove it, and report when it is truly done.
Who it is for: the coder (an autonomous coding agent) working in the Tinct repository.
Date: 7 December 2026. Owner: Anders.

---

## 1. The job in five lines

1. Rebuild the look and behaviour of the live reader (`app/src/lab`, served at `/reader`) to match 351 designed states.
2. Ship it to production in eight slices, behind a switch that is **off for everyone**. It is on only on a device where someone turned it on by hand: the owner's devices, your own test browser, and the state page (`build/FLAG.md` § 4).
3. Prove every state with the compare script (pixels **and** exact values) and with your own eyes.
4. Never lose a reader's place. Never change anything for a reader with the switch off.
5. Work without check-ins until the whole project meets `SLICES.md` → "Acceptance — the whole project". Then report once.

## 2. Read in this order

| # | File | What you get from it | Time |
|---|---|---|---|
| 1 | `README.md` (this file) | The rules of the job | 10 min |
| 2 | `DESIGN-RULES.md` | Every design decision, numbered. The highest authority | 20 min |
| 3 | `ERRATA.md` | Frames known to contradict the rules, with rulings | 5 min |
| 4 | `OWNER-APPROVALS.md` | What you may release and spend without asking | 2 min |
| 5 | `DESIGNER-DEFAULTS.md` | Every decision the designer made where the owner gave no ruling, in one list. Each is binding | 10 min |
| 6 | `SLICES.md` | Order of work, and what "done" means | 10 min |
| 7 | `build/FLAG.md`, `build/STATE-PAGE.md`, `build/COMPARE.md`, `build/TESTS.md`, `build/RELEASE.md`, `build/DATA.md` | How it is built, switched, verified and released — written against the live code | 60 min |
| 8 | `states/PRODUCTION-MAP.md`, `states/NEW-BEHAVIOUR.md` | A tour of the live reader, and every behaviour that does not exist yet | 30 min |
| 9 | `spec/INTERACTION.md`, `spec/MOTION.md` (+ open `spec/motion-demo.html`) | Numbered behaviour rules; every animation with exact values. `spec/sources/` holds the three design sources MOTION names; they record where values came from and you take no value from them | 45 min |
| 10 | `tokens/tokens.css`, `tokens/measurements.md`, `tokens/inconsistencies.md` | Every value. Look things up here; do not read end to end | as needed |
| 11 | `states/STATES.md` + `frames/` + `reference/` | Per frame: what it shows, where it lives in the code, the exact wording, what to change. Read a slice's frames when you start that slice. `states/STATES.md` is generated from `states/states.json` and says the same; the script reads the JSON, you read the Markdown | per slice |

`frames.json` is the index: 351 frames, ids `F001`–`F351`, in board order. Every file refers to frames by these ids. Three frames share another frame's picture (F005 uses F002's, F009 uses F004's, F328 uses F323's), so `frames/` holds 348 pictures.

Files you write or run, not read. Run every command from the repository root.

| File | What it is |
|---|---|
| `QUESTIONS.md` | Your log of every decision the package did not make for you. The format is in the file |
| `UPDATES.md` | Changes made to this package after you started, newest first, each with the paths to bring across. Read it whenever the owner says the package was updated |
| `PROGRESS.md` | You create it at the package root: the evidence for each slice, ending with the section "For the owner" (`SLICES.md`) |
| `progress/contact-S<n>.jpg` | You commit one per slice: the contact sheet the compare script writes (`SLICES.md`, acceptance 2) |
| `build/check/check-refs.py` | Checks every link, file path, frame id, rule number and section number written in the package, and that `ERRATA.md`, `states/STATES.md`, `SLICES.md` and `states/states.lock.json` agree with `states/states.json`. Run it after any change to a package file: `python3 -I docs/design/reader-redesign/build/check/check-refs.py`. It must print `0 problems` |
| `build/check/validate-fixtures.mjs` | Checks every fixture in `states/states.json` against `build/STATE-PAGE.md`: `node docs/design/reader-redesign/build/check/validate-fixtures.mjs`. It must print `0 problems` |
| `build/check/make-states-md.py` | Writes `states/STATES.md` from `states/states.json`. With `--check` it writes nothing and exits 1 when the two differ: `python3 -I docs/design/reader-redesign/build/check/make-states-md.py --check` |
| `build/check/make-skeletons.cjs` | Already run. It wrote one assertion skeleton per frame, `build/compare/skeletons/Fnnn.json`, from the reference pages. You copy a skeleton to `build/compare/assertions/Fnnn.json` and complete it (`build/COMPARE.md` § 6) |
| `states/states.lock.json` | Checksums of every fixture as handed over. You never edit it |
| `states/fixture-changes.json` | The only way to change a handed-over fixture: one entry per changed frame with the reason (`build/COMPARE.md`). Every entry is printed at the top of the compare report and goes into `PROGRESS.md` → "For the owner" |
| `HANDOVER-PROMPT.md` | The owner's message that started this job. Nothing to do with it |

## 3. What each kind of file is

| Thing | Where | What it is | What it is not |
|---|---|---|---|
| Picture of a state | `frames/<section>/Fnnn-<name>.png` | The designed state at full resolution (desktop 1440×900; phone 390×844 at 2×) | Not a source of numbers. Never measure a picture |
| Live reference | `reference/Fnnn-<name>.html` | The same state as a working page you can open and inspect. Pixel-checked against its picture (`reference/fidelity.json`) | Not code to copy. Its markup and class names are a mock's; build with the app's own components |
| Values | `tokens/` | The named colours, sizes and spacing, and the measured geometry of every layout and component | — |
| State map | `states/` | For each frame: live component and file, the condition that produces it, exact wording, required changes, fixture | — |
| Rules | `DESIGN-RULES.md`, `spec/` | Decisions and behaviour, numbered so they can be ticked off | Not suggestions |
| Designer defaults | `DESIGNER-DEFAULTS.md` | One list of every rule marked "(designer default)" in any file: a decision the designer made where the owner gave no ruling | Not optional, and not open to a better idea. Build each as written |
| Index | `frames.json` | The 351 frame ids with section, row, caption and picture | — |
| Build docs | `build/` | The switch, the state page, the compare script, tests, release loop, data; `build/check/` holds the package checks | — |

## 4. Order of authority

When two sources disagree, the higher one wins. Do not average them.

1. `DESIGN-RULES.md` (with `ERRATA.md` and `OWNER-APPROVALS.md`)
2. `spec/INTERACTION.md`, then `spec/MOTION.md`
3. `tokens/tokens.css`, `tokens/measurements.md` and `tokens/inconsistencies.md` (colours, sizes, positions)
4. `states/STATES.md` (wording, per-frame changes)
5. The frame's picture (`frames/…png`)
6. The frame's live reference (`reference/…html`)
7. Production's current behaviour (for anything the design does not touch — see the table "Design silent → production stands" at the end of `spec/INTERACTION.md`)

Files not in this list (`build/`, `states/NEW-BEHAVIOUR.md`, `states/PRODUCTION-MAP.md`, `DESIGNER-DEFAULTS.md`) explain or index what the ranked files decide. A size or colour written in `states/STATES.md` or `states/NEW-BEHAVIOUR.md` that differs from `tokens/` loses to `tokens/`. If one of them disagrees with a ranked file, the ranked file wins; write the disagreement in `QUESTIONS.md`.

A rule marked "(designer default)" has the rank of the file it stands in. The mark says where the decision came from, not how firm it is.

The repository's own rules rank above all of this for anything that is not a design question: release process, privacy, position invariants, no paid API calls in development. Section 9 says which files hold them.

## 5. When something is unclear

You will not get answers during the build, and you must not wait for them. Do this instead, in order, and stop at the first step that settles it:

1. Search this package for the frame id, the component name and the exact wording. Most answers exist.
2. Apply the order of authority in section 4.
3. If the design is silent: production's behaviour stands. Keep it, restyled only through the tokens.
4. If production has nothing either: use the closest existing pattern in this package (the same kind of thing in another layout, state or device), with the same tokens.
5. Write the question and your choice in `QUESTIONS.md` (format is in that file). Then keep building.

Never invent a new component, colour, size, wording or animation when an existing one can be reused. Never present the owner with options mid-build.

## 6. Hard limits

| Never | Why |
|---|---|
| Change anything a reader with the switch off can see or feel, or any stored data format they depend on | The old reader is the safety net. `build/FLAG.md` § 6 and the old-reader baseline prove it per slice |
| Turn the switch on by default, or remove the old reader | The owner's decision, after their own test |
| Risk the reading position | `DESIGN-RULES.md` 18.1; `AGENTS.md` "Reader And Position Invariants"; `build/TESTS.md` § 3 |
| Call a paid API in development or tests | Repository rule. Only the one read-through in `OWNER-APPROVALS.md` approval 2 uses real AI and narration |
| Add a runtime dependency, change the database schema, or change what personal data is collected | Each needs the owner. Use the fallback in `build/DATA.md`, log it in `QUESTIONS.md`, continue |
| Show Danish anywhere in the reader | `DESIGN-RULES.md` 1.3 |
| Build anything from `DESIGN-RULES.md` section 14 ("Removed") or anything not in this package | The design is final |
| Touch the library, account, pricing or landing pages | Out of scope. Two exceptions, both in the library's code and both in `DESIGN-RULES.md` 1.2a: the opening motion (`motion.js`, `app.js`), and the plumbing `build/FLAG.md` § 3 names so that a book opened from the library carries the switch into the reader |
| Edit `app/src/lab/lab.css` or any other existing stylesheet, or change old code outside a `newReader ? new : old` branch point | `build/FLAG.md` § 5. New look = new scoped CSS and new components in `app/src/lab/newReader/` |
| Edit a frame, a reference page, `states/states.lock.json`, or a fixture without an entry in `states/fixture-changes.json` | The fixtures and pictures are the test. The build is changed to fit them, never the reverse |
| Record anything about a reader that production does not record today | `build/RELEASE.md` § 7 |

Interface wording: add every new string through the reader's existing copy mechanism in English. Where an existing test requires a Danish entry for each string, give the Danish slot the English text; do not translate and do not remove the test.

## 7. The only reasons to stop and ask the owner

Stop only if continuing would require one of these, and there is no fallback that avoids it:

1. A change to what personal data is collected, where it goes or how long it is kept.
2. A database schema change.
3. Spending money beyond `OWNER-APPROVALS.md`.
4. A release that cannot keep the old reader unchanged.
5. A production incident (then: roll back first, per `build/RELEASE.md` § 5).

For everything else — every design question, every ambiguity, every missing value — you decide by section 5 and keep going. When you do have to stop, keep working on every part that is not blocked.

## 8. What "done" means

`SLICES.md` defines it per slice and for the whole project. In one sentence: all 351 states built and passing the compare script and its assertions; every numbered rule implemented; old reader unchanged; position tests green; every slice released dark, or marked "ready, waiting for release" when one of the four things in section 9 is missing; the read-through of `SLICES.md` project acceptance 4 done; `PROGRESS.md` ends with the section "For the owner". Do not report done before that. Do not report partial progress as done.

## 9. Before you start

### The repository's rules

1. `AGENTS.md` on `origin/main` is the repository's rulebook. Read it in full. It governs branching, releases, privacy and the position invariants.
2. `CLAUDE.md` on `origin/main` is a short file that points to `AGENTS.md`. Three of its sections add rules for this work: "Hard bans" (no Anthropic API spend in development; never raw `wrangler`), "Working rules" (verification means running it; never lose the reading position; two failed attempts at a bug means stop and instrument) and "Reading-position invariants" (the invariants in `AGENTS.md` apply to `src/lab/labPosition*`, `labPositionStore` and the sync code; never change a test to match new behaviour).
3. The branch that carries this package, `claude/happy-brown-0x2zcz`, has an older and longer `CLAUDE.md` at the repository root. It is not the rulebook: it describes code that no longer exists and an older release process. The first-day step below brings only the package folder across, so that file never reaches your branch. Do not follow it.

### Before you start, check you have

| You need | Used for |
|---|---|
| The right to push branches and to merge pull requests into `main` | Releasing each slice (`build/RELEASE.md` § 3) |
| Sight of the deploy result (the `deploy` workflow run on GitHub Actions) | Knowing a release is live and did not roll back |
| Three production test accounts: a guest (no account), a free account, a premium account | The production checks of `build/RELEASE.md` § 4 and the final read-through |
| The right to dispatch the Android review build (`.github/workflows/android-apk.yml`) | `build/FLAG.md` § 4 |

If one is missing, do not stop and do not ask. Build every slice and prove it on the state page. Mark each slice "ready, waiting for release" in `PROGRESS.md` and name the missing item under "For the owner" (`build/RELEASE.md` § 0).

### First day

Do these in order.

1. Fetch, then cut your first branch from the newest `origin/main`: `git fetch origin` and `git switch -c reader-redesign/s0-foundations origin/main`. This package was written against `main` at commit `19b8f1e`; every `file:line` reference is to that commit. If `main` has moved, find the same code by name; do not trust a line number.
2. Bring the package folder across, and nothing else from that branch: `git checkout origin/claude/happy-brown-0x2zcz -- docs/design/reader-redesign`. The two branches share no history, so do not merge or rebase.
3. `OWNER-APPROVALS.md` prints two table rows under "Rows for `DECISIONS.md`". Add both, unchanged, as the last two rows of the table in `DECISIONS.md` at the repository root of your branch. They are the owner's words. Take nothing else from the package branch's `DECISIONS.md`.
4. Run the three package checks from the repository root:
   - `python3 -I docs/design/reader-redesign/build/check/check-refs.py` must print `0 problems`.
   - `node docs/design/reader-redesign/build/check/validate-fixtures.mjs` must print `0 problems`.
   - `python3 -I docs/design/reader-redesign/build/check/make-states-md.py --check` must exit with status 0.

   If one fails on a fresh checkout, bring the folder across again (step 2) and run it again. If it still fails, copy its output into `QUESTIONS.md` and go on. Do not edit a package file to make a check pass.
5. Commit the package folder and the changed `DECISIONS.md` as the first commit of the branch.
6. Read the files of section 2, rows 2 to 10, in that order.
7. Start slice S0 in `SLICES.md`. S0 is done when its own acceptance list holds; it does not need any of the 351 states to look right.
