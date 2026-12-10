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

## Rebuilding the mock-up

`node lists-mock.cjs <outdir>` writes the screenshots. It needs network access to tinct.app.
