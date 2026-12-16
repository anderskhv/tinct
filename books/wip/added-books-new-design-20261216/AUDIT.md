# Added books against the new reader design: audit and plan (16 Dec 2026)

The 42 public books added through Add to Tinct (R2 `public-books/`), measured against what the leather-book design
shows for a book. This is step one of bringing them "up to speed according to this new design" (Anders, 16 Dec).
Audit only: no code, no R2 data and no live content were changed.

Inputs: the design brief `docs/design/leather-book-2026-12-11/delight/CODER-PROMPT.md` (commit d48e61903) and its
`PROPOSAL.md` (branch `claude/native-app-layer`), `docs/design/reader-redesign/DESIGN-RULES.md`, `app/src/lab/newReader/`
on `release/oneshot-16dec`, and step 3 of the design build (branch `claude/delight-3-title-tabs-stacks`, PR #1116, not
merged). The books' state is taken **after** today's repair package
(`books/wip/public-books-treatment-20261216/`): its `r2/*.meta-book-entry.json` records and its 10 repaired editions,
the live R2 copies (read-only GETs of `https://tinct.app/api/public-books` and `/data/editions/pd-*`) for the rest.

Legend: **✓** present, as a curated book has it · **~** fallback, acceptable for release · **✗** missing or broken.

## Summary

