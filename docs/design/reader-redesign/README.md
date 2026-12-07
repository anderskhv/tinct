# Tinct reader redesign — handover package

What this is: everything needed to build the new Tinct reader without asking anyone a design question. The design is final. Your job is to build it exactly, prove it, and report when it is truly done.
Who it is for: the coder (an autonomous coding agent) working in the Tinct repository.
Date: 7 December 2026. Owner: Anders.

---

## 1. The job in five lines

1. Rebuild the look and behaviour of the live reader (`app/src/lab`, served at `/reader`) to match 351 designed states.
2. Ship it to production in eight slices, behind a switch that is **off for everyone** except the owner's devices.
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
| 9 | `spec/INTERACTION.md`, `spec/MOTION.md` (+ open `spec/motion-demo.html`) | Numbered behaviour rules; every animation with exact values | 45 min |
| 10 | `tokens/tokens.css`, `tokens/measurements.md`, `tokens/inconsistencies.md` | Every value. Look things up here; do not read end to end | as needed |
| 11 | `states/STATES.md` (or `states/states.json`) + `frames/` + `reference/` | Per frame: what it shows, where it lives in the code, the exact wording, what to change. Read a slice's frames when you start that slice | per slice |

`frames.json` is the index: 351 frames, ids `F001`–`F351`, in board order. Every file refers to frames by these ids. Three frames share another frame's picture (F005 uses F002's, F009 uses F004's, F328 uses F323's), so `frames/` holds 348 pictures.

Files you write or run, not read:

| File | What it is |
|---|---|
| `QUESTIONS.md` | Your log of every decision the package did not make for you. The format is in the file |
| `PROGRESS.md` | You create it at the package root: the evidence for each slice, ending with the section "For the owner" (`SLICES.md`) |
| `build/check/validate-fixtures.mjs` | Checks every fixture in `states/states.json` against `build/STATE-PAGE.md`. Run it after any change to a fixture: `node docs/design/reader-redesign/build/check/validate-fixtures.mjs`. It must print `0 problems` |
| `build/check/check-refs.py` | Checks every link, file path, frame id, rule number and section number written in the package. Run it after any change to a package file: `python3 docs/design/reader-redesign/build/check/check-refs.py`. It must print `0 problems` |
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
| Build docs | `build/` | The switch, the state page, the compare script, tests, release loop, data; `build/check/` holds the two package checks | — |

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

The repository's own rules (`AGENTS.md`, `CLAUDE.md`: release process, privacy, position invariants, no paid API calls in development) rank above all of this for anything that is not a design question.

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
| Risk the reading position | `DESIGN-RULES.md` 18.1; `CLAUDE.md` invariants; `build/TESTS.md` position tests |
| Call a paid API in development or tests | Repository rule. Only the one read-through in `OWNER-APPROVALS.md` approval 2 uses real AI and narration |
| Add a runtime dependency, change the database schema, or change what personal data is collected | Each needs the owner. Use the fallback in `build/DATA.md`, log it in `QUESTIONS.md`, continue |
| Show Danish anywhere in the reader | `DESIGN-RULES.md` 1.3 |
| Build anything from `DESIGN-RULES.md` section 14 ("Removed") or anything not in this package | The design is final |
| Touch the library, account, pricing or landing pages | Out of scope, except the one opening-motion exception in `DESIGN-RULES.md` 1.2a |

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

`SLICES.md` defines it per slice and for the whole project. In one sentence: all 351 states built and passing the compare script and its assertions; every numbered rule implemented; old reader unchanged; position tests green; released dark; the production read-through done; `PROGRESS.md` ends with the section "For the owner". Do not report done before that. Do not report partial progress as done.

## 9. Before you start

1. Read the repository's `AGENTS.md` and `CLAUDE.md` in full; they govern branching, releases, privacy and the position invariants.
2. Work from the newest `main`. This package was written against `main` at commit `19b8f1e`; every `file:line` reference is to that commit. If `main` has moved, find the same code by name — do not trust line numbers blindly.
3. Make sure `DECISIONS.md` on your branch contains the two rows in `OWNER-APPROVALS.md`.
4. Start with slice S0 in `SLICES.md`.
