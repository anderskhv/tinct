# Library prototype, 8 December 2026 (round 2)

A design study, not an approved design and not app code. Open `index.html` in a browser.

Published copy: https://claude.ai/artifact/FNFCJBrbv1DCJZEWKg8s21

Round 1 (a dark room with glossy upright spines) is commit `bae541a87`. The owner's verdict on it: nice, but it looks like AI design, it is hard to get quick information on each book, and the author is not clear. Round 2 answers those three points.

## The idea

One page with two places.

- **Your shelf** at the top: the books you picked stand as covers on a ledge, each with title, author and where you are. The book you are reading is larger and has a Continue button. Finished books lie flat in a pile at the end of the ledge.
- **The library** below: every book lies flat in a pile, so its title and author read left to right. A thicker book takes longer to read. Its colour is the cloth that surrounds the pages in the new reader (`docs/design/reader-redesign/build/data/cloth/cloth.json`). A small ribbon marks books that are on your shelf.

## What changed from round 1

- Paper and ink, flat colour, plain type. No gradients, glow, gold or rounded pill controls. Playfair Display for the two headings, EB Garamond for books, the system font for controls.
- The author is on every book. In a narrow column a long name falls back to the surname so that the title is never cut.
- A book opens where it lies: one click shows cover, full title, author, one line about the book, year, reading time, house and shelf, with **Read** and **Put on my shelf**. Arrow keys move the open book up and down the pile.
- Houses are split into their shelves (Plato's Dialogues, The Russians and so on), each a small pile with its name.

## Getting around

- Type anywhere, or press `/`, to find by title or author. Only the matches remain. Enter opens the first.
- Arrange by House, Time, Length or Author. By Time each book shows its year, by Length its reading time, by Author the author comes first.
- On a phone the find bar sits at the bottom, in reach of the thumb.

## Prototype switches

The dashed strip at the top is not part of the design. It switches the books between lying flat and standing (for comparison), the page between paper and dark, and the reader between returning and new.

## Data

Titles, authors, houses, shelves and blurbs come from the live catalogue as of this date. Reading time is word count at 165 words a minute. The shelf contents and reading progress are sample data. Covers are the production covers at 220px wide.
