# Adventures of Huckleberry Finn (Twain) — content handoff

- Branch: `claude/inspiring-ritchie-zi00fu` (first package, on main); updated 15 Dec 2026 on `claude/issue-1083-20261215-1247` (content-only; PR for Anders; no merge, no deploy).
- Package: `books/wip/adventures-of-huckleberry-finn/`; pinned source: `books/raw/adventures-of-huckleberry-finn/`.
- Instruction revision: `books/BOOK-TASK-WORKFLOW.md` and `books/README.md` as checked out on 2026-10-21; the Danish scope for this package was requested by Anders in this session (2026-10-21) and overrides the README’s Danish note for this book only.
- Content status: **READY FOR INTEGRATION REVIEW — not accepted by a human editor.** English editions passed the gate and an independent helper review; Danish passed a full helper review and, on 15 Dec 2026, a checker run and an independent re-read of the 323 replaced paragraphs, but not a native read.
- Published: **NO**. No app, registry, live data, audio, tool, test or config edits.

## Contents

| File | Chapters | Paragraphs | Words | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `editions/adventures-of-huckleberry-finn-original-en.json` | 45 | 2179 | 109,950 | `a4119a1a0d9b04d8d64c25192ec52de15e8590a2e90b05f09f67e33487473f68` |
| `editions/adventures-of-huckleberry-finn-modern-en.json` | 45 | 2179 | 108,866 | `0bf25b67c3739aca3746533e898b81af4873924e920bde08b4ca40a9c0c5f3ad` |
| `editions/adventures-of-huckleberry-finn-modern-da.json` | 45 | 2179 | 112,640 | `7fbdab59d8709d53286b99dc71bb225a2fe1e61e1fbdd21110d6b09e7872c567` |

Also: `onboarding/adventures-of-huckleberry-finn.json` (EN: About, 3 why-it-matters, 4 angle cards, 9-card cast; `acclaim` empty) and `onboarding/adventures-of-huckleberry-finn.da.json` (same shape, Danish); `primer-data/adventures-of-huckleberry-finn.{en,da}.json`; `intro-data/adventures-of-huckleberry-finn.json` and `.da.json` (author block, hook, intro text, orientation); the opening line is the primer's `opening` and the onboarding `openingText`; `GLOSSARY.md`, `HARMONISE.md`, `SOURCE.md`, `taxonomy.md`, `INTEGRATION.md`, `review/REVIEW.md`, `review/DANISH-NOTES.md`, `review/danish-fixed-paragraphs.json`, `review/danish-rereview-2026-12-15.json`, `review/SHA256SUMS.txt`.

Verify from the repository root: `shasum -a 256 -c books/wip/adventures-of-huckleberry-finn/review/SHA256SUMS.txt`.

## Gates run

```sh
python3 books/classify-modern-en.py "$PWD/books/wip/adventures-of-huckleberry-finn/editions/adventures-of-huckleberry-finn" --gate   # GATE PASS
for f in books/wip/adventures-of-huckleberry-finn/editions/*.json books/wip/adventures-of-huckleberry-finn/onboarding/*.json; do python3 -m json.tool "$f" >/dev/null; done
```

Structure check (scratch script, not committed): all three editions have 45 chapters with `number`, `title`, `paragraphs`, `sections: []`; 2179 paragraphs each, equal per chapter; `\n` counts equal between `modern-en` and `modern-da` paragraph by paragraph.

## Decisions for Anders

- **Racial term in Huckleberry Finn (open, needs your call before publication):** kept verbatim in the English editions (including the title of chapter 33). In `modern-da` it is rendered *sort / de sorte* (and *slave / slaver* where a person is property or on the run; chapter 33 is *En slavetyv*), per your decision of 22 Oct 2026. The English and Danish onboarding `about` texts now say exactly this, with a bold content warning. **A content note is needed before the book is published** and its wording is yours.
- Acclaim is empty: no quote has been verified in a primary source.
- Danish title: the onboarding keeps *Adventures of Huckleberry Finn*. *Huckleberry Finns eventyr* is the Danish title I believe is long established, but I could not verify it from Tinct's own text, so it is **not** in a search-titles proposal: please confirm before it goes into `danishTitles.ts`.
- Shelf: existing shelf proposed (see taxonomy.md).
- Open Bible Stories (unfoldingWord) was **not** produced: its CC BY-SA 4.0 licence is share-alike and would bind the derivative editions.

## Remaining issues

- **No native Danish read.** The 15 Dec re-read covered the 323 replaced paragraphs (54 changed) and consistency greps over the whole book (20 more changed); the other 1,856 paragraphs were not re-read. See `review/REVIEW.md` for what is open.
- Checker: 44 of 45 chapters `ok`; ch 31 ¶78 flagged short (0.66), read and explained in REVIEW.md.
- No threads. Cast, primer, intro and onboarding are drafted in both languages and are not yet reviewed by Anders.
