# New reader: plan for switching everyone over (16 Dec 2026)

Status: plan for Anders. Nothing changed in code. Sources: `build/RELEASE.md`, `build/FLAG.md` (§ 9, steps R1–R5), `PROGRESS.md`, `DESIGN-RULES.md` § 14, `.github/workflows/deploy.yml` and `verify.yml`, open PRs.

## The short version

The new reader is close, but **the deploy would roll itself back today if we turned it on.** The deploy checks test only the old reader, and several of them look for parts the new reader removed (the notebook, the minimap, the old `lab-super` menu). So the work before the switch is mostly **test and release plumbing**, plus a handful of open bugs and owner decisions. Your UX testing and the agents' findings feed into step 1.

## 1. This week: collect and triage (runs alongside your testing)

| # | Item | Owner |
|---|---|---|
| 1.1 | Gather findings from your own test and the UX agents into one list, ranked P0 (blocks switch) / P1 (fix in the watch period) / P2 (later) | Claude |
| 1.2 | Bring `PROGRESS.md` "For the owner" up to date. It stops at 11 Dec; #1066–#1072 and #1088 are not in it. RELEASE § 10.6 requires it current | Claude |
| 1.3 | Re-run the read-through on the open bugs: bug 17 (typography: lines beside the initial, short pages, "1,436" page numbers, broken underline during narration) and the Psalm read-through after #1057 | Claude |

## 2. Blockers before default-on

### Product and bugs

- **Bug 17, typography** (`PROGRESS.md:440`): fix or consciously accept each part.
- **The 77-step audit** at the largest and smallest text sizes (`PROGRESS.md:432`): it cannot run as written and waits for your choice. Pick: run it at the default size only, or fix the harness so it can run at the extreme sizes.
- **Every P0 from step 1.1.**
- **Shared-passage public page** (Q-S6-15) still uses the old styling. It must match the new reader when that becomes the default.

### Decisions only you can make

- **The features the redesign removes** (`DESIGN-RULES.md` § 14):
  - the notebook button and the Cast;
  - Quiz me in library books, and "Ask about this chapter";
  - the minimap and the listen-from-here discs;
  - reading-angle cards and acclaim quotes;
  - "Show compare", the Premium marks and the librarian.

  FLAG § 9 says you must be told before R1. One check against our own policy: "Reading angle is free for everyone and always skippable" still holds, because the angle stays as a field in AI settings. Only the cards go.
- **The Danish strings that stay English** (AI, Talk, dictation). Since English is the strategy, my recommendation is to accept this and log it.
- **Open questions in PROGRESS § 6:**
  - chat placement on desktop (bug 15);
  - Compare's page number cut at the fold;
  - part-length wording (Q-S7b-13);
  - the own book having no title page;
  - speed items 2a–d.

  For each, decide "before the switch" or "after".

### Release plumbing (the part that would break the deploy)

| Item | Why |
|---|---|
| Make the deploy test the new reader | `deploy.yml` never sets `newReader`. The new-reader checks (34 `check-new-reader-*.mjs` and `compare.cjs`) run only in `verify.yml`'s `new-reader` job, on PRs that touch new-reader paths and nightly. After the switch, production is the new reader, so these must be in the deploy's `checks` |
| Port or pin the old-reader deploy checks | Five deploy checks select old-only parts: `check-reader-panels` (`lab-super`), `check-shared-reader-pdf-original` (notebook), `check-reader-margin-refinements` (notebook, minimap), `check-shared-reader-position` (`lab-super`) and `check-shakespeare-layout` (`lab-super`). The audit also flags `check-reader-source-parity` and `check-reader-mobile-chat-cards`. Each one is either ported to the new reader, or pinned to `?newReader=0` for as long as the old path exists. Position checks must be ported, not pinned: they guard the reading-position invariants |
| Update `check-new-reader-off.mjs` | It asserts that the switch is off by default (`verify.yml:541`) |
| Dry run | Run the full deploy check set against a preview with the new reader on, before the R1 PR. Done means every `checks` group passes |

### Ready-to-merge items worth shipping first

- **#979 sign-out leaves the reading place behind.** Our privacy notice promises otherwise. Fix it first.
- **#990** narration reads chapter titles (already ruled on).
- **#994** Talk after a saved microphone denial.
- **#989** free-mode check wait.
- **#1023** cache reader boot scripts.
- **Q-S3-15** (a clean-up on main can delete real one-word gold highlights) has no PR yet. It loses reader data, so it is a blocker in my view.

## 3. The switch (R1)

**Your go-ahead is required:** the standing approval explicitly excludes turning the switch on by default.

One PR, released on its own and not bundled with anything else:

1. Default on. The flag default in `newReader/newReaderFlag.ts` is set by `VITE_NEW_READER_DEFAULT`; set it on for production builds as FLAG § 9 describes.
2. `app/release/new-reader-rollout.json` becomes `{"phase":"released"}` (today `"dark"`; the bundle gate enforces it).
3. The two unit tests that assert the default, and `check-new-reader-off.mjs`.
4. The deploy check changes from § 2.

**Rollback:** revert this one PR. A single reader can go back with `?newReader=0` while the old path exists.

**Data migration:** none. Storage is shared and the new fields are optional (FLAG § 5).

**Done means:** the deploy run is green, every `checks` group passed and rollback was skipped. Then a production pass with your account: open a book, turn pages, switch edition and layout, and confirm the reading position is kept each time.

## 4. After the switch

| Step | What | Gate |
|---|---|---|
| R2, watch | At least 14 days live with zero open P0 or position bugs. P1s from step 1.1 are fixed here | You end it |
| R3, Android | Play release (`android-release.yml`); remove the two env lines in `android-apk.yml:49`; land #995 (Android checks follow the new reader). The review APK step has failed since 9 Dec, so fix that first | Your go-ahead per Play release |
| R4, remove the old look | Delete about 30 `newReader ? … : old` branches in `LabApp.tsx` plus `LabPassage`, `LabChapterEnd`, `LabChapterHeading`, `labDesktopLayout`, `readerBootEntry`; old-only components, CSS and tests; `build/compare/old-reader.json`. Prove removed CSS unused with a coverage run; grep every removed symbol | Your go-ahead (removing a feature) |
| R5, remove the switch | Delete the flag files, the bundle gate and the rollout JSON. Keep `tinct:new-reader` in `PRESERVED_KEYS` one more release with a one-time removal | After R4 |

## 5. Suggested order

1. **This week:**
   - triage your test and the UX agents' findings;
   - merge #979 and the Q-S3-15 fix;
   - write the deploy-check port PR, which is safe to merge while the switch is still off.
2. **Next:**
   - fix bug 17 and the P0s;
   - get your decisions on § 14 and PROGRESS § 6;
   - do the dry run on a preview.
3. **Then:** the R1 PR, released on its own with your go-ahead.
4. **Two weeks later:** R3 and R4.

## What I need from you

1. **Your findings** from today's test, in any form.
2. **Yes or no on the removed features** in § 14.
3. **For each open PROGRESS § 6 question:** before or after the switch.
4. **The 77-step audit:** default size only, or a harness fix.
