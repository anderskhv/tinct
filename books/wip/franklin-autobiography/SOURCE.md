# Source provenance: The Autobiography of Benjamin Franklin

- **Text used:** Project Gutenberg eBook #148, *The Autobiography of Benjamin Franklin*, Harvard Classics edition, ed. Charles W. Eliot (P. F. Collier & Son, New York, 1909). Text of the Bigelow edition (1868) of Franklin's own manuscript.
- **URL:** https://www.gutenberg.org/cache/epub/148/pg148.txt (also https://www.gutenberg.org/ebooks/148)
- **Retrieved:** 15 Dec 2026
- **Saved as:** `source/raw-gutenberg-148.txt` (6,595 lines), sha256 `32b5b6ba76ad51ec1f5630836a5da2f733e893d885772f846bd62f2111ec6eae`
- **Header check:** `Title: The Autobiography of Benjamin Franklin`, `Author: Benjamin Franklin`, `Language: English`. Matches the intended work.
- **Rights:** Franklin died in 1790; the 1909 edition is a US pre-1929 publication. Public domain in the United States. The Gutenberg licence boilerplate is not part of the reading text.
- **Why this text:** it keeps Franklin's own spelling (`receiv'd`, `'tis`) and the full 1771, 1784, 1788 and 1789-90 writings in one file, in four parts. The editions based on William Temple Franklin's 1818 text rewrote the prose and are not used.
- **Standard Ebooks:** checked on 15 Dec 2026. The download link for the epub (`standardebooks.org/ebooks/benjamin-franklin/the-autobiography-of-benjamin-franklin/downloads/...epub`) returned an HTML page of about 10 KB, not an epub, from this environment, so no side-by-side comparison of chapters could be made. Per the assignment (Gutenberg unless Standard Ebooks is clearly cleaner), Gutenberg #148 is used. If Anders wants the Standard Ebooks text compared, that is a separate check.
- **Edition notes from the transcriber:** punctuation and spelling retained from the book, three corrections listed in the Gutenberg transcriber's notes. "This book contained no chapters and no table of contents"; the four parts are the breaks Eliot added.

## Candidate files (this folder)

| File | Role | Status |
|---|---|---|
| `autobiography-of-benjamin-franklin-original-en.json` | original-en | complete; sha256 recorded in HANDOFF.md |
| `autobiography-of-benjamin-franklin-modern-en.json` | modern-en | see HANDOFF.md |
| `autobiography-of-benjamin-franklin-modern-da.json` | modern-da | see HANDOFF.md |

## How the original was produced

The reading text runs from the heading "Twyford, at the Bishop of St. Asaph's, 1771." to the last sentence ("... [Unfinished].") and is split into 428 source paragraphs, reduced to 426 after the cuts listed in `CUTS.md`. The split used a throwaway parser kept outside the repository (paragraph = blank-line block, footnote blocks removed, verse and list blocks kept with their line breaks). No wording was changed.
