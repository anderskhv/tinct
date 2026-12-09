# Discourse on Inequality: public-domain replacement (Dodsley 1761)

**Status: original-en ready for review; modern-en not yet made, so the book cannot return yet. Not integrated, not published.** Book id `discourse-on-inequality`. The book is off the library (`removedBooks`, PR `content/remove-rousseau-books`) until it "actually works" (Anders, 9 Dec 2026). Integration is a separate assigned step.

Sources, witnesses, rights evidence and method: [SOURCE.md](SOURCE.md).

## What is in the package

| File | Contents |
| --- | --- |
| `editions/discourse-on-inequality-original-en.json` | The anonymous 1761 London translation (R. and J. Dodsley). 4 chapters, 160 paragraphs, 33,027 words. |
| `structure-map.json` | Old-to-new paragraph map per chapter (170 old paragraphs to 160 new), for saved places. |
| `extracts/front-matter-proofread.json` | The proofread dedication, preface, epigraph and advertisement as transcribed from the 1761 scans (input to the edition). |
| `extracts/notes-1761-ocr-draft.json` | Rousseau's notes (pp. 185-260), machine-normalised OCR, **not proofread** (17 entries, about 14,800 words; numbering partly garbled). Not used in the edition. |

## original-en

| Chapter | Contents | Paragraphs | Words |
| --- | --- | --- | --- |
| 1 Dedication | To the Republic of Geneva, with signature block | 26 | 4,340 |
| 2 Preface | Preface (12), the Persius epigraph, Advertisement concerning the notes, the Question, the Discourse's title and exordium (7) | 23 | 3,639 |
| 3 Part 1 | First part | 51 | 12,376 |
| 4 Part 2 | Second part | 60 | 12,672 |

- Chapter numbers and titles keep their identity with the live edition (Dedication, Preface, Part 1, Part 2), so the exordium stays where the live edition has it, at the end of chapter 2.
- Completeness: every part of the 1761 book is present except Rousseau's notes and the title-page epigraph. The live Cole edition has no notes either and omits the same epigraph, so this is parity, not a loss. Per-chapter word ratio against the live edition: 1.03 to 1.10.
- Paragraphing follows the 1761 printing (160). The live file has 170 because Cole breaks some long paragraphs.
- Spelling: as witness C (Harvard Classics) gives it, long s resolved, capitals modernised, period spellings kept ("chuse", "shew", "'tis"). The front matter follows the same convention.

## modern-en: plan (not yet produced)

Production must be done in conversation (no API spend, never `generate-editions.cjs`), from this original-en only:

1. One modern paragraph per 1761 paragraph (160), plain present-day English, every argument, example and name kept. The 1761 English is archaic ("chuse", inversions, long periods), so the gap to modern English is larger than for Tozer: expect real restructuring of sentences, not light edits.
2. Work in three batches (Dedication + Preface; Part 1; Part 2), each about 4,000 to 12,700 words. After each batch run `books/classify-modern-en.py <prefix> --gate --chapters N-M`.
3. Independence check against the protected Cole texts (live `discourse-on-inequality-original-en.json` and `-modern-en.json`) with `overlap-check.py` from `origin/content/replace-gilgamesh-sonnet`, using the new original-en as `--allow`. Targets, as for The Social Contract: 0 paragraphs at n = 10, under 1% at n = 8. Expect to need a revision pass: two plain renderings of the same French converge (The Social Contract started at 262 of 441 paragraphs at n = 10 before revision).
4. Notes (optional for parity, recommended): proofread `extracts/notes-1761-ocr-draft.json` against the page images (witnesses A and B, pp. 185-260), cut it into Rousseau's numbered notes, anchor each to its mark in original-en (the 1761 pages carry the note marks, witness C drops them, so anchor positions must be read from the scans; a first OCR pass located 14 of them), then render them in modern-en. Sidecars as in The Social Contract (`labFootnotes.ts` format).

The live `modern-en` is a rendering of Cole and must not be used as a base.

## Saved places and highlights (migration plan)

Same as The Social Contract and Gilgamesh: in-place replacement under the same id and chapter numbers.

- `structure-map.json`: per chapter, each old paragraph to a new one, monotone, in range, by relative word position. Checked against the live original-en (170 to 160, 4 chapters, no problems). The live modern-en has the same 170-paragraph structure, so the same map serves it.
- At integration: save the live files as `.before.json`, copy the new editions in, run `python3 app/scripts/build-replacement-migration.py discourse-on-inequality books/wip/discourse-on-inequality-pd-replacement/structure-map.json <dir> text-<date>.discourse-on-inequality.1`, and add a `CONTENT_RELEASES` entry in `app/src/data/editionContentRevisions.ts` with `releasedAt` after the deploy. Live `before` hashes: original-en `d3e7e7975ac634b98f685abcd7f6aae64b3621a74db31e1d229f2b6cfc4ba3bd`, modern-en `78356e4ffdf62ec28c056fe871521967da428d31fafe694cad8b064f7019c62f`. Highlights stay recoverable (`contentRecovery`), as for Gilgamesh.

## Integration steps (once modern-en passes its gates)

1. Copy both new editions over `app/public/data/editions/`; migration maps and `CONTENT_RELEASES` as above; regenerate shards and chapter packs.
2. Registry (`bookRegistry.ts`, `discourse-on-inequality`): original-en `label: 'Dodsley (1761)'`, no `translator` (anonymous; the registry's translator field stays empty), `year: 1761`; `wordCount` about 33,000.
3. **original-fr** (1755, public domain) is paragraphed to Cole's 170 and was already drifting from it. Either hold it, or re-paragraph it to the 1761 structure (160; the 1761 translation follows Rousseau's paragraphs closely) as a separate content task before `aligned: true` is advertised.
4. **modern-da** was made from the Cole-based modern-en (and its Part 2 was flagged as English offered as Danish). Keep it held or drop it; a new Danish is optional.
5. Audio: `hasAudio` on modern-en and modern-da refers to the old text. Retire any recordings or narration cache of it.
6. Lift the removal: take the book out of `removedBooks` and `wholeBooks` in `editionAvailability.json`, and reverse the removal PR's effects for it (sitemap, `/story`, SEO chapter pages).
7. Check or rebuild derived data that quotes the old text (characters, onboarding, primers, prefaces, introductions, recaps); update `books/raw/` source notes; log in `DECISIONS.md`.
8. QA page by page on phone and desktop, edition switch keeps the place, old saved places land in the same chapter, `npm test` in `app/`, release-bucket flow.

## Open questions

- Whether to ship the notes at return (parity says no; completeness says yes). Recommendation: ship without, add them in a follow-up.
- Whether the 1761 spelling ("chuse", "shew") stays in the original-en reading edition as is. Recommendation: keep it; Modern English is the default reading edition.
