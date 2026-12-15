# modern-da translator notes (running log)

Independent review is **pending** (separate run, `review/{batch}.json`). Nothing here is reviewed Danish and no native Danish read has happened.

## Written so far (parts/da/)

| Unit | Chapter | Paragraphs | Checker |
| --- | --- | --- | --- |
| 1 | Preface | 5 | ok |
| 2 | I. The Old Pyncheon Family (`02a`, `02b`, `02c`) | 38 | ok |
| 3 | II. The Little Shop-Window (`03`) | 18 | ok |
| 4 | III. The First Customer (`04`) | 52 | ok |

The merged `editions/…-modern-da.json` is not committed until all 22 units exist (same rule as modern-en). Scratch merge for checking: parts concatenated per unit into a temp file, then `python3 -I books/tools/check-modern-da.py <modern-en.json> <temp.json> 1 2`.

## Decisions taken in translation (also in GLOSSARY.md)

- "Romance"/"Novel" kept capitalised as Romance/Roman. Street: Pyncheongaden; Maules Gyde; Maules brønd; Alices Blomster; Pyncheon-elmen.
- Colonel/Judge/Lieutenant-governor: oberst, dommer, viceguvernør; "your worship": Deres Velbårenhed; sheriff kept.
- Acre kept as "acre"; feet as "fod"; all miles are "engelske mil" (judge's country house and the deer).

## Things for the reviewer to look at first

- Ch. 2, long periodic paragraphs (¶2, ¶3, ¶24, ¶27, ¶31, ¶34): I kept Hawthorne's long sentences but split most; check none runs over 60 words and that the ironic tone survived.
- Ch. 2 ¶6: "Matthew Maule ... lidelsesfæller" and ¶29 "en Pyncheons samvittighed": check idiom.
- Preface ¶3: the "avalanche of ill-gotten gold" sentence is long and heavy in Danish.
- Check "Uafhængighedskrigen" for "the Revolution" (ch. 2 ¶27) against the later "Revolutionen" (¶31): harmonise.

## Unit 3 (chapter II) for the reviewer

- Ch. 3 ¶1, ¶12, ¶17 are the heaviest periodic paragraphs; check stiffness and that no sentence runs over 60 words (checker passes).
- "scowl" is rendered "panderynk" throughout; "old maid"/"spinster" as "gammel jomfru"/"ugift dame"/"pige" (varied, check "pige" in ¶5 and ¶17 reads as spinster, not girl).
- "Aeolus' cave" as "Aiolos-grotte"; "Tophet" as "Tofet"; "Jim Crow" kept as in English, gingerbread as "honningkage".
- "cent-shop" as "centbutik"; "lucifer matches" as "svovlstikker"; "Gibraltar rock" as "Gibraltars klippe" (candy: "bolsjer").
- Mr. Pyncheon the old shopkeeper: "hr. Pyncheon", "købmand Pyncheon".

## Unit 4 (chapter III) for the reviewer

- Hawthorne's long periodic paragraphs (¶0, ¶17, ¶25, ¶26, ¶38, ¶39, ¶41, ¶45, ¶47) are the likeliest to read stiffly; check ¶47 (the lady in the summer dress) and ¶39 (the copper coin as talisman).
- "urchin" is "purk"; "cannibal" kept; "Old Nick" as "Gammelnik"; "old vixen" as "gammel kælling" (check register).
- "Jim Crow" gingerbread figure and "the negro dancer" (¶38) kept as in English ("negerdanseren"), per the glossary decision on period wording. Gingerbread is "pebernøddefigur"/"honningkage" (varied; harmonise).
- Holgrave and Hepzibah address each other with De (formal, early in their acquaintance); Dixey and his friend use du. "Frøken Pyncheon" / "hr. Holgrave".
- Money: "five dollars", "cent" kept; "Oak Hall" kept as a shop name.
