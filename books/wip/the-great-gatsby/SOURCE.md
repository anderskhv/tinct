# The Great Gatsby: source and provenance

**Retrieved:** 15 Dec 2026.

## Pinned source (original-en)

- **Project Gutenberg #64317**, *The Great Gatsby*, F. Scott Fitzgerald. Released 17 Jan 2021 (first Standard Ebooks edition 1 Jan 2021).
- URL: https://www.gutenberg.org/cache/epub/64317/pg64317.txt
- Header check: `Title: The Great Gatsby`, `Author: F. Scott Fitzgerald`. Both match.
- Credits line in the file: "Produced by Alex Cabal for the Standard Ebooks project, based on a transcription produced for Project Gutenberg Australia."
- Raw file saved as `source/raw.txt`. SHA-256 `ce760ec377accd352b41bb8f64504a72d7aa18ab3afb42ded2b56cecacf29e35` (306,553 bytes). The Gutenberg licence boilerplate at the end of the file is not part of the edition.
- Text: the 1925 Scribner first edition. Fitzgerald's own later corrections and posthumous revisions (for example the Cambridge 1991 text) are not used.

## Rights evidence

- Fitzgerald died 21 Dec 1940. Life + 70 years has run in the EU, and Danish law is the same.
- In the US, works published in 1925 entered the public domain on 1 Jan 2021 (95 years from publication). Gutenberg's own header says the same: "U.S. copyright law means that no one owns a United States copyright in these works".
- No translator, editor or annotator text is used. Standard Ebooks and Gutenberg add only typographic and punctuation normalisation, which is not copyrightable authorship.

## Second-copy comparison (word level, read-only)

Two other copies were fetched and compared with the pinned text, then discarded (nothing from them is stored in the repo):

1. **Standard Ebooks' current web edition**, https://standardebooks.org/ebooks/f-scott-fitzgerald/the-great-gatsby/text/single-page. 55 differences from the Gutenberg file. Apart from the licence and colophon text, they are:
   - word splits in the web edition's hyphenation markup (Jor-dan, any-body, Chi-ca-go and similar);
   - `Vladmir` (Gutenberg) vs `Vladimir` (SE) in "Vladimir Tostoff's Jazz History of the World", twice;
   - `Dumbell` (Gutenberg) vs `Dumbbell` (SE) in the Hopalong Cassidy schedule in chapter 9;
   - the Gutenberg file has the clause "as if she might have sounded irreverent" in chapter 5 (Daisy about the rain); the SE web page does not.
2. **Project Gutenberg Australia** (gutenberg.net.au/ebooks02/0200041h.html). It follows a different Scribner printing: American spelling and `Wolfsheim`, plus word variants such as "wonder"/"confusion" and "interesting"/"arresting" and the reading "orgastic". It is not used.

Decision: keep the Gutenberg #64317 reading as the pin. `Vladmir` and `Dumbell` are printer's spellings in the first edition and are kept in `original-en`; `modern-en` and `modern-da` use `Vladimir` and "dumbbell" (correct spelling is not a change of meaning). One thing to know for later QA: the final paragraph reads "the orgiastic future", and chapter 9 has "sickantired", as normalised by Standard Ebooks. The text does **not** contain "orgastic" or "sick in tired" (my structure proposal said it might).

## Parsing notes

Parsed outside the repo (a throwaway script, not committed; the shared parsers were not used or changed) into `editions/the-great-gatsby-original-en.json`.

- Front matter (title page, table of contents, dedication "Once again to Zelda", the Thomas Parke d'Invilliers epigraph) is removed from the chapters. It is preserved in `OPENING-APPARATUS.md`.
- Nine chapters, from the Roman numerals I to IX. Titles are "Chapter 1" to "Chapter 9". `sections` is empty.
- Hard line wraps are joined. A paragraph is a block of text between blank lines.
- Chapter 9 keeps the schedule in young Gatz's *Hopalong Cassidy* as one paragraph with `\n` (7 lines), and the "General Resolves" as one paragraph with `\n` (7 lines). The Wolfshiem letter is kept as prose paragraphs, as printed.
- 12 Unicode hair spaces (U+200A) next to the quotation marks and dashes were removed. Nothing else was changed in the wording.
- The Gutenberg file carries no italics markup, so `original-en` has none. Emphasis in the 1925 text that was italic is therefore plain here, and `modern-en` follows.
- `Wolfshiem` is the 1925 spelling and is kept in the original; the later spelling `Wolfsheim` is what readers search for. Both editions keep the 1925 spelling, and the integration step decides on a search alias.

## Counts

9 chapters, 1,629 paragraphs, about 48,100 words (word count of the final paragraph text).

| Chapter | Paragraphs |
|---|---|
| 1 | 154 |
| 2 | 137 |
| 3 | 172 |
| 4 | 174 |
| 5 | 154 |
| 6 | 136 |
| 7 | 419 |
| 8 | 120 |
| 9 | 163 |

`original-en` SHA-256: `868d593207465f14bbf4020dc0870e6e94fd550acb97a43207ff55f6e6a9d38f` (25 hyphen-row scene breaks normalised to `* * *`).
