# modern-da translator notes (running log)

Independent review is **pending** (separate run, `review/{batch}.json`). Nothing here is reviewed Danish and no native Danish read has happened.

## Written so far (parts/da/)

| Unit | Chapter | Paragraphs | Checker |
| --- | --- | --- | --- |
| 1 | Preface | 5 | ok |
| 2 | I. The Old Pyncheon Family (`02a`, `02b`, `02c`) | 38 | ok |
| 3 | II. The Little Shop-Window (`03`) | 18 | ok |
| 4 | III. The First Customer (`04`) | 52 | ok |
| 5 | IV. A Day Behind the Counter (`05`) | 40 | ok |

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

## Unit 5 (chapter IV) for the reviewer

- Heaviest periodic paragraphs: ¶0 (the Judge's respectability), ¶6 (the portrait), ¶12 (Uncle Venner), ¶22 (Hepzibah's fantasies of rescue), ¶31 (the muddled afternoon). Check stiffness and that none runs over 60 words.
- "Revolutionen" used for "the Revolution" (¶17); harmonise with chapter I ("Uafhængighedskrigen" in 02) toward "Revolutionen".
- "Uncle Venner" kept as "onkel Venner", "workhouse" as "fattiggården", "tithe pig" as "tiendegrisen", "penny-postman" as "pennypostbud".
- Judge Pyncheon is "dommer Pyncheon"; Hepzibah calls him "fætter Jaffrey" and addresses him with De in her muttering (¶5) as a mock-formal echo; check.
- Uncle Venner says De to Hepzibah (servant-class address to gentry, per glossary); Hepzibah says De back to him in ¶16–¶20 as old-fashioned courtesy: check whether du would read better.
- "Malbone's miniature" kept as a name; "ninepence" as "ni-pence-mønt".

## Unit 6 (chapter V) for the reviewer

