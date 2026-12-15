# Handoff: The Last of the Mohicans (issue #1077)

## Status
- original-en: complete (34 units; unit 1 Introduction, units 2-34 Chapters I-XXXIII).
- modern-en: units 1-17 done (Introduction, Chapters I-XVI). Next: unit 18 (Chapter XVII).
- modern-da, onboarding, taxonomy.md, INTEGRATION.md: not started.
- Latest gate (units 1-17): PASS, weighted 0.668, 0 light/mechanical, 18/880 identical long paragraphs (2.0%). See review/gate-units-1-17.txt.
- Parts: parts/modern-en.NN.json, NN = unit number. Paragraph counts match the source exactly.

## Needs a human pass
None so far. (No passage has been halted since the first stop at Chapter IV; Chapter IV was written in small pieces and is done.)

## Notes
- Source Chapter VI has a duplicated paragraph ("What is it?" murmured Alice, paragraphs 38 and 39). Kept in both editions to preserve paragraph counts; decide at integration whether to drop it from all editions.
- Period terms (savage, Mingo, "red devil") stay in narration and speech as in Cooper; modern-en updates phrasing, not the characters' views.
- Gate harness: assemble parts into a temp edition file with the original truncated to the same units, then run books/classify-modern-en.py with EDITIONS_DIR pointed at it (not committed; no repo script changes).
- Source Chapter XI has a duplicated, truncated paragraph (paragraphs 76 and 77, "Then die!" shouted Magua). Kept in both editions to preserve paragraph counts; decide at integration whether to drop 76 everywhere.
- Chapter XIV paragraph 2 in the source is a stray caption line ("The scout resumed his post in the advance"), kept as its own paragraph to preserve counts; decide at integration whether to drop it everywhere.
- Chapter XVI (Munro's family history, Montcalm's interview) keeps Munro's remark on Cora's descent and Heyward's prejudice as Cooper wrote them, with phrasing modernised only. Montcalm's French lines kept in French; stray hyphen in "retirez-vous" line fixed.
