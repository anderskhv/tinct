# Library prototype, 8 December 2026

A design study, not an approved design and not app code. Open `index.html` in a browser.

Published copy: https://claude.ai/artifact/FNFCJBrbv1DCJZEWKg8s21

## The idea

One page with two places.

- **Your shelf** at the top: the few books you picked. The book you are reading stands face-out with a Continue button. Other books you are reading, books you put aside to read next, and finished books (lying flat) share the same plank.
- **The library** below: every book in the catalogue stands as a spine, all 127 visible without a carousel.

A book has three faces: its spine on the wall, its cover when you take it down, and its open pages in the reader. The spine has the same cloth colour that surrounds the pages in the new reader (`docs/design/reader-redesign/build/data/cloth/cloth.json`). A thicker spine is a longer book.

## Getting around

- Type anywhere, or press `/`, to find. Spines that do not match close up, so the matches stand together. Enter takes down the first match. Esc clears.
- Arrange by House, Time, Length or Author. The books slide to their new places.
- Click a spine for its card: cover, one line about the book, reading time, **Read** and **Put on my shelf**.
- On a phone the find bar sits at the bottom, in reach of the thumb.

## Prototype controls

The dashed strip at the top is not part of the design. It switches the wall between three candidates (spines, covers, a printed index) and switches between a returning reader and a new reader with an empty shelf.

## Data

Titles, authors, houses, shelves and blurbs come from the live catalogue as of this date. Reading time is word count at 165 words a minute. The shelf contents and reading progress are sample data. Covers are the production covers at 220px wide.
