# The House of Mirth: content-package status

Updated 2026-12-15. Branch `claude/issue-1080-20261215-1255`. Content stage only; no code, registry or app files touched.

| Piece | State |
|---|---|
| Source (Standard Ebooks, cross-checked with Gutenberg #284) | Done: `SOURCE.md` |
| `original-en` | Done: `editions/the-house-of-mirth-original-en.json` (29 chapters, 1,891 paragraphs) |
| `modern-en` | In progress: chapters 1-12 written in `modern-en-chapters/chNN.json` (one JSON array of strings per chapter, paragraph-for-paragraph with original-en). Chapters 13-modern-da, onboarding drafts and integration notes still to do. |
| `modern-da` | Not started (gated on modern-en passing the whole-book similarity gate) |
| Onboarding, primer, author block, hook, opening line (EN, DA) | Not started |
| Integration notes | Not started |

## How modern-en is being rendered (for anyone continuing)

- By hand, chapter by chapter, from the original-en paragraphs. Paragraph count per chapter equals original-en exactly; the 23 `* * *` scene breaks are carried over unchanged.
- **American spelling** (color, favor, gray): Wharton was American, and Tinct's modern-en files already mix both. Straight apostrophes in the chapter files become typographic ’ at assembly (the assembly script is a throwaway kept outside the repo); dialogue uses “ ” as in original-en. Italic emphasis stays `_like this_`.
- Names, places and period things are kept (Bellomont, Sherry's, Benedick, hansom cab, Americana, bezique). Period money and social vocabulary is explained only by plainer phrasing inside the sentence; nothing is added or dropped.
- Offensive period language about Jews (Rosedale and others) is kept faithfully, not softened (see content note).
- **Similarity gate** needs the whole edition file, so batch checks were run on a temporary copy where unwritten chapters were filled with the original text, using a copy of `books/classify-modern-en.py` whose `EDITIONS_DIR` pointed at a temp folder. Last whole-run figure for chapters 1-12: weighted similarity 0.73 (gate: 0.75 or lower), 0 LIGHT/MECHANICAL chapters, about 1% identical long paragraphs (gate: 5% or lower). Individual dialogue-heavy chapters run 0.72-0.77 on their own, so later chapters must be rewritten more freely to leave margin; the whole-book gate has to be re-run when all 29 are done, with `modern-en` assembled into `editions/`.
- The final `editions/the-house-of-mirth-modern-en.json` is assembled only when all 29 chapters exist.
