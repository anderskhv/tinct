# The Social Contract: public-domain replacement (Tozer 1895)

**Status: content ready for integration review. Not integrated, not published.** Book id `social-contract`. The book is off the library (`removedBooks`, PR `content/remove-rousseau-books`) while this package waits (Anders, 9 Dec 2026: "remove these two books from the library right now ... then add them back when they actually work"). Integration is a separate assigned step; nothing here touches `app/**`, the registry or live data.

Sources, witnesses, rights evidence and conventions: [SOURCE.md](SOURCE.md).

## What is in the package

| File | Contents |
| --- | --- |
| `editions/social-contract-original-en.json` | Henry J. Tozer's translation (1895; corrected against the 3rd ed., 1924 printing). 48 chapters, 441 paragraphs, 41,259 words. |
| `editions/social-contract-original-en.footnotes.json` | Rousseau's own 49 notes in Tozer's English, anchored to the text (sidecar format of `app/src/lab/labFootnotes.ts`). |
| `editions/social-contract-modern-en.json` | New Tinct Modern English rendering of Tozer, written in conversation (no API). 48 chapters, 441 paragraphs, 39,212 words, paragraph-aligned with original-en. |
| `editions/social-contract-modern-en.footnotes.json` | The 49 notes in Modern English, anchored to the modern text. |
| `structure-map.json` | Old-to-new paragraph map per chapter for saved places (491 old paragraphs to 441 new). |
| `work/scNN.json` | Per-chapter editorial record: paragraph joins and splits against the scans, OCR fixes with witness, notes with both anchors. |
| `work/scNN.mfix.json`, `work/notes*.nfix.json` | The independence revision of the modern text and notes (see Gates). |

Chapter titles follow the live pattern, `Book N, Chapter M — <title>`, with Tozer's chapter titles; `sections` carry Books 1 to 4. Chapter numbers 1 to 48 keep their identity with the live edition (same chapter, same subject).

## original-en

- **Source.** Two scans of Tozer: witness A, 1895 first edition (Internet Archive `india.history.resource.94272`, damaged and missing leaves), witness B, 3rd edition, 1924 printing (`in.ernet.dli.2015.38197`). The two OCR texts were merged by anchored alignment; every disagreement was decided by reading the page image. Chapters 3, 4, 20, 21 and 24 to 27 were proofread wholly from page images of B where A is missing or damaged.
- **Completeness.** Every chapter of Books I to IV, the prefatory note ("This little treatise ...") as paragraph 1 of chapter 1, and all of Rousseau's notes (49) are present. Unknown-token scan against the repo vocabulary is clean. Per-chapter word ratio against the live edition, counting the notes as text (the live file carries Rousseau's notes inline as paragraphs), lies between 0.86 and 1.25; the high one is chapter 1, which gains the prefatory note.
- **Kept as Tozer printed it:** his British spelling and capitalised "State", and his readings where he differs from other translators (e.g. Book III ch. 10, "Firstly ... secondly").
- **Paragraphing** follows Tozer's printed paragraphs (441). The live file had 491 because Cole's notes sat inline as their own paragraphs and Cole split some of Rousseau's paragraphs. Per-chapter differences are in `structure-map.json`; chapter 1 has one more paragraph because the prefatory note opens it.
- **Notes** are in the footnote sidecar, not inline, anchored after the word Tozer's note mark follows.

## modern-en

- **Plan (done).** Plain present-day English, one paragraph for one paragraph, every argument, example, figure and name kept; long periodic sentences broken where they defeat a modern reader; Latin quotations translated in place (the original stays in original-en); no added explanation, no omission.
- **Produced** in conversation, chapter by chapter, from Tozer's text only; then an independence revision (below) rephrased every run that happened to coincide with Cole's wording.
- **Notes** rendered the same way, anchored to the modern text.

## Gates (run 9 Dec 2026)

