# r6 review: Dead Souls ch 11 (Part One, Chapter 11), worker w6

This is a model review, not a human one. A native Danish read is still pending.

- Scope: all 46 paragraphs. modern-en read against w6's proofread Garnett, modern-da read against modern-en. GLOSSARY.md and w6 NOTES.md used. Paragraph counts are unchanged (46/46/46).
- modern-en: 5 edits in 4 paragraphs (¶25, ¶27, ¶32, ¶45), all for reader stumbles: an ungrammatical relative clause, a tense slip, an ambiguous purpose clause, an awkward rhyme and a doubled “behind”. None for meaning, names or typography.
- Gate (classify-modern-en.py, unedited, ch 1–10 padded from the candidate, `--chapters 11`): sim 0.633, REAL, **GATE PASS**.
- modern-da: 36 edits in 20 paragraphs. By kind: meaning 5 (¶14 sabel→kårde, ¶23 “before anyone else” restored, ¶27 “honest” restored, ¶29 stivstikker→slapsvans, ¶36 «ingen ligner hinanden»). Danish an editor would not pass 16 (calques, participle constructions, wrong words). Grammar and commas 15 (gender, subordinate word order, prepositions). Names/terms, du/De and marks: 0.
- Checker last line: `ch 11: ok`.
- Glossary conflicts with other workers: yards are «alen» in w6 (11:19, 11:31) and w4, but «meter» in w8 (rough yards); the dappled grey is «den spættede» in w6 but «den æblegrå» in w3. «engelske mil» for exact miles agrees with w1, w3 and w8. Statsråd for civil councillor agrees with w1, w4 and w7. Put these in HARMONISE.md.
- Open questions: 11:17 «postmestre ved poststationerne» for station superintendents could be confused with the town postmaster (postmester); «stationsforstandere» is safer, but I left it for harmonising. 11:31, the original's “lost. other amateurs” (a printer's point?), stays as w6 left it.
- Redo needed? No. The Danish edits touch 20 of 46 paragraphs, more than the usual one in ten to twenty, but each is a local fix of a word or phrase; the voice, structure and meaning are sound. modern-en needed only light fixes.
- Logs: en.json and da.json (`chapter, i, before, after, why`). All changes were made by hand; no AI API was called.
