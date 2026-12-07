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

| Slice | Contents | Board sections it draws from |
|---|---|---|
| **S0 Foundations** | The switch; tokens wired in as CSS custom properties; fonts; the state page with fixtures for every frame id (empty shells are fine for later slices); the compare script running in CI or locally against the state page; the assertion file skeleton. No visible design yet. | — |
| **S1 Core reading** | Two-page spread, margin reader, phone page, phone sideways, one pane; header in all states; chapter start and end; engraved initials; cloth colours; themes; first-visit hints; progress foot. | `03-reading`, `05-chapter`, `18-themes`, `22-own` |
| **S2 Panels** | Paper-strip panels; contents (rows, ✓, Bible levels); notes & highlights tab; search takeover; reading now; Aa (Appearance, Advanced, Font); t menu; Book, Audio and AI settings; phone full-page contents, phone t menu, bottom-card sheets. | `08-panels`, `17-empty` |
| **S3 Marking** | Selection bar; More list; highlighter with two strengths and colours; your notes; margin numbers; cards opening from numbers; define; people; share as image; dense and long notes; remove with undo. | `06-marking` |
| **S4 AI** | Ask, Explain, Simplify, Evaluate, Counterpoint; primer, summary, catch me up; chat in the t menu; Talk and all its states; waiting, streaming, failures; guest limit, allowance, top-ups. | `07-ask`, `09-asking`, `11-wrong` (AI and Talk frames), `12-limits` |
| **S5 Audio** | Cloth ribbon; word-by-word trail; speed tray; header stop; chapter-end rest and continuation; loading, pause, errors, guest limits. | `10-audio`, `11-wrong` (narration frames) |
| **S6 Opening and returning** | Opening motion to the title page; merged title page and introduction; author block; returning straight to the place; "finding your place"; continue-from and back-to-reading lines; The End page. | `01-open`, `02-title`, `04-returning`, `15-end` |
| **S7 Everything else** | Bible text pages; Compare; changing edition mid-book; free mode; uploaded PDFs including their quiz; tablet upright and flat; accessibility row; remaining edge cases. | `13-bible`, `14-edition`, `16-access`, `19-compare`, `20-free`, `21-edges` |

If `states/states.json` assigns a frame to a different slice than this table suggests, `states.json` wins.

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
2. A full compare run over all 351 frames passes, and its HTML report is committed or attached.
3. A second full run in the Dark theme and at the largest and smallest text sizes shows no clipped or overlapping element on any frame's layout.
4. You have read one whole chapter of Moby-Dick and one Psalm on production with the switch on, in each of: margin reader, two-page spread, phone upright — using selection, a note, an explain, chat, audio, a layout change, a theme change and an edition change — and the place was never lost. Real AI and real narration are approved for this read-through only, within the budget in `build/RELEASE.md` § 4 (20 AI actions, 6 minutes of narration, one 2-minute Talk in total). Record what you did.
5. `PROGRESS.md` ends with a section "For the owner": how to turn the switch on (per device), the ten things most worth their eyes, every accepted difference, and the contents of `QUESTIONS.md` sorted by how much the owner is likely to care.

The owner's own test is then short: turn the switch on, read a chapter on phone and desktop, review your "For the owner" section. Build so that this finds nothing.
