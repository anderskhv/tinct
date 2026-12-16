# Prep for slice S3: selecting, highlights, notes, cards, share

What this file is: the build plan for S3, written before S1 landed, so that S3 can be built quickly once S2 is in (owner ruling Q-010: S3 after S2). It changes no app code. The slice builder moves the open questions below into `QUESTIONS.md` when S3 starts.
Branch: `reader-redesign/prep-s3-s7` (from `reader-redesign/s1-core-reading`, with package updates 1 and 2 taken exactly as `UPDATES.md` says).

## 1. What is ready on the branch

| Item | Where | State |
|---|---|---|
| Package updates 1 (curved joins) and 2 (one colour for bar and panel) | `docs/design/reader-redesign/` (the paths `UPDATES.md` lists) | Taken; three package checks and `make-skeletons.cjs --check` pass |
| Assertion files for the 15 frames judged in S3 | `build/compare/assertions/F065 F066 F068 F071 F072 F073 F074 F075 F076 F084 F099 F137 F138 F139 F140.json` | Complete per `COMPARE.md` § 6; checked against `assertions.schema.json` and `compare.cjs`'s own key check; every selector parses; every `nr-panel-join` check kept (F137, F139) |
| Canned AI and chat answers | none | No frame judged in S3 uses one (`define-reveries` is first judged in S4) |
| Harness and fixture add-ons | `harness.d/s3-marking.js`, `fixtures.d/s3-marking.mjs` | Left empty: every S3 fixture is served by harness.js as it stands (marks, mark sets `moby-301-entries`, `moby-original-only-5`, the display pin `markPages`) |

The 19 frames S3 builds but S4 judges (F063, F064, F067, F069, F070, F077–F083, F085–F087, F091–F093, F097) have no assertion file yet: S4 writes them. Build them in S3 all the same and look at them side by side.

## 2. How the assertion files were made

