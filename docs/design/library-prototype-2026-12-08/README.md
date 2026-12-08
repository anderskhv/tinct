# Library prototype, 8 December 2026 (round 3)

A design study, not an approved design and not app code. Open `index.html` in a browser (it loads the pictures in `a/`, `b/`, `c/`, `r/` and `s/` beside it).

Published copy: https://claude.ai/artifact/FNFCJBrbv1DCJZEWKg8s21

Earlier rounds are in git history: round 1 (a dark wall of glossy spines) at `bae541a87`, round 2 (paper, ink and books lying flat) at `5b77627f7`. The owner judged both well below the quality of the production library and asked for something distinctive that is still fast. Round 3 starts from production's own painted room, painted spines, covers and reviewed book introductions.

## The idea: one scene

- **Your table.** The painted room from production. The book in hand stands cover out, with title, author portrait, dates, occupation and one line about the author, where you are in it, a recap of where you left off, and Continue. Your shelf stands beside it as painted spines: reading (with a ribbon), to read next, finished (dimmed).
- **The long shelf.** Along the front of the table the whole library stands as one row of 127 painted spines. Run the pointer along it: the spines under it widen and show their titles, and the table shows that book at once, with its author and the question the book asks. Click to keep it on the table. Nothing opens and nothing covers the page.
- **Browse by cover** below the scene: every cover with title, author, year and reading time, in the same groups, with no sideways carousels. Choosing a cover there shows a bar at the bottom with the book, its question, Read and Put on my shelf.

## Getting around

- Type anywhere, or press `/`, to find by title or author. The long shelf closes to the matches, the first match stands on the table, Enter keeps it, Esc clears.
- Arrange by House, Time, Length or Author. The labels under the long shelf jump to that group in the cover grid.
- Left and right arrow step the book on the table along the shelf.
- Phone and tablet up to 900px wide: the scene stacks (table, book, then the long shelf, in two rows on a phone). Drag a finger along the shelf to see titles, lift to choose; the bar at the bottom carries Read.

## What each book shows, and where it comes from

Title, author, author's dates and occupation, one line about the author, year, reading time, house and shelf, and the hook question. All of it is production content: `app/public/lab/library_2/intro-data/<id>.json` and `author-images.json` on main. Twelve books have no hook yet and fall back to their one-line description: The Sovereign Child, Lords of the Cosmos, Bold Conjectures 1 and 2, The Farthest Reaches, Two Gentlemen of Verona, Henry IV Part 1, Richard II, Grimms' Fairy Tales, Arabian Nights, Adventures of Sherlock Holmes, Sonnets. 63 portraits cover the authors that have one; the rest show no portrait. Picture credits are in the footer dialog.

## Prototype switches

The strip at the very top (Returning reader / New reader) is not part of the design. A new reader sees an empty shelf and a suggested first book.

## Sample data, not real

The shelf contents, the percentages and the three "where you left off" recaps are invented for the prototype. The recap needs a decision: production would have to supply it.

## Checked

Rendered in Chromium at 1440x900, 1280x720, 1366x640, 1024x1366, 820x1180 and 390x844 (touch): no console errors and no sideways scroll. Hover, click, find, arrange, cover grid, bottom bar and the new-reader state were looked at in screenshots at 1440x900; the smaller sizes were checked for layout, and the phone for tap-to-choose and the bottom bar.

## Not checked

Real phones and Safari; a screen reader; the other three times of day (only the evening room is included); a library much larger than 127 books (the long shelf goes to a second row below about 5.6px per spine); slow networks.