- Heaviest periodic paragraphs: ¶0 (the dawn), ¶3 (Phœbe's gift of arrangement), ¶25 (breakfast), ¶40 (admiration of the active), ¶42 (is Phœbe a lady). Check stiffness and that none runs over 60 words.
- Hepzibah and Phœbe say du; Hepzibah and Uncle Venner keep De (¶47–¶48). "Kusine Phœbe", "kære kusine".
- "knack" is "kneb"; "scowl" stays "panderynk"; "tiptipoldemors mor" for the four-times-great-grandmother (¶27); "peck" kept as a measure (¶45).
- "Jim Crow" and the elephant kept as in English (¶44). Proverbial "Black Art" is "Sortekunsten".
- Fixed in my own pass: "bluntheit", "vindueshængsel" (curtain), "knebent", "Engle sliber" (toil).

## Unit 7 (chapter VI) for the reviewer

- Heaviest periodic paragraphs: ¶1 (the garden soil), ¶3 (the fountain and the hens, very long), ¶15 (Holgrave on sunlight), ¶18 (the Judge's daguerreotype), ¶42. Check stiffness and that none runs over 60 words.
- Holgrave and Phœbe meet as strangers and say De to each other ("frøken Phœbe Pyncheon"); decide later whether it softens to du as they grow close.
- "Maule's well" is "Maules brønd" (glossary); "Central Street" kept as in English (¶29); "Banshee" kept; "Chanticleer" kept.
- "water bewitched" (¶32) is "fortryllet vand"; check the joke about the old lady's tea survives.
- "Daguerreotypisk miniature i et saffianetui" (morocco case, ¶16). "Community system" is "fællesskabssystemet" (¶26).
- Fixed in my own pass: "et fodtrin", "det tynde slør", "kylling" for "fowl" in ¶7.

## Unit 8 (chapter VII) for the reviewer

- Heaviest periodic paragraphs: 3 (the breakfast table), 5 (Hepzibah's emotions), 14, 20, 30 and 31 (Clifford as Sybarite, very long and abstract), 47. Check stiffness and that none runs over 60 words.
- "Speckle" is "Plet" (hen); "Indian cake" is "majskage"; "Mocha" kept; "Sybarite" is "sybarit".
- Hepzibah and Phoebe say du; Clifford is addressed with du by Hepzibah. "Malbone" kept as a name.
- Fixed in my own pass: "hank" for the pitcher handle, "genstridige" for "perverse".

## Unit 9 (chapter VIII) for the reviewer

- Heaviest periodic paragraphs: ¶0 (the boy as Father Time), ¶6, ¶11 (the kiss), ¶19–¶21 (Colonel and Judge compared), ¶23, ¶35, ¶47, ¶55. Check stiffness and that none runs over 60 words.
- The Judge says De to Phœbe in his first speech (¶10) and switches to du from ¶16 as he takes the family tone; Phœbe says "hr." to him. Check that the switch reads as intended.
- Hepzibah and the Judge say du (cousins). "Ixion embracing the cloud" kept as "Ixion, der omfavner skyen".
- "fifty-six pound weight" is "seksoghalvtreds punds lod" (fixed in my own pass from a wrong number word).

## Unit 10 (chapter IX) for the reviewer

- Heaviest periodic paragraphs: ¶0, ¶2 (books and the croaking voice), ¶6 (attar of roses), ¶8 (Phœbe's song), ¶10, ¶11 (very long, "a home!"), ¶13, ¶15. Check stiffness and that none runs over 60 words.
- Book titles: "Lokken, der blev røvet" (Pope), The Tatler, Drydens Miscellanies and Rasselas kept in English; "den Lykkelige Dal" and "de Saliges Øer" capitalised as in the English.
- "Cousin Clifford" is "kusine Clifford" as in earlier units (lower case, as in the glossary's address rules). "Gentlewoman" is "adelsdame"; check it against "frøken" usage.
- Fixed in my own pass: gender of "tidsfordriv", "lystede".

## Unit 11 (chapter X) for the reviewer

- Heaviest periodic paragraphs: ¶1 (reading aloud), ¶7 (Indian summer, "pinch my hand"), ¶9–¶10 (the hens, very long), ¶12, ¶14 (Sunday guests), ¶22. Check stiffness and that none runs over 60 words.
- "Indian summer" is "eftersommer"; "Hymettus" is "Hymettos"; "Fourier" kept; "damson" is "blommetræer"; "currants" is "ribs".
- Uncle Venner says "frøken Hepzibah" and De to Clifford (¶16–¶18), consistent with earlier units; Phœbe says "onkel Venner" and du.
- ¶16: "Miss Hepzibah, ma'am" is "Frøken Hepzibah" (the "ma'am" is dropped); check it.
- The cock's "speech" joke (¶12) and the "wine tasters round a sample cask" simile (¶9) should be checked for tone.
- Fixed in my own pass: gender of "tidsfordriv", "mennesker", "eftersommer", "kubes", "frakke".

## Unit 12 (chapter XI) for the reviewer

- Heaviest periodic paragraphs: ¶1 (cab, water cart, railroad), ¶3 (scissor grinder), ¶5 (the organ and its figures), ¶8 (the procession), ¶26 (Clifford's dreams, very long), ¶28 (soap bubbles).
- ¶5–¶7: the Italian boy and the monkey are kept as written ("italieneren", "aben"), including the "god of copper coins" moral; check "kobbermøntens gud" and the "bitre ingrediens" sentence.
- "Cousin Clifford" is "fætter Clifford" (¶30); Judge Pyncheon uses du to him, as to a relative.
- "Hoop" is "ring"; "turnips" is "majroer"; "Pandemonium" is "Pandæmonium"; "sabbat" for the bells' cry.
- Fixed in my own pass: "maleriske", "gnierens", "uåndelige", "blegt strejf", "raskt liv", "kirkestolsdør".

## Unit 13 (chapter XII) for the reviewer

- Heaviest periodic paragraphs: ¶2 (Phœbe's need for outlets, very long), ¶5 (Holgrave's career), ¶6, ¶16–¶18 (his youthful faith, the golden age), ¶20, ¶24 and ¶32 (the dead hand of the Past, the founding of families). Check stiffness and that none runs over 60 words.
- Holgrave and Phœbe keep De ("frøken Phœbe", "hr. Holgrave"), as in earlier units; "Cousin Clifford" is "fætter Clifford". Check that De holds up through the heated speeches.
- "Gil Blas" kept; "Fourierists" is "fourieristerne"; "peddler" is "gadehandler"; "Artesian wells" is "artesiske brønde"; "Graham's and Godey's" kept in English.
- ¶15: "indviklethed over alle indviklethed" renders "complication of complications"; check the ring of it.

## Unit 14 (chapter XIII, Alice Pyncheon) for the reviewer

- Heaviest periodic paragraphs: ¶8 (Maule the wizard and the ground-rent, very long), ¶9, ¶10, ¶11, ¶19, ¶42 (Pyncheon's earldom), ¶50, ¶62, ¶84 (the three figures), ¶92 (Alice's bondage). Check stiffness and that none runs over 60 words.
- Address: Maule and Pyncheon say De to each other. Pyncheon is courteous and formal with Maule ("gode Maule" for "Goodman Maule"), so De was kept over the glossary's superior-to-inferior du; check it. Pyncheon says du to Alice, Alice says De to her father (period formality). Scipio and Maule say du; Maule to Scipio "sorte" renders "darky".
- Scipio's dialect is rendered as broken Danish ("Ved ikke, hvad massa vil", "ham ha' ingen ret") and "nigga" as "neger", kept in kind, not softened. Check the register.
- "Cembalo" for harpsichord; "Claude" (the painter) is kept, "Claude-billedet" once; "Galgebakken" for Gallows Hill; "galla-sabel" for dress sword; "Deres Velbårenhed" for "your worship".
- ¶33: "mil efter mil Pyncheon-land" is a figure of speech and is not given an English-mile note; ¶42 "målt i mil og ikke i tønder land" likewise.
- Fixed in my own pass: "prutede", "et jarledømme", "krave" (not "flip"), "en ny strøm".

## Unit 15 (chapter XIV, Phœbe's Good-Bye) for the reviewer

- Heaviest periodic paragraphs: ¶0 (Holgrave and the mesmeric temptation), ¶5 (moonrise, very long), ¶7, ¶11, ¶18, ¶20, ¶33, ¶37, ¶39. Check stiffness and that none runs over 60 words.
- Address: Holgrave and Phœbe keep De ("frøken Phœbe", "hr. Holgrave") through the whole parting. Hepzibah and Clifford say du to Phœbe. Uncle Venner says "frøken Phœbe" and De to her; she says du to "onkel Venner". Check that this reads naturally.
- "Godey's or Graham's" kept in English; "the artist" is "maleren", as in earlier units; "Gallows Hill" is "Galgebakken"; "wings of the morning" is "morgenrødens vinger" (Danish Bible phrasing).
- ¶5: the demagogue-moon simile and the "romance" sentence are close to the English; check tone. ¶32: "half a dozen miles" is "en halv snes engelske mil".
- Not re-read after the checker run beyond one pass; slips may remain.

## Unit 16 (chapter XV, The Scowl and Smile) for the reviewer

- Heaviest periodic paragraphs: ¶0, ¶1, ¶4, ¶12 (the Judge's plea), ¶15, ¶16 (the palace and the corpse, very long), ¶17 (the catalogue of Judge Pyncheon's virtues), ¶27, ¶37, ¶40, ¶45. Check stiffness and that none runs over 60 words.
- Address: Hepzibah and the Judge say du, as cousins; "kusine Hepzibah" from him, "fætter Jaffrey" from her (¶32, ¶40). Check that this reads naturally in the heated exchange.
- "Scowl" is "panderynk" / "panderynkende" (glossary). "Gentlewoman" is "den gamle dame", not "adelsdame". "Gold-headed cane" is "stok med guldknop". "Gout" is "podagra".
- Fixed in my own pass: "klingren" for the shop-bell jangle (not "skrabet", which already describes the foot), "aflåste skab" for the bolted closet, "lidelsesfælle" for fellow sufferer.
- Not re-read after the checker run beyond one pass; slips may remain.

## Unit 17 (chapter XVI, Clifford's Chamber) for the reviewer

- Heaviest periodic paragraphs: ¶0, ¶1, ¶2, ¶5 (the search for Holgrave), ¶13 (the garden and the cat), ¶14 (Clifford in the streets), ¶28 (the weak will in crisis). Check stiffness and that none runs over 60 words.
- Address: Hepzibah and Clifford say du; Hepzibah to the Judge du, "Jaffrey" in the cry for help. "Fætter Jaffrey" and "vores fætter Jaffrey" in Clifford's mouth.
- "Chanticleer" kept as a name; "Giant Despair" is "Kæmpen Fortvivlelse" with "Christian og Hopeful" kept in English (Bunyan); "tomcat" is "hankat"; "cloak" is "kappe".
- ¶29: "pitch of dizzy trouble" rendered "trin af svimlende uro", which may read oddly; check.
- Fixed in my own pass: "sorg" (not "kvalme") for the grief of the moment, "overspundet", "træramme", "leet" (laughed), "et dødt mareridt".
- Not re-read after the checker run beyond one pass; slips may remain.

## Unit 18 (chapter XVII, The Flight of Two Owls): reviewer list

- Heaviest paragraphs: 18a ¶0, ¶2 (the wet street), ¶10 (the railway car), ¶21 (Clifford's spiral speech, very long) and ¶24; 18b ¶3, ¶8 and ¶16 (the telegraph speech). Some sentences may run past 60 words.
- Clifford and the old gentleman say De to each other; Clifford and Hepzibah du.
- ¶15 (18b) "børstiden" for "Exchange hours" and "pastiller" for "lozenges" need a native check.
- First draft only re-read once for slips (fixed "tilbøjeligt", "en spær"); not re-read after the checker run.

## Unit 19 (chapter XVIII, Governor Pyncheon): reviewer list

- Written fast; I fixed slips on one pass (a stray "plettet ... nej, pletfri", "ækel syn", "lædnelænestole", "tikkenet"). Not re-read after the checker run, so more may remain.
- The narrator addresses the Judge as De throughout; check that reads as intended.
- Heaviest paragraphs: ¶2, ¶6, ¶8 (the dinner and the Juno madeira), ¶9, ¶11, ¶14, ¶15 (night), ¶17, ¶19 and ¶20 (ghost scene). Several sentences run past 60 words.
- "Kong Træstamme" for King Log, "Free-Soilerne" kept, "tautog" and "canvasback-and" kept as foreign terms; "panderynk" reused for scowl; "mørkladne hvidhed" for "swarthy whiteness" needs a native check.

## Unit 20 (chapter XIX, Alice's Posies): reviewer list

- Written in one pass, fixed a few slips (a typo in the posies paragraph, "blegt fantom"), checker ok. Not re-read in full after that; slips may remain.
- Heaviest paragraphs: ¶1, ¶2, ¶38 (the Italian boy), ¶41, ¶45, ¶52, ¶53.
- "Centbutik" for "penny shop" (harmonised with the glossary). "Hr. Holgrave" and De from Uncle Venner. "Bjørneklo" for hogweed; "byens marskal" for city marshal.
- Kept: the Italian boy and monkey wording, "den unge franskmand" as the men's mistake.

## Unit 21 (chapter XX, The Flower of Eden): reviewer list

- Address decision: Holgrave and Phœbe say De up to ¶28, then switch to du at ¶29 ("Jeg elsker dig") and keep du. Check that the switch reads as intended. Clifford says du to Hepzibah and "jer" to Phœbe and Holgrave.
- Heaviest paragraphs: ¶0, ¶1, ¶15, ¶18, ¶20, ¶25, ¶38. Some sentences may run past 60 words.
- "Tilpas" for "at ease" (¶34), "jorddrøm" for "earth-dream" (¶39) need a native check.
- Not re-read in full after the checker run.

## Unit 22 (chapter XXI, The Departure): reviewer list

- Address: Phœbe says du to Holgrave and Clifford, but De to Uncle Venner, who says De and "frøken Phœbe" to her; Clifford says De to Venner. Check that this reads as intended after the du between Holgrave and Phœbe from ch. XX.
- "Centbutik" for the penny shop (glossary). "Roxbury-russet-æble", "Domdaniel-hulen", "kalejdoskopiske billeder", "mælkebøtter" for dandelions need a native check.
- ¶2, ¶4, ¶5, ¶8 and ¶9 are heavy periodic paragraphs; some sentences may run past 60 words.
- Not re-read in full after the checker run.
