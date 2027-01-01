# PDF conversion fidelity: findings, 31 Dec 2026

Step 1 of making readers' own PDFs convert cleanly (Anders, 31 Dec 2026: "yes to all"). This step measures. It does not change the converter. Steps 2 to 4 (a page-level layout labeller, then fixes) come later in a separate PR.

## What was built

- **A corpus** of 24 real PDFs, 10 MB in all: `addbooks/web/test/pdf-corpus/`. They are papers, a journal article, government reports, court opinions, open-access books, scanned novels and e-book PDFs. All are public domain, CC0 or CC BY, and each is listed in `manifest.json` with its source, licence and SHA-256. No reader's file is in it.
- **A word-fidelity check** (`app/src/lab/userBook/pdfFidelity.ts`). It reads the PDF's own text layer with a few explicit furniture rules: page numbers, running lines, turned margin stamps, printed contents pages. It then aligns those words with the Tinct text. Every body word should be kept, once, and in order. It counts:
  - **dropped**: body words not found in the text;
  - **moved**: words found out of their place (notes gathered after their chapter count as in place);
  - **duplicated**: words said twice;
  - **extra**: words the PDF's body does not have, such as furniture kept or broken words;
  - the worst passages.

  `score = kept / (body + duplicated + extra)`; `coverage = (kept + moved) / body`. The check never uses the converter's own rules, so a later structure pass can be scored the same way: `scoreCorpusFile(file, { convert })`.
