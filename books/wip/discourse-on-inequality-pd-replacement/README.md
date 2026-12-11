# Discourse on Inequality: public-domain replacement (Dodsley 1761)

**Status: content ready for integration review (original-en and modern-en; both gates pass, see Gates). Not integrated, not published.** Book id `discourse-on-inequality`. The book is off the library (`removedBooks`, PR `content/remove-rousseau-books`) until it "actually works" (Anders, 9 Dec 2026). Integration is a separate assigned step.

Sources, witnesses, rights evidence and method: [SOURCE.md](SOURCE.md).

## What is in the package

| File | Contents |
| --- | --- |
| `editions/discourse-on-inequality-original-en.json` | The anonymous 1761 London translation (R. and J. Dodsley). 4 chapters, 160 paragraphs, 33,027 words. |
| `editions/discourse-on-inequality-modern-en.json` | New Tinct Modern English rendering of the 1761 text, written in conversation (no API). 4 chapters, 160 paragraphs, 30,512 words, paragraph-aligned with original-en. sha256 `2c06ab8f3ec79ab81b509596155c2e0d1ba3ef15f4c58179d4bda5e5f1f7eeae`. |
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

## modern-en

- **Plan (done).** One modern paragraph per 1761 paragraph (160), plain present-day English, every argument, example and name kept; long periodic sentences broken where they defeat a modern reader; no added explanation, no omission. Made in conversation (no API spend, `generate-editions.cjs` not run), from this original-en only. The live Cole-based modern-en was not opened or used.
- **Produced** in three batches (1: Dedication + Preface; 2: Part 1; 3: Part 2), each gated before the next began, then an independence revision of each batch that rephrased, against the 1761 sentence, every run that happened to coincide with Cole's wording (the check prints only coordinates and the candidate's own words, never Cole's).
- **Conventions.** Latin quotations translated in place, unattributed where the 1761 text leaves them unattributed (Persius epigraph, Justin, Ovid, Lucan, Tacitus twice; the Latin stays in original-en). "Meum and tuum" rendered "mine" and "yours". Names in their current English spelling: Delphi, Pufendorf, Podalirius and Machaon, the Orinoco, the Caribs, Plinys, Abbé de Condillac, Thesmophoria (1761 misprints "Thesmorphoria"), "life at Persepolis" (1761 "the Persepolites"). The signature reads "Jean-Jacques Rousseau. Chambéry, 12 June 1754." (1761: "John James Rousseau"). Rousseau's period views (on women, on "savages") are rendered as he states them, not softened.
- **Fidelity checks.** Per-paragraph word ratio modern/original 0.77 (Part 2 ¶19, a list compressed without loss) to 2.15 (above 1.11 only the three short Latin lines, Preface ¶13 and Part 2 ¶30 and ¶55, rendered as English); per chapter 0.907 (Preface, Part 1) to 0.957 (Dedication), whole book 0.924. A paragraph-by-paragraph check of proper names and of question and exclamation marks against 1761: every difference is a restructured sentence or a Latin line in translation; five places where an exclamation or question had been lost were restored. Spot reads of the most-revised paragraphs fixed three grammar slips.

## Gates (run 9 Dec 2026)

| Gate | Result |
| --- | --- |
| `books/classify-modern-en.py <prefix> --gate` (whole book) | **PASS**: weighted similarity 0.416 (gate 0.75); light+mechanical 0/4; identical long paragraphs 0/155; buckets REAL-HEAVY 4; no scaffolding, no truncated quotations. Per chapter: Dedication 0.427, Preface 0.406, Part 1 0.391, Part 2 0.440. |
| Same, per batch | Batch 1 (ch. 1-2) PASS 0.418 at batch close; batch 2 (ch. 3) PASS 0.391; batch 3 (ch. 4) PASS 0.440. |
| Overlap with protected Cole text (live original-en + live modern-en), n = 10, runs shared with the 1761 text allowed | **0 / 160** paragraphs. |
| Same, n = 8 | **0 / 160** paragraphs. |
| First drafts before the independence revision | Batch 1: 19 / 49 paragraphs at n = 10, 28 / 49 at n = 8. Batch 2: 40 / 51 at n = 8 (n = 10 not counted on the draft). Batch 3: 27 / 60 at n = 10, 43 / 60 at n = 8. Every batch revised to 0 at both n. |

The gate was run with the package as the prefix, from the repo root: `python3 books/classify-modern-en.py ../../../../books/wip/discourse-on-inequality-pd-replacement/editions/discourse-on-inequality --gate` (the script resolves `<prefix>-<edition>.json` under `app/public/data/editions/`). The overlap check is `overlap-check.py` from the Gilgamesh replacement branch (`origin/content/replace-gilgamesh-sonnet`): `overlap-check.py editions/discourse-on-inequality-modern-en.json <live original-en> <live modern-en> --n 10 --allow editions/discourse-on-inequality-original-en.json`, and again with `--n 8`.

## Notes (not yet made)

Optional for parity, recommended: proofread `extracts/notes-1761-ocr-draft.json` against the page images (witnesses A and B, pp. 185-260), cut it into Rousseau's numbered notes, anchor each to its mark in original-en (the 1761 pages carry the note marks, witness C drops them, so anchor positions must be read from the scans; a first OCR pass located 14 of them), then render them in modern-en. Sidecars as in The Social Contract (`labFootnotes.ts` format).

The live `modern-en` is a rendering of Cole and must not be used as a base.

## Saved places and highlights (migration plan)

Same as The Social Contract and Gilgamesh: in-place replacement under the same id and chapter numbers.

- `structure-map.json`: per chapter, each old paragraph to a new one, monotone, in range, by relative word position. Checked against the live original-en (170 to 160, 4 chapters, no problems). The live modern-en has the same 170-paragraph structure, so the same map serves it.
- At integration: save the live files as `.before.json`, copy the new editions in, run `python3 app/scripts/build-replacement-migration.py discourse-on-inequality books/wip/discourse-on-inequality-pd-replacement/structure-map.json <dir> text-<date>.discourse-on-inequality.1`, and add a `CONTENT_RELEASES` entry in `app/src/data/editionContentRevisions.ts` with `releasedAt` after the deploy. Live `before` hashes: original-en `d3e7e7975ac634b98f685abcd7f6aae64b3621a74db31e1d229f2b6cfc4ba3bd`, modern-en `78356e4ffdf62ec28c056fe871521967da428d31fafe694cad8b064f7019c62f`. Highlights stay recoverable (`contentRecovery`), as for Gilgamesh.

## Integration steps (separate assignment; Anders's go-ahead per release)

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
