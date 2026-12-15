# Adventures of Huckleberry Finn (Twain) — review record

Reviewers were in-session helper agents (no external API, no paid service); a native Danish reader has **not** read the Danish edition.

## modern-en

- Rendered paragraph for paragraph from `original-en` in bundles of about 2,800 words by separate helper agents under written instructions, each bundle checked mechanically (paragraph count, `\n` counts, quote marks, markers, length, similarity to the source).
- Independent review in packets of about 5,200 words by fresh helper agents who judged every paragraph against its original for faithfulness (no omission, invention, reversal, softening) and for natural modern English. **137 of 2179 paragraphs failed review** and were replaced with the reviewer’s minimal corrections.
- Gate `python3 books/classify-modern-en.py "$PWD/books/wip/adventures-of-huckleberry-finn/editions/adventures-of-huckleberry-finn" --gate`: **GATE PASS** (weighted similarity 0.686, 0/45 LIGHT/MECHANICAL chapters, 7/1371 identical long paragraphs, 0 wrapped scaffolding, 0 truncated quotations), run on the staged files on 2026-10-21.

## modern-da

- Translated from the accepted `modern-en` (not from the English original) in bundles of about 2,800 words, one helper agent per bundle, under a written translation guide (natural everyday Danish, fixed terms, same verse line counts, »…« marks). Each bundle passed a mechanical check.
- Independent review of every paragraph: **2179 paragraphs reviewed, 323 failed** (about 14 %) and were replaced with the reviewer’s corrected paragraph; ids are in `review/danish-fixed-paragraphs.json`. Typical defects: word order after *så*, gender/agreement, anglicisms and calques, non-words, unmarked English miles, and a few omissions or added details. The replacements were re-read independently on 15 Dec 2026 (see below).
- Mechanical checks on the final file: same chapters and paragraphs as `modern-en`; `\n` counts equal paragraph by paragraph; no English quote marks, straight double quotes or `--`; dashes spaced.
- Name/term consistency applied by regex after review (see `DANISH-NOTES.md`).

## Open issues (not blockers for handoff, not fixed)

See `DANISH-NOTES.md`. Danish verse is meaning-first and often unrhymed; address forms *du / De / I* vary between passages; some coinages are the helpers’ own.

## 15 Dec 2026 — checker and independent re-read of the replaced paragraphs

Run for Anders's issue #1083 (a separate run from the translator and the first reviewer). Process: `books/DANISH.md`.

- **Checker** `python3 -I books/tools/check-modern-da.py … modern-en.json modern-da.json`: 44 of 45 chapters `ok`. One flag, ch 31 ¶78 (edition ch 31 = Twain XXIX), length 0.66 of modern-en. Read against the English: nothing is dropped; the Danish is shorter because it is compact (*skubben og puffen*, *tog … ud*). Explained, not changed. Last line of the run: `ch 45: ok`.
- **Re-read.** All 323 paragraphs listed in `danish-fixed-paragraphs.json` were read against modern-en, one by one, with the glossary. **54 of 323 (17 %) needed a change.** By kind (a paragraph is counted once, under its first kind): non-words, wrong verb forms, spelling, gender or grammar 19 (for example *brækker* for "breaks against", *fanner*, *jugge*, *trykte*, *foret*, *slagraab*, *fo'r*, *kahytslys*, *hyttevinduet*); English-word-order calques and unclear wording 15; harmonising to one form (wigwam, Bilgevand, Sis, Mars, heksetærte, skinne) 8; measures 6; du/De/I slips 4; **meaning reversed 1** (ch 30 ¶7: "jeg sgu ikke synes, at sandheden ser bedre ud" said the opposite of "I'm blessed if the truth doesn't look better"); doubled opening mark 1 (ch 25 ¶39). The count by kind is approximate; the log is the record. The reading was by hand and the log was written by hand; a short throwaway script (not committed) only applied the exact replacement strings I had written, so each change can be audited in the log.
- **Consistency sweep.** Three greps across the whole edition (vigvam/vigwam/wigwamen, Bilgewater, rough yards) changed **20 more paragraphs outside the replaced set** (13 yard counts, 7 spellings of wigwam/Bilgevand) (same log, listed with "outside the replaced set" or the rough-number note). A native read is the real test of the other 1,856 paragraphs, which this run did not re-read.
- **Review log:** `danish-rereview-2026-12-15.json`, 74 entries `{ chapter, i, before, after, why }`. `chapter` is the edition chapter number (file position + 1, so the Notice is 1 and Twain's Chapter I is 3); `i` counts paragraphs from 1.
- **Address.** Checked the whole book: Huck↔Mary Jane De both ways, Huck→Duke/King De, Jim→Tom/Huck du, narrator→reader du. Four slips fixed; policy in `GLOSSARY.md`.
- **Not done / open for a native Danish reader:** `ik'` against `ikk'`; "ti cent" against "dime"; the phrase "Jeg ska' være snydt, om …"; "Præst eller ej!" (30:15); the dialect as a whole; the 1,856 paragraphs outside the replaced set. A reviewer's own pass is not a human read, and no native read has happened.
