# The House of the Seven Gables (Hawthorne): content handoff

- Request: issue #1079. Branch `claude/issue-1079-20261216-0840` (content-only; no merge, no deploy).
- Package: `books/wip/house-of-the-seven-gables/`. Raw source copy: `raw.txt` here (`books/raw/` is gitignored).
- Content status: **READY FOR INTEGRATION REVIEW, not accepted by a human editor.** English editions passed the similarity gate; Danish passed the checker and a full independent helper review, but not a native read.
- Published: **NO**. No app, registry, live data, audio, tool, test or config edits.

## Contents

| File | Chapters | Paragraphs | Words | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `editions/house-of-the-seven-gables-original-en.json` | 22 | 937 | 103,015 | `45cdcf7254abe5f5e38e8832944716a00c0040f3ad5324bcea4587e169b5a5f2` |
| `editions/house-of-the-seven-gables-modern-en.json` | 22 | 937 | 99,660 | `92a17d0c22677e148c6fb3e8faa478d727e66dd99fd5b0dc1f31a19ba5036953` |
| `editions/house-of-the-seven-gables-modern-da.json` | 22 | 937 | 97,552 | `995bcbae7066f42706e50a0cdaf4760a261b7a683b75788a2409858bcb586268` |

Units: Preface is unit 1; Hawthorne's chapters I–XXI are units 2–22, with his numerals kept in the titles. No sections. Paragraph counts are equal in every unit across all three editions.

Also: `SOURCE.md`, `GLOSSARY.md`, `NOTES-da.md`, `STATUS.md`, `taxonomy.md`, `review/` (REVIEW.md, A–E.json), `parts/` (hand-written chapter parts, the source of the merged editions).

Draft extras (not placed): `onboarding/house-of-the-seven-gables.json` and `.da.json`, `primer/house-of-the-seven-gables.en.json` and `.da.json` (4 notice passages with quotes verified in `original-en` / `modern-da`), `intro-data/house-of-the-seven-gables.json`, `book-copy.json` (reviewed copy, hook, author block, opening) and `book-copy.da.json` (Danish versions).

## Gates run

- `classify-modern-en.py --gate` over the whole book: **PASS**, weighted similarity 0.652 (limit 0.75), 0 of 22 light or mechanical chapters, 1 of 854 long paragraphs identical. Run by chapter batches during writing and once on the whole book (the helper was a scratch script, not committed). `modern-en` was not changed after that.
- `check-modern-da.py` on the merged `modern-da`, after the review: `ch 1` to `ch 22` all `ok`.
- `python3 -m json.tool` on every JSON file here.

## Decisions for Anders

- **Racial wording in modern-da.** The English editions keep Hawthorne's period wording (Scipio's dialect, "darky", "the negro dancer", "Jim Crow" gingerbread). The Danish keeps it in kind ("neger" and similar), as the translator and reviewers read the glossary. Your 22 Oct 2026 decision for Huckleberry Finn was to render the slur as "de sorte" in Danish so readers understand. Say whether this book should follow that; it touches roughly chapters III, V, XII, XIII and XVI. Until you decide, hold modern-da.
- Content note: the draft onboarding carries a short note (period attitudes, Scipio's dialect, witch-trial execution, wrongful imprisonment, a death). Confirm before publication.
- Second shelf `american-novels`: confirm the registry supports two shelves.
- Author portrait: none selected. A public-domain Hawthorne portrait needs source, licence and sha256 before the flap can ship.
- Danish hook, intro text, author block and opening: `books/DANISH.md` keeps these English. They are supplied in Danish at your request on #1079 only; the Danish primer and onboarding are the ones DANISH.md places.
- `acclaim` and `cast` are empty: no quote was verified in a primary source.

## Remaining issues

- No native Danish read. Review changed 333 of 937 paragraphs (36%); open questions are in `review/REVIEW.md`.
- No full end-to-end read of `modern-en` for voice across the 22 units.
- No threads, characters or audio.
- Branch history: earlier runs pushed the same folder to many `claude/issue-1079-*` branches (a session push limit); this branch holds everything and the older ones can be deleted.
