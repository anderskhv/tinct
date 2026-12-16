# Added books: full-treatment repair (16 Dec 2026)

Content package for the 42 books added through Add to Tinct (R2 `public-books/`, bucket `tinct-audio`, binding
`AUDIO_BUCKET`). Checklist: [books/TREATMENT.md](../../TREATMENT.md). Gate:
`node books/tools/check-book-treatment.mjs --package books/wip/public-books-treatment-20261216` (passes).
**Nothing here has been uploaded.** Publishing to R2 is a release step Anders approves with the bundle.

## What is here

| Path | What |
|---|---|
| `metadata.json` | Hand-corrected library record for all 42 books: form, era, year, House, Shelf and a written description (all 42 had "Public-domain text from Project Gutenberg." or "Text from Wikisource …"); `was` keeps the live values. 32 books change classification or year. |
| `editions/<id>-original-en.json` | Repaired texts for the 10 books whose live text fails the gate. Each is the book re-converted through the exact Add path (`app/scripts/check-gutenberg-adds.mjs --save`) under conversion rules 14, then hand-cleaned as listed below. |
| `r2/<id>.meta-book-entry.json` | The `book` and `entry` objects of each book's `public-books/<id>/meta.json` with the corrections (and, for the 10, the new `readingStructure` and word count). |
| `r2/index-entries.json` | The same 42 `entry` objects, to upsert by id into `public-books/index.json`. |
| `treatment.json` | Marks this as a public-book repair for the gate. |

## The 10 repaired texts

| Book | Live (rules at its add) | Repaired | Hand changes after re-conversion | sha256 |
|---|---|---|---|---|
| pd-pg-779 Doctor Faustus | 4 ch / 211 ¶; the play in 4 paragraphs of ~20,000 characters; printed contents in ch 1; "Footnotes:" chapter with Dyce's collation notes and Gutenberg's producer notes | 7 ch / 1,295 ¶: title page, Dramatis Personae (one per line), Prologue, Part One, Part Two, Part Three, Epilogue | Dyce's textual notes chapter dropped (editor's collation, CLAUDE.md "Edition format"); the duplicate "FROM THE QUARTO OF 1604." dropped; 47 stage directions bracketed (`[Enter CHORUS.]`); the play divided at the Chorus's four entrances (the 1604 quarto prints no acts or scenes; the 1616 text's act breaks fall at the same Chorus speeches) | `d86804052bf7…` |
| pd-pg-2542 A Doll's House | 2,613 ¶: each speaker a paragraph of its own above the speech | 1,322 ¶: one paragraph per speech | none | `5cadee542432…` |
| pd-pg-8209 Keats, Poems 1817 | 1 chapter "Section 1" of 1,526 ¶ opening on "The Project Gutenberg eBook of …" | 31 chapters, one per poem, every poem in its lines (rules 14 reads `<br/>` verse as lines) | the closing "Corrections" note (Gutenberg's) dropped | `b618be54198a…` |
| pd-pg-3600 Montaigne, Essays | 3 paragraphs of ~19,500 characters (a `<pre>` block); 1,217-paragraph "Project Gutenberg Editor's Bookmarks" chapter | lines kept; 126 chapters | bookmarks chapter dropped; the producer's bracketed note in ch 86 dropped | `9fb7e0e692dd…` |
| pd-pg-71865 Mrs Dalloway | 2 chapters, one of them "Transcriber's note" | 5 chapters | none | `20b26c300f6c…` |
| pd-pg-67466 Wollstonecraft, Education of Daughters | transcriber's notes at both ends | 23 chapters, clean | none | `5a2c10f5d24a…` |
| pd-pg-56075 Seneca's Morals (L'Estrange) | printed contents, transcriber's note chapter, Gutenberg title line | 61 chapters | the Gutenberg title line and Internet Archive note at the head of ch 1 dropped | `5da2db269acd…` |
| pd-pg-64576 Seneca, Minor Dialogues | "Contents" chapter and "Index" chapter | 15 chapters | Index chapter dropped | `eb8acb16e7d4…` |
| pd-pg-67363 Smith, Moral Sentiments | "Contents" chapter, transcriber's notes | 48 chapters | Contents chapter dropped | `64aa3b671a71…` |
| pd-pg-2523 Memoirs of Victor Hugo | printed contents (7 runs) in ch 1 | 94 chapters | none | `7b9260581c31…` |

