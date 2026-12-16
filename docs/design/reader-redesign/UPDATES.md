# Updates to the package after handover

What this file is: every change made to this package after the coder started, newest first. Each entry says what changed, why, which files, and what to do.
When to read it: whenever the owner tells you the package was updated, before you continue.

How to take an update: bring across only the paths the entry lists, from the package branch, so that your own files (`PROGRESS.md`, `QUESTIONS.md`, `build/compare/old-reader.json`, `states/fixture-changes.json`) are not touched:

```
git fetch origin claude/happy-brown-0x2zcz
git checkout origin/claude/happy-brown-0x2zcz -- <the paths of the entry>
```

Then run the three package checks of `README.md` § 9 and `node docs/design/reader-redesign/build/check/make-skeletons.cjs --check`.

---

## Update 17 — 16 December 2026 — the desktop book: the leaf keeps the page's height, the book 12 px lower, no running heads outside Compare, the plate cross-fades in and draws less

**What changed.** Owner, Anders, 16 Dec 2026 (desktop test of the new design; one-shot group C, PR `nr/oneshot-c-book`):

1. The spread's page turn has no perspective: the turning leaf keeps the page's exact height at every moment ("the left page becomes too big (height) when it turns"; rule 5.7a, `spec/MOTION.md` M-06).
2. The spread's book stands 12 px lower, at y 78, and is 6 px shorter, `H − 114` ("slightly closer to the bottom, slightly further from the top"; rule 5.2). The page's head and foot margins give 3 px each, so the text block keeps its height and every page holds the same words.
3. The photographic plate takes over from the CSS book only once drawn, by a cross-fade (audit 2 F4; rule 5.1). It is drawn with two reused canvases, the paper gain is baked into `pages-shade.webp`, and going back to the picture before is a copy.

4. No running heads on the spread, its front matter or the one-page view; Compare keeps its edition labels ("we should actually cut these top headers, except for compare mode where they are serving a purpose"; rule 5.1). The head stood in the head margin: text blocks and page breaks are unchanged.