| Gate | Result |
| --- | --- |
| `books/classify-modern-en.py <prefix> --gate` | **PASS**: weighted similarity 0.539 (gate 0.75); light+mechanical 0/48; identical long paragraphs 0/440; buckets REAL-HEAVY 13, REAL 35; no scaffolding, no truncated quotations. |
| Overlap with protected Cole text (live original-en + live modern-en), n = 10, runs shared with Tozer allowed | **0 / 441** paragraphs. |
| Same, n = 8 | **1 / 441** (Book III ch. 1: "of ten thousand citizens. The sovereign can be", Rousseau's arithmetic example; 0.2%, under the 1% precedent). |
| Modern notes vs Cole, n = 10 / n = 8 | **0 / 49** and **0 / 49**. |
| Fidelity | Every rephrasing in the independence revision was written against Tozer's sentence, not Cole's. Fixes from reading against Tozer: Book I ch. 3 ("superior force"), Book III ch. 6 (exclamation kept), Book III ch. 10 (Tozer's "Firstly ... secondly"), Book IV ch. 9 (an added "true" removed), and the Grotius note in Book IV ch. 8 (Rousseau's irony, "forgive the good for the sake of the bad", kept). Modern/original word ratio per chapter 0.90 to 1.04. |

The overlap check is `overlap-check.py` from the Gilgamesh replacement branch (`origin/content/replace-gilgamesh-sonnet`), run with Tozer's new original-en as `--allow`. Before the independence revision the modern text shared a 10-word run with Cole in 262 of 441 paragraphs: two plain translations of the same French converge, which is why the revision was needed.

## Saved places and highlights (migration plan)

Gilgamesh precedent (`editionContentRevisions.ts`, `gilgamesh`): replace in place under the same book id and chapter numbers.

1. `structure-map.json` maps each old paragraph (1-based) to a new one inside the same chapter, monotone and in range, by relative word position (chapter 1 shifted by one for the prefatory note). Checked against the live files: 48 chapters, 491 to 441, no problems, for both original-en and modern-en (the live editions share paragraph counts, and so do the new ones).
2. At integration, before copying the new files in: save the live `social-contract-original-en.json` and `-modern-en.json` as `<dir>/social-contract-<edition>.before.json`, copy the new editions in, then run
   `python3 app/scripts/build-replacement-migration.py social-contract books/wip/social-contract-pd-replacement/structure-map.json <dir> text-<date>.social-contract.1`
   It writes `app/public/data/edition-migrations/social-contract.{positions,highlights}.json` (every old paragraph mapped, operation `renumber`, places land proportionally, status `approximate`; no Cole text embedded).
3. Add a `social-contract` entry to `CONTENT_RELEASES` in `app/src/data/editionContentRevisions.ts`: revision as above, `releasedAt` after the deploy (the book has been removed since 9 Dec, so every unstamped record predates the new text), `before`/`after` sha256 for original-en and modern-en. Live `before` hashes: original-en `7bf5ababb7c4dfe1cec0230d44f64960d8b447c4802b6a716b52d770a5854157`, modern-en `cf7facb77bfc5bafc99cb4d7a236fd4f59d5f9ffc4554c6f063ee8daae273843`. `after` = sha256 of the files in `editions/` at integration.
4. Highlights cannot match across unrelated wording: they stay stored with their own quote and note and surface as recoverable (`contentRecovery` keeps the old tuple), exactly as for Gilgamesh.

## Integration steps (separate assignment; Anders's go-ahead per release)

1. Copy `editions/social-contract-{original-en,modern-en}.json` over `app/public/data/editions/` (same names), after saving the `.before.json` files; run the migration builder and add the `CONTENT_RELEASES` entry (above). Regenerate edition shards/chapter packs with the repo's usual build step for edition changes.
2. Footnotes: copy both sidecars to `app/public/data/footnotes/social-contract-{original-en,modern-en}.json` and add `social-contract/original-en` and `social-contract/modern-en` to `FOOTNOTE_EDITIONS` in `app/src/lab/labFootnotes.ts`.
3. Registry (`app/src/data/bookRegistry.ts`, `social-contract`): original-en `label: 'Tozer (1895)'`, `translator: 'Henry J. Tozer'`, `year: 1895`; `wordCount` about 41,000 (now 50,000).
4. **modern-da**: the live Danish was made from the Cole-based modern-en and has the old 491-paragraph structure. Keep it out: a per-edition hold in `editionAvailability.json` (or drop it from the registry). A new Danish from this modern-en is optional (Danish is not a launch requirement).
5. Audio: `hasAudio` is true on original-en and modern-en, and any recordings or narration cache are of Cole's text. Retire them (set `hasAudio` false until new narration exists) and make sure no old recording is served under the book.
6. Lift the removal: take `social-contract` out of `removedBooks` and `wholeBooks` in `app/src/data/editionAvailability.json` and reverse the other removal-PR effects for this book (sitemap, `/story`, SEO chapter pages: `app/scripts/seo/build-chapter-pages.mjs`, `generate-sitemap.cjs`, `sitemap-lastmod.json`).
7. Derived data that quotes the old text must be checked or rebuilt: characters/cards, onboarding, primers, prefaces, introductions, chapter recaps. Anything quoting Cole goes.
8. Update `books/raw/` source notes for the book (SOURCE.md) from this package, and log the decision in `DECISIONS.md`.
9. QA: page-by-page visual pass of both editions on phone and desktop (notes open and close, anchors land on the right words), switch between editions mid-chapter keeps the place, an old saved place lands in the same chapter, an old highlight shows as recoverable. Run `npm test` in `app/`, then the release-bucket flow.

## Open questions

- **Tozer's death date.** Identity is established (Henry John Tozer, India Office clerk, M.A. London 1893, retired June 1925; not the Oxford geographer Henry Fanshawe Tozer, d. 1916). A British Library "Untold Lives" post (June 2020) gives his death as October 1943, but the page could not be retrieved to verify. If he died in 1943, the text is public domain in the UK and EU (life + 70: from 1 Jan 2014) and in the US (published 1895). A GRO death index or probate calendar check should confirm the year before release. Fallbacks if it fails: the anonymous 1764 Becket and De Hondt translation, or Rose M. Harrington (1893).
- **Edition basis.** The text is the 1895 translation as corrected in later printings; the few 3rd-edition differences used are the translator's own corrections (B is a reprint of Tozer's text, not a reviser's).