| Gap | Books | Fix | Kind |
|---|---|---|---|
| No author on the title page (the byline reads only `intro-data/<id>.json`) | 42 | fall back to the book's author in the reader; write intro-data | (b), then (a) |
| No whole-book **Primer** and no **Character gallery**: the ⁂ line shows "Summary" alone | 42 (24 with people to show) | write `primer-data/<id>.en.json` (opening, structure, people) | (a) |
| No **difficulty** line | 42 | rate each book; read the rating from the book's record | (a) + (b) + (c) |
| Edition pill reads **"Translated"** (14) or a translation reads **"Original"** with no translator (4); no year anywhere | 18 broken, 24 without a year | name the pill from translator and year; set translator and year in the records | (b) + (a) + (c) |
| **Chapter 1 is not the book's opening** (an in-text title page, a byline, a Gutenberg list, an apparatus chapter): the phone title page quotes it ("By Alexandre Dumas, Père…") and the first page after the title page shows it | 26 (+11 acceptable) | repair packages with a coordinate map | (a) + (c) |
| **Chapter titles** not in house style (bare numbers, "Section 1", duplicates, no Part/Book) | 12 (+20 acceptable) | title repair in the same packages; normalizer already fixes some at add time | (a) + (c) |
| Every added book gets the **same black leather** (no cloth or leather entry; the painting's edge colour is near black) | 42 | add each book to `cloth.json` and `cover-map.json` from its painting; have the cover job do it for future adds | (b) |
| **Title / author** corrections in `metadata.json` not carried into the `r2/` copies the release uploads | 8 (9 fields) | fix the r2 copies before upload | (a) |
| Two Wikisource books are **partial works** (Phenomenology: preface and introduction only; Calvin's Institutes: Book I, ch. 1–4) | 2 | re-add whole, or withdraw | (c) |

Everything else the design shows works for added books today: the painting (all 42 have one), Original as the default
edition, Compare where Modern English exists (5 books), narration (streamed, `worker/routes/narration.ts` serves `pd-*`
text), "% of chapter", the chapter's Primer · Summary (made on demand, as for curated books) and the taxonomy (5 books
sit on a stand-in shelf until the library gains one).

Effort, roughly: (a) content in conversation, 2–3 sessions for 42 primers with people, ratings, intro-data and the
first-chapter and title repairs; (b) reader changes, one small PR (author fallback, edition name, difficulty and leather
from the record) plus a data PR for the 42 leathers; (c) Anders: one R2 upload batch (meta, index, about 30 repaired
editions with coordinate maps), and two decisions (partial works; Shakespeare's Complete Works structure).

## 1. What the new design reads per book

Line numbers: `rel` = `release/oneshot-16dec`, `s3` = `claude/delight-3-title-tabs-stacks` (step 3, PR #1116),
`des` = the design folder on `claude/native-app-layer` (`docs/design/leather-book-2026-12-11/`).

| # | Item | What the design shows | Where the reader takes it from | Curated books (Frankenstein · Pride and Prejudice · Hamlet) | Added books fall back to |
|---|---|---|---|---|---|
| 1 | **Leather and cloth** | the board, the hardcover on the shelf, the marbled endpaper (palette from the leather), the opening's board | `leatherCoverForBook` `rel app/src/lab/newReader/realism/covers.ts:100-111` (map `cover-map.json`, else nearest of six from the cloth); cloth `rel app/src/lab/newReader/core/cloth.ts:13-16` (`cloth.json`), read by `NrSpreadBook.tsx:74-83` and `opening/openingRun.ts:332`; design: PROPOSAL `des delight/PROPOSAL.md:14-20, 104-106, 190-193`, DESIGN-RULES 2.7 (`docs/design/reader-redesign/DESIGN-RULES.md:28`) | own cloth (#39534f · #5e592f · #4d3f29) and leather (forest · cognac · cognac) | default cloth #3b3329 → **black** for all 42 (computed with the reader's own CIELAB rule). The Worker's `cover.background` (the painting's left-edge tone, `worker/lib/publicBookCovers.ts:76-120`) is near black for every book, so it would not help either |
| 2 | **Painting set into the leather** | shelf hardcover and closed book: `drawCover(…, { style: 'inset', art })` `des delight/delight.js:233`; PROPOSAL `:100-112`; never stretched | the shelf's cover source (`public/lab/library_2/app.js` `coverSource`); added books: `/api/public-books/<id>/cover` | series painting | ✓ all 42 have a painting (832×1248 JPEG, checked by GET). Step 4b (shelf hardcovers) is not wired yet, so nothing more is needed per book |
| 3 | **Title, subtitle** | title page, header, The End | `displayTitle` / `displaySubtitle` `rel app/src/lab/newReader/displayTitles.ts:11-19` (only Moby-Dick and Sherlock Holmes), else the registry title; added books: `book.title` from `meta.json` (`utils/publicBooks.ts:33-53`) | title, subtitle where one exists | the record's title: fine for 28, broken for 14 (see table notes) |
| 4 | **Author on the title page** | spaced caps above the title (DESIGN-RULES 15.3, `:219`) | **only** `author.name` from `/lab/library_2/intro-data/<id>.json`: `s3 NrFrontMatter.tsx:87, 293, 307` | intro-data with name, years, occupation | **nothing**: no intro-data for any `pd-` book, and the component has no other source. The title page shows no author (screenshots) |
| 5 | **Edition pills** | "Original · 1831", "Modern English · AI" (DESIGN-RULES 15.6a `:223`) | `nrEditionName` `rel app/src/lab/newReader/core/text.ts:16-24`: first word of the label + the last year in the label; `edition.year` and `translator` are ignored. Built in `s3 LabApp.tsx:9666-9670` | "Original (1813)", "Garnett Translation (1914)" → "Original · 1813", "Garnett · 1914" | the Worker writes `label: 'Translated by X'` or `'Original'` (`worker/routes/publicBooks.ts:457`) → pill **"Translated"** (14 books) or **"Original"** (no year, 28; 4 of them translations with no translator) |
| 6 | **Difficulty** | "Difficulty ●●●○○" under the pills; the line is omitted when there is no level (15.3) | `editionDifficulty` `rel app/src/lab/editionDifficulty.ts:126-129`: a code table keyed `bookId:editionKey`; Modern English is always Easy | Medium · Medium · Hard | **omitted** (no `pd-` keys); Modern English shows Easy where the book has it |
| 7 | **Opening line** | the phone / Scroll title page quotes chapter 1's first words (15.3; `s3 NrFrontMatter.tsx:320`, `opening/frontMatter.ts:29-39`); the first page after the flyleaf is chapter 1 (PROPOSAL `:130-132`) | chapter 1's paragraphs, all of them joined, cut at 100 chars | the book's own first sentence | whatever chapter 1 is: for 26 books a title page, byline, Gutenberg list or apparatus |
| 8 | **Whole-book Primer** | "⁂ / Primer · Character gallery · Summary" (PROPOSAL `:54, 159-166`; `s3 NrFrontMatter.tsx:325-337`); Introduction and Structure moved into the Primer (PROPOSAL `:53`) | `useBookPrimerAvailable` → `/lab/library_2/primer-data/<id>.en.json` (`rel app/src/lab/LabBookPrimerSheet.tsx:23, 60`; opening + structure) | opening, 3–4 structure rows | **none**: the Primer link is not drawn |
| 9 | **Character gallery** (People; replaces Cast in the new design) | the gallery sheet, from the whole-book line (`s3 LabBookPrimerSheet.tsx` `view="characters"`; `s3 NrFrontMatter.tsx:325`) | `people` in the same primer file | 3–4 people with role and a reading note | **none**: the link is not drawn. Cast (`data/threadsAvailability.ts:59`, never for `pd-`) is not part of the new reader |
| 10 | **Summary** (whole book) and the chapter's Primer · Summary | the ⁂ line and under each chapter head (`core/NrChapterHead.tsx`) | made on demand by the AI per chapter and stored (`LabCatchUpSheet.tsx:86-130`); not per-book data | same | ~ works the same for added books (production AI spend per reader use, as for curated books) |
| 11 | **Chapter titles and structure** | chapter head "CHAPTER 1." + name in italic, no rule (PROPOSAL `:64`); contents; Scroll's next-chapter line; The End counts chapters (15.10) | `chapterParts` / `chapterHeadLines` `rel core/text.ts:48-86` splits "Unit — Name"; a title with no unit is printed under "CHAPTER n." (screenshots: "CHAPTER 1. / Poems 1817.", "CHAPTER 1. / Dramatis Personae."); half-titles inside a collection exist for the Bible only (`editions/halfTitle.ts`, `sections`) | "Letter 1", "Chapter 1", "Act 1, Scene 1 — Elsinore. A Platform…", with `sections` for Hamlet | the add path's normalizer (`public/lab/chapter-title.js`, run at commit, `worker/routes/publicBooks.ts:622-626`) gives house style where the source is regular; books added before it keep "CHAPTER I—M. MYRIEL" in R2 (the reader normalizes the chapter head at read time, screenshot `lesmis-ch3-spread.png`). No `sections` for any added book, so no Part/Book/Volume grouping and no half-titles (Keats, Montaigne, Shakespeare) |
| 12 | **Reading length** | "14% of scene" under the book, "page 1 of 2 · 95% of chapter" on the phone (PROPOSAL `:32-34`); the foot unit from the title (`core/text.ts:100-105`) | computed from the paragraphs | chapters of 2–6k words | ✓ computed; ~ for 6 books whose chapters average over 8,000 words (Gorgias 29,640) |
| 13 | **Editions** | Original by default; Compare = Modern English where there is one (PROPOSAL `:41-47`) | `data/editionDefaults.ts` | Original + Modern English (+ audio) | ✓ Original for all 42; Compare for the 5 with Modern English |
| 14 | **Narration** | ▶ in the bar, the ribbon (DESIGN-RULES 13.1) | streamed per paragraph, `worker/routes/narration.ts:110, 342` reads `pd-` text | yes | ✓ (▶ shows on the phone, screenshots) |
| 15 | **Library taxonomy** | the shelf the flight starts from | `meta.json` entry (House, Shelf, form, era) | yes | ✓ after the repair package; 5 sit on a stand-in shelf (`taxonomyGap`) |
| — | Author block, ideas, author flap | dropped by the design (PROPOSAL `:53, 62`; `SHOW_AUTHOR_BLOCK = false`) | — | — | not needed |
| — | Initials (drop caps) | engraved initial on prose chapter openings | `core/initials.ts:17-21`: neutral motifs for every book but Moby-Dick | — | ✓ automatic; but the initial falls on whatever chapter 1 opens with ("B" of "By Alexandre Dumas") |

## 2. All 42 books

Columns follow section 1. The Summary, Editions, Narration and Painting columns are the same for every book; they are
kept so the row reads whole.

| Book | Leather | Painting | Title | Author line | Edition pill | Difficulty | Opening (ch 1) | Whole-book Primer | Character gallery | Summary | Chapter titles | Chapter length | Editions | Narration | Taxonomy |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Les Misérables (`pd-pg-135`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ~ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ~ |
| Minor Dialogues, Together With the Dialogue on Clemency (`pd-pg-64576`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ~ | ✗ | ~ | ~ | ✓ | ~ | ✓ | ✓ | ✓ |
| Seneca's Morals of a Happy Life, Benefits, Anger and Clemency (`pd-pg-56075`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| A Doll's House (`pd-pg-2542`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ~ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| Poems 1817 (`pd-pg-8209`) | ~ | ✓ | ✗ | ✗ | ~ | ✗ | ~ | ✗ | ~ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| Essays — First Series (`pd-pg-2944`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ~ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| A Modest Proposal (`pd-pg-1080`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✓ | ✗ | ~ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Ethics (`pd-pg-3800`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Fathers and Sons (`pd-pg-47935`) | ~ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Clarissa Harlowe; or the history of a young lady — Volume 1 (`pd-pg-9296`) | ~ | ✓ | ✗ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| Micrographia (`pd-pg-15491`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ~ | ~ | ~ | ✓ | ✓ | ✓ | ~ |
| L. Annaeus Seneca on Benefits (`pd-pg-3794`) | ~ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ✗ | ~ | ✓ | ✓ | ✓ |
| The Three Musketeers (`pd-pg-1257`) | ~ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| Gorgias (`pd-pg-1672`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ~ | ✗ | ~ | ~ | ✓ | ~ | ✓ | ✓ | ✓ |
| Ghosts (`pd-pg-2467`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ~ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| Persuasion (`pd-pg-105`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✓ | ✗ | ✗ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ |
| The Gambler (`pd-pg-2197`) | ~ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| My Bondage and My Freedom (`pd-pg-202`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ~ |
| Mrs. Dalloway (`pd-pg-71865`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ✗ | ~ | ✓ | ✓ | ✓ |
| A Room of One's Own (`pd-ws-en-q131705044-der9ly`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Thoughts on the Education of Daughters (`pd-pg-67466`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ~ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| A Christmas Carol (`pd-pg-46`) | ~ | ✓ | ✗ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ |
| The Time Machine (`pd-pg-35`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✓ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| Silas Marner (`pd-pg-550`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| The Moonstone (`pd-pg-155`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ~ | ✗ | ✗ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Cranford (`pd-pg-394`) | ~ | ✓ | ✗ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Three Men in a Boat (to Say Nothing of the Dog) (`pd-pg-308`) | ~ | ✓ | ✗ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ |
| The Importance of Being Earnest (`pd-pg-844`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ~ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| The Yellow Wallpaper (`pd-pg-1952`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Herland (`pd-pg-32`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✓ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| Flatland (`pd-pg-97`) | ~ | ✓ | ✗ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| The Complete Works of William Shakespeare (`pd-pg-100`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Shakespeare's Sonnets (`pd-ws-en-q62656433-1vl0imw`) | ~ | ✓ | ✗ | ✗ | ~ | ✗ | ✗ | ✗ | ~ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| The Memoirs of Victor Hugo (`pd-pg-2523`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ~ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ~ |
| New Life (`pd-ws-en-q30055204-12ry0ne`) | ~ | ✓ | ✗ | ✗ | ✗ | ✗ | ~ | ✗ | ✗ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| Concerning Christian Liberty; with Letter of Martin Luther to Pope Leo X. (`pd-pg-1911`) | ~ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ~ | ~ | ✓ | ~ | ✓ | ✓ | ✓ |
| A General Introduction to Psychoanalysis (`pd-pg-38219`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ~ | ✓ | ✓ | ✓ | ~ |
| The Phenomenology of Mind (`pd-ws-en-q19096385-qdgaow`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ~ | ~ | ✓ | ✓ | ✓ |
| Essays of Michel de Montaigne — Complete (`pd-pg-3600`) | ~ | ✓ | ✗ | ✗ | ✗ | ✗ | ~ | ✗ | ~ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Institutes of the Christian Religion (`pd-ws-en-q371558-5zoa54`) | ~ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ~ | ~ | ✓ | ✓ | ✓ | ✓ |
| The Theory of Moral Sentiments (`pd-pg-67363`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ~ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ |
| The Tragical History of Doctor Faustus (`pd-pg-779`) | ~ | ✓ | ✓ | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **✗ count** | 0 | 0 | 14 | 42 | 18 | 42 | 26 | 42 | 24 | 0 | 12 | 0 | 0 | 0 | 0 |
| **~ count** | 42 | 0 | 0 | 0 | 24 | 0 | 11 | 0 | 18 | 42 | 20 | 6 | 0 | 0 | 5 |

| Book | Opening (chapter 1) | Chapter titles | Other |
|---|---|---|---|
| `pd-pg-135` | ~ Preface opens on a "LES MISÉRABLES" heading line | ~ "CHAPTER I—M. MYRIEL" (live); normalizer gives "Chapter 1 — M. Myriel", numbering restarts per Book with no Volume/Book in the title | taxonomy gap: no French or European novels shelf |
| `pd-pg-64576` | ~ translator's preface; opens on "L. ANNAEUS SENECA" line | ✓ essay names | 9,871 words a chapter on average |
| `pd-pg-56075` | ✗ opens "TRANSLATED BY SIR ROGER L’ESTRANGE." | ~ 22 titles over 64 chars |  |
| `pd-pg-2542` | ~ Dramatis Personae (a play's own front matter) | ~ "Act 1" (no scene names; head prints CHAPTER 1. over Dramatis Personae) |  |
| `pd-pg-8209` | ~ title leaf, epigraph and dedication as chapter 1 | ~ poem names; head prints "CHAPTER 1." over a poem's name | "Poems 1817" (no subtitle split) |
| `pd-pg-2944` | ✗ epigraph poem "1 — History" then essay "History" (each essay split in two) | ✗ duplicated "1 — History" / "History" |  |
| `pd-pg-1080` | ✓ the essay itself | ✗ "Section 1" |  |
| `pd-pg-3800` | ✗ title-page chapter "Translated from the Latin…" | ✗ 11 duplicate titles ("Propositions" per Part), no Part numbers |  |
| `pd-pg-47935` | ✗ Introduction opens on "FATHERS AND SONS" heading | ✗ bare "1", "2"… | title/author fix in metadata.json not carried into r2/ copy |
| `pd-pg-9296` | ✗ "Nine Volumes Volume 1." title chapter | ~ letter headings as titles | "— Volume 1" in title |
| `pd-pg-15491` | ✗ title page as chapter 1 (title 140 chars) | ~ "Observ. I. Of the Point…" (24 over 64 chars) | taxonomy gap: no science shelf; History holds only Ancient History |
| `pd-pg-3794` | ✗ Preface, then a "Detailed Contents" apparatus chapter | ✗ bare "1" ×7, 6 duplicates (books not named) | "L. Annaeus Seneca on Benefits"; 8,382 words a chapter on average |
| `pd-pg-1257` | ✗ title-page chapter: "By Alexandre Dumas, Père…" quoted on the title page | ~ "Chapter 1. The Three Presents…" (period, not " — ") | title/author fix in metadata.json not carried into r2/ copy; a translation labelled "Original" with no translator |
| `pd-pg-1672` | ~ Jowett's 29k-word introduction before the dialogue | ✓ Introduction, Gorgias | 29,640 words a chapter on average; has Modern English (Compare) |
| `pd-pg-2467` | ~ Archer's introduction; "A Family-Drama in Three Acts" leaf chapter | ~ "Act 2 — [The same room…]" stage direction as name |  |
| `pd-pg-105` | ✓ Chapter 1, first sentence | ✓ Chapter 1… |  |
| `pd-pg-2197` | ✗ title-page chapter "by Fyodor Dostoyevsky" | ✗ bare "1", "2"… | title/author fix in metadata.json not carried into r2/ copy |
| `pd-pg-202` | ✗ title-page chapter "By Frederick Douglass" | ~ "Chapter 1. Childhood" (period) | taxonomy gap: no modern history or memoir shelf |
| `pd-pg-71865` | ✗ opens "_BY VIRGINIA WOOLF_" | ✗ "Section 1", "Section 3" with "Mrs. Dalloway" between | 12,692 words a chapter on average |
| `pd-ws-en-q131705044-der9ly` | ✗ duplicate "_CHAPTER ONE_" heading as first paragraph | ✓ Chapter 1–6 |  |
| `pd-pg-67466` | ✗ title-page chapter "By MARY WOLLSTONECRAFT." | ~ "The NURSERY." shouting caps |  |
| `pd-pg-46` | ✗ Gutenberg "several editions of this ebook" chapter, then "Illustrations" | ✓ "Stave 1 — Marley’s Ghost" | title/author fix in metadata.json not carried into r2/ copy |
| `pd-pg-35` | ✓ Chapter 1, first sentence | ~ "1. Introduction" |  |
| `pd-pg-550` | ✗ title-page chapter "Silas Marner" | ~ Chapter 1… (no Part One / Two) |  |
| `pd-pg-155` | ~ "The Storming of Seringapatam (1799):" (Prologue heading) | ✗ 22 duplicate titles (narratives not named) |  |
| `pd-pg-394` | ✗ "List of Illustrations" chapter | ✓ "Chapter 1 — Our Society" | title/author fix in metadata.json not carried into r2/ copy |
| `pd-pg-308` | ✗ title-page chapter, first paragraph "by" | ✓ Chapter 1… | title/author fix in metadata.json not carried into r2/ copy |
| `pd-pg-844` | ~ Persons / Scenes of the Play, then a one-line "London: St. James’s Theatre" chapter | ~ "First Act" (not "Act 1") |  |
| `pd-pg-1952` | ✗ single chapter opening "By Charlotte Perkins Gilman" | ✓ one chapter |  |
| `pd-pg-32` | ✓ Chapter 1, first sentence | ~ "Chapter 1. A Not Unnatural Enterprise" (period) |  |
| `pd-pg-97` | ✗ title-page chapter "A Romance of Many Dimensions…" | ~ "§ 1 Of the Nature of Flatland", no Part I/II | title/author fix in metadata.json not carried into r2/ copy |
| `pd-pg-100` | ✗ "The Sonnets" then "The End — Dramatis Personæ"; 862 chapters, plays not separated | ✗ "The End — Dramatis Personæ", "Scene 1. Rossillon." with no play name, 36 duplicates |  |
| `pd-ws-en-q62656433-1vl0imw` | ✗ opens "Layout 2" (Wikisource debris); Notes and Appendix A–C chapters | ✗ "The Text" holds all 154 sonnets | title/author fix in metadata.json not carried into r2/ copy |
| `pd-pg-2523` | ~ editor's Preface | ~ mixed "1 — …", "2. Arrival of Napoleon…", bare numbers | a translation labelled "Original" with no translator; has Modern English (Compare); taxonomy gap: no modern history or memoir shelf |
| `pd-ws-en-q30055204-12ry0ne` | ~ Rossetti's prefatory note | ~ "The New Life, Section 1" | "New Life" (usually "The New Life") |
| `pd-pg-1911` | ✓ Luther's letter to Leo X (the work's own opening) | ✓ two works | two works in one title; a translation labelled "Original" with no translator; 9,245 words a chapter on average; has Modern English (Compare) |
| `pd-pg-38219` | ✗ Preface opens on a picture caption "SCHWIND, _The Dream of the Prisoner_" | ~ "Second Lecture the Psychology of Errors" (case, no colon) | taxonomy gap: no psychology or science shelf |
| `pd-ws-en-q19096385-qdgaow` | ✗ opens "Paragraph numbers of the A.V. Miller translation"; only Preface + Introduction (partial work) | ~ two chapters | 13,116 words a chapter on average |
| `pd-pg-3600` | ~ editor's Preface, Life of Montaigne, letters before the essays | ✗ "1.——To Monsieur de MONTAIGNE" (13 broken dashes); essays not grouped by Book I–III | "— Complete" in title |
| `pd-ws-en-q371558-5zoa54` | ✗ "Contents of the First Volume" and "General Index of Chapters" apparatus; only Book I ch. 1–4 (partial work) | ~ "Chapter 1" (no Book) | a translation labelled "Original" with no translator; has Modern English (Compare) |
| `pd-pg-67363` | ✗ title-page chapter "By ADAM SMITH, L.L.D. F.R.S." | ✗ 30 titles over 64 chars; no Part/Section |  |
| `pd-pg-779` | ✗ in-text title page ("By Christopher Marlowe") | ✓ Prologue, Part 1–3, Epilogue | has Modern English (Compare) |

## 3. Seen in the new reader

Local build of step 3 (`claude/delight-3-title-tabs-stacks`, `CI=1 npm run build`, `scripts/serve-dist.cjs`), Chromium,
service workers blocked, every `/api/**` request stubbed except the public-book records, which were answered from this
package's corrected `r2/` copies and the paintings, and `/data/editions/pd-*` from the repaired or live text. No AI
call was made. The title page is reached by turning back from chapter 1 (a direct link lands on chapter 1). Files in
`/tmp/claude-0/-home-user-tinct/35906d38-b552-59f0-819b-6f696b0ab988/scratchpad/books-newdesign/`
(`<id>-spread-title.png`, `-spread-page1.png`, `-phone-title.png`, `-phone-page1.png`, 1440×900 and 390×844):

| Book | What it shows |
|---|---|
| `frankenstein-*` (reference) | MARY SHELLEY, the title, "Original · 1831 / Modern English · AI", "Difficulty ●●○○○", ⁂ "Primer · Character gallery · Summary", the account band; green leather |
| `pd-pg-105-*` Persuasion (the cleanest added book) | "Persuasion", one pill "Original", no author, no difficulty, ⁂ "Summary" alone; black leather; chapter 1 correct |
| `pd-pg-2542-*` A Doll's House | pill "Translated"; page 1 is the cast list under "CHAPTER 1. / Dramatis Personae."; phone title page quotes the cast list |
| `pd-pg-8209-*` Keats, Poems 1817 | page 1 is "CHAPTER 1. / Poems 1817." with the epigraph and dedication run as verse lines; `keats-ch4-spread.png`: "CHAPTER 4. / Calidore." (a poem under a chapter number) |
| `pd-pg-3600-*` Montaigne | title "Essays of Michel de Montaigne — Complete", pill "Translated", page 1 the editor's Preface with a drop cap |
| `pd-pg-1257-*` The Three Musketeers | title "The three musketeers" (the fix is in metadata.json, not in the r2 copy), pill "Original" for a translation, phone title page quotes "By Alexandre Dumas, Père First Volume of the D'Artagnan Series", page 1 is that title leaf |
| `lesmis-ch3-spread.png` | "CHAPTER 2. / M. Myriel Becomes M. Welcome." (normalized at read time; no Volume or Book) |
| `shakespeare-ch2-spread.png` | "THE END. / Dramatis Personæ." (Complete Works structure) |
| `carol-ch1-spread.png` | chapter 1 is Gutenberg's "There are several editions of this ebook…" |

The shelf hardcover and the flight (step 4b) are not built yet, so there is nothing per book to see there beyond the
painting and the leather.

## 4. Fix plan

### (a) Content written in conversation (no API, never `generate-editions.cjs`)

1. **Fix the repair package's `r2/` copies** (8 books, before its upload): carry `metadata.json`'s title and author
   into `book` and `entry` of `r2/<id>.meta-book-entry.json` and `r2/index-entries.json` (The Three Musketeers, A
   Christmas Carol, Shakespeare's Sonnets; Turgenev, Dostoevsky, Gaskell, Jerome K. Jerome, Edwin A. Abbott). Also split
   title and subtitle where the record runs them together (Clarissa "— Volume 1", Montaigne "— Complete", Keats "Poems
   1817" → *Poems*, 1817; Seneca *On Benefits*; Luther's two works). One sitting. Add a gate check that `metadata.json`
   and `r2/` agree.
2. **Whole-book Primer and Character gallery** for all 42: `primer-data/<id>.en.json` in the curated schema
   (`schemaVersion`, `opening`, `structure` 3–4 rows titled "Chapters 1–9 · …", `people` 3–4 with role and a reading
   note; `context`, `notice`), voice per the Book Onboarding v2 calibration. People only where the book has them (24);
   for the 18 essays, treatises and poem collections the gallery link simply does not show. About 2 sessions; fact-check
   pass as for the curated primers. Staged under this folder, shipped as static files in
   `app/public/lab/library_2/primer-data/` (a deploy, no R2).
3. **intro-data/<id>.json** (author name and years; occupation and one-sentence biography optional since the author
   block is off). Half a session for 42; brings the author line back without code, and gives the reader-side fallback
   of (b)1 a better name where the record's is long ("Lucius Annaeus Seneca").
4. **Difficulty ratings**: one editorial rating per original edition (Easy / Medium / Hard, the 23 Sep 2026 review's
   terms: vocabulary, syntax, density). 42 lines in this package as `difficulty.json`.
5. **Edition credits**: translator and the translation's year per book (14 translations named; 4 translations recorded
   as "Original": The Three Musketeers, Hugo's Memoirs, Calvin's Institutes (a Calvin Translation Society text, by its
   introductory notice) and Luther; the source files name no translator, so each is looked up in the Gutenberg or
   Wikisource record and its edition before anything is written). Year for the 24
   English originals = first edition year already in `metadata.json`.
6. **First chapter and title repairs** (26 ✗ + 12 ✗ titles; overlapping, about 30 books): drop in-text title pages
   and bylines (the design's title page replaces them), Gutenberg and apparatus chapters (Christmas Carol editions list
   and Illustrations, Cranford's List of Illustrations, Seneca's Detailed Contents, Calvin's Contents and Index,
   Sonnets' "Layout 2", Notes and appendices as glosses or an end chapter), merge split essays (Emerson), name bare and
   duplicate titles ("Chapter 1", "Book 2, Chapter 3", Moonstone's narratives, Spinoza's Parts), and add `sections`
   (Volume/Book for Les Misérables, Book I–III for Montaigne, one per play for Shakespeare) where the reader should
   group them. Each is a repair edition in a package like today's, with an old→new coordinate map (`books/TREATMENT.md`
   § 7), because removing a leading chapter moves every reader's place. About 2–3 sessions, mostly mechanical, with a
   page-by-page look per book (TREATMENT.md § 9).

### (b) Reader and pipeline changes (code; a separately assigned coding task)

1. **Author fallback on the title page**: pass the book's author (`book.bookAuthor`) to `NrFrontMatter` and use it when
   intro-data has none (`s3 NrFrontMatter.tsx:293, 307`; `LabApp.tsx` ~10124, ~10149). Small; fixes 42 at once.
2. **Edition name from the record**: in `nrEditionName` (`core/text.ts:16-24`), when the label carries no year use
   `edition.year`; when `edition.translator` is set and the label starts "Translated by", use the translator's surname
   as the style ("Hapgood · 1887"). Matches 15.6a's format for curated labels; tests in `core.newReader.test.ts`.
3. **Difficulty from the record**: `editionDifficulty` falls back to `edition.difficulty` (new optional field in
   `meta.json` `book.editions[]`, passed through `bookFromEntry`, `utils/publicBooks.ts:33-53`).
4. **Leather for added books**: run `app/scripts/cloth/cloth.py` and the design's `plate/map-covers.py` over the 42
   paintings and add them to `cloth.json` and `realism/cover-map.json` (data-only PR, deterministic, no AI). For future
   adds, have the cover job compute the cloth from the painting as it already computes the spine tone
   (`worker/lib/publicBookCovers.ts:107-120`), store it as `entry.cover.cloth {top,bottom}`, and let `clothFor` /
   `leatherCoverForBook` read it before the default.
5. **Chapter head for a collection**: a title that is a work's name (a poem, an essay, "Dramatis Personae") should not
   be printed under an invented "CHAPTER n." Today curated collections avoid it by data; decide whether the head drops
   the unit when the title has none (affects curated books too, so it is a design question for Anders, see (c)).

### (c) Needs Anders

1. **R2 uploads**: one batch after (a)1, (a)4–6: `meta.json` (book + entry incl. difficulty, translator, year, cloth),
   `index.json` entries, and each repaired `original-en.json`. Same procedure and order as
   `public-books-treatment-20261216/INTEGRATION.md` (code first, then data; no raw wrangler).
2. **Readers' places**: the first-chapter repairs move places in about 30 books; count readers per book first and
   choose a coordinate map or "reopen at the chapter start" (as INTEGRATION.md step 1).
3. **Paid Modern English** for Doctor Faustus and Hugo's Memoirs no longer lines up after a structural repair
   (INTEGRATION.md step 2); the same holds for Gorgias, Luther and Calvin if their first chapters change. Re-making
   it is spend.
4. **Partial works**: The Phenomenology of Mind (preface and introduction only, 26k words) and Calvin's Institutes
   (Book I, ch. 1–4, 18k words) present a fragment under the whole work's title: re-add the full text, retitle as what
   it is, or withdraw.
5. **Shakespeare's Complete Works** (862 chapters, plays not separated, 36 duplicate titles, duplicates every curated
   play): keep and restructure with `sections` per play, or withdraw in favour of the curated plays.
6. **Collection heads** ((b)5) and whether added books get the full curated set (intro page copy, acclaim, author
   portraits) or the Primer/gallery minimum above.

## 5. Does Add to Tinct produce these fields for future books?

No. What the add path (`app/src/lab/userBook/epubEdition.ts`, `worker/routes/publicBooks.ts` `publicRecords` `:438-490`
and `commit` `:600-640`, `lib/publicBookClassify.ts`, `lib/publicBookCovers.ts`) gives a new book today:

| Item | Today | Change so it is automatic |
|---|---|---|
| Painting | ✓ queued at commit (`PUBLIC_BOOK_PAINTED_COVERS`) | — |
| Leather / cloth | ✗ default for every book | (b)4: cover job writes `entry.cover.cloth`; reader reads it |
| Title / author | as the catalogue writes them ("The three musketeers", full legal names) | title-case and short-name rules in `publicRecords` (the catalogue has `personName`; add a display-name step), plus subtitle split on "; or," / " — " |
| Description | ✗ placeholder "Public-domain text from …" (`:456`) | the gate already fails it; the add path can't write one without AI. Keep as a repair-package item, or (if Anders approves spend) the classifier's existing optional AI call (`PUBLIC_BOOK_AI_CLASSIFY`) writes one sentence |
| Edition pill | ✗ label "Translated by X" / "Original", year often null | (b)2 in the reader; in `publicRecords` write `label` as "<Surname> Translation (<year>)" / "Original (<year>)" and fill `year` from the classifier's year |
| Difficulty | ✗ | rating is editorial: repair package item; reader reads `edition.difficulty` ((b)3) |
| Author line | ✗ | (b)1 makes it automatic |
| Primer, Character gallery, intro-data | ✗ | editorial: a content package per added book (TREATMENT.md § 8 already asks for it; the add path should queue a "needs primer" marker, e.g. `public-books/needs-content/<id>`, so the work list is visible) |
| Chapter 1 = the opening | ✗ the converter keeps in-text title pages and bylines (and TREATMENT.md § 2 still asks for a title page in the front matter) | **update TREATMENT.md § 2** for the new design: the reader's title page *is* the title page, so no in-text title page, byline or "by" paragraph before the opening; Dramatis Personae and the author's own preface stay. Teach the converter to drop a leading chapter whose paragraphs are only the book's title, author and "by" lines (it already drops printed contents, `public/lab/printed-contents.js`), and add a gate rule `[title-leaf]` (error) to `check-book-treatment.mjs` |
| Chapter titles | partly: `normalizeChapterTitles` at commit | add rules for bare numbers ("1" → "Chapter 1"), "Section n" (no title), duplicates (prefix the part), "Chapter 1. Name" → "Chapter 1 — Name"; gate warning `[title-style]` for bare, duplicate and over-64-character titles |
| Sections (Part/Book/Volume) | ✗ | converter: keep the EPUB's nav nesting as `sections`; worker stores it in the edition |
| Partial works | ✗ not detected | gate warning when word count is far below the catalogue's or the title says "Volume 1" |
| Taxonomy | ✓ classifier | new shelves are a library decision |

Gate (`books/tools/check-book-treatment.mjs`): `--public` checks classification and text only. Add a `--design` level
(warnings until the content exists): primer file present, intro-data present, difficulty set, edition label has a
year, title leaf absent, chapter titles in style, and `metadata.json` / `r2/` agreement for repair packages.

## Files

- `AUDIT.md` (this file). Tools and raw data used, in the scratchpad (not committed):
  `/tmp/claude-0/-home-user-tinct/35906d38-b552-59f0-819b-6f696b0ab988/scratchpad/tools/` (`analyse.py`, `titles.mjs`,
  `table.py`, `shots.cjs`, `extra.cjs`) and `…/scratchpad/books-newdesign/analysis.json`, `titles.json`.
