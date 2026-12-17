# Added books, new design: content packages 1 and 2 (16 Dec 2026)

Content for the 42 books added through Add to Tinct (R2 `public-books/`), so the leather-book reader's title page and
whole-book line have what curated books have. Follows [AUDIT.md](../AUDIT.md) § 4 (a) and
[books/BOOK-TASK-WORKFLOW.md](../../../BOOK-TASK-WORKFLOW.md). Content only: no app code, no R2 writes, no production
data, no chapter or paragraph renumbering. Everything was written in conversation; no AI API was called.

Branch `books/added-books-new-design-content-1`, based on `books/added-books-new-design-audit` (e363736269).
Second sitting (the remaining primers): branch `books/added-books-new-design-content-2`, based on content-1
(48d08c38c6); see [Second sitting](#second-sitting-18-more-primers).

## What is done

| Part | Books | Files | Status |
|---|---|---|---|
| Author byline and dates | 42 of 42 | `intro-data/<id>.json` (`id`, `title`, `author`: name, years, occupation, one-sentence biography) | draft, fact-checked |
| Edition credits | 42 of 42 (40 verified, 2 open) | `edition-credits.json`; applied to the repair package's `r2/` copies | see below |
| Difficulty | 42 of 42 (Easy 7, Medium 21, Hard 14) | `difficulty.json`, keyed `bookId:editionKey` like `editionDifficulty.ts` | editorial rating |
| Character gallery (`people`) | 23 of the 24 books with people | inside `primer-data/<id>.en.json` | draft, spoiler-aware |
| Whole-book Primer (`opening`, `structure`, `notice`) | 41 of 42 (23 in sitting 1, 18 in sitting 2) | `primer-data/<id>.en.json` | draft |
| Primer import data | 41 | `primer-structure-ranges.json`, `book-openers.json` | for integration |
| Repair package fix | 8 books, 9 fields | `../../public-books-treatment-20261216/r2/` | done, gate passes |

The gallery is part of the primer file: the reader's `parseBookPrimer` (`app/src/lab/LabBookPrimerSheet.tsx`) returns
nothing for a file without an `opening`, so a people list alone would never show. That is why the 23 gallery books
got whole primers first.

### Primers written (23)

Doctor Faustus, Les Misérables, A Doll's House, Fathers and Sons, Clarissa (vol. 1), The Three Musketeers, Ghosts,
Persuasion, The Gambler, My Bondage and My Freedom, Mrs. Dalloway, A Christmas Carol, The Time Machine, Silas Marner,
The Moonstone, Cranford, Three Men in a Boat, The Importance of Being Earnest, The Yellow Wallpaper, Herland,
Flatland, The Memoirs of Victor Hugo, The New Life.

Each has an opening of 60–90 words, 2–4 structure rows, 3–8 people and 2 notice items, inside the limits
`app/scripts/check-primer-data.mjs` enforces (origin `codex-app` is that script's required value). Notice items carry
no passage coordinates, so a chapter repair cannot break them.

How they were written:
- **Structure rows name the work's own divisions** (Stave, Act, Volume, Letters, §, the book's chapter numbers), not
  Tinct's chapter index, so they read the same after the first-chapter repairs. `primer-structure-ranges.json`
  records which of today's chapters each row covers; those numbers move if a repair moves chapters.
- **Spoiler-aware like the curated Cast:** people are introduced as the reader first meets them; no endings, no
  identity twists (the Moonstone thief, Milady's past, Mr Elliot, the Grandmother's arrival, Javert's and Valjean's ends).
- **Names follow each edition's spelling** (Hogarth's "Thenichka", "Alexis Ivanovitch"; Hapgood's "Thénardier").
- **Voice:** declarative, about the book, no aphorisms, no "we". Checked by a scan for first-person plural (the two
  hits are Gaskell's and Gilman's own chapter titles, "Our Society" and "Our relations and theirs").

## Edition credits

Label in the curated registry style ("Original (1831)", "Jowett (1871)"), so the reader's `nrEditionName` draws the
pill with no code change once the record carries it. `edition-credits.json` gives, per book, the new label, translator,
year, the pill it draws, the live value (`was`) and the evidence (Gutenberg or Wikisource record, the text's own title
leaf, archive.org scans, Wikidata, Wikipedia).

The same values are now in the repair package's `r2/<id>.meta-book-entry.json` (`book` and `entry`) and
`r2/index-entries.json`, which is what the release uploads (126 edition objects: label, translator, year, and
provenance where the translator changed).

Corrections the fact-check found:

| Book | Live record | Corrected | Evidence |
|---|---|---|---|
| A General Introduction to Psychoanalysis | translator G. Stanley Hall | translator not named; Hall wrote the preface | title leaf: "Authorized translation with a preface by G. Stanley Hall … 1920" |
| The Memoirs of Victor Hugo | "Original", no translator | John W. Harding, 1899 | archive.org `memoirsofvictorh00hugo` (Dillingham, preface identical) |
| Concerning Christian Liberty (Luther) | "Original", no translator | Henry Wace and C. A. Buchheim, 1883 | archive.org `firstprincipleso00luth` (letter to Leo X identical) |
| Institutes (Calvin) | "Original", no translator | Henry Beveridge, 1845 | Wikisource index: Calvin Translation Society, Edinburgh 1845 |
| Ghosts (`pd-pg-2467`) | Archer, no year | Archer, 1907 | the live text is Archer's (= Gutenberg #8121), Collected Works vol. VII. NB: Gutenberg #2467 itself is Sharp's translation, so the id and the text disagree; the text and record (Archer) agree |
| A Doll's House | Sharp, 1923 | Sharp, 1910 | Everyman's Library, Dent 1910 (archive.org `dollshousetwooth00ibse`) |

Open (no year rather than a wrong one):
- **The Three Musketeers**: a translation the live record calls "Original". No translator is named in the Gutenberg
  record or the text, and it matches none of the 1853, 1894 and 1900 texts compared. Label "Translation", no year.
- **The Complete Works of William Shakespeare**: Gutenberg's compilation follows no single early edition. Label
  "Original", no year, until Anders decides its structure (AUDIT.md (c)5).

Year policy: a translation's first publication where verified; otherwise the printed edition the text follows
(Seneca's Morals: Belford, Clarke 1882, because L'Estrange's first-edition year could not be confirmed). An original:
the edition the text follows where its source says (Smith 1777 Dublin, Hooke 1665, Room of One's Own 1929 though the
Wikisource scan is the 1937 ninth printing), otherwise the first edition (Emerson 1841, Clarissa 1748: the Gutenberg
text names no printing).

Author dates were checked against each Gutenberg bibliographic record and a reference source; Seneca is
"c. 4 BCE–65 CE", Plato "c. 428–347 BCE" as in the curated Apology. Biographies are one checked fact tied to the book.

## Gate rule (step 1)

`books/tools/check-book-treatment.mjs` has a new error rule, `r2-agreement`, for `public-book-repair` packages: every
book's title and author in `r2/<id>.meta-book-entry.json` (`book` and `entry`) and `r2/index-entries.json` must equal
`metadata.json`. Unit test in `check-book-treatment.test.mjs`.

```
before: error r2-agreement · books/wip/public-books-treatment-20261216: 27
        … r2/pd-pg-47935.meta-book-entry.json book author "Ivan Sergeevich Turgenev" differs from metadata.json "Ivan Turgenev"
        FAIL: 27 error(s).
after:  ok (5 warning(s); --warnings to list)
```

27 = 9 fields × 3 copies. The 5 warnings are the repair package's existing ones (Hugo tiny chapters, Montaigne).
The gate rule is a change to shared tooling, made because this assignment asked for it; it is in its own commit.

## Reader and integration changes needed (not made here)

1. **Difficulty**: `app/src/lab/editionDifficulty.ts` `editionDifficulty()` reads only its `reviewed` table, so added
   books show no line. Smallest change: add the 42 keys from `difficulty.json` to the table. Or, so future adds need no
   code change: return `reviewed[key] ?? edition.difficulty`, add optional `difficulty` to the edition type, pass it
   through `bookFromEntry` (`app/src/utils/publicBooks.ts`, the `editions` map), and write it into each record's
   `entry.editions[]` at upload.
2. **Edition pill**: none for these 42 once the `r2/` copies are uploaded. For future adds, the Worker still writes
   `label: 'Translated by X'` / `'Original'` (`app/src/worker/routes/publicBooks.ts`, `publicRecords`, the `label`
   line): write `'<Surname> (<year>)'` / `'Original (<year>)'` instead, or have `nrEditionName`
   (`app/src/lab/newReader/core/text.ts`) fall back to `edition.year` when the label has none. Note the first-word rule
   draws Luther's "Wace & Buchheim (1883)" as "Wace · 1883".
   Later on 16 Dec 2026 (release 2): A General Introduction to Psychoanalysis is labelled "Translation (1920)", not
   "Authorized translation (1920)" ("Authorized" names no translator; pill "Translation · 1920"), in
   `edition-credits.json` and the treatment package's `r2/` copies; and the pill keeps a name's capitals
   ("Cotton/Hazlitt · 1877", "L’Estrange · 1882"), which the `pill` column already shows.
3. **Author byline**: none. Copy `intro-data/*.json` to `app/public/lab/library_2/intro-data/`; `NrFrontMatter` reads
   `author.name` from there.
4. **Primer and gallery**: none in the reader. Copy `primer-data/*.en.json` to `app/public/lab/library_2/primer-data/`,
   append `book-openers.json` entries to that file's `books[]`, and `primer-structure-ranges.json` entries to
   `app/scripts/primer-structure-ranges.json`. But `app/scripts/check-primer-data.mjs` will fail them as it stands: it
   requires each id in `dist/lab/catalogue.json` (`books.has(workId)`) and reads editions from `public/data/editions`,
   while `pd-` books live in R2. It needs a `pd-` path: take the ids from the public index and the editions from a
   fetched or package copy, or check only schema and limits for `pd-` files.
5. **Upload order**: these files are static (a deploy); the credits ride on the repair package's R2 upload
   (`../../public-books-treatment-20261216/INTEGRATION.md`). If the first-chapter repairs land first, re-derive the
   ranges in `primer-structure-ranges.json` from the coordinate map.

## Second sitting: 18 more primers

Written 16 Dec 2026 on `books/added-books-new-design-content-2`. Same format, limits and voice as the first 23; each
was written from the book's live text (the scratch copy of R2 `public-books/`, read-only) or, for the six books in
the repair package, from `../../public-books-treatment-20261216/editions/`. Every name, quotation, number and example
in them was checked against that text. No AI API was called. The first 23 primers were not touched (they are under
separate review on `books/added-books-new-design-content-1-review`).

| Book | Structure rows (the work's own divisions) | People |
|---|---|---|
| A Modest Proposal | 3, by paragraph (one-chapter text) | 1 (the projector) |
| Gorgias | Jowett's Introduction, the dialogue | 5 |
| Concerning Christian Liberty (Luther) | the Letter to Leo X, the treatise | 2 |
| Essays, First Series (Emerson) | 4, by essay | 2 |
| On Benefits (Seneca, Stewart) | 4, by book | 2 |
| Seneca's Morals (L'Estrange) | 5: preface, Benefits, Happy Life, Anger, Clemency | 2 |
| Minor Dialogues (Seneca, Stewart) | 5, by dialogue | 4 |
| Poems 1817 (Keats) | 4: opening poems, Epistles, Sonnets, Sleep and Poetry | 3 |
| Micrographia (Hooke) | 5: Preface and Observations by range | 2 |
| Ethics (Spinoza) | 5, by Part | 2 |
| A General Introduction to Psychoanalysis | 3, by Part | 2 |
| The Theory of Moral Sentiments | 5: Parts I–VI and the Languages essay | 2 |
| Thoughts on the Education of Daughters | 3, by essay | 2 |
| A Room of One's Own | 4, by chapter | 4 |
| The Phenomenology of Mind (partial) | Preface, Introduction | 2 |
| Institutes of the Christian Religion (partial) | 4: front matter, address, chapters 1–2, 3–4 | 2 |
| Essays of Montaigne (Cotton/Hazlitt) | 4: front matter and letters, Books I–III | 3 |
| The Complete Works of Shakespeare | 6: Sonnets, plays in four alphabetical runs, poems | none |

For the essays, treatises and poems the people list names the work's addressees, interlocutors, speakers or
thought-experiment figures (Seneca's Liberalis and Serenus, Smith's impartial spectator, Spinoza's free man), as the
curated non-fiction primers do. The Complete Works has none: its cast runs to the whole canon.

### Two partial texts (for Anders)

- **The Phenomenology of Mind** (`pd-ws-en-q19096385-qdgaow`) holds only Hegel's Preface and Introduction (about
  26,000 words, Baillie 1910). Everything from Sense-Certainty to Absolute Knowledge is missing.
- **Institutes of the Christian Religion** (`pd-ws-en-q371558-5zoa54`) holds the front matter and Book I, chapters 1–4
  only (Beveridge 1845): four of Book I's eighteen chapters, out of four books. About two-thirds of its text is front
  matter (Introductory Notice, Norton's preface, which starts mid-sentence, the address to Francis I).

Both primers say in their opening sentence that the edition is a portion of the work, and their last structure row
says where the text stops. **Anders to decide** whether to find full texts (Baillie's complete translation and all
four books of Beveridge's Institutes are public domain on Wikisource and archive.org) or keep these as excerpts. If
the full texts replace them, both primers must be rewritten, not extended.

### Not written: Shakespeare's Sonnets (Yale, 1923)

`pd-ws-en-q62656433-1vl0imw` does not contain the sonnets. Its chapter "The Text" (189 paragraphs, 1,894 words) is the
1609 dedication followed by a list of the 154 sonnets' first lines; the rest of the book is the Yale editor's Notes,
Appendices A–E and an Index. The live record (wordCount 11,136, checked against `tinct.app/api/public-books/<id>`) is
the same. AUDIT.md's note that "The Text holds all 154 sonnets" is wrong. A primer would describe poems the reader
cannot open, so none was written. The full 154 sonnets are chapter 1 of The Complete Works (`pd-pg-100`). Anders to
decide: re-import the Wikisource text with the poem pages transcluded, or retire this book in favour of the Complete
Works.

### Ranges and the check

`primer-structure-ranges.json` has the 18 new entries. Labels that the contents can resolve (chapter titles,
"Chapters 1–20", essay or dialogue names joined by " – ") are `kept: false`; labels for divisions the contents do not
show (Spinoza's and Smith's Parts, Seneca's Books, Montaigne's Books, Hooke's Observation numbers, the Shakespeare play
runs) are `kept: true`. A Modest Proposal is one chapter, so it uses paragraph ranges like The Yellow Wallpaper.

`app/scripts/check-primer-data.mjs` was run read-only against a scratch copy (catalogue, editions, openers and ranges
built from this package). The 18 new files pass every schema, word-limit, opener-hash and range rule, with warnings
only for `kept` labels, except one rule: the clause check for paragraph ranges requires the label's numbers to match
numbered paragraphs ("12." …), so any paragraph-range label for an unnumbered text fails it (A Modest Proposal here,
The Yellow Wallpaper in sitting 1). The integration step needs to skip that check when a paragraph-range label has no
numbers. The same run also reports errors in some sitting-1 entries (front matter before the first range, unresolved
labels); those are for the content-1 review.

## Left for the next sitting

- **Primers**: done for 18 of the other 19 in sitting 2. Shakespeare's Sonnets (Yale) waits for a text with the
  poems in it (see above). The Complete Works primer describes the volume as it is now (alphabetical order); if
  Anders's structure decision (AUDIT.md (c)5) splits or reorders it, its structure rows and ranges change.
- **Partial texts**: Anders to decide on full texts for the Phenomenology and the Institutes (see above).
- **Three Musketeers translator**: identify the translation (compare more pre-1900 texts) before giving it a year.
- **Chapter 1 and title repairs** (AUDIT.md (a)6) and the title/subtitle splits ((a)1, second half). Not started:
  they move readers' places and need Anders's decision first.
- **Independent review** of the 23 sitting-1 primers (in progress on `-content-1-review`) and of the 18 sitting-2
  primers against the full texts, as for the curated primers, before they go live.
- No acclaim quotes were written: the new title page does not read them, and none were needed for these fields.
