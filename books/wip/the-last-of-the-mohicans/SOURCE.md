# Source: The Last of the Mohicans

- Book id: `the-last-of-the-mohicans`. Cooper, 1826 (set in 1757).
- Raw source and provenance: `books/raw/the-last-of-the-mohicans/raw.txt` (git-ignored, re-downloadable from the URL; hash pinned in `RAW-SOURCE.md`). Gutenberg #940; header Title/Author validated; SHA-256 `0edf30eb…1d70d1714`.
- Standard Ebooks was not checked; Anders approved Gutenberg #940 on 2026-12-15.

## Extraction (original-en)

- Parsed with a one-off script kept outside the repo (no repo tooling changed). Output: `editions/the-last-of-the-mohicans-original-en.json`, SHA-256 `af8bf474d61538bdf1edba681d1c267258050817e5f3b9632eca12538b6cdda2`.
- **34 units, 2,137 paragraphs, 146,657 words**, `sections: []`. Unit 1 is Cooper's **Introduction** (11 paragraphs; it is Cooper's own, added in 1831 and signed off "this preface"). Units 2–34 are Chapters I–XXXIII, titled `Chapter I` … `Chapter XXXIII`.
- Numbering follows the library's precedent for an author's preface (Werther, Beyond Good and Evil, Genealogy of Morals, Robin Hood: the preface is unit 1, titled as such, and the chapters follow in sequence). **Chapter N in the book is unit N+1.**
- Paragraphs follow the source's blank-line blocks; hard-wrapped lines become spaces. Chapter epigraphs stay as the first paragraph of their chapter (they are Cooper's chapter mottoes).
- Removed: the Gutenberg licence and header/footer, the contents list, title page, and 22 `[Illustration]` markers (they are placeholders, with no text).
- Cooper's **26 footnotes** are taken out of the reading text (the inline `[n]` markers and the note blocks) and saved in `editions/the-last-of-the-mohicans-original-en.footnotes.json` in the shape of `app/public/data/footnotes/*.json` (chapter, paragraph 1-based, character offset, `after` anchor, text). The integration step decides how they are shown. Short dialogue paragraphs such as "Name them." are real source paragraphs, not stubs.
- Source spelling and punctuation, underscore emphasis and French and Huron phrases are kept verbatim; the source's own misprints are kept too (e.g. "Narrangansett" in chapter III).
