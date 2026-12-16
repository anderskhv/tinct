# Handoff: The Last of the Mohicans (issue #1077)

## Status
- original-en: complete (34 units; unit 1 Introduction, units 2-34 Chapters I-XXXIII).
- modern-en: COMPLETE, units 1-34 (Introduction, through Chapter XXXIII). Final gate PASS.
- modern-da: IN PROGRESS, units 1-19 done (parts/modern-da.NN.json; GLOSSARY.md written). Check by assembling parts into a temp edition and running books/tools/check-modern-da.py (units 1-19 all ok). Next unit 20 (Chapter XIX). Anders confirmed De between Alice and Heyward.
- Then onboarding and introduction pieces (EN + DA), taxonomy.md, INTEGRATION.md, then the PR. None started.
- Latest gate (units 1-34): PASS, 0.685 weighted; see review/gate-units-1-34.txt.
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
- Chapter XVII (the massacre at Fort William Henry, including the killing of the infant) is kept as Cooper wrote it, with phrasing modernised only. Nothing was halted. Montcalm's French lines kept in French.
- Source Chapter XVIII paragraphs 34 and 35 are duplicates ("Well, boy," demanded the attentive scout). Kept in both editions to preserve counts; decide at integration whether to drop one everywhere. Cooper's historical note on Montcalm (paragraph 2) is kept as Cooper's claim, not verified.
- Source Chapter XIX paragraphs 59 and 60 are duplicates (60 repeats 59 and continues). Kept in both editions to preserve counts; decide at integration whether to drop 59 everywhere. Hawkeye's "red-skin" and "savage" kept in his voice.
- Chapter XX (the canoe chase on Lake George) kept as Cooper wrote it, with phrasing modernised only. "Savages" and "Mingoes" stay in Hawkeye's and narration's voice. French war-names kept in French.
- Chapter XXI (the beaver village, Gamut found) kept as Cooper wrote it, phrasing modernised only. "Savage" and "Mingo" stay in character voice.
- Chapter XXII (Gamut found, Heyward's disguise) kept as Cooper wrote it, phrasing modernised only. Hawkeye's remark on the "wicked fabrication of the whites" and the Delaware schism kept. Epigraph "Abibl" is Cooper's garbled Shakespeare, kept as in the source.
- Chapter XXIII (Uncas's run, Reed-that-bends) kept as Cooper wrote it, phrasing modernised only. Violence, 'savage' and 'squaw' stay as in the original.
- Chapter XXIV (Magua's return, the Huron council, the bear in the cave) kept as Cooper wrote it, phrasing modernised only. 'Savage', 'squaw', 'red-skin' and 'Yengee' stay in character voice; French and Delaware names kept.
- Chapter XXV (Hawkeye as the bear, Alice found, Magua bound) kept as Cooper wrote it, phrasing modernised only. 'Savage', 'red-skin', 'squaw' and 'Yengeese' stay in character voice; Hawkeye's dialect flattened only lightly.
- Chapter XXVI (Uncas freed, the swap with Gamut) kept as Cooper wrote it, phrasing modernised only. 'Savage', 'Mingo' and 'Delaware dog' stay in character voice. Hawkeye's 'non-composser' kept as his word.
- Chapter XXVIII (Magua's diplomacy with the Delawares, Tamenund's appearance) kept as Cooper wrote it, phrasing modernised only. 'Savage', 'red-skin' and 'squaw' stay in character voice; Delaware and French names kept.
- Chapter XXIX (the Delaware council, the shooting contest, Magua's and Tamenund's speeches, Cora's plea) kept as Cooper wrote it, phrasing modernised only. Magua's racial legend, Tamenund's remarks on the pale faces, 'red-skin' and 'savage' stay in character voice. Source paragraph 83 (Tamenund's reply) is run on in the original; kept as is.
- Chapter XXX (Uncas's trial and the tortoise, Tamenund's judgment, Cora given to Magua, Hawkeye's offer) kept as Cooper wrote it, phrasing modernised only. 'Red-skin', 'squaw', 'savage' and the threat of torture by fire stay as in the original; Hawkeye's dialect flattened only lightly.
- Chapter XXXI (the Delaware war dance, the boy and the rifles, the battle plan) kept as Cooper wrote it, phrasing modernised only. Scalping and 'savage' stay as in the original; Uncas's war song and Hawkeye's 'non-compossers' kept.
- Chapter XXXII (the battle, the cave, the deaths of Cora, Uncas and Magua) kept as Cooper wrote it, phrasing modernised only. Violence, 'savage' and 'squaw' stay as in the original. Nothing was halted.
- Chapter XXXIII (the funerals of Cora and Uncas, Chingachgook and Hawkeye, Tamenund's farewell) kept as Cooper wrote it, phrasing modernised only. 'Red-skin' in Hawkeye's speech and the 'last warrior of the Mohicans' line stay as in the original. modern-en is now complete: all 34 units.
- modern-da Chapter XI (unit 12): Shylock epigraph and Magua's speeches are my own Danish renderings, for the review pass. Duplicated source paragraphs 77/78 ('Then die!') kept so counts match. Heyward uses du to Magua, De to Cora.
- modern-da Chapter XII (unit 13): Twelfth Night epigraph is my own Danish rendering, for the review pass. Hawkeye to Heyward: De; Hawkeye to Gamut and the Mohicans: du; Gamut to Hawkeye: du. Hawkeye's "killdeer" rendered as "Dræberen"; "red-skin" as "rødhud"; "savage" as "vild".
- modern-da Chapter XIII (unit 14): Parnell epigraph is my own Danish rendering, for the review pass. Hawkeye to Heyward: De; to Uncas: du; Heyward to Hawkeye: De; Alice to Heyward: De/du as source address (Alice uses De to Heyward, as set). Narragansetts kept as narragansetter; whip-poor-will kept in English.
- modern-da Chapter XIV (unit 15): King Henry VI epigraph is my own Danish rendering, for the review pass. French lines kept in French as in modern-en. Heyward to Hawkeye: De; Hawkeye to Heyward: De; Duncan to Hawkeye in the fog: De. Chapter caption line (paragraph 2) kept. 'Killdeer' as 'Dræberen'; 'bloody pond' as 'den blodige dam'.
- modern-da Chapter XV (unit 16): King Henry V epigraph is my own Danish rendering, for the review pass. Montcalm's French lines kept in French, his Danish continuations use De with Heyward. Munro's Scots rendered in plain Danish, voice only lightly marked. 'Salic laws' as 'saliske love'; 'The Long Rifle' as 'Det Lange Gevær'. Heyward to Alice and Cora: De, and they to him: De, as in the glossary.
- modern-da Chapter XVI (unit 17): Lear epigraph is my own Danish rendering, for the review pass. Munro's remarks on Cora's descent and Heyward's prejudice kept as in modern-en, nothing softened. Munro to Duncan: De (as in unit 16); 'nemo me impune lacessit' kept in Latin; Montcalm's French lines kept in French.
- modern-da Chapter XVII (unit 18): the massacre, incl. the killing of the infant, kept as in modern-en, nothing softened. Gray epigraph is my own Danish rendering, for the review pass. Montcalm's French lines kept in French. Gamut to Heyward: du (archaic 'thou'); Gamut to Cora: De; Cora to Gamut: du; Magua to Cora: du; Cora to Magua: du.
- modern-da Chapter XVIII (unit 19): Othello epigraph is my own Danish rendering, for the review pass. Duplicated source paragraphs 34/35 kept so counts match. 'Red-skin' as 'rødhud', 'savage' as 'vild', 'Mingo' as 'mingo'. Danish rule from Anders (16 Dec): period words for Black people become 'sort / de sorte' ('slave / slaver' where the person is property or on the run); this chapter has none. Chapter XVII (unit 18) para 28 already says 'slaver' for the enslaved class; modern-en has no direct word there, so left as is.
