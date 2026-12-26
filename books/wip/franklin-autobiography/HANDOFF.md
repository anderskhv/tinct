# Handoff: The Autobiography of Benjamin Franklin (content stage)

Issue #1082. Branch `claude/issue-1082-20261215-1256`. Package: `books/wip/franklin-autobiography/`.

## Status

| Piece | State |
|---|---|
| original-en | complete: 37 chapters, 426 paragraphs, Gutenberg #148 |
| modern-en | complete: 37 chapters, 426 paragraphs, hand-rendered, whole-book gate PASS |
| modern-da | complete: 37 chapters, 426 paragraphs, hand-translated from modern-en, one reviewer pass done (see "Danish"); native Danish read still pending |
| onboarding / intro / primer, EN | drafted in `extras/` |
| onboarding / intro / primer, DA | drafted in `extras/*.da.json` |

## Hashes (sha256)

- original-en: `d739f64f5aa05ef1be212aaee32b8cf7973fbedd5cecfda03e5e7eeade1f85af`
- modern-en: `355c4f4f8fcaaa84f4bfbbdf9c576b6c44f9de84b94702ee785216d3fa7b090c`
- modern-da (assembled, after review): `e691bb100b8dd8cd…` (first 16 hex; run `sha256sum` on the file for the full hash)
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

## Danish (modern-da)

- File: `autobiography-of-benjamin-franklin-modern-da.json`, built by `assemble.py` from `da/chNN.json` and `da/titles.json`. Sections "Del 1–4". Rules and terms: `GLOSSARY.md`.
- Written by hand from modern-en (the original was used only for meaning), so it is a translation of a modernisation. No translation script or API was used.
- `check-modern-da.py`: 37/37 chapters ok, 426 paragraphs aligned. This is a form check, not acceptance.
- Independent review by four separate runs (ch 1–9, 10–18, 19–28, 29–37), logs in `review/batch-*.json`. They changed 293 of 426 paragraphs (60, 73, 86, 74), mostly small wording, grammar and calque fixes, plus about 30 meaning fixes (for example 37:4 Mansfield was counsel, 15:8 fifty subscribers, 7:0 reversed negation). That rate is high: the first draft needed real work, so a native read matters. In the ch 19–28 log every "why" is a generic placeholder; before and after are exact.
- **This is not a human review. A native Danish read is still pending** and the book should not be called Danish-ready before it.
- Open questions for the native reader: 29:7–8 (Pope couplet kept as two paragraphs, as in English); 36:7 "Lunningerne" for studding-sails (unverified); 33:3 "partier" for matches; 2:0–2:1 "Ny England"; 4:15 colon; 6:0 "figur"; 11:2 "College"; 14:0 "kraftfulde bemærkninger"; 14:7 and 16:8 (ambiguous English); 16:2 and 16:8 closing « placement for letters; 19:6 "mand med næstekærlighed på ordene"; 23:5 and 25:5 du/De between Franklin and Whitefield (Danish uses De both ways; glossary does not settle it).
- Extras: `extras/onboarding.da.json`, `extras/intro-data.da.json`, `extras/primer.da.json`. Title "Benjamin Franklins selvbiografi" to be confirmed; no `danishTitles.ts` search-title entry added. The primer passage uses `editionKey: "modern-da"`, ch 19 paragraph 10, quote "hvad dens udseende angik"; re-check after any text edit.
- At integration: re-run the real gate for modern-en; Danish needs no similarity gate but should get the native read first.