**Assertions.** 256 running-head assertions in 119 non-Compare frames now assert that there is none. 1,063 box assertions in 110 files of `build/compare/assertions/` moved by exactly item 2 (y + 5.5 to 12.5 px, height 0 to −7 px, x and width unchanged; F036, full screen and centred, ± 3 px) or item 1 (the turning leaf's text region in F023); they were set to the built values and tagged `[owner ruling 16 Dec 2026]`. No frame picture changed: every `pixel` frame passes as drawn. `ERRATA.md` has the leaf ruling and the base-build geometry used by `check-new-reader-leather.mjs`.

---

## Update 16 — 14 December 2026 — desktop polish: taller spread, squared full-height chat, top-to-bottom margin reader, full-width margin cards, flush-left Introduction, inline note Ask

**What changed.** Owner rulings of 14 December 2026 (Anders, desktop feedback; PR `nr/desktop-polish-2026-12-14`):

1. Two-page spread taller (`H − 108`, y 66, 792px at 1440×900; rule 5.2), returning `m6` ("meditation and water are wedded for ever") to spread 1 (`F070`, `F094`, `F095` return to `place: { page: 1 }`).
2. Margin-click notes create point notes with no line highlight (rule 11.3); arrow keys turn pages beside docked chat; mouse-dismissing panels never leaves a keyboard focus ring on `Aa`.
3. Docked spread chat is squared (`border-radius: 0`, no curved join, no shadow), full height to window bottom (`bottom: 0`), minimal lines (1px left hairline only, no head bottom border), `×` only (no `–` minimise), with clean scaled highlights and zero doubled text on squeezed pages (rule 10.4a).
4. Margin reader runs top-to-bottom with hard-hidden top bar on downward scroll (no top/bottom bar or gradual fade; rule 6.8), full-width cards/notes to 24px from right edge (rule 6.5), no `Margin | Chat` toggle (rule 10.4a), persistent Primers/Summaries & slightly darker collapsed AI notes (rule 6.6), no visible scrollbars with subtle bottom fade (rule 6.6a), `Aa → Margins` scaling (rule 6.5), and native scroll portaling into `.continuous-reader` (rule 6.6a).
5. Across all interfaces: clean verse-number highlights, selectable/highlightable drop-cap opening words (rule 11.3), inline Ask inside Note cards (rule 11.6), first-click-away dismiss gesture consumption (rule 11.6), and one flush-left `Introduction` row in Contents (rules 10.1, 10.6).

**The pictures.** The 38 `pixel` frames whose visual layout changed under these rulings (`F018, F079, F086, F089, F092, F096, F104, F105, F109, F111, F113, F114, F116–F121, F124, F127, F128, F131, F132, F134, F139, F141, F146, F148, F150, F155, F161, F163, F182, F253, F276, F291, F311, F313`) were redrawn from `compare.cjs --snapshot` of the built reader. All stay `pixel`.

**Assertions and fixtures.** Superseded assertions in `build/compare/assertions/` were updated to the 14 Dec built values (taller spread boxes, squared full-height chat without join/minimise, margin chat without `Margin | Chat` toggle, full-width margin cards, single flush-left `Introduction` row without `Title page`, and `m6`/`m1–m4` back on page 1 spread). `F070`, `F094` and `F095` return to `place: { page: 1 }` in `states/states.json` (their temporary 10 Dec entries removed from `states/fixture-changes.json`).

---

## Update 15 — 12 December 2026 — the phone's second round: one more line, a card for AI settings, Contents' quick jumps and titles, a card swiped after a follow-up

**What changed.** Owner rulings of 12 December 2026 (Anders, on his iPhone, Safari, Proverbs 29, dark; PR `nr/phone-round-2`):

1. The phone's page box is 3px taller than its block of whole lines, so a last line whose ink ends a pixel under the block's foot is no longer left to the next page: every full page holds the block's whole lines (rule 7.1e).
2. AI settings on the phone is a bottom card however it is opened (the t menu: ← at its head; Profile's row: ×), swiped down, closed by its scrim, Escape and the system Back; today's full-screen dialog is not drawn under the new reader (rule 7.5b).
3. The phone's Bible contents has a row of quick jumps under the tabs (the shown book, each testament, each group) and titles its chapter rows by the chapter ("Proverbs 24"), with the reader's counts in words to the right of the title on the same row, then the ✓ or the % (rule 10.5).
4. A phone card's grab and label row stand at the top of its sheet while the answer scrolls under them, so a card with a follow-up can be swiped away (rule 7.5a).

**The pictures.** No designer redrew them. As in update 13, F124–F127 were redrawn from `compare.cjs --snapshot` of the built reader, picture y 184 to the foot, full width, every other pixel staying the designer's. All stay `pixel`. ERRATA.md has a row.

**Assertions.** F126 and F127's chapter-row checks take `data-label="Psalm N"` / `data-label="Proverbs N"` where they named the chapter's first line; all four add the quick jumps (the row, the shown book's chip first in sentence case, "New Testament", the group "History"). The frames of the phone's pages and cards (S1, S2, S4) pass unchanged.

---

## Update 14 — 11 December 2026 — the phone's top bar puts the chapter first

**What changed.** Owner ruling, Anders, 11 December 2026, on Notes from Underground, whose phone bar read "Notes from Underground · Part…" (he rejected four mock-ups that dropped, moved or shrank the title: "Neither. I think more 'Notes From...' and then more space for chapter"). The order and the type stay, title · pill. When space is short the title is cut first, with "…", down to its first word ("Notes…") or 48 px, whichever is smaller (Anders approved option E with this tweak the same day), cut in the text itself with no space or stop before the "…" (never the browser's "Notes …"); at 340 px and under the bar closes up a little (the pill's padding and inner gap, the line's and the icons' gaps), so his 308 px iPhone reads "Notes… · Part 1, Chapter 1" lit and quiet; the chapter takes the rest and reads whole where it fits; only past that is the name cut, a word at a time, never the number. The quiet bar gives the room of the hidden ▶, t and ∨ to the chapter, and nothing in the bar moves between lit and quiet: the title keeps the width it had lit. Phone only; the desktop header is unchanged. Rules 5.4, 7.1 and 9.2a-phone of `DESIGN-RULES.md`.

**Frames.** F341's erratum now builds "Sherlock Ho… · 3 · A Case of Identity ∨" (was "3 · A Case of… ∨"): `ERRATA.md`, its entry in `states/states.json` (errata, copy rulings, content, changes; the fixture is unchanged) and `states/STATES.md` (regenerated). Its assertions take the built values, marked "[owner ruling 11 Dec 2026 …]": the title box 99.5 px wide, the pill "3 · A Case of Identity ∨" at x 140.75, 172 px wide. Every other phone frame's bar (Moby-Dick, the Bible) has room for both parts and is unchanged.

**Check.** `app/scripts/check-new-reader-phone-header.mjs`: Notes from Underground Part 1, chapter 1 at 390, 360, 340 and 308 px, lit, quiet and lit again: "Part 1, Chapter 1" whole, the title cut with no space before its "…", no overlap, no sideways scroll, nothing moving; 1 Corinthians 13 whole and Candide 29 keeping its number, lit and quiet.

---

## Update 13 — 11 December 2026 — the phone's welcome page, one Bible list, highlights' first lines, the initial spans its lines

**What changed.** Owner rulings of 11 December 2026 on PR #1058 (the phone bundle):

1. The phone's title page is the book's own first page (the welcome mock-up): author, title, subtitle, edition pills, difficulty and the opening line; the book's "Primer · Summary" in page-ink grey italic like the chapter heads, the accent only on press or hover (no blue "Introduction · Begin with chapter 1" line); a quiet "swipe to turn"; the account line small at the foot for a reader not signed in. The introduction follows as ordinary pages from page ii (`DESIGN-RULES.md` 15.3).
2. The phone's Bible contents is one list (mock-up "a"): the reader's book's chapters, then the title page and introduction, then every book under its testament heading; tapping a book shows its chapters at the top; no groups, no breadcrumb, no "other books", and no way-back link ("remove the 'back to Proverbs 30' link entirely"); every chapter and book row counts its highlights and notes in words when it has any ("that list also needs to show highlights and notes for each line") (rule 10.5).
3. On the phone each highlight in notes & highlights shows the first line of its passage, cut with "…", in the book's font beside its colour mark (rule 10.7).
4. The initial spans its lines exactly, top on the first line's capital height and bottom on the last line's baseline, in every layout, text size, line spacing and face; a play's chapter that opens on a stage direction or a speaker's label has no initial (rule 2.8; `tokens/measurements.md`, "Initial (drop cap)").

**The pictures.** No designer redrew them. As in update 6, each phone frame whose picture the ruling changed was redrawn from `compare.cjs --snapshot` of the built reader, in the ruling's region only, full width, every other pixel staying the designer's: the title page and the introduction's pages, picture y 100–1512 (F004, which F009 shares; F010, F011, F012, F015, F016); the Bible's contents and notes & highlights under the bar, picture y 184 to the foot (F124–F127, F136). All stay `pixel`. ERRATA.md has a row for each group.

**Assertions and fixtures.** F004, F009, F015 and F016 take the built places of the title page's parts, assert that the introduction is not on the title page (count 0) and check "swipe to turn"; F015's account line is 13px. F010–F012 find the introduction's pages (`nr-intro-flow`); F010 and F011 take the section heads' built size and ink (rule 15.5, owner ruling 11 Dec 2026, which S6's checks had not followed). F124–F127 assert no breadcrumb, no way-back link and no "other books" (count 0), the book's count in chapters and the shown book's head; F124 and F125 now tap Ruth and Job (`states/fixture-changes.json`), since the crumbs their steps clicked no longer exist. The drawn initial's box in the frames that check it takes the built side (rule 2.8: 69.5px on the phone, was 62; F024, F049, F057, F143–F145, F152–F154, F157, F165, F166, F175, F176, F188–F191, F196, F204–F208, F212, F257, F260, F261, F269, F280, F286, F292, F294, F307, F321, F322, F329, F340, F341, F345), and F033's card stands where its line's words now are. F007's section heads take their built size and ink (rule 15.5). Each changed check names the owner ruling of 11 Dec 2026.

---

## Update 12 — 10 December 2026 — the reader's margin numbers meet WCAG AA

**What changed.** Coordinator's ruling under the owner's autonomy on the new design (readability first): the reader's own margin numbers (13px, weight 500, so not large text: 4.5:1 is the target) were 2.5–3.1:1 on the light themes. `--nr-note-mine` keeps its hue (43°) and saturation and is darker: Book and White #7c5c0d (was #a67c12; 4.57:1 on the margin room, 5.06:1 on the page, 5.54:1 on the card), Light #70540c (4.57:1 on its darker room). Dark keeps #c2bba9 (9.46:1). The token colours only the numbers (spread, notes column, the chooser), in `tokens/tokens.css`, `tokens/tokens.json` and the app copy. The AI layer's pale numbers stay as they are (rule 2.5).

**The pictures.** Not redrawn. The 68 frames whose fixtures hold a note of the reader's (F018–F036, F050, F077–F116, F134–F140, F252–F255, F268, F275, F276, F296, F297, F301–F305, F316–F320, F332, F333) all pass against the build with the darker numbers: a number is an anchored part, judged by its place rather than by its pixels, or a glyph too small to move a block past the tolerance. So no picture differs from the build by more than the thresholds allow, and there was no failing region to redraw.

**Assertions.** F104 asserts the darker gold on number 2. `app/scripts/check-new-reader-margin-cards.mjs` now judges the reader's own numbers in the notes column in all four themes. It failed on #a67c12 (2.82, 2.46 and 3.13:1) and passes on the new values.

---

## Update 11 — 10 December 2026 — read-through fixes: the margin cards, Dark notes, sentence case

**What changed.** Fixes from the production read-through (READ-THROUGH.md in progress/acceptance on the branch nr/acceptance-readthrough, PR #1037, bugs 1, 3, 12, 13, 16 and 18). No frame's picture is redrawn; the assertions below follow the build.
- Rule 2.6 and 11.6: the note card's Ask reads "⁂ Ask", in sentence case as the selection bar has it (it was kept in lower case after F079). Assertions: F077, F078, F079, F081, F083, F084, F296 (the tool and the tools row).
- Rule 2.6: contents search sets its labels in sentence case with no letter-spacing ("All", "Book", "Chats", "Chapter titles", "In the text", "Go to", "Verses in Proverbs 28", the place line, "Show more"). Assertions: F128–F133, F313, F314 (`text`, `font-variant-caps: normal`, `text-transform: none`).
- Tokens: `--nr-note-mine-label` is #7a5c17 (Light #6e5315; was #8a6a1f), so "Note" in the notes column meets WCAG AA on the margin room in Book, Light and White. The notes column's colours are the theme tokens (`--nr-note-margin`, `--nr-note-label`, `--nr-note-ai`, `--nr-ink-note`, `--nr-note-mine`, `--nr-note-mine-label`): in Dark the reader's own note was drawn in Book's ink on the dark room.
- The AI card in the notes column stands above production's margin rail, and a note it covers steps aside (bug 1). The ribbon's chapter name gives way last (bug 16). On a chapter turn on the spread the bar and the foot keep the spread on screen until the leaf comes down (bug 18).

**Check.** `app/scripts/check-new-reader-margin-cards.mjs` (in the `new-reader` job).

---

## Update 10 — 10 December 2026 — owner approval: 23 pictures from today's build, F054 structural

**What changed.** Owner approval, Anders, 10 Dec 2026, relayed by the coordinator after Anders reviewed side-by-side sheets of the 21 frames of `QUESTIONS.md` Q-ACC-01 (design beside build): "Yes. ... anything related to new design just go". The reference pictures of F039, F040, F041, F043, F045, F046, F050, F052, F053, F054, F101, F223, F226, F227, F234, F237, F245, F247, F266, F302 and F303 are replaced whole by `compare.cjs --snapshot` of the built reader (round 2 on main, `b7e8c4b6cd`, with updates 8 and 9), and F054 becomes `structural`, as every other spread frame has been since #1006 (`build/COMPARE.md` § 5, the structural table). F233 and F236, the two margin-reader frames whose fixtures update 9 corrected and which were not on the sheets, fail on pixels for the same rulings (the margin reader's wider text, the bar of owner round 1) and are replaced under the same approval ("anything related to new design"); the owner may want to look at those two.

**The run.** Full compare over all 351 frames on a fresh state page, concurrency 2: **342 pass, 0 fail, 9 manual** (`kinds: 106 pixel, 236 structural, 9 manual`). `progress/acceptance/` holds its `results.json`, `index.html` (the built and diff pictures, 117 MB, are not committed; the report's design pictures link to `frames/`) and `contact-sheet.jpg`.

**What this means.** These pictures now hold the build of 10 Dec 2026: from here on a pixel difference in them is a change from that build, not from the designer's drawing. Their assertions are unchanged and still come from the package and the rulings (updates 8 and 9).

---

## Update 9 — 10 December 2026 — F233 and F236: their steps reach their frames again

**What changed.** Two margin-reader fixtures, each listed in `states/fixture-changes.json`.
- F233: the step's scroll put paragraph 0 at -129px. With the margin reader's text 744px wide (owner ruling 10 Dec 2026), the paragraphs are shorter and the spoken word "gone?" then stood whole above the ribbon (top 806px, ribbon 842px), so the voice was not away and "back to the voice" never came (R-139: the whole word must be in view). The scroll now puts paragraph 0 at 30px: the word stands half under the ribbon's edge, as the picture draws it, and the link comes.
- F236: `state.scroll` named paragraph 0 without a chapter, which matched chapter 1's paragraph 0, laid out above chapter 2 and already at the top of the scroll (352px), so the wheel could not bring it to 470px. The scroll names chapter 2, as F039, F052 and F291 do. Its checks of chapter 2's head, initial and primer line read the second head on the page (`index` 1, `build/COMPARE.md` § 6), and the head stands where production's follow puts the spoken title when play starts.

Both frames' checks take the built values the rulings moved (update 8's marks). Every assertion of both passes; both still fail on pixels only, like the other pixel frames of `QUESTIONS.md` Q-ACC-01, until their changed regions are redrawn.

---

## Update 8 — 10 December 2026 — the whole-project compare: S5 and S6 checks catch up with the rulings

**What changed.** No new ruling. The full compare over all 351 frames (`SLICES.md`, "Acceptance — the whole project", item 2; `progress/acceptance/`) found the frames judged in S5 and S6, and S6's title-page spreads, still asserting the geometry and case from before the owner's rulings of 9 and 10 Dec 2026: updates 3 to 7 had corrected S1, S2, S3, S4 and S7 only. Their checks now take the built values where a ruling moved or recased a part, each marked with the ruling: "[book margins, 10 Dec 2026]" (update 4: the book `W − 128` × `H − 145`, 1312 × 755 at x 64, y 89, or y 72 on the title page; text 532px; foot line y 870; ribbon y 849), "[owner ruling 10 Dec 2026: notes closer to the text]" (the margin reader's 744px text at x 200 on a 936px sheet, `progress/S7.md`), "[phone page, owner ruling 10 Dec 2026]" (update 7: the text block from y 102, 684 high), "[owner round 1, 9 Dec 2026]" (update 3: the centred title, the edition part beside the icons, the bar and every panel one surface `--nr-bar`, no × in a panel head) and "[no all caps, owner ruling 10 Dec 2026]" (sentence case: "Primer · Summary", "AI narration · Loomings", "Original · 1851", "Replay", "Back to the library"). Three ERRATA rows name the spread's and the margin reader's new geometry for frames drawn before it, and F054's hint.

Frames: F002, F005, F006, F008, F013, F014, F271 (title page); F037–F053, F098, F101 (S6); F168–F170, F213–F251, F262–F267, F270 (S5); F301–F303 (The End). Where a ruling moved the text, a number the pagination gives moved with it: F221's time is 1:02 (page 1 starts later on the smaller column), F243 and F244 play from "some" at 2:04 (the phone page holds two more lines). F047 takes the Bible's head without the biblical book's name and the larger initial (rule 5.3a, owner round 1).

**Build and state page.**
- Rule 5.3b: on the spread the first-visit hint stands under the primer line only on the book's first chapter; on any other chapter it is the quiet line under the book (`NrFootHint`). F054 opens on chapter 4 and its Explain answers, so by the owner's ruling of 16 Nov 2026 ("after the first successful Ask, Explain or Simplify the hint never returns") it shows no hint; its check says so (ERRATA F054).
- A reader link that names the original (`edition=original-en`) with a scene hash keeps its selection in the original (`labReaderHandoff.ts`), so F054's link opens its Explain card, as `states/STATES.md` F054 "Reach it" says. Scene pages still hand over in Modern English.
- The state page keys the Bible's places by biblical book (`harness.js`, as `labPosition.ts` writes them), so F047 lands on the account's Psalm 22 and offers "continue from Psalms 23".
- F054 checks the lit number of its saved answer (erratum F054, rule 5.5a) and the answer by S4's id `nr-card-answer`.

**The pictures.** None redrawn in this update. The pixel frames whose pictures the rulings changed (listed in `QUESTIONS.md` Q-ACC-01) still fail on pixels until their changed regions are redrawn by update 3's method.

**The run** (`progress/acceptance/`: `results.json`, `index.html` with the failing frames' pictures, `contact-sheet.jpg`; concurrency 2 on a shared 4-core machine). Before update 8: 263 pass, 79 fail, 9 manual. After: **319 pass, 23 fail, 9 manual**; every assertion of every frame passes. The 23: 21 `pixel` frames that fail on pixels only (F039, F040, F041, F043, F045, F046, F050, F052, F053, F054, F101, F223, F226, F227, F234, F237, F245, F247, F266, F302, F303) and two whose fixture steps stop (F233, F236). F093 failed once under load (its streamed answer cut short), then passed alone and in the second full run.

---

## Update 7 — 10 December 2026 — owner rulings on the phone: the bar, the landing, more lines per page

**What changed.** Owner rulings of 10 Dec 2026, from a real iPhone (after updates 4 and 5). (1) The phone's top bar is the page's own paper, no band, no hairline, and greys out after the first page turn as production's phone bar does (`DESIGN-RULES.md` 9.2a-phone, `spec/MOTION.md` M-09). (2) The phone's first opening lands on the title page and pages forward through the front matter into chapter 1 (`DESIGN-RULES.md` 15.2, `spec/MOTION.md` M-02). (3) The phone page holds about two more lines: the text block starts at `T + 52` (was `T + 62`) and runs to 12 px above the progress line (`tokens/measurements.md` "Phone upright": 338 × 684 at 390 × 844, was 338 × 627). (4) Rule 15.1a: once the cover motion has started, the closed book waits for the reader up to 4 s after the tap.

**The pictures.** No designer redrew them. Phone frames whose bar the ruling recoloured had their bar repainted to the paper (the band's colour moved to the paper's in proportion to how much band a pixel shows, the hairline removed; nothing else touched): F024, F025, F030, F031, F061, F065, F072, F080, F087, F152–F154, F208, F274, F292, F297, F299, F306, F307, F329, F334, F340, F341, F344, F345. Frames whose page content the larger page changed were redrawn by `compare.cjs --snapshot` of the built reader at the new page size, in these regions only, every other pixel staying the designer's: F065 and F072 the page between the bar and the progress line (y 92–801: the selection bar now stands where the picture drew it, so it is judged by pixels), F099 the page above the share card (y 92–376: page 1 now shows the shared passage above the card).

**Assertions and fixtures.** Phone frames' checks of the text block take the new block (y 102, height 684) and of what stands in it 10 px higher (79 assertion files, only those numbers). F024 and F025 check the bar's colour (`token:nr-paper`, no shadow). F072 and F073: the page break now falls between the first two highlights and the third, so the first two move to the same page as the third, just after it in the same paragraph ("Are the green fields gone?", "What do they here?"), same colours and ids; their checks are as strict as before. F004, F009–F012 are again the fixtures as handed over (a first opening whose first step waits for the title page), so their entries leave `states/fixture-changes.json`; F072 and F073's change is listed there. `build/compare/compare.cjs`: the phone's book-text cap follows its own rule (the design's text block, now 70.2 %, plus 2 points: 72). New check: `app/scripts/check-new-reader-phone-turn.mjs` (the page turn's first and last frames against the page, and the quiet bar).

---

## Update 6 — 10 December 2026 — no author block after the title page, for now

**What changed.** Owner ruling of 10 December 2026: "Let's skip the about author content for now". It applies to the new reader only. The library's cover flap belongs to the old design, which stays as it is. The author block after the title page (portrait, "the author", name and years, occupation, biography) is not drawn while `SHOW_AUTHOR_BLOCK` in `app/src/lab/newReader/opening/NrFrontMatter.tsx` is off. The title page keeps the author's name. The introduction follows the title page directly on the phone, the spread, the margin reader and Compare. A book with no introduction has nothing one turn back on the spread and no second sheet in the margin reader. The ruling is in `ERRATA.md` (rule 15.4).

**The pictures.** No designer redrew them. As in update 3, each phone frame whose picture the ruling changed was redrawn by `compare.cjs --snapshot` of the built reader, in the ruling's region only, full width, every other pixel staying the designer's. On the title page (F004, which F009 shares; F015; F016) the region runs from the old hairline over the author block to the foot of the text region (picture y 680–1512 for F004, 780–1512 for F015 and F016). On the introduction's later pages (F010, F011, F012) it is the text region whole (picture y 100–1512), because the introduction now breaks one block earlier. All seven stay `pixel`, with the usual thresholds. F007 (spread) is `structural` already and keeps its picture.

**Assertions.** F004, F009, F015 and F016 assert no author block and no portrait (count 0) where they checked its parts. F004, F009, F015 and F016 take the built place of the introduction's head, and F007, F010 and F011 the built places of the section heads. Each changed check names the owner ruling of 10 Dec 2026.

---

## Update 5 — 10 December 2026 — the menu scale, Contents without leaders or bar, Notes & highlights labelled

**What changed.** Owner rulings of 10 December 2026 on the live new reader, from screenshot mockups. The rules are `DESIGN-RULES.md` 10.1 (contents), 10.7 (notes & highlights) and 10.8 (the menu scale), the head of the panels section of `tokens/measurements.md`, and thirteen new tokens `--nr-menu-*` in `tokens/tokens.css` and `tokens/tokens.json` (with `--nr-type-panel-title-*` and `--nr-type-contents-row-size` brought to the same scale). In short: every panel and menu takes the t menu's scale ("all menus and fonts should be same size as t-menu in terms of fonts, spacing, etc.. the others are way bigger"); contents has no dotted leaders and no progress bar ("remove both"), the current chapter its rule, a bold title and its %, read chapters greyed with their ✓, and quiet counts of the reader's highlights and notes in place of the ochre dash; each notes & highlights entry carries a sentence-case label (option A of the wireframes), and no prompt the app wrote is ever shown ("we should never state prompts there, but the categories should be clear").

**The pictures.** No designer redrew them. As in update 3, each frame whose picture the ruling changed was redrawn by `compare.cjs --snapshot` of the built reader in the panel's region only (its old and its new place with 72px round it, from the bar's foot down; a book-text column that region touches taken whole; the phone's full page whole), every other pixel staying the designer's. S2: F111, F113, F114, F116, F128, F131, F141, F146, F148, F150, F161, F163, F311–F314. S7: F117–F121, F124–F127, F132, F133. S4: F134, F136. S3: F139, F140.

**Assertions.** The assertion files of the frames that show a changed panel take the built values where the ruling moved, resized or recoloured a part; each changed check is marked "[owner ruling 10 Dec 2026]". S2: F111–F116, F128–F131, F141–F154, F161–F167, F311–F314. S7: F117–F123, F126, F127, F132, F177, F293–F295, F326. S4: F134–F136, F171–F175. S3: F137, F139. `app/scripts/check-new-reader-panel-shell.mjs` reads the joins of contents at x 550.25 (440px) and of the edition panel at x 720.125 (240px).

---

## Update 4 — 10 December 2026 — the spread's book margins, one more line, and the turn into another chapter

**What changed.** Owner rulings of 10 December 2026 on the live new reader (two-page spread, the Bible at Galatians 1):

1. "We need a little more space / margin for the book … both on the top and the sides": the board now stands 24px (`--tui-space-6`) under the bar and the book 64px (`--tui-space-8` + `--tui-space-4`) from the window's sides, so the page-turn arrows at the window's edges stay clear of the board.
2. "The bottom (incl the footer) should have same space as top": under the board, the band down to the window's foot is 42px, the foot line's 18px with the top's 24px shared round it (12px above, 12px below). The book is `H − 145` high and `W − 128` wide (at most 1712px), at y 89; the foot line stands 26px under the pages.
3. "We shud prolly fit one more line here": the page's head and foot margins are tighter (`clamp(36px, book height × .077, 66px)` and `clamp(34px, book height × .068, 60px)`), and the running head and the folio stand a furniture gap of `clamp(10px, book height × .019, 16px)` from the text. Per page: 20 lines at 1440 × 900, 16 at 1280 × 720 (was 17), 26 at 1792 × 1120, 30 at 2000 × 1250. The tablet lying flat keeps its own geometry.
4. "When you turn the page to a new chapter in 2 page spread it jumps instead of turning the page": a turn into the next chapter, or back into the one before, now runs the ordinary page turn (M-06) and lands where rule 5.3 says.

The rules are in `DESIGN-RULES.md` 5.2 and 5.7 and `spec/MOTION.md` M-06; the values are in `tokens/measurements.md` (two-page spread, Compare, the formulas, the audio ribbon) and `tokens/tokens.css` / `tokens.json` (the spread's layout tokens at 1440 × 900).

**The pictures.** None redrawn. Every frame the ruling moved is `structural` (since #1006), so the pictures are judged by its regions; the boxes are the assertion files' job.

**Assertions and fixtures.** Assertion files of 108 frames (S1, S2, S3, S4, S7) take the built values where the ruling moved a part: the book, pages, running heads, folios, text regions, foot line, margin numbers, cards and panels. Each changed check is marked "[book margins, 10 Dec 2026]". Some passages now fall on another spread, because the text column is 532px wide where it was 552px. In 22 frames, "meditation and water are wedded for ever" (paragraph 4, 585–625) now opens the next spread, so their check for that note's number is a count-0 check whose name says why. F058's chapter now ends on a left-hand page, so its end line is "summary" (rule 8.4). The cards of F091, F268 and F275 open above their line, because there is no room under it (rule 5.6). Four fixtures change, each listed in `states/fixture-changes.json`:
- F084's note starts at "tied to counters", so it still crosses the fold.
- F070, F094 and F095 open on page 3, where their passage now stands; their numbers 1–4, now on the spread before, are count-0 checks.

`app/scripts/check-new-reader-chapter-turn.mjs` checks item 4, and runs in `verify.yml`.

---

## Update 3 — 9 December 2026 — owner round 1: the bar, the margin bar, the t menu, panel heads, AI use, Reading now

**What changed.** Owner ruling 9 Dec 2026 (owner round 1), from screenshot mockups. The rules are in `DESIGN-RULES.md` 6.8, 7.6, 9.1, 9.2a, 9.2c, 9.2d, 9.5, 12.4 and 15.6, `spec/MOTION.md` M-09, M-10 and M-12, `spec/INTERACTION.md` R-057, R-060, R-063, R-074, R-075 and R-187, the head of the panels section of `tokens/measurements.md`, and three new tokens (`--nr-bar`, `--nr-bar-line`, `--nr-bar-shadow`) in `tokens/tokens.css` and `tokens/tokens.json`. In short: the bar is one tinted band with a hairline, the same colour open or closed, and every panel is the same surface; the margin reader's bar hides on scroll; the title is centred and still, the edition part beside the icons in sentence case; the t menu about 20% smaller (phone: 232px flush right with one join, a bold t); one control per panel head; sentence-case section labels; the AI use row "62% ›" opens Profile; Reading now in compact rows whose list scrolls under a fixed head and Library.

**The pictures.** No designer redrew them. Each frame judged in S1, S2, S5 or S6 whose picture the ruling changed was redrawn by `compare.cjs --snapshot` of the built reader, in these regions only, every other pixel staying the designer's: the bar (the top 58px; with a desktop panel open the top 96px, where the old open bar's shadow fell), and each panel at its old and its new place with 72px round it for the shadow and the joins (the phone's bottom cards and full page likewise). The regions were looked at side by side with the old pictures before they were taken. S1: F017, F019, F020, F024, F058, F061, F272, F347, F348, F349. S2: F111–F116, F128–F131, F141–F167, F311–F314. S5: F169, F170, F213–F217, F219, F222–F231, F234, F237, F239, F245–F250, F262–F267, F270. S6: F037–F043, F045, F046, F048, F049, F051–F053, F303. Frames that already failed on this machine before the change (S5: F168, F220, F221, F233, F235, F236, F238, F243, F244, F251; S6: F002, F005, F006, F013, F014, F044, F047, F050, F054, F098, F101, F271, F301, F302) and frames judged in S3, S4 and S7 were not redrawn.

**Assertions and fixtures.** The assertion files of the redrawn frames take the built values where the ruling moved or recoloured a part (each changed check is marked "[owner round 1, 9 Dec 2026]"); "×" checks on panels reached from the t menu now assert that there is no ×. Margin-reader fixtures that scroll before they reach for a header control gain a focus step on that control (the bar is hidden after the scroll); each is listed in `states/fixture-changes.json`. F158's copy lists "55%" in place of "Resets 1 January". `app/scripts/check-new-reader-panel-shell.mjs` and `check-new-reader-panels.mjs` read the join 2px out and expect the panel 1px over the bar's hairline (`build/TESTS.md`, S2).

---

## Update 2 — 8 December 2026 — the bar and its panel are exactly the same colour

**What was wrong.** In the frames the top bar was slightly darker than the panel just above it (up to 8 levels per channel in the light theme, 2 in the dark theme, 3 on the phone's t menu). The cause was the panel's own shadow falling upward onto the bar. The owner saw it as "almost the same colour" and wants exactly the same colour.

**What is right now.** `DESIGN-RULES.md` 9.2c. In short: the bar, the panel it opens, the joins and every header inside the panel have the same token and the same pixel value on screen. The panel's shadow falls on the page only, never on the bar. No line, shadow, gradient, tint or scrim lies on the bar above the panel or between the two. A reader must not be able to see where the bar ends and the panel begins.

**What changed in the package.**

| Path | Change |
|---|---|
| `DESIGN-RULES.md` | Rule 9.2c added |
| `tokens/measurements.md` | A paragraph "One colour for bar and panel" at the head of the section on panels, with the values and how to keep the shadow off the bar |
| `build/TESTS.md` | The S2 panel check asserts identical pixels above and below the panel's top edge |
| `reference/css/reader.css` | The panel's shadow is cut at the bar's bottom edge |
| `frames/` | 79 pictures redrawn in the bar only, in the 23px above the panel (nothing else in them changed) |
| `UPDATES.md` | This entry |

The 79 frames: the 78 frames of update 1, and F157 (the t menu on the phone).

**What to do.**

1. Bring the update across:
   `git checkout origin/claude/happy-brown-0x2zcz -- docs/design/reader-redesign/DESIGN-RULES.md docs/design/reader-redesign/UPDATES.md docs/design/reader-redesign/tokens/measurements.md docs/design/reader-redesign/build/TESTS.md docs/design/reader-redesign/frames docs/design/reader-redesign/reference/css/reader.css`
2. Run the checks named at the top of this file.
3. In your build, give the bar (while a panel is open), the panel, the joins and the headers inside the panel one and the same colour token. Remove whatever makes them differ on screen: a shadow that reaches the bar, a border or hairline between bar and panel, a scrim or dim layer that covers one and not the other, an opacity or a blend on one of them.
4. Add the pixel check from `build/TESTS.md` (the S2 panel check) and run it for every panel, in the light and the dark theme, on desktop and phone. The picture comparison alone does not catch this fault: the difference is far below its thresholds.
5. If you have already built any panel, fix it now and re-run compare for the 79 frames.
6. Record in `PROGRESS.md` that update 2 was taken, with the commit.

---

## Update 1 — 8 December 2026 — the curved join between the top bar and every desktop panel

**What was wrong.** The owner approved desktop panels that flow out of the top bar: bar and panel are one shape, joined by curves. A late drawing fix removed the curves by mistake, so 78 frames showed each panel as a square-topped box under the bar. The owner did not approve that. The curves are a key feature of the desktop design.

**What is right now.** `DESIGN-RULES.md` 9.2 and the new rule 9.2b. In short: on each side of an open desktop panel where there is window beside it, the bar's bottom edge runs into the panel's side through a concave quarter-circle of radius 16px in the panel's paper. A panel at the window's right edge (every panel from Aa and t) is flush with that edge and has the join on its left only. Phone panels are unchanged.

**What changed in the package.**

| Path | Change |
|---|---|
| `DESIGN-RULES.md` | Rule 9.2 reworded; rule 9.2b added |
| `tokens/measurements.md` | The join's geometry and the CSS that draws it, at the head of the section on panels |
| `spec/MOTION.md` | M-10: the joins unroll with the panel |
| `spec/INTERACTION.md` | R-067 names the joins |
| `states/NEW-BEHAVIOUR.md` | N-13: the panel shell draws the joins |
| `build/STATE-PAGE.md` | New test id `nr-panel-join` in the table of test ids |
| `build/TESTS.md` | The S2 panel check asserts the joins |
| `SLICES.md` | S2 names the joins |
| `build/check/make-skeletons.cjs` | Writes a check for each join |
| `build/compare/skeletons/` | 78 skeletons gain the join checks |
| `frames/` | 78 pictures redrawn at the join only (a 16 by 16 px square at each join; nothing else in them changed) |
| `reference/css/reader.css`, `reference/*.html`, `reference/manifest.json` | The reference pages draw the joins |
| `UPDATES.md`, `README.md` | This file, and the pointer to it |

The 78 frames: F111, F112, F114, F115, F117–F123, F128, F129, F131, F132, F134, F135, F137, F139, F141, F142, F146–F151, F155, F156, F158, F160–F164, F167–F169, F171–F174, F177–F180, F183–F187, F193–F195, F197–F203, F209–F211, F250, F256, F258, F259, F278, F279, F284, F285, F293, F295, F311, F313, F315, F326.

**What to do.**

1. Bring the update across:
   `git checkout origin/claude/happy-brown-0x2zcz -- docs/design/reader-redesign/DESIGN-RULES.md docs/design/reader-redesign/UPDATES.md docs/design/reader-redesign/README.md docs/design/reader-redesign/SLICES.md docs/design/reader-redesign/tokens/measurements.md docs/design/reader-redesign/spec docs/design/reader-redesign/states/NEW-BEHAVIOUR.md docs/design/reader-redesign/build/STATE-PAGE.md docs/design/reader-redesign/build/TESTS.md docs/design/reader-redesign/build/check docs/design/reader-redesign/build/compare/skeletons docs/design/reader-redesign/frames docs/design/reader-redesign/reference`
2. Run the checks named at the top of this file.
3. If you have already built any desktop panel, rebuild its shape to rule 9.2b before you continue, and re-run compare for the frames above. If you have copied a skeleton to an assertion file for one of these frames, add the `nr-panel-join` checks from the new skeleton.
4. Keep the join checks. The picture comparison alone passes a panel built without joins: the joins are too small for its thresholds (tested on F112, F139, F155 and F295). The `nr-panel-join` checks in the assertion files and the pixel test in `build/TESTS.md` (the S2 panel check) are what prove the joins. Look at each panel yourself at full size as well.
5. Record in `PROGRESS.md` that update 1 was taken, with the commit.

## One-shot D, 16 Dec 2026 (cards, notes, settings)

From Anders's phone and desktop test. D1 hairline above the explain card's Ask field (rule 7.5d). D2 a margin click opens the note box at the click (margin reader: head level with the click, kept inside the window; spread: 8px under the clicked line, was 12px). D3 "the bullet opens a new note card" did not reproduce (margin reader, spread, phone touch, empty and filled notes, bullet then Enter): the control toggles a bullet in the same note and it persists over a reload; a Mod+Shift+8 chord and a regression check were added. D4 every phone settings card, audio settings and the chat card swipes away from its grab or head; audio settings on the phone takes the menu scale. D5 `openAiSettingsLayer` draws the rule 7.5b card under the new reader (own PDFs' t menu, Profile fallback). D6 contents search takes the caret; Escape clears, then closes. D7 the phone chat card has no × and no letter-spacing. Check: `app/scripts/check-new-reader-cards-notes.mjs`, `app/src/lab/openAiSettingsLayer.newReader.test.tsx`.
