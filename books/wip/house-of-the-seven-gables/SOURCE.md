# The House of the Seven Gables (Nathaniel Hawthorne, 1851): source

- **Source:** Project Gutenberg eBook #77, plain text: https://www.gutenberg.org/cache/epub/77/pg77.txt
- **Retrieved:** 15 Dec 2026 (file header: "Most recently updated: July 1, 2025"; release date 1 Aug 1993).
- **File:** `raw.txt` (copied beside this file, since `books/raw/` is gitignored), SHA-256 `0d09eef49bec474dc4253b3035f298425280ec82d3e70b43befa443dd5e9819a`.
- **Header check:** `Title: The House of the Seven Gables`, `Author: Nathaniel Hawthorne`, both match.
- **Credits in the file:** Judith Boss; HTML version by Al Haines. The Gutenberg file carries an introduction by George Parsons Lathrop; it is not part of the book and is left out.
- **Rights:** Hawthorne died in 1864 and the novel was first published in 1851 (Boston: Ticknor, Reed and Fields, dated 1851, appeared April 1851; the Preface is dated Lenox, 27 Jan 1851, in the file). Public domain in the United States and in life-plus-70 countries. The Gutenberg licence applies to the trademark and file wrapper, not to the text; the Gutenberg header and licence are not carried into the editions.
- **Edition used:** the Gutenberg text of the 1851 first edition as reproduced by Gutenberg; spelling as in the file (British-leaning "colour" forms and "Phœbe" with the ligature are kept). No other edition was collated.

## Parse (reading units)

- Kept: the author's **Preface** (chapter 1, titled "Preface", the way existing library books such as Werther and Robin Hood carry a preface) and Hawthorne's **21 chapters**, which follow as chapters 2 to 22 with his own numerals kept in the title ("I. The Old Pyncheon Family" … "XXI. The Departure").
- Dropped: the Gutenberg boilerplate, the contents list, the "Introductory Note" by G. P. Lathrop (a later editor's apparatus) and the repeated book title before chapter I.
- Paragraphs: blank-line separated, lines joined by a single space. The text has no verse lines. 937 paragraphs, 103,015 words, no sections.
- Parser: scratch script (not committed); output validated with `python3 -m json.tool`.
