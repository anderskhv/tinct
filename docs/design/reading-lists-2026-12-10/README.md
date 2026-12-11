# Reading lists in the library (mock-up, 10 December 2026)

A first look at reading lists as "playlists" of books, placed into the **real production library** (tinct.app/library). Nothing is built. The mock-up script loads the live page, copies its drawn covers, and adds the new parts using the library's own components: shelf row, card metadata, hero buttons and pills.

| Image | What it shows |
|---|---|
| `1-library-row-desktop.png` | A "Reading lists" row right after Featured. Each list is a stack of three covers (an early, a middle and a late book) with its source and length. A list you follow comes first, marked "Following", with a progress line and your current book in front. |
| `2-list-page-desktop.png` | A list's page: title, source and description; pills for books, hours and how many are in Tinct; "Continue · {current book}" and "✓ Following"; then the numbered list with each book's state: read, reading with %, next, or "not in Tinct yet" (greyed, kept in place). |
| `3-phone.png` | The same row and list page on a phone. |

## What is real and what is made up

- **Real:** the lists, their order and their notes. They are the six canon lists already in `app/src/data/libraryTaxonomy.ts` (`LIBRARY_READING_LISTS`, copied to `lists.json`). The book data, covers and times come from the live library. "In Tinct" counts the books live in the library on 10 December 2026.
- **Made up:** the follower's progress (Yale Directed Studies: 2 read, The Histories at 34%) and the "Following" state.
- Readings that are parts of books (for example the first books of the *Republic*) are not in the data yet. The data's own "selections" notes show where the list page would show the part.

## Adler's ten-year reading plan

The plan the original request asked for: Mortimer Adler's ten-year reading plan from *Great Books of the Western World* (first edition 1952; this mock-up uses the second edition, 1990).

| Image | What it shows |
|---|---|
| `4-plan-library-desktop.png` | The plan, followed, leads the "Reading lists" row, followed by the six canon lists. Its card names the current reading and its part: "Year 1 · now: The Republic, Books I–II". |
| `5-plan-page-desktop.png` | The plan's page. Year 1 is open: 21 numbered readings, each with the part to read (Books I–II, Book I, Matthew and Acts…), a time estimate and a state. Years 2–10 are folded rows, each showing its span ("Homer to Whitehead"), a strip of covers and how many readings are in Tinct. |
| `6-plan-phone.png` | The same on a phone: library row, plan header, Year 1 rows, folded years. |

**What the data shows.** 69 of the plan's 217 readings are in Tinct today (checked against the registry on `main`); 12 of the missing ones are still in copyright. Years 1 and 2 are well covered (15 and 13 of 21). From year 3 on it is mostly gaps: 2 to 7 readings a year. Following the plan only works if content fills those gaps or the plan shows them honestly, as the mock-up does: missing and copyright readings keep their place, greyed out, so the order stays Adler's. **`MISSING.md` lists every missing work by author and period**, with the readings each one unlocks.

**Design points.**
- A reading is usually a part of a book, so each row carries a `part` (Books I–II, ch. 15–16, Federalist nos. 1–10…). Some readings join two works (*Apology* and *Crito*).
- The plan is paced by year, not by book: the progress line reads "year 1 · 1 of 21 read · about one reading every two and a half weeks".
- Credited to Adler and the *Great Books* set, not presented as a Britannica product.

**Real and made up.**
- **Real:** the readings, their order and their parts. Source: the LibriVox wiki pages "Great Books of the Western World Year One" to "Year Ten", which list the second-edition plan. `make-plan.py` turns them into `plan.json` and maps each reading to a Tinct book by hand.
- **Estimated:** times. They come from the live library's hours, scaled by the share of the book in the part.
- **Made up:** the follower's progress (Apology and Crito read, The Republic at 60%).

## Rebuilding the mock-up

`node lists-mock.cjs <outdir>` writes the canon-list screenshots; `node plan-mock.cjs <outdir>` writes the plan screenshots. Both need network access to tinct.app. `python3 make-plan.py <dir of year pages> <titles.json>` rebuilds `plan.json` from the LibriVox year pages (raw wiki text saved as yOne.txt … yTen.txt) and the live library titles.
