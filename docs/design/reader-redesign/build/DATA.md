# Data — what the new design needs that the app does not have yet

What this file is: for each new piece of data the frames show, where it already exists in production, what is missing, exactly how to produce it without any paid call, and what to show when it is absent.
When to read it: when a frame shows a value and you need to know where it comes from; and in slices S1, S5, S6 and S7.
Nothing here needs a model, an API or a human writing content. Everything is computed from files in the repository or from records the app already keeps.

Paths starting `app/` are in the Tinct repository (line numbers for `origin/main` at `19b8f1e`). Paths starting `data/` are in this folder (`build/data/`).

## 0. Summary

| # | Need | Shown in | Exists today? | Produced |
|---|---|---|---|---|
| 1 | Engraved initial per chapter | Chapter openings; frames F346–F349 | No | Build time: 182 ready drawings in `data/initials/initials.json`, chosen by a rule |
| 2 | Cloth colour per book | The board round the pages; F350, F351 | No (only a hand-set `coverColor`) | Build time: `data/cloth/cloth.json`, 128 books, made from the covers |
| 3 | Difficulty dots per edition | Title page, edition control; F002, F005, F006 | Yes, as three words | Runtime: map the word to dots |
| 4 | Chapter audio elapsed and total time | The ribbon; F213–F251 | Yes, computed; not shown as text | Runtime: format two existing numbers |
| 5 | Begun and finished dates, counts | The End page; F301–F303 | Partly | Runtime: derived from existing records; lines are omitted when unknown |
| 6 | "made in the original · 1851" | Notes and highlights after an edition change; F139, F140, F296, F297 | The fact is stored; the note is not shown | Runtime: from the mark's stored edition and the edition's year |
| 7 | Read and finished chapter marks | ✓ in contents | Yes | Runtime: existing position record |
| 8 | AI allowance figures | The usage bar and limit notices; F275–F286 | Yes, as a fraction | Runtime: existing route; no amounts exist or are shown |
| 9 | Display title and subtitle | Header, title page, The End | Partly | A small table in the app |
| 11 | Title page and introduction | F002, F004–F012 | Yes, in the library's files | Runtime: read from production's files; nothing is written |

## 1. Engraved initials

**Design:** each chapter opens with an engraved initial: dark square, paper double rule, a motif, the letter in paper fill; three lines deep (two at the largest text size); one style, a different drawing per chapter (`../DESIGN-RULES.md` 2.8, 17.4).

**Exists today:** nothing. Production draws a plain enlarged first letter.

**What this package gives you**

| File | What |
|---|---|
| `data/initials/initials.json` | `{ "motifs": ["waves","rope","harpoons","patchwork","rigging","shells","vines"], "svg": { "A|waves": "<svg viewBox=\"0 0 68 68\">…</svg>", … } }` — 26 letters × 7 motifs = 182 drawings, about 4.9 KB each, 890 KB in all. Byte-identical to the drawings in the frames. |
| `data/initials/initials.py` | The generator (`engraved(letter, motif, seed)`). Python standard library only. |
| `data/initials/make.py` | `python3 make.py initials.json` regenerates the file; `python3 make.py --check initials.json` fails if it differs. Each motif has one fixed seed (`waves` 8, `rope` 15, `harpoons` 22, `patchwork` 29, `rigging` 64, `shells` 85, `vines` 7), so output never changes. |

**Which drawing a chapter gets** — sea motifs belong to Moby-Dick only; every other book uses the three neutral ones:

```ts
const SEA = ['waves', 'rope', 'harpoons', 'patchwork', 'rigging', 'shells']   // Moby-Dick only
const NEUTRAL = ['vines', 'patchwork', 'rope']                                 // every other book
const MOBY_DICK: Record<number, string> = { 1: 'waves', 2: 'rope', 3: 'harpoons', 4: 'patchwork', 9: 'rigging', 12: 'shells' }

function initialMotif(bookId: string, chapterNumber: number): string {
  if (bookId === 'moby-dick') return MOBY_DICK[chapterNumber] ?? SEA[(chapterNumber + 2) % 6]
  return NEUTRAL[chapterNumber % 3]
}
// drawing = initials.svg[`${letter}|${initialMotif(bookId, chapterNumber)}`]
```

