# PDF fidelity corpus

Twenty-four PDFs for the word-fidelity check of a PDF's Tinct text (`app/src/lab/userBook/pdfFidelity.ts`). Each one's Tinct text, as today's converter makes it, is scored against the PDF's own text layer, and held to `baseline.json` by `app/src/lab/userBook/pdfFidelityCorpus.test.ts`.

**Never a reader's file, and never Anders's own.** Only public domain, CC0 or CC BY. Every file is listed in `manifest.json` with its source URL, licence, the pages kept and its SHA-256. The test fails on a file that is not listed, a SHA-256 that does not match, any other licence, or more than 15 MB in all.

## What is in it

| Kind | Files | What they exercise |
| --- | --- | --- |
| Papers (arXiv, CC BY 4.0 or CC0) | 9 | two columns, tables, figures, display maths, footnotes, arXiv's margin stamp |
| Journal article (PLOS ONE, CC BY 4.0) | 1 | a sidebar beside the abstract, running heads, tables |
| Reports (US Congressional Research Service, public domain) | 2 | footnote-heavy legal prose, a printed contents page, figures |
| Court opinions (US Supreme Court slip opinions, public domain) | 2 | running heads inside the page, small-type notices, footnotes |
| Books (Open Book Publishers and Language Science Press, CC BY 4.0) | 3 | front matter, a printed contents page with dot leaders, chapter-opening pages, notes, interlinear examples |
| Scanned novels (Internet Archive, public domain) | 2 | a scan's recognised text layer, misread running heads, chapter epigraphs |
| E-book PDFs (Standard Ebooks texts, CC0) | 5 | title page, imprint, dedication, epigraph, contents page, running heads and feet, page numbers, hyphenation, a phone-sized page, two columns |

## How the files were made

- Most papers, the article, the reports and the opinions are the files as downloaded (`"made": "downloaded unchanged"`).
- Longer documents were cut to the pages listed in `pages` (`"made"` says so), with pages kept whole and in order. The cut was made with pypdf (Python; not a dependency of this repository): read the source, add the listed pages to a new writer, compress identical objects where possible, write. `sourceSha256` is the SHA-256 of the file as downloaded. Pages whose own licence was unclear (a map, a fair-use photograph) were left out.
- The five e-book PDFs were printed from Standard Ebooks' single-page HTML by headless Chromium, with `make-ebook-pdfs.mjs` here (see its header). Chromium's output can change between versions, so the corpus keeps the files themselves.

## Adding a PDF

1. Check its licence on the source's own page: public domain, CC0 or CC BY only (not -ND, -NC or -SA).
2. Keep it small (a few hundred KB; cut long documents to their telling pages) and add its entry to `manifest.json`, SHA-256 included.
3. From `app/`: `node scripts/pdf-fidelity.mjs --write-baseline`. The writer refuses to lower any book's score; a lower score is a regression to fix, not a new baseline.
