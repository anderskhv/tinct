# Slices — the order of work and what "done" means

What this file is: the eight slices the build is cut into, their order, and the acceptance test for each.
When to read it: before starting, and at the start and end of every slice.
Each frame's slice is the `slice` field in `states/states.json`. The release loop for a slice is `build/RELEASE.md`.

## Ground rules

1. Work the slices in order, S0 to S7. Finish a slice (all acceptance items below) before starting the next.
2. Everything ships to production behind the switch described in `build/FLAG.md`, switched **off**. With the switch off, a reader must see and experience exactly today's reader: same pixels, same behaviour, same stored data. You never turn the switch on for anyone but the owner's own devices, and you never remove the old look. The owner does both, later.
3. A slice is built against the state page (`build/STATE-PAGE.md`): every frame of the slice is reachable there by its frame id.
4. You do not stop to ask design questions. `README.md` → "When something is unclear" says what to do instead.

## The slices

| Slice | Frames | Contents | Board sections and frames |
|---|---|---|---|
| **S0 Foundations** | 0 | The switch; tokens wired in as CSS custom properties; fonts; the state page with fixtures for every frame id (empty shells are fine for later slices); the compare script running in CI and locally against the state page; the fixture check (`build/check/validate-fixtures.mjs`); the assertion file skeleton. No visible design yet. | — |
| **S1 Core reading** | 32 | Two-page spread, margin reader, phone page, phone sideways; header in all states; the page turn; progress foot; full screen; chapter head and chapter end; a chapter still loading; themes; engraved initials; cloth colours. | `03-reading` F017–F031, F036 · `05-chapter` F058, F061 · `11-wrong` F272 · `18-themes` F316–F322 · `22-own` F346–F351 |
| **S2 Panels** | 48 | Paper-strip panels; contents (rows, ✓, Dark); notes & highlights tab; search; reading now; Aa (Appearance, Advanced, Font); t menu; Book settings; phone full-page contents, phone t menu, bottom-card sheets; empty lists. | `08-panels` F111–F116, F128–F131, F134–F167 · `17-empty` F311–F314 |
| **S3 Marking** | 30 | Selection bar; More list; highlighter with two strengths and colours; your notes; margin numbers; cards opening from numbers; dense and long notes; remove with undo; define; the share-as-image dialog. | `06-marking` F063–F087, F091–F093, F097, F099 |
| **S4 AI** | 87 | Explain, Evaluate, Counterpoint; ask in every layout; primer and summary cards; catch me up; chat in the t menu; Talk and all its states; dictation; AI settings; waiting, streaming, failures, offline; guest limit, allowance, top-ups. | `05-chapter` F055–F057, F059–F060, F062 · `06-marking` F088–F090, F094–F096 · `07-ask` F102–F110 · `08-panels` F171–F176 · `09-asking` F178–F212 · `11-wrong` F252–F261, F268–F269 · `12-limits` F275–F286 · `17-empty` F315 |
| **S5 Audio** | 49 | Cloth ribbon; loading and paused; word-by-word trail; speed tray; Audio settings; header stop; back to the voice; chapter-end rest and continuation; guest limits; narration errors; audio offline. | `08-panels` F168–F170 · `10-audio` F213–F251 · `11-wrong` F262–F267, F270 |
| **S6 Opening and returning** | 41 | Opening motion to the title page; merged title page and introduction; author block; quiet account and offline lines; returning straight to the place; "finding your place"; continue-from and back-to-reading lines; arriving by a shared link and the shared page; The End page. | `01-open` F001–F004 · `02-title` F005–F016 · `04-returning` F037–F054 · `06-marking` F098, F100–F101 · `11-wrong` F271 · `15-end` F301–F303 |
| **S7 Everything else** | 64 | Tablet upright and flat, narrow window; the Bible (contents levels, search, text pages, translations); plays in Advanced; pages that fail; changing edition mid-book; Modern English being written; accessibility; Compare; free mode; uploaded PDFs including their quiz; long names, parts, verse, plays, letters. | `03-reading` F032–F035 · `08-panels` F117–F127, F132–F133, F177 · `11-wrong` F273–F274 · `13-bible` F287–F294 · `14-edition` F295–F300 · `16-access` F304–F310 · `19-compare` F323–F326 · `20-free` F327–F337 · `21-edges` F338–F345 |

The table is made from the `slice` field of `states/states.json` and adds up to 351 frames. `compare.cjs --slice S1` selects a slice by that field. A board section may be split between slices: the frame ids above say which frames.

If this table and `states/states.json` ever disagree about a frame's slice, `states.json` wins.

## Acceptance — every slice

A slice is done when all of these are true. Record the evidence in `PROGRESS.md` (create it at the package root; one section per slice).

1. **Every frame of the slice is built.** For each frame id in the slice: the state page renders it, and `build/compare/compare.cjs --slice Sn` passes it — pixel score within the threshold in `build/COMPARE.md` **and** every structural assertion for the frame passes (element present, exact copy string, computed values equal to tokens).
2. **You looked.** For every frame of the slice you opened the compare report and viewed design and built side by side yourself. A passing score does not replace this. List in `PROGRESS.md` any frame where you accepted a visible difference, with the reason.
3. **Rules hold.** Every rule in `DESIGN-RULES.md`, `spec/INTERACTION.md` and `spec/MOTION.md` that touches the slice is implemented and has a test or a recorded manual check. Rules are numbered so you can tick them off.
4. **Switch off = unchanged.** With the switch off, the existing acceptance suites pass and a compare run of the old reader against a baseline taken before the slice shows no difference.
5. **The place is never lost.** The position tests named in `build/TESTS.md` pass, plus the new ones the slice adds (layout, theme, font, edition, panel and card changes at a known place return to the same paragraph).
6. **Suites green.** Everything `build/TESTS.md` lists as required is green.
7. **Released dark.** The slice is released per `build/RELEASE.md` with the switch off, the smoke test passes on production, and you exercised the slice on production with the switch on (desktop and phone viewport).
8. **Questions logged.** Every decision you had to make yourself is in `QUESTIONS.md` with the choice you made.

## Acceptance — the whole project

You are done, and only then report to the owner, when:

1. All eight slices meet their acceptance.
2. A full compare run over all 351 frames passes; its `results.json` is committed and its HTML report attached, as `build/COMPARE.md` § 7 says.
3. A second full run in the Dark theme and at the largest and smallest text sizes shows no clipped or overlapping element on any frame's layout.
4. You have read one whole chapter of Moby-Dick and one Psalm on production with the switch on, in each of: margin reader, two-page spread, phone upright — using selection, a note, an explain, chat, audio, a layout change, a theme change and an edition change — and the place was never lost. Real AI and real narration are approved for this read-through only, within the budget in `build/RELEASE.md` § 4 (at most 20 AI actions, 6 minutes of narration and one 2-minute Talk session in total; `OWNER-APPROVALS.md`, approval 2). Record what you did.
5. `PROGRESS.md` ends with a section "For the owner": how to turn the switch on (per device), the ten things most worth their eyes, every accepted difference, and the contents of `QUESTIONS.md` sorted by how much the owner is likely to care.

The owner's own test is then short: turn the switch on, read a chapter on phone and desktop, review your "For the owner" section. Build so that this finds nothing.