- **A baseline** (`baseline.json`) and a test (`pdfFidelityCorpus.test.ts`) that fails when any book's score or coverage drops. From `app/`, `node scripts/pdf-fidelity.mjs` runs it. The writer (`--write-baseline`) refuses to lower any score.
- **A guard on phones.** When a phone would open a PDF as its Tinct text by default and the score is under **0.89**, the phone keeps the original pages instead. It says so once: "This PDF’s text didn’t convert cleanly, so it opens as Original PDF." The new reader shows this in the original pages' status line; Add a book's viewer shows it as its notice. The Tinct text is still made and kept, so "Convert to Tinct typeset" (the reader's own choice) opens it at once. The desktop is unchanged, since it opens every PDF as pages by default. Nothing is sent anywhere; the score stays on the device with the book.

  With the new reader on, an unchosen PDF already opens as its original pages without converting. So in practice the guard acts on phones that kept "Tinct text" as their default for a book from the older viewer's rule. The fidelity check is the larger gain: it is also the scale that steps 2 to 4 will be measured on.

Corpus scores were measured in Node, which draws no pages, so the converter's crops were off. On a device, a figure or table becomes a picture with a caption. Its words then match the PDF as the converter's own labels, so device scores for figure-heavy papers should be the same or higher. This is why the floor errs low. The score a device computes during conversion matched a separate pdf.js read on all 24 files.

## Scores per book

"Phone" is the edition a phone opens by its own rule before the guard. "Held" means the guard keeps it on pages.

| PDF | Kind | Phone | Score | Coverage | Body words | Dropped | Moved | Dup. | Extra | Held |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| arxiv-2210.05033 | paper, two columns, tables | pages | 0.840 | 0.843 | 8,035 | 1,261 | 0 | 2 | 30 | no |
| arxiv-2304.06845 | paper, big tables | pages | 0.663 | 0.814 | 6,240 | 1,162 | 847 | 14 | 130 | no |
| arxiv-2304.12135 | paper, maths | pages | 0.807 | 0.835 | 2,294 | 378 | 3 | 14 | 63 | no |
| arxiv-2305.00076 | paper, tables | pages | 0.904 | 0.904 | 2,666 | 255 | 0 | 0 | 1 | no |
| arxiv-2305.00173 | paper, plots, maths | pages | 0.803 | 0.833 | 4,190 | 701 | 0 | 10 | 146 | no |
| arxiv-2305.00296 | commentary, running prose | text | 0.997 | 0.999 | 1,456 | 2 | 0 | 0 | 2 | no |
| arxiv-2305.00332 | paper, figures | pages | 0.773 | 0.778 | 4,038 | 896 | 0 | 0 | 29 | no |
| arxiv-2305.00566 | essay, footnotes | text | 0.901 | 0.901 | 6,301 | 621 | 0 | 2 | 1 | no |
| arxiv-2305.00945 | paper, tables | pages | 0.953 | 0.971 | 2,483 | 71 | 14 | 8 | 25 | no |
| crs-IF10244 | report, figures | pages | 0.955 | 0.955 | 1,443 | 65 | 0 | 0 | 0 | no |
| crs-R45153 | report, footnotes, contents | pages | 0.973 | 0.975 | 8,785 | 221 | 6 | 10 | 0 | no |
| ebook-dracula | e-book | text | 0.977 | 0.992 | 17,225 | 136 | 0 | 0 | 270 | no |
| ebook-frankenstein | e-book | text | 0.997 | 0.998 | 7,582 | 18 | 0 | 0 | 4 | no |
| ebook-jane-eyre-phone | e-book, phone page | text | 0.990 | 0.991 | 5,686 | 51 | 0 | 0 | 6 | no |
| ebook-middlemarch | e-book | text | 0.964 | 0.987 | 11,277 | 143 | 0 | 0 | 269 | no |
| ebook-sherlock-two-column | e-book, two columns | text | 0.969 | 0.990 | 7,654 | 80 | 0 | 0 | 163 | no |
| ia-dracula-1897 | scanned novel | text | 0.981 | 0.981 | 4,041 | 77 | 0 | 0 | 1 | no |
| ia-middlemarch-1872-v3 | scanned novel | text | 0.953 | 0.960 | 2,862 | 114 | 9 | 6 | 6 | no |
| langsci-grammatical-theory | textbook | text | 0.838 | 0.942 | 5,731 | 331 | 0 | 223 | 492 | **yes** |
| obp-0123-idea-of-europe | anthology | pages | 0.950 | 0.952 | 7,021 | 338 | 0 | 0 | 12 | no |
| obp-0200-vigilant-audiences | edited book | text | 0.991 | 0.994 | 7,553 | 44 | 3 | 3 | 16 | no |
| plos-0280151 | journal article, sidebar | pages | 0.881 | 0.982 | 4,859 | 86 | 437 | 6 | 59 | no |
| scotus-19-1392 | court opinion | text | 0.977 | 0.977 | 6,115 | 139 | 0 | 0 | 2 | no |
| scotus-21-476 | court opinion | text | 0.976 | 0.978 | 5,740 | 129 | 0 | 0 | 10 | no |

Each e-book, novel, scan, court opinion and report scores 0.95 or more.

## The floor: 0.89

The floor sits between the conversions that read as broken and those that read as whole:

- **Read as broken:**
  - PLOS (0.881): its sidebar is run into the abstract line by line.
  - LangSci (0.838): four pages of dotted contents run as text before chapter 1.
  - The table-heavy and maths papers (0.66 to 0.84).
- **Read whole:** the lowest is arxiv-2305.00566 (0.901). It loses its footnotes, but its running text is intact.

The midpoint between 0.881 and 0.901 is 0.89. Under 50 body words, no PDF is judged.

In this corpus the guard holds one book on a phone: the LangSci textbook. The others under the floor already open as pages by the phone's own rule. The guard acts only when a phone would otherwise open the Tinct text by default, and never against the reader's own choice.

## Failure classes, ranked by words hurt

These counts come from every dropped, moved, duplicated or extra passage, sorted by what it is. They are approximate (±10%); the method is in the appendix.

| # | Class | Words | Books | Opens as text on a phone? | Fix |
| ---: | --- | ---: | ---: | --- | --- |
| 1 | Table, chart and figure lettering dropped | ~2,300 | 9 | No (papers and reports open as pages) | Step 2 labels tables and figures. On a device these become pictures already. |
| 2 | Reading order: sidebars, columns, tables read across, interlinear examples | ~1,550 | 8 | Mostly no; LangSci yes | **Step 2**: regions and their order |
| 3 | Footnotes and small-type notes dropped | ~1,180 | 14 | Yes for arxiv-2305.00566 (593 words, every footnote) and the scans | **Step 2** labels notes; deterministic: keep small-type note blocks at a page's foot |
| 4 | Figure and table captions dropped | ~1,150 | 10 | No | Partly an effect of the Node run (no crops); step 2 ties each caption to its figure |
| 5 | Line-end hyphens (U+2010, as browsers print `hyphens: auto`) not joined: "pub‐ lic" | ~1,000 | 3 | **Yes**: every browser-printed e-book | **Deterministic**, small: treat U+2010 as a line-end hyphen |
| 6 | Title, author and copyright pages dropped | ~590 | 18 | Yes (scans, books) | Mostly acceptable (the Tinct title stands in). Step 2 can label front matter. |
| 7 | Mathematics lost or garbled | ~400 | 3 | No | Step 2 labels display maths for crops |
| 8 | Printed contents pages kept as running text | ~420 | 3 | **Yes** (LangSci, Jane Eyre, Sherlock) | **Deterministic**: the check's own contents rule can drop them; step 2 can label them too |
| 9 | Small-type notices dropped (court "NOTE:" and "NOTICE:", imprint lines) | ~370 | 8 | Yes (court opinions) | Acceptable as furniture, or labelled by step 2 |
| 10 | Chapter epigraphs dropped (small-type verse at a chapter's head) | ~90 | 1 | Yes (scanned Middlemarch) | Step 2 labels epigraphs; deterministic: keep small type that opens a chapter |
| 11 | Lines with synthetic italic dropped whole: "Vanity Fair admired in high places? I cannot tell;" | ~40 | 1 | **Yes** (Jane Eyre) | **Deterministic**: `pdf-scan.js textRows` drops sheared text; accept a shear with no rotation |
| 12 | Letter headings dropped as running heads: "To Mrs. Saville, England." | 16 | 1 | **Yes** (Frankenstein) | **Deterministic**: the converter's running-head rule needs the band test this check uses |
| 13 | Small caps split: "J USTICE", "SO- TOMAYOR" | ~20 | 2 | Yes (court opinions) | Deterministic: join a capital and its small-caps tail |

## Converter 12: the deterministic fixes (31 Dec 2026)

Classes 5, 11, 12 and 13 are fixed for new conversions (converter 12; books converted under 8 to 11 keep their rules):

| PDF | Score before | Score after | Dropped | Extra |
| --- | ---: | ---: | ---: | ---: |
| ebook-dracula | 0.977 | 1.000 | 136 → 1 | 270 → 0 |
| ebook-middlemarch | 0.964 | 0.999 | 143 → 11 | 269 → 5 |
| ebook-sherlock-two-column | 0.969 | 0.999 | 80 → 2 | 163 → 7 |
| ebook-jane-eyre-phone | 0.990 | 0.999 | 51 → 1 | 6 → 5 |
| ebook-frankenstein | 0.997 | 0.999 | 18 → 2 | 4 → 4 |
| scotus-21-476 | 0.976 | 0.978 | 129 → 122 | 10 → 5 |

Class 13 was mostly the check's own misreading: a court sets "J", a space 0.01 pt wide, then "USTICE" in small caps, and the converter already read "JUSTICE". The check (version 2) now reads such a space as none. The converter's fault in this class was a name in capitals broken at a line's end ("SO- TOMAYOR"), now joined. Middlemarch's remaining "so‐ bre" and "dap‐ ple-gray" stand in an epigraph set as separate lines, which no line join reaches.

## What step 2 should target first

Step 2 is a page-level layout labeller.

1. **Footnotes and notes** (class 3). This is the largest loss in documents that open as Tinct text. An essay that loses every footnote still scores 0.90, so the score understates the harm to a reader. A labeller that marks note blocks lets the converter's existing "Notes after the chapter" path keep them.
2. **Reading order of regions** (class 2): sidebars, boxed text, interlinear examples and two-column pages where the converter's column split fails. It is the largest class of words moved, and deterministic column rules have not closed it.
3. **Page roles**: front matter, contents, notices and epigraphs (classes 6, 8, 9, 10). One label per page or block decides each case: keep, drop as furniture, or move.

Tables, figures and maths (classes 1, 4, 7) hurt the most words, but almost all of them are in papers that open as pages. They matter once a paper is converted by the reader's own choice.

**Before step 2, the deterministic fixes are small and help books that open as text today:**

- U+2010 hyphens (class 5): about 1,000 word errors in browser-printed e-books;
- synthetic-italic lines (class 11): whole lines of a novel lost;
- the letter-heading rule (class 12);
- small-caps joins (class 13).

Each will raise a baseline score. Once one lands, the baseline goes up with `--write-baseline`.

## Step 2: the layout labeller (1 Jan 2027)

A reader's own PDF can now be converted with page-layout labels from the AI. It is off by default, behind the Worker var `PDF_LAYOUT="1"`.

**How it works.**

- The device groups each page's text rows into blocks (`public/lab/addbook/js/pdf-layout.js`). It sends each block's text (its start and end when long), position, size and face. It never sends the file or page images.
- The Worker (`src/worker/routes/pdfLayout.ts`) asks the model named by `PDF_LAYOUT_MODEL` in `src/companionModel.ts`, 8 pages a batch:
  - structured output (JSON schema), low effort, the fixed instructions cached;
  - a refusal, a reply cut at `max_tokens` or a malformed reply gives no labels, and nothing is kept.
- The Worker keeps the answer with the account, under `u/{id}/layout/{hex}/`. It holds block ids, labels and a per-page signature, never text, so a book is labelled once. The labels are deleted with the book (`deleteOwnBookWithLayout`) and with the account. The privacy policy says so (1 Jan 2027).
- Limits and metering:
  - Premium only (trial included) and signed in only;
  - 600 pages per book and 40 requests a minute;
  - the shared AI ceiling applies;
  - calls are metered as feature `ocr`, book `userbook`.
- The device checks every answer again:
  - an unknown label counts as body;
  - an order must name every block of the page once;
  - a page whose blocks changed (`sig`) is ignored.
- The converter (`pdf-text.js` 5c) uses the labels:
  - `note` becomes the chapter's Notes, below body size and in the page's lower part only. A note's number set apart opens it.
  - `header`, `footer` and `page_number` are dropped only for a block of at most two lines and 15 words in the outer 15% band.
  - `epigraph` is kept (as short lines when set so).
  - `contents` is dropped only on a page with three or more such lines.
  - `order` places regions; a table's or figure's blocks keep the converter's own order inside them.
- Labels apply only to a book's first conversion under the current rules. A book already read keeps its text and its places.
- Without labels (flag off, no Premium, offline, error, 30 s deadline), the converter is byte-for-byte as before. A unit test pins this.

**Fidelity with hand labels** (`node scripts/pdf-layout-eval.mjs`; label files in `addbooks/web/test/pdf-corpus/labels/`; only the labelled pages differ):

| PDF | pages labelled | score without → with | coverage without → with | words dropped |
| --- | ---: | --- | --- | --- |
| arxiv-2305.00566 (footnotes) | 12 | 0.901 → 0.995 | 0.901 → 0.996 | 621 → 28 |
| crs-R45153 (footnotes) | 14 | 0.973 → 0.997 | 0.975 → 0.999 | 221 → 11 |
| ia-middlemarch-1872-v3 (epigraphs, heads) | 16 | 0.953 → 0.980 | 0.960 → 0.987 | 114 → 37 |
| arxiv-2304.06845 (two columns, tables) | 5 | 0.663 → 0.787 | 0.814 → 0.822 | 1161 → 1113 (moved 847 → 178) |
| langsci-grammatical-theory (heads, contents) | 8 | 0.838 → 0.895 | 0.942 → 0.942 | 331 → 331 (extra 492 → 111) |

The corpus baseline (`node scripts/pdf-fidelity.mjs`, no labels) is unchanged: 26 of 26 pass.

**Known limits.**

- PLOS sidebars: `textRows` joins a sidebar line and an abstract line on the same baseline into one row, so no label can separate them.
- Verse quoted inside running text in small type stays dropped: a body label does not override the small-type rule.
- The Add a book viewer's own "Tinct text" (`reader.js`) converts without labels for now. Only the reader's own-book path (`userBookStore`) asks for them.

**Real-model evaluation (grant workflow only).** Nothing here calls the API in development.

1. The grant workflow's prompt (`.github/workflows/claude.yml`) only allows `app/scripts/primer-eval.mjs`. Anders adds an exception on main first, in the same words: "…and app/scripts/pdf-layout-eval.mjs --live when Anders's comment asks for it by name (always pass --max-usd 2 or lower)".
2. Then, on the labeller PR or an issue, comment:

   > @claude run `cd app && npm ci && node scripts/pdf-layout-eval.mjs --live --max-usd 2 --report /tmp/layout.json` and post the printed "Layout labels, real model" table and `/tmp/layout.live.json` as a comment. Commit the label files it writes to `addbooks/web/test/pdf-corpus/labels/model/` on a new branch and open a PR. Change nothing else.

The run labels every corpus PDF with the Worker's own request and scores each one without and with labels. A book scoring lower or covering less fails its test, which is the gate before turning `PDF_LAYOUT` on. At $0.10/$0.50 per million tokens, the whole corpus should cost well under $1. The cap stops it at $2.

## Appendix: how the classes were counted

Every passage in the 24 reports (`node scripts/pdf-fidelity.mjs --report out.json`, with all passages kept) was assigned to one class:

- by its kind (dropped, moved, duplicated, extra);
- by its tags (small type, band, caption, first page);
- by its text: a "Figure n" or "Table n" start, the share of numeric tokens, maths symbols, dot leaders, U+2010 inside a word.

The resulting classes were then checked by reading each book's largest passages against its Tinct text. Short drops (three words or fewer) were assigned by book: in the e-books, they are the joined halves of U+2010 hyphenated words. In LangSci, they are interlinear glosses. In arxiv-2305.00173, they are maths.
