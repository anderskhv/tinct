# modern-da independent review, 16 Dec 2026

Five separate reviewer runs (not the translator) read every Danish paragraph against `modern-en` with the glossary and `NOTES-da.md`, per `books/DANISH.md` section 3. All edits were hand edits in `parts/da/`; logs are `review/A.json` to `E.json`, 333 changed paragraphs in all (of 937).

| Batch | Chapters (units) | Changed | Log |
| --- | --- | ---: | --- |
| A | 1–5 | 71 of 153 | `A.json` |
| B | 6–10 | 70 of 238 | `B.json` |
| C | 11–14 | 64 of 195 | `C.json` |
| D | 15–18 | 56 of 179 | `D.json` |
| E | 19–22 | 72 of 172 | `E.json` |

The change rate (about 36%) is well above the normal one in ten to twenty. The translator's first draft contained many invented or wrong words, calques and gender slips. Most fixes are small and local, none is a retranslation of a whole chapter, but the Danish needs a native read before it is called accepted. A native read has NOT happened.

Checker after review: `ch 1` to `ch 22` all `ok`.

## Open questions from the reviewers (for a native read)

- 2:¶0, ¶33 "samlet skorsten" for "clustered chimney"; 3:¶0 "næsten dødskamp af bøn"; 5:¶19 "folkefærd".
- 8:¶2 "småtygge" for nibble; 10:¶2 gender of "kraxen".
- 14:¶47 "Min Lord Pyncheon"; Scipio's dialect and "neger" kept as in the English (see HANDOFF).
- 15:¶18 "nekromantisk mirakel"; 17:¶4 "skæbnens indgreb" (maybe "skæbnens ironi"); 18:¶10 "pastiller"; 18:¶14 "kasserer" for "purse-bearer".
- 19:¶14 and 20:¶45 the "swarthy-white" colour phrase; 19:¶20 and 22:¶4 "panderynk" gender and use.

## Danish racial wording rule, 16 Dec 2026 (Anders, per his Huckleberry Finn decision of 22 Oct 2026)

In modern-da, period words for Black people are rendered "sort / de sorte", and "slave / slaver" where the person is property or on the run. English editions unchanged. Words for other groups are not covered and are left for the native read. Edits made by hand in `parts/da/` and the merged `modern-da` edition.

| Unit (chapter) | Part file | Before | After |
| --- | --- | --- | --- |
| 4 (III), "the negro dancer" | `parts/da/04.json` line 40 | "hjulpet af den drilagtige skikkelse af negerdanseren" | "hjulpet af den drilagtige skikkelse af den sorte danser" |
| 14 (XIII), Scipio, "a poor nigga" | `parts/da/14a.json` line 4 | "en stakkels neger" | "en stakkels sort mand" |

Checked and left unchanged (already conform or not covered):
- 14 (XIII) 14a line 13 "en slaves skinnende mørke ansigt": already "slave", person is property.
- 14 (XIII) 14a line 7 "Pyt med det, sorte" (for "darky"), and "den sorte Scipio", "sorte tjener": already "sort".
- 13 (XII) line 24 "slaver" and 14c line 30 "Maules slave": figurative, not about a Black person; unchanged.
- Chapters V, XII, XVI: no period word for Black people occurs in the Danish ("sort"/"mørk" there are colours, a monkey's hand and similar). No change.
- Danish onboarding, primer, book-copy.da: no occurrence.

Open for the native read: Scipio's broken-Danish dialect itself (NOTES-da.md) and "Jim Crow" gingerbread figure, which are not covered by this rule.

Checker: `check-modern-da.py` could NOT be run in this session (the cloud run denied Python). Run `python3 -I books/tools/check-modern-da.py <modern-en> <modern-da> 4 14` before merge. Both edits are 1:1 paragraph substitutions of a few words, so length ratio and paragraph count are unaffected.
