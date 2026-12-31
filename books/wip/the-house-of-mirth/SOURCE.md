# The House of Mirth — source record

**Choice: Standard Ebooks** (Anders: "prefer Standard Ebooks if its text is complete"). It is complete: 29 chapters in two books, and its text matches Project Gutenberg #284 at 99.56% word-level similarity. The only differences are Standard Ebooks' modernised compounds ("someone", "ballroom", "goodbye", "teapot", "dullness", "fireproof") against Gutenberg's period spellings ("some one", "ball room", "good bye", "tea pot", "dulness", "fire proof"), plus Gutenberg's chapter headings. No sentence is missing from either side in the first 40 differences checked, and the word counts agree (131,251 Gutenberg tokens against 130,827 here, the gap being split compounds and headings).

## Retrieval

- Primary: https://standardebooks.org/ebooks/edith-wharton/the-house-of-mirth/text/single-page, retrieved 2026-12-15. Downloaded HTML SHA-256 `fd913a79b179859718e1085fb64a5a98c65e002d55a3bd9eb3057b94902931a8` (the page is not stored in the repository).
- Cross-check: https://www.gutenberg.org/cache/epub/284/pg284.txt, retrieved 2026-12-15. SHA-256 `52728930e0b308772f8781b1e8b20a981b38cdebf161c20fb84ffc6764c1b6df`. Header verified before use: `Title: The House of Mirth`, `Author: Edith Wharton`, eBook #284, release June 1, 1995, last updated February 2, 2023.
- Parsed `the-house-of-mirth-original-en.json` SHA-256 `05bfc8d6abdba1c9dd03cabf11aa3648c61ab7b2b8deb7a2b7de7bdebe8995ec`.

## Rights evidence

Edith Wharton died on 11 August 1937. The novel was first published in 1905 (serialised in Scribner's Magazine from January 1905, in book form by Scribner's on 14 October 1905). It is public domain in the US (published before 1931) and in Denmark/the EU (life plus 70 years, expired 1 January 2008). Standard Ebooks dedicates its own production work to the public domain (CC0). No translator, introduction or illustration is included.

## Parsing and structure

- Parsed with a throwaway script kept outside the repository (no code is added by this content stage): chapters taken from the `chapter-N-M` sections of the single-page HTML; title page, imprint, table of contents, colophon and licence excluded.
- Standard Ebooks `<em>`/`<i>` became `_italics_` (as in other Tinct originals); `<abbr>` tags were dropped, keeping the text; the invisible word joiner (U+2060) Standard Ebooks puts after em dashes was removed. No prose, spelling or punctuation was altered.
- 23 scene-break rules in the source became `"* * *"` paragraphs (precedent: `niels-lyhne-original-en.json`). They are kept unchanged in every edition so paragraph counts match.
- **Structure** (Anders, 15 Dec 2026): two books as sections over continuous chapters, following the `crime-and-punishment` pattern. Chapter numbers 1–29, titles `Book 1, Chapter 1` … `Book 2, Chapter 14`, `sections`: `Book 1` (chapters 1–15) and `Book 2` (chapters 16–29). No invented subtitles.
- Counts: 29 chapters, 1,891 paragraphs (of which 23 are scene breaks), 130,827 whitespace-delimited words including the breaks. This corrects the earlier estimate of 105,000 to 110,000 words.
- First line: "Selden paused in surprise." Last paragraph ends: "…in the silence there passed between them the word which made all clear."

## Text pinned for Modern English and Compare

`editions/the-house-of-mirth-original-en.json` is both the modernisation baseline and the intended Compare edition (English original). Standard Ebooks' spelling is what the reader will see in Compare.
