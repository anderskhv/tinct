# Proposed taxonomy

Checked against `app/src/data/libraryTaxonomy.ts` on 15 Dec 2026 (main at 8eb258ca).

| Field | Value |
|---|---|
| id | `autobiography-of-benjamin-franklin` |
| title | The Autobiography of Benjamin Franklin |
| author | Benjamin Franklin |
| year / ySort | `1790` / `1790` (written 1771-1790; first English text printed 1818 in an altered form, Franklin's own text 1868) |
| house | `politics` (Politics & The State) |
| shelf | `founding-docs` (Founding Documents), as Anders decided. No new shelf. |
| form | `memoir`. **Existing key**: used by `frederick-douglass` in `LIBRARY_BOOK_META`. Note for integration: `memoir` is not listed in `LIBRARY_FORMS`, so it has no filter chip. Adding one (or mapping it) is an integration decision, not content. |
| era | `early-modern` (1500-1800). My proposal said `modern`; that was wrong, since `modern` is "19th Century" here. |
| hue | placeholder `30`; set at integration with the cover |
| themes | self-improvement, public service, colonial America |
| blurb | A printer's account of how he made himself useful, and what it cost him in honesty about himself. |
| langs | EN, DA |
| canon / reading lists | none; no list claim is verified |
| cover | painted at integration (BOOK-TASK-WORKFLOW) |

**Suggestion for Anders (not done):** a shelf "Lives and memoirs" would hold this book, Douglass and later memoirs better than `founding-docs`. Creating it is a taxonomy change, so it is left for you.