From each skeleton: errata applied, the minimum of `COMPARE.md` § 6 added (switch on, theme, every string of the frame's copy list, absences, accessible names, `data-compare="flow"` on every `nr-text`, token styles), skeleton keys removed. Two rules applied everywhere:

- Duplicate selectors in a skeleton (one id on both pages, F084's two margin numbers) are counted with `index` in document order.
- A string with numbers in a frame without `state.pagination` would be held by `pattern`; every S3 frame is pinned, so all are exact `text`.

Expected values come from the package only: `tokens/tokens.css`, `tokens/measurements.md` § 2–5, the frame's copy list and errata. Where a value is not a token the px value from `measurements.md` is used (phone bar radius 14px, More text 14.5/12.5px and 16.5/13.5px, share sheet radius 24px). No value was read off a build.

## 3. Frames and rules → live code → new code

| Frames | What to build | Live code it replaces or wraps (`file:line` at 19b8f1e) | New component (in `app/src/lab/newReader/marking/`) |
|---|---|---|---|
| F063–F066, F070 | Desktop selection bar: ⁂ Ask · Explain · Simplify · ··· · highlighter · note; paper card, `--nr-sh-bar`; no Listen; new selection shows the highlighter alone (R-089, R-093, DR 11.1, 11.4) | `components/reader/SelectionPopup.tsx:460-481`, `SelectionDeskBar.tsx:20-32` (`DeskMoreId`), `selectionDeskBar.css` | `NrSelectionBar` (desktop and phone variants), placement still from production's logic (R-088, D-208) |
| F065, F072 | Phone two-row bar: actions above, five dots + pencil (+ "Remove" on a saved highlight) below; 12px from each edge (R-090, DR 7.10) | `lab/marginPhone/LabPhoneBar.tsx:170-205`, `LabApp.tsx:9019` | same `NrSelectionBar`, `variant="phone"` |
| F066, F067, F068 | More: one fixed list of six rows, AI rows with teal ⁂, divider, Define greyed for >1 word, Show page always present; desktop list below the bar, phone bottom card with grab, "more", ×, quoted passage (R-091, R-092, DR 11.2) | `SelectionDeskBar.tsx` `DESK_MORE`, `SelectionPopup.tsx:465-467` | `NrMoreList` |
| F069–F076 | Marker: two strengths (first pass at `--nr-hl-first-pass` 0.42 × ink, full stroke once saved), five inks in order soft ochre · rose · sage · sky · lavender, `gold` stays the stored name, Dark inks (DR 11.3, 11.4, 3.2; N-26) | `lab/careHighlight.ts:17` `CARE_INKS`, `:29` `CARE_INKS_NIGHT`, `:66` `careStrokeBox()`; `types/index.ts:296-298` | new marker module (NrMarker): ink table from tokens, `careStrokeBox()` geometry kept |
| F071, F072 | Saved highlight bar: same bar + five dots (current ringed, `aria-pressed`) + "Remove" word with tooltip "Remove highlight" (DR 11.5, R-098) | `LabPhoneBar.tsx` bare ×; `SelectionPopup.tsx` bin icon | inside `NrSelectionBar` |
| F077–F084 | Your note card "your note", gold number and gold rule, tools ⠿ – bin B I • ⁂ ask; note across the fold: number on both pages, card under the right part (DR 11.6, R-106–R-108, N-28) | `LabApp.tsx:7214-7229`, `sharedReader/SourceMarginRail.tsx:277-309`, `LabDesktopCard.tsx:68-74`, `notes/NoteField.tsx:66-72` | `NrNoteCard`, `NrMarginNumber` (S1 may already own the number; reuse it) |
| F082 | Several notes on one line: one box, numbers stacked, chooser card (R-113, N-24) | none | `NrMarginStack` |
| F085–F087, F137, F138 | "note removed · undo" / "highlight removed · undo" quiet line for 6 s, Ctrl/Cmd+Z, `aria-live="polite"` (R-111, R-112, R-180, N-29) | `LabApp.tsx:335-336` `MARGIN_UNDO_MS`, `:959-962`, `:9039`; `labHighlightUndo.ts:47-55` | `NrUndoLine` (shared by page foot and notes list) |
| F091–F093 | Define card: no heading, the sense that fits first, ask field (R-118, DR 11.9) | `components/reader/useDefine.ts`, `LabApp.tsx:6854`, `LabPhoneBar.tsx:211` | `NrDefineCard` (S4 judges) |
| F097, F099, F100 | Share as image: head in spaced capitals with ×, card preview on a tinted well, three ink tick boxes with words, phone buttons Share (filled ink), Copy image, Download; defaults as production (tagline off) (DR 11.11) | `lab/LabShareSheet.tsx:85`, `:291`, `:345-365`; `LabApp.tsx:9287` | `NrShareSheet` (restyle; the image drawing stays production's Worker) |
| F137, F138 | Notes & highlights with more than 30 entries: chapters folded, count line, unfold shows first two entries + "N more in this chapter", removed line in place (N-18, N-29) | `LabContentsV2.tsx:31` `NOTEBOOK_FILTERS`, `:456` | additions to S2's `NrNotesList`: `NrNotesChapter`, `NrUndoLine` |
| F139, F140 | Empty filter sentence + "3 highlights and 2 notes were made in the original · 1851 · show them" (`DATA.md` § 6, N-56) | `LabContentsV2.tsx:34` `NOTEBOOK_EMPTY` | `NrOtherEditionLine` |

Rules to tick off in S3 (DESIGN-RULES 5.5, 5.5a, 5.6, 7.4, 7.10, 11.1–11.12; INTERACTION R-087–R-099, R-106–R-119, R-180; MOTION M-19 and the card motions; NEW-BEHAVIOUR N-23–N-29, N-56).

Tests to add (TESTS.md row S3): highlight strength and colour as additive fields, old reader still draws them; margin-number ordering; undo window; share-image text; `check-new-reader-marking.mjs` select → highlight → note → remove → undo in three layouts, survive reload and an aligned edition switch.

## 4. Test ids the assertion files use beyond STATE-PAGE § 6

STATE-PAGE § 6 allows new ids "as frames need them". Add each to § 6 in the S3 PR; add `nr-tooltip` and `nr-scrim` between the over-page markers.

| Id / attribute | Element |
|---|---|
| `nr-selection-highlight` | The highlighter icon of a new selection (desktop) |
| `data-color` on `nr-mark` | The stored colour name (`gold` for soft ochre) |
| `nr-tooltip` | Any tooltip (F071 "Remove highlight") — over the page |
| `nr-more-label`, `nr-more-hint`, `nr-more-ast` | Inside `nr-more-row`: the row's name, its hint line, the teal ⁂ of the two AI rows |
| `nr-more-title`, `nr-more-quote` | The phone More card's "more" and the quoted passage |
| `nr-close` | The × of a card, sheet or panel (accessible name "Close") |
| `nr-scrim` | The scrim under a bottom card or panel — over the page |
| `nr-card-label`, `nr-card-number`, `nr-card-grip`, `nr-card-minimise`, `nr-note-tool` with `data-tool="bold \| italic \| list \| ask"` | Parts of a card / the note card |
| `nr-share-title`, `nr-share-card-head`, `nr-share-card-context`, `nr-share-card-passage`, `nr-share-card-foot`, `nr-share-option-label`, `nr-share-tick`, `nr-share-action` with `data-action="share \| copy \| download"` | Share sheet. `nr-share-option` carries `aria-checked` |
| `nr-notes-count`, `nr-notes-chapter-title`, `nr-notes-chapter-count`, `nr-notes-more`, `nr-entry-page`, `nr-notes-copy-all`, `nr-notes-download`, `nr-notes-empty`, `nr-notes-other-edition`, `nr-notes-show-other`, `nr-notice-action` | Notes & highlights list (the filters and tabs are S2's) |

## 5. Strings (English + Danish, owner ruling Q-001)

Every new or changed string goes in `app/src/i18n/newReaderCopy/s3.ts` with `en` and `da`. Reuse where production already has the meaning.

Reused as they are: `bar.ask` Spørg, `bar.explain` Forklar, `bar.simplify` Forenkl, `bar.more` Mere (accessible name of ···), `bar.addNote`, `bar.removeHighlight` Fjern fremhævning (tooltip), `more.factcheck` Vurdér, `more.counterpoint` Modargument, `more.copy` Kopiér, `more.share` Del som billede, `more.define` Definér, `more.page` Vis siden, `more.factcheckHint`, `more.counterpointHint`, `more.copyHint`, `color.rose|sage|sky|lavender`, `rail.minimise` Fold sammen, `card.deleteNote` Slet noten, `card.close` Luk kortet, `card.followPlaceholder` Spørg videre.

New keys (Danish written in the style of `readerCopy.ts`; list them in PROGRESS.md "For the owner"):

| Key | en | da |
|---|---|---|
| `nr.sel.remove` | Remove | Fjern |
| `nr.color.gold` | Soft ochre | Blød okker |
| `nr.more.shareHint` | A card with the passage and the book | Et kort med tekststykket og bogen |
| `nr.more.defineOneWord` | One word at a time | Ét ord ad gangen |
| `nr.more.pageHint` | Where this sits in the printed book | Hvor det står i den trykte bog |
| `nr.note.label` | your note | din note |
| `nr.undo.noteRemoved` | note removed | noten er fjernet |
| `nr.undo.highlightRemoved` | highlight removed | fremhævningen er fjernet |
| `nr.undo.removed` | removed | fjernet |
| `nr.undo.action` | undo | fortryd |
| `nr.notes.count` | {entries} entries · {chapters} chapters | {entries} noter · {chapters} kapitler |
| `nr.notes.moreInChapter` | {n} more in this chapter | {n} til i kapitlet |
| `nr.notes.otherEdition.both` | {h} highlights and {n} notes were made in {edition} | {h} fremhævninger og {n} noter blev lavet i {edition} |
| `nr.notes.otherEdition.highlights` / `.highlight` | {h} highlights were made in {edition} / 1 highlight was made in {edition} | {h} fremhævninger blev lavet i {edition} / 1 fremhævning blev lavet i {edition} |
| `nr.notes.otherEdition.notes` / `.note` | {n} notes were made in {edition} / 1 note was made in {edition} | {n} noter blev lavet i {edition} / 1 note blev lavet i {edition} |
| `nr.notes.showThem` | show them | vis dem |
| `nr.notes.madeIn` | made in {edition} | lavet i {edition} |
| `nr.share.surrounding` | Surrounding text | Omgivende tekst |
| `nr.share.highlightColour` | Highlight colour | Fremhævningsfarve |
| `nr.share.tagline` | Read free at tinct.app | Læs gratis på tinct.app |
| `nr.share.share` | Share | Del |
| `nr.share.copyImage` | Copy image | Kopiér billede |
| `nr.share.download` | Download | Hent |

The empty-filter sentences (`LabContentsV2.tsx:34`) are S2's strings; S3 only uses them.

## 6. Open questions with the proposed decision (README § 5) — to QUESTIONS.md when S3 starts

| # | Question | Proposed decision | Step |
|---|---|---|---|
| S3-1 | Production strings that are hard-coded English today (share sheet labels `LabShareSheet.tsx:350-365`, notebook tools `LabContentsV2.tsx:432`): what does the Danish slot hold? | Write Danish (table above). The owner's ruling asks for Danish in the reader; these become copy rows now | 5 |
| S3-2 | The tagline printed on the shared image ("Read free at tinct.app") is drawn by the Worker: Danish too? | No. The image is production's (`DESIGN-RULES` 11.11 restyles the sheet only); only the tick label is translated | 3 |
| S3-3 | Phone swatch positions after the "ochre first" erratum (F065): `measurements.md` gives the first dot only (x 66, y 341, 28 × 28) | Assert the first dot's place and every dot's size; space the dots as the picture does (equal steps) and record it | 4 |
| S3-4 | New test ids (§ 4) are not in STATE-PAGE § 6 | Add them to § 6 in the S3 PR, `nr-tooltip` and `nr-scrim` between the over-page markers (STATE-PAGE § 6 allows it) | 4 |
| S3-5 | F099's fixture clicks the tagline, so all three boxes are ticked, although production starts it off | Keep production's default; the fixture's click is what ticks it. Asserted as `aria-checked="true"` on all three | 1 |
| S3-6 | F137: which two entries show after the removal? | `markPages` pins `m21` (p. 21) and `m23` (p. 23): `m22` is the removed one; "19 more in this chapter" per the erratum | 1 |
| S3-7 | F074–F076 are `manual` close-ups | Compare by eye at 3× against the stroke geometry of `careStrokeBox()`; one line each in PROGRESS.md | 1 |
| S3-8 | More on the phone: grab, "more", ×, quote — is the quote clipped in markup or by CSS? | CSS two-line clamp; the DOM keeps the whole passage, so the text check is the whole quoted sentence | 4 |
