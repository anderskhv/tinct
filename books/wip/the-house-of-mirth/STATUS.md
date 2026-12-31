# The House of Mirth: content-package status

Updated 2026-12-16. Branch `claude/issue-1080-20261215-1255`. Content stage only; no code, registry or app files touched.

| Piece | State |
|---|---|
| Source (Standard Ebooks, cross-checked with Gutenberg #284) | Done: `SOURCE.md` |
| `original-en` | Done: `editions/the-house-of-mirth-original-en.json` (29 chapters, 1,891 paragraphs; sha256 `05bfc8d6...`) |
| `modern-en` | Done: `editions/the-house-of-mirth-modern-en.json` (29 chapters, 1,891 paragraphs, sha256 `220c141c71563898395f60cb7a61aa0c1d045fb3ef6d932ed9f3ad95f7a8e45a`). Whole-book similarity gate PASS (weighted 0.726, limit 0.75; 0/29 LIGHT or MECHANICAL; 0.5% identical long paragraphs); truncation audit 0 findings. On 15 Dec 2026, while translating to Danish, three misaligned paragraphs were found and repaired (ch14 ¶14, ch21 ¶22 and ¶28); a token-overlap alignment check over all chapters now shows no other misalignment. Evidence in `qa/`. Per-chapter sources kept in `modern-en-chapters/`. |
| `modern-da` | Translated by hand, all 29 chapters / 1,891 paragraphs, assembled to `editions/the-house-of-mirth-modern-da.json` (sha256 `270cdb31...` after review); `check-modern-da.py` prints ok for all 29. Independent review (one reviewer, by hand) DONE: chapters 1-29 done (`review/batch01-29.json`, `review/REVIEW.md`); the review also restores modern-en em dashes (and "…") that the translation had turned into commas or "..." (129 of 131 dashes lost book-wide). Review pass complete; open points are listed at the end of `review/REVIEW.md`. No native-speaker review. |
| Onboarding, primer, author block, hook, opening line (EN, DA) | Drafted in `extras/` (`intro`, `onboarding`, `primer`, each `.en` and `.da`). Danish extras reviewed by hand once on 16 Dec 2026 (`extras/REVIEW-EXTRAS.md`); no native-speaker read. |
| Integration notes | Done: `INTEGRATION-NOTES.md` |

## How modern-en is being rendered (for anyone continuing)

- By hand, chapter by chapter, from the original-en paragraphs. Paragraph count per chapter equals original-en exactly; the 23 `* * *` scene breaks are carried over unchanged.
- **American spelling** (color, favor, gray): Wharton was American, and Tinct's modern-en files already mix both. Straight apostrophes in the chapter files become typographic ’ at assembly (the assembly script is a throwaway kept outside the repo); dialogue uses “ ” as in original-en. Italic emphasis stays `_like this_`.
- Names, places and period things are kept (Bellomont, Sherry's, Benedick, hansom cab, Americana, bezique). Period money and social vocabulary is explained only by plainer phrasing inside the sentence; nothing is added or dropped.
- Offensive period language about Jews (Rosedale and others) is kept faithfully, not softened (see content note).
- **Similarity gate** needs the whole edition file, so batch checks were run on a temporary copy where unwritten chapters were filled with the original text, using a copy of `books/classify-modern-en.py` whose `EDITIONS_DIR` pointed at a temp folder. Final whole-book run: see `qa/similarity-gate-modern-en.txt`. Several dialogue-heavy chapters (about 11-14) score 0.75-0.80 on their own and are the first to revisit if a reviewer wants more margin.
- The edition file was assembled from the 29 chapter files after the last one was written.