Full sha256 of each file: `sha256sum books/wip/public-books-treatment-20261216/editions/*.json`.

The other 27 Gutenberg books re-convert to the same text or differ only by conversion drift from older rules; their
live text passes the gate apart from the residual items below, so their text stays as it is (re-uploading would move
readers' places for no reading gain). The five Wikisource books were not re-converted (no offline harness for
Wikisource); their text passes the gate except the Sonnets' "Index" chapter.

Residual items left live on purpose (each moves readers' places if removed; do them with a coordinate map, or leave):
pd-pg-394 Cranford "List of Illustrations" (ch 1), pd-pg-46 A Christmas Carol's Gutenberg editions list (ch 1) and
"Illustrations" (ch 3), pd-pg-38219 Freud's "Index" (last chapter, safe to drop), pd-ws-en-q62656433-1vl0imw Sonnets
"Index" (last chapter, safe to drop), pd-pg-35 The Time Machine ch 4 ¶0 empty paragraph.

## Release steps (integrator, with Anders's go-ahead for the bundle)

Order: merge and deploy the code PR first (conversion rules 14, classifier, gate), then the data.

1. **Readers' places.** Of the 10, every book but A Doll's House changes chapter numbers or paragraph indices, and A Doll's
   House halves its paragraph count. Saved places, highlights and notes in these books point at the old coordinates.
   Before uploading, count readers with a place in each (`reading_position` / position store rows whose bookId is one
   of the 10). Where there are any, either add a coordinate map for the book (as `editionCoordinateMigration.ts` does for
   registry books; added books have none today) or accept that those readers reopen at the chapter start. Anders decides.
2. **Modern English (paid).** pd-pg-779 and pd-pg-2523 have a bought Modern English edition stored per old chapter
   (`public-books/<id>/modern-en/job.json`, `…/modern-en/ch-<n>.json`, `…/modern-en.json`). It no longer lines up with
   the repaired text. Options for Anders: (a) replace the text and re-make Modern English for the new chapters (spend,
   needs his approval), (b) replace the text and withdraw Modern English, (c) keep both books' text as it is until
   (a) is approved. **Do not upload these two texts until he chooses.**
3. **Upload each repaired edition** to `public-books/<id>/original-en.json` (content type `application/json`), for the
   books cleared in steps 1–2. There is no npm wrapper for an R2 object write and raw `wrangler` is not allowed
   (AGENTS.md): add a one-off admin script or route under the release owner's review, or ask Anders to run the
   upload from the Cloudflare dashboard (R2 → tinct-audio → public-books/<id>/ → upload).
4. **Patch each `public-books/<id>/meta.json`** (all 42): replace its `book` and `entry` with
   `r2/<id>.meta-book-entry.json`, keeping every other key of the stored file (`version`, `editionKey`, `sha256` (set
   it to the new edition's sha256 for the uploaded ones), `classification` (set `form`, `era`, `year`, `shelfIds`,
   `houseIds` and `confidence: "rule"`), `verification`, cover and Modern English state).
5. **Upsert `public-books/index.json`** entries by id from `r2/index-entries.json`, reading the live index first
   (other adds may have landed).
6. **Check** each book on production at 390×844 and 1440×900 (TREATMENT.md § 9), `/api/**` and service workers blocked.

## Not done here (needs Anders or another builder)

- Introduction pages (hook, preface, primer, opening line, author portrait) for added books: the product shows added
  books without one. Writing 42 is a content assignment of its own; the descriptions here are the record's minimum.
- Taxonomy gaps: History has only "Ancient History" (Douglass, Hugo's memoirs, Hooke sit there); there is no science,
  psychology, essays or memoir shelf, and no French or European novels shelf (Les Misérables sits on 19th-Century
  English Novels). Adding shelves is a library decision.
- Painted covers: added books get the automatic painted cover, not the series system.
