# Handoff: The Autobiography of Benjamin Franklin (content stage)

Issue #1082. Branch `claude/issue-1082-20261215-1256`. Package: `books/wip/franklin-autobiography/`.

## Status

| Piece | State |
|---|---|
| original-en | complete: 37 chapters, 426 paragraphs, Gutenberg #148 |
| modern-en | complete: 37 chapters, 426 paragraphs, hand-rendered, whole-book gate PASS |
| modern-da | **not started** (see "Where I stopped") |
| onboarding / intro / primer, EN | drafted in `extras/` |
| onboarding / intro / primer, DA | not started (follows modern-da glossary) |

## Hashes (sha256)

- original-en: `d739f64f5aa05ef1be212aaee32b8cf7973fbedd5cecfda03e5e7eeade1f85af`
- modern-en: `355c4f4f8fcaaa84f4bfbbdf9c576b6c44f9de84b94702ee785216d3fa7b090c`
- raw source: `32b5b6ba76ad51ec1f5630836a5da2f733e893d885772f846bd62f2111ec6eae`

## Similarity gate (modern-en)

`books/classify-modern-en.py` reads live paths, so I ran a copy pointed at a temporary directory holding these two files. Please re-run the real gate at integration:
`python3 books/classify-modern-en.py autobiography-of-benjamin-franklin --gate`

Result on the finished edition, 37/37 chapters: weighted similarity 0.706 (limit 0.75); LIGHT/MECHANICAL 0/37; identical long paragraphs 2/388 (0.5%; Latin lines and prayers); wrapped scaffolding 0; truncated quotations 0. Per-batch passes were recorded in the commits.

## Integration requirements and notes

- Id `autobiography-of-benjamin-franklin`; house `politics`; shelf `founding-docs`; form `memoir`; era `early-modern`; see `taxonomy.md`.
- `memoir` exists (used by `frederick-douglass`) but has no chip in `LIBRARY_FORMS`. Integration decision.
- Suggestion, not done: a shelf "Lives and memoirs".
- Cover is painted at integration. Hue `30` is a placeholder.
- Sections: four parts (ch 1–15, 16–19, 20–36, 37). Part 2 opens with the James and Vaughan letters, as agreed.
- Deviation from the proposal: 37 chapters rather than about 24, because Franklin's own paragraphs break into more natural reading units. Explained in `STRUCTURE.md`.
- Standard Ebooks was not comparable: the URL returned an HTML page, not an epub. Gutenberg #148 stays (`SOURCE.md`).
- Every cut is listed verbatim in `CUTS.md`. Tables (provisions list, daily schedule, virtues) are rebuilt as lines; the dot-chart is dropped.
- Left unsoftened in modern-en, on purpose: the enslavement references, Native American passages (ch 26), "blacks" and "negrofied" (ch 29). The intro draft carries a short note on them.
- Franklin's own slips ("Shermy", "Folgier", "Messrs. du Port Royal") are kept, not corrected.
- Acclaim: none included; no quote was verified in a primary source.
- No `app/**`, registry, live data, script or test files are touched.