`chapterNumber` is the number printed in the chapter head (Paradise Lost "BOOK 2." → 2; John "CHAPTER 3." → 3; The Odyssey "BOOK 17." → 17), not the app's running chapter count. Checks: Moby-Dick chapters 1, 2, 3 → waves, rope, harpoons (F347–F349); Pride and Prejudice chapter 1 → patchwork (F338); The Odyssey book 17 → rope (F339); Paradise Lost book 2 → rope; John 3 → vines. Seven frames draw a sea motif on a book that is not Moby-Dick (F047, F287, F288, F291, F341, F343, F345). `../ERRATA.md` lists them; the rule above is what gets built.

**The letter:** the first character of the chapter's first paragraph of running prose, upper-cased, after skipping opening quotation marks and brackets (`“ ‘ " ' ( [`). The drawn letter replaces that character in the text; the skipped quotation mark is not shown (as printers do). A screen reader must still get the whole word: keep the full first word in the DOM for assistive technology (visually hidden) and mark the drawing `aria-hidden="true"`, as the frames' markup does.

**When there is no initial** (the paragraph starts as ordinary text, no drawing, no gap):

| Case | Rule |
|---|---|
| The first character is not A–Z after upper-casing (a digit, `É`, `Æ`, a non-Latin letter) | No initial |
| The chapter opens with verse lines set as lines, a play (frame F344), a letter's address or date line (F345), a list, a heading or a figure | No initial. Use the paragraph kinds the reader already knows (`ParagraphKind` in `app/src/types/index.ts`; `setsNewlineVerse`, `hasVerseLines`). Verse that is set as running lines with a chapter head, like Paradise Lost in F343, does take one. |
| Bible chapters | Initial on the chapter's first verse (F287). A psalm takes its initial on its title line when it has one ("A Psalm of David.", F289, F292; F047), and on its first verse line when it has none, set beside the lines as in F343 (designer default) |
| A reader's own book or PDF | Same rules as any book; `bookId` is not `moby-dick`, so the general rule applies |
| The reader is not at a chapter opening (mid-chapter page) | No initial, of course |

**Using it in the app**

1. Copy `initials.json`, `initials.py` and `make.py` to `app/scripts/initials/`, and commit the JSON as `app/src/lab/newReader/initials/initials.json`. Import it only from the lazy new-reader chunk (`FLAG.md` § 5); it must not enter the first-page graph. 890 KB raw is 92 KB gzipped (measured); it counts toward budget V2 (`TESTS.md` § 5) only if it loads before the reader is ready, so load it with a second `import()` when the first chapter opening is about to be drawn, not with the main new-reader chunk.
2. Render the drawing as **inline** `<svg>`, not `<img>`: the letter is SVG text in `EB Garamond`, and an SVG loaded as an image cannot use the page's fonts.
3. Every drawing has a `<clipPath id="clN">`. Two drawings on one screen (spread with two chapter openings, Compare) would clash: give each rendered instance a unique id (React `useId()`), replacing both `id="clN"` and `url(#clN)`.
4. The two colours are literal in the file: ground `#1d1914`, line `#efe7d2`. At build time replace them with `var(--nr-initial-ground)` and `var(--nr-initial-line)`. The values are in `../tokens/tokens.css`: Book, Light and White themes — ground `#1d1914`, line `#efe7d2`. Dark — ground `#2c2d30`, line `#d6d1c7`. E-ink — ground `#000000`, line `#ffffff`.
5. Size and wrap: `../tokens/measurements.md`.

**Tests:** `initialMotif` for the seven cases above; the no-initial cases; `make.py --check` in the `app` CI job; every `A–Z × 7 motifs` key exists.

## 2. Cloth colour per book

**Design:** the board showing round the pages has the book's own cloth colour, derived from its cover; no hand-set colour per book (`../DESIGN-RULES.md` 2.7). Dark theme and e-ink use their own fixed board (rule 3.2: Dark cloth `#26282b`); the per-book cloth applies in the Book, Light and White themes.

**Exists today:** `coverColor` and `coverAccent` per book in `app/src/data/bookRegistry.ts` (Moby-Dick: `'#1a2a3e'`). These are hand-set and are **not** used for the cloth.

**What this package gives you**

| File | What |
|---|---|
| `data/cloth/cloth.json` | `{ "default": { "top", "bottom" }, "books": { "<bookId>": { "top", "bottom", "how", "source" } } }` for all 128 books that have a cover in `app/public/covers/v2/` at `19b8f1e`. `top` and `bottom` are the two stops of `linear-gradient(180deg, top, bottom)`. `how` is `"edge"` (49 books) or `"dominant dark tone"` (79 books); `source` is the colour before it was made cloth-like. 111 distinct cloths among the 128 books. |
| `data/cloth/cloth.py` | The generator. `python3 cloth.py <covers dir> <out.json>`; `--check` fails if the table is out of date. Needs Pillow, which the repository's scripts already use (`app/scripts/prepare-lighthouse-release.py`). Fixed size, fixed seed: the same cover always gives the same cloth. |

The rule, as implemented in `cloth.py`:

1. Shrink the cover (`<id>@2x.webp`, else `<id>.webp`) to 120×180.
2. Take the mean colour of the outer 4 px band. If its lightness (HLS) is below 0.35, that is the source.
3. Otherwise collect every pixel with lightness 0.08–0.45 and saturation ≥ 0.12, cluster them into 4 groups (k-means, 12 rounds, seed 3); the largest group's centre is the source.
4. Keep the source hue; clamp lightness to 0.16–0.24 and saturation to 0.15–0.50. `top` = lightness + 0.035, `bottom` = lightness − 0.01.

Checks: the table reproduces the six cloths of frame F350 exactly — Moby-Dick `#2b392a`/`#212c21`, Frankenstein `#39534f`/`#304542`, Pride and Prejudice `#5e592f`/`#4e4a27`, The Odyssey `#493c36`/`#3c322c`, Crime and Punishment `#413823`/`#322b1b`, The Bible `#541c1c`/`#431616`.

**Using it in the app**

1. Copy `cloth.py` to `app/scripts/cloth/cloth.py` and the table to `app/src/lab/newReader/cloth.json`.
2. `clothFor(bookId)` returns `books[bookId] ?? default`. Set it on the reader root as `--nr-cloth-top` and `--nr-cloth-bottom`.
3. **When a book has no entry** (a reader's own book or PDF, a book added without a cover, a new book whose table was not regenerated): the `default` cloth, `#3b3329` → `#2d271f` (the ink colour put through step 4). Own books always use the default: their covers are on the reader's device only, and deriving a colour from them is not part of this design (designer default).
4. When covers change: the person adding or changing a cover runs `python3 scripts/cloth/cloth.py public/covers/v2 src/lab/newReader/cloth.json`. Make it impossible to forget: add `python3 scripts/cloth/cloth.py --check public/covers/v2 src/lab/newReader/cloth.json` to the `app` job in `.github/workflows/verify.yml` (Pillow: `pip install pillow` in that step if the runner lacks it), and a line in `books/README.md` step list.

**Tests:** every book in the registry that has a `covers/v2` file has a cloth entry; Moby-Dick equals `#2b392a`/`#212c21`; a missing id gets the default; Dark theme ignores the table.

**Frames drawn with another cloth.** Fourteen frames draw a cloth that is not the table's. The table wins (`../DESIGN-RULES.md` 2.7; `../ERRATA.md`). So that the rest of each frame can still be compared, the fixtures of exactly these frames carry `state.cloth` (`STATE-PAGE.md` § 3) with the frame's drawn colours; no other fixture may:

| Frames | Book | Drawn top colour | Table top colour |
|---|---|---|---|
| F323, F324, F325, F328 (Compare), F347, F348, F349 (initials) | Moby-Dick | `#24404d` | `#2b392a` |
| F047, F287, F288, F289, F290 | The Bible | `#4c1a19` | `#541c1c` |
| F342 | The Brothers Karamazov | `#4a1c1a` | `#371d49` |
| F343 | Paradise Lost | `#1f2230` | `#3c394d` |

Both colours of each are already in the fixtures in `../states/states.json`. Add one assertion to F021's file that proves the table is what the app uses without a fixture override: `[data-testid="lab-root"]` style `--nr-cloth-top` = `#2b392a`. List these 14 frames in `../PROGRESS.md` → "For the owner".

## 3. Difficulty dots

**Design:** difficulty is shown as dots only: `difficulty ●●○○○` (`../DESIGN-RULES.md` 15.3). Modern English shows two filled dots (F002, F005); pointing at Moby-Dick's original shows four (F006).

**Exists today:** `app/src/lab/editionDifficulty.ts` — `EditionDifficulty = 'Easy' | 'Medium' | 'Hard'` (`:4`); 115 reviewed book-and-edition pairs (`:8-122`, for example `"moby-dick:original-en": "Hard"`); `editionDifficulty(bookId, edition)` (`:124-127`) returns `'Easy'` for every `modern-en` edition, the reviewed word for the others, and `undefined` when an edition was not reviewed. Used today as a word in `app/src/lab/LabV2Sheet.tsx:531`.

**Missing:** only the mapping to dots.

| `editionDifficulty` result | Dots | Filled of 5 |
|---|---|---|
| `'Easy'` | `●●○○○` | 2 |
| `'Medium'` | `●●●○○` | 3 (designer default: no frame shows Medium; it sits between the two that are shown) |
| `'Hard'` | `●●●●○` | 4 |
| `undefined` | The whole "difficulty" line is not rendered for that edition. No empty dots, no placeholder. | — |

One and five filled dots are never shown: the review has three levels. Nobody writes new ratings: do not add levels, do not re-rate books, and do not rate an edition that has no rating. An edition with no rating has no difficulty line.

Accessibility: the dots are one element with `aria-label="difficulty: 2 of 5"` (the number filled); the dot characters are `aria-hidden`.

**Tests:** the three mappings; `undefined` renders no line; the label text.

## 4. Chapter audio time

**Design:** the ribbon shows the chapter's elapsed and total time "as production computes them today" (`../DESIGN-RULES.md` 13.1), written `2:28 / 14:12`.

**Exists today:** the numbers, not the text.

| What | Where |
|---|---|
| Duration of one clip: the real `clip.duration` when the clip has loaded its metadata; otherwise an estimate of `characters ÷ 14` seconds (at least 1 s); a title clip counts 0 | `app/src/lab/useLabListen.ts:2483-2492` (`estimatedClipDuration`) |
| The chapter's timeline: `elapsed` = durations of the clips before the current one + the position in the current clip; `duration` = sum of all clips; `estimated` = true while any clip's duration is still an estimate | `useLabListen.ts:2494-2506` (`chapterTimeline`) |
| Returned by the hook as `chapterTime`, `chapterDuration`, `chapterDurationEstimated` | `useLabListen.ts:2689-2691` |
| Shown today only on the dock's slider, as `aria-valuetext` "N of M seconds, estimated total" | `app/src/lab/LabApp.tsx:8749-8760` |

**Missing:** the visible `m:ss / m:ss` text.

**Rule**

1. Text = `format(chapterTime) + ' / ' + format(chapterDuration)`, both from the hook above (with rule 4's prefix). Do not compute a second total anywhere else.
2. `format(seconds)`: floor to whole seconds; under one hour `m:ss` (`0:00`, `2:28`, `14:12`); one hour or more `h:mm:ss` (`1:02:07`). No leading zero on the first number.
3. The total is at playback speed 1×. It does not change when the speed changes (production's numbers are media time). Elapsed is media time too.
4. While `chapterDurationEstimated` is true the total may change by some seconds as clips load. Prefix the total with "~" for as long as that is true: `2:28 / ~14:12` (designer default; `../states/STATES.md` F213). No "about", no other mark. The frames show the plain total because their fixtures have every clip's real length. Never let the elapsed number exceed the total: display `min(chapterTime, chapterDuration)`.
5. Use tabular figures (`font-variant-numeric: tabular-nums`) so the text does not jitter (`CLAUDE.md` "Design preferences": never mono; figures use tabular-nums).
6. Before any clip list exists (narration still being prepared) or `chapterDuration` is 0: show no time text at all; the ribbon shows its loading state from `../spec/`.
7. Keep the slider's existing `aria-valuetext` wording.
8. Skip amounts are fixed: 30 seconds on desktop, 15 seconds on the phone (`../DESIGN-RULES.md` 13.1); production's forward control is `data-testid="lab-hearing-forward"`, 30 s.

In fixtures the two numbers come from `state.audio.time` and `state.audio.duration` (`STATE-PAGE.md` § 3); the frames use `2:28 / 14:12` = 148 and 852.

**Tests:** `format` for 0, 59, 60, 148, 852, 3599, 3600, 3727; elapsed never above total; "~" before the total while it is an estimate and none after; no text when duration is 0.

## 5. The End page: dates and counts

**Design** (F301–F303; `../DESIGN-RULES.md` 15.10):

```
THE END
Moby-Dick; or, The Whale
begun 14 November · finished 7 December
{n} chapters · 41 highlights · 12 notes · 9 hours listened
⁂
summary of the book
share: finished Moby-Dick · back to the library
```

**Where each value comes from**

| Value | Source (existing) | Rule |
|---|---|---|
| `begun <date>` | The reading-time ledger: one row per reader, per reader-local day, per book, with seconds read and listened (`app/src/readingTime/model.ts:39-44` `LedgerRow`; `GET /api/reading-time` returns the signed-in reader's own rows, `app/src/worker/routes/readingTime.ts:4-8`; time counted signed out or offline is kept on the device in `tinct:reading-time-pending:<owner\|guest>`, `app/src/lab/labReadingTime.ts`) | The earliest `day` among the rows for this `bookId` with `read + listen > 0`, including pending device rows |
| `finished <date>` | The same ledger | The latest `day` among those rows. On the day the reader first reaches The End this is today. This is the only rule for the date: no "finished on" date is stored with the finished mark or anywhere else. |
| `<n> chapters` | The book's own chapter list | The number of chapter rows the contents list shows for the edition being read (`../DESIGN-RULES.md` 15.10). The front-matter rows "Title page" and "Introduction" are not counted. A book whose contents list has 136 chapter rows shows `136 chapters`: the frames' `135 chapters` is example data (`../ERRATA.md`). For the Bible: the chapters of the biblical book just finished. |
| `<n> highlights` | `tinct-lab-highlights` (`app/src/lab/labHighlights.ts:22-47,91`), synced for signed-in readers | Marks for this `bookId`, in every edition, that have no note text and are not chapter notes |
| `<n> notes` | The same store plus chapter notes (`tinct:chapter-notes`, `app/src/lab/labChapterNotes.ts:15`) | Marks for this `bookId` with non-empty `note`, plus chapter notes for this book |
| `<n> hours listened` | The ledger's `listen` seconds for this `bookId`, summed | `floor(seconds ÷ 3600)` hours. Shown only when the ledger holds listening time for the book and the figure is at least 1 (`../DESIGN-RULES.md` 15.10) |
| Title line | § 9 | — |

**Date format:** day number and full month name, `14 November`, in the reader's own time zone (ledger days are already reader-local). Add the year only when begun and finished are in different years: `begun 14 November 2026 · finished 7 January 2027`.

**What to show when something is unknown.** Never show a zero, a dash or a guess; drop the part.

| Situation | Show |
|---|---|
| No ledger rows for this book (guest who never signed in on this device and has no pending rows; reading time turned off — `SOCIAL_READING_TIME` is `"1"` in `app/wrangler.jsonc:66`, and when off the route answers `{ enabled: false }`; the request failed; offline) | Omit the whole "begun · finished" line and the "hours listened" part |
| Only one day of reading | `read on 7 December` in place of the begun/finished line (designer default) |
| The earliest ledger day is `2026-09-30` (`TALLY_STARTED_DAY`, `model.ts:34`: counting started that day, so the book may have been begun earlier), or the reader has time in the `_earlier` bucket (`EARLIER_BOOK_ID`) | Omit `begun …`; show `finished 7 December` alone |
| A reader's own book | The ledger records all own books under one id, `private` (`PRIVATE_BOOK_ID`, `model.ts:32`), so per-book dates and hours do not exist: omit the dates line and the hours part |
| 0 highlights, 0 notes, or less than 1 hour listened | Omit that part. The chapters part always shows. |
| 1 of something | Singular: `1 chapter`, `1 highlight`, `1 note`, `1 hour listened` |
| Parts are joined with ` · ` | A line with no parts left is not rendered |

**What counts as reaching The End:** the reader turns past the last page of the last chapter (the same event that marks the last chapter finished, § 7). Production's "book finished" test for other purposes is `isBookFinished` (`app/src/preReader/bookFinished.ts:22-44`, 90 % of chapters); The End page does not use it — it is a page in the book, shown whenever the reader is on it.

**`share: finished Moby-Dick`:** production already has this action for signed-in readers ("Share: Finished {title}", `app/src/social/useFinishedCard.ts`). Reuse it unchanged. For a guest, or when that feature is off, omit `share: finished …` and its separator; `back to the library` remains.

**`summary of the book`:** an AI action; its states and limits are specified with the other AI actions in `../spec/`. It is data only in the sense that nothing is pre-generated.

### Privacy check (done; keep it true)

| Question (`AGENTS.md` "Privacy"; `app/public/privacy.html`) | Answer |
|---|---|
| Is anything new collected? | No. Every figure is computed in the browser from records the app already keeps: the reading-time ledger, highlights and notes, the chapter list. |
| Does the notice already cover those records? | Yes: the notice lists "reading position, preferences, highlights, notes, reading history, chat history and other reading-state data" and says this "includes how long you read and listen in each book". |
| Is anything new stored? | No. Do **not** store a "finished on" date, a "begun on" date or a per-book summary anywhere (device or server). Recompute each time the page is shown. A stored date would be a new record needing export and deletion coverage (`app/src/worker/routes/adminAccounts.ts`, `docs/account-deletion.md`). |
| Is anything shown to someone else? | Only through the existing share action, which the reader triggers. The End page itself is private. Do not add dates or counts to the share card beyond what `useFinishedCard` already sends. |
| Sign-out | The device's pending reading time and highlights are wiped by `clearLocalUserData` (`app/src/services/storage.ts:152-171`); The End page for a signed-out reader then shows only what § "unknown" allows. |

So this page needs no change to `app/public/privacy.html`. If you find yourself adding a field to a table, a key to storage or a property to an event for this page, stop: that is the case in `RELEASE.md` § 7 that needs the owner.

**Tests:** each row of the "unknown" table; singular forms; the year rule; a fixture with ledger rows 14 November–7 December, 41 highlights, 12 notes, 32 400–35 999 listen seconds reproduces the frame text, with the chapter count of the fixture's contents list.

## 6. "made in the original · 1851"

**Design:** after the reader changes edition, a note or highlight made in another edition says where it was made: `made in the original · 1851` under a note (F296, F297); in the notes panel, `No highlights saved for this edition.` and `3 highlights and 2 notes were made in the original · 1851 · show them` (F139, F140).

**Exists today**

| Fact | Where |
|---|---|
| Every mark stores the edition it was made in: `editionKey` | `app/src/lab/labHighlights.ts:22-47` |
| Marks are drawn in another edition only when both editions are `aligned` (paragraph for paragraph); nothing is rewritten | `app/src/lab/sharedReader/crossEditionMarks.ts:1-8`; `Edition.aligned`, `app/src/types/index.ts:15-23` |
| An edition's `style`, `label`, `translator`, `year` | `app/src/types/index.ts:15-23`; Moby-Dick original: `label: 'Original (1851)'`, `year: 1851` (`app/src/data/bookRegistry.ts:1568-1577`) |
| Edition-switch bookkeeping | `app/src/lab/labEditionSwitch.ts` (`EDITION_SWITCH_KEY = 'tinct-edition-switch'`) |

**Missing:** the visible note and its wording. No new stored data.

**Rule**

1. A mark shows the provenance line when `mark.editionKey !== currentEditionKey`. Marks with no `editionKey` (made before the field existed) show no line.
2. Text = `made in ` + the edition's short name. The short name is the same string the header and the edition pills use for that edition (specified with the header in `../spec/`; for Moby-Dick: `the original · 1851` here, `original · 1851` in the header — the word "the" is added in this sentence only when the short name starts with `original`). For a modern edition: `made in modern english · ai`. For a named translation: `made in <translator or label, lower case> · <year>` with the ` · <year>` part dropped when the edition has no `year`.
3. Where a mark from another edition appears at all:

| Current edition vs the mark's edition | On the page | In the notes panel |
|---|---|---|
| Both `aligned` | Shown at the same paragraph, with the provenance line on its card | Counted in the "made in …" summary line; `show them` lists them |
| Either is not aligned (a verse translation, a differently divided edition) | Not shown on the page | Counted in the summary line; `show them` lists them with the quoted text from their own edition; selecting one offers to switch to that edition |

4. Summary line: `<h> highlights and <n> notes were made in <short name> · show them`, with singular forms, a part dropped when its count is 0 (`3 highlights were made in …`, `2 notes were made in …`), one line per other edition, most marks first.
5. Editing a note made in another edition keeps its `editionKey`. A new mark gets the current edition.

**Tests:** the wording for original with year, original without year, modern, translation; aligned and non-aligned visibility; counts and singulars; `editionKey` unchanged after edit.

## 7. Read and finished chapter marks

**Design:** contents rows show ✓ for chapters read (`../SLICES.md` S2).

**Exists today — all of it**

| Fact | Where |
|---|---|
| The synced position record holds `finished: Record<bookId, number[]>` | `app/src/lab/labPosition.ts:126-129` |
| The old device-only list `localStorage['tinct-lab-finished-chapters']` is read once and migrated into the record | key at `app/src/lab/labBibleTree.ts:9`; migration at `app/src/lab/labPositionStore.ts:121-137` |
| What "finished" means: the reader turned past the last page, left the chapter from a last page reached by reading on, or heard the chapter out; or reading memory holds a completed session. Statuses: `not-started`, `visited`, `in-progress`, `finished`, with `lastReadAt` and `finishedAt` when known | `app/src/lab/labChapterStatus.ts:4-100` |
| The set the reader UI uses | `finishedChapters` in `app/src/lab/LabApp.tsx:2103` |

**Missing:** nothing. Use `labChapterStatuses` and `finishedChapters` as they are.

**Rules**

1. ✓ is shown for status `finished` only. `in-progress` and `visited` rows get whatever `../spec/` gives them (the current chapter is marked as current, not with ✓).
2. Do not write `tinct-lab-finished-chapters`. Do not add another store. Do not mark a chapter finished from the new reader by any event the old reader does not use: the two readers must agree on the same record (`FLAG.md` § 5, Data).
3. Finishing is never undone by reading the chapter again.
4. For a signed-out reader the record is on the device and is wiped at sign-out with the rest; ✓ marks then start empty. That is today's behaviour.
5. If the record is not loaded yet, show rows without ✓; never show a loading state per row.

Fixtures set `state.finished` (`STATE-PAGE.md` § 3).

## 8. AI allowance figures

**Design:** a usage bar and limit notices (F275–F286): guest limit, running low, used up with top-ups of $5 or $10.

**Exists today**

| Fact | Where |
|---|---|
| The Worker sends only: `usedFraction` (0–1), `state` (`ok`, `low`, `used_up`), `resetsAt`, `hasTopUp`, `topUps`. **No amounts, no message counts, no token counts** reach the browser. | `app/src/lab/labAiAllowance.ts:28-45`; route `/api/ai-allowance` |
| `low` starts at 80 % used | `ALLOWANCE_LOW_FRACTION = 0.8`, `app/src/worker/lib/aiAllowance.ts:63` |
| Top-up prices | `TOP_UPS`, `app/src/worker/lib/aiAllowance.ts:41`; shown as `'$5'` and `'$10'` (`labAiAllowance.ts:11-24`) |
| Production copy today | `'AI use'`, `'Running low.'`, `'AI features are paused. Reading and listening carry on.'` (`labAiAllowance.ts:11-24`) |
| Guests: 10 free AI actions, counted on the device | `LAB_FREE_AI_ACTIONS = 10`, key `tinct:lab-ai-actions` (`app/src/lab/labAccountPrompt.ts:30,35`) |
| Guests: 300 seconds of narration | `LISTEN_TRIAL_SECONDS = 300`, key `tinct:lab-listen-trial` (`app/src/lab/labListenTrial.ts:14,16`) |
| Guests: Talk trial | key `tinct:lab-talk-trial` (`LAB_TALK_TRIAL_KEY`, `app/src/lab/labAccountPrompt.ts:139`) |

**Missing:** nothing. The new design is a new face on these values.

**Rules**

1. The bar's fill is `usedFraction`, clamped to 0–1. Its three looks follow `state`, not a threshold of your own.
2. Show no number that the Worker does not send: no "37 of 200 messages", no dollar value of the allowance, no percentage unless a frame shows one (then it is `round(usedFraction × 100)`).
3. The reset date comes from `resetsAt`, formatted like § 5 dates.
4. Guest counts come from the constants above, never typed as literals: "the eleventh question" (F275) is `LAB_FREE_AI_ACTIONS + 1`.
5. Prices come from `topUps` in the answer (fallback `TOP_UPS`), never typed as literals in components.
6. Where the frames' wording differs from production's strings above, the frames and `../spec/` win for the new reader (new rows in `READER_COPY`, `TESTS.md` § 5); production's rows stay as they are for the old reader.
7. If `/api/ai-allowance` fails: show no bar and no limit notice; AI actions stay available and the Worker's own answer to the action decides (it returns the limit error itself). Never block an action on a figure you could not load.

Fixtures set `state.allowance` and `state.guestAiActions`.

## 9. Display title and subtitle

**Design:** the header, running heads, title page and The End show `Moby-Dick`, the title page adds `or, The Whale`, The End shows `Moby-Dick; or, The Whale`.

**Exists today:** `title: 'Moby Dick'` (no hyphen, no subtitle) in `app/src/data/bookRegistry.ts:1561`; the same in `app/public/lab/library_2/intro-data/moby-dick.json`. The rest of the title page and the introduction: § 11.

**Missing:** a display title that differs from the registry title, subtitles, and a short title for the phone top bar.

**Rule (designer default):** do not change registry titles (they are used by the library, URLs' pages, search and sharing; changing them is content work outside this project). Add `app/src/lab/newReader/displayTitles.ts`:

```ts
export const DISPLAY_TITLES: Record<string, { title: string; subtitle?: string; short?: string }> = {
  'moby-dick': { title: 'Moby-Dick', subtitle: 'or, The Whale' },
  'adventures-of-sherlock-holmes': { title: 'The Adventures of Sherlock Holmes', short: 'Sherlock Holmes' },
}
```

| Place | Text |
|---|---|
| Header, running head, share line | `DISPLAY_TITLES[id]?.title ?? book.title` |
| Phone top bar | `DISPLAY_TITLES[id]?.short`, else the header's title; a title too wide for the bar is cut with "…" (F341) |
| Title page | The title, and on its own line the subtitle when there is one |
| The End | `title + '; ' + subtitle` when there is a subtitle, else the title |

These two are the only entries. Every other book shows its registry title, no subtitle line and no short form. Record in `../QUESTIONS.md` that subtitles and short titles for other books are content the owner may want added later.

## 10. Rules for all of the above

1. No call to any AI provider, in the build or at run time, to produce any value in this file.
2. Generated tables (`initials.json`, `cloth.json`) are committed, have a generator beside them and a `--check` in CI. Nobody edits a generated table by hand.
3. Runtime values are derived when shown and never stored (§ 5).
4. Every "when absent" rule above is a test.
5. If a frame shows a value this file does not cover, it is either fixed copy (then it is in `../states/states.json` and `../spec/`) or fixture content (then it comes from the state page's canned files). If it is neither, write a `../QUESTIONS.md` entry and choose the "omit when unknown" behaviour.

## 11. Title page and introduction

**Design:** F002, F004–F012; `../DESIGN-RULES.md` 15.2–15.5; `../states/NEW-BEHAVIOUR.md` N-48.

**Exists today:** all of it, in the files the library's introduction reads. Nothing is written for these pages: no text, no rating, no subtitle list beyond § 9. The column "When absent" is a designer default.

| Part | Source | When absent |
|---|---|---|
| Left page art (desktop) | Production's cover image for the book: `coverArtSrc(bookId)` in `app/public/lab/book-cover.js`, the file `/covers/v2/<bookId>.webp` the library shows | The left page is plain paper |
| Author in spaced capitals | `author.name` in `app/public/lab/library_2/intro-data/<bookId>.json` | Line omitted |
| Title, subtitle | § 9 | No subtitle → no subtitle line |
| Edition pills | The book's editions from the registry, named by `../DESIGN-RULES.md` 15.6 and 15.6a | One edition → one pill |
| Difficulty dots | § 3 | No rating → no difficulty line |
| Opening line | The first words of chapter 1 in the chosen edition, cut at the last whole word within 100 characters, followed by "…", in quotation marks (`../DESIGN-RULES.md` 15.3). It is not the first sentence and it is not cut at a sentence end | No line until chapter 1's text is loaded |
| Author block | `author.name`, `author.years`, `author.biography` in the same intro-data file; the portrait from `app/public/lab/library_2/author-images.json` | No portrait → the block without one; no `author` → no block |
| Introduction | From `app/public/lab/library_2/primer-data/<bookId>.en.json`: `opening`, then `structure` under the head "STRUCTURE", then `people` under the head "PEOPLE & IDEAS" (`../DESIGN-RULES.md` 15.5). The same three parts the library's introduction shows today (`app/public/lab/library_2/app.js:423-430`). The file's `context` and `notice` fields, and intro-data's `preface`, `hook` and `orientation`, are not shown | No primer-data file → no introduction; the page turn from the title page opens chapter 1 |

**Tests:** the cut of the opening line at 100 characters on a whole word; a book with no subtitle, no rating, no portrait and no primer-data file renders with those parts omitted and no empty gap.
