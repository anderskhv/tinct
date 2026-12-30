# w4 notes: Part One, chapters 7–8 (edition chapters 7–8, scan leaves 191–255)

Worker w4. Input: `candidates/dead-souls-original-en.ocr-candidate.json` (sha256 `3a0673fb…d607`). Output: `original-en.json` (proofread Garnett), `modern-en.json`, `modern-da.json`.

## Method

- Every paragraph was compared word by word against the three Internet Archive OCR texts (`deadsouls0000niko_r3g0`, `deadsouls0000niko_a6x8`, `bwb_W9-BDU-636` djvu.txt), with a read-only diff that lists every place where two or more scans disagree with the candidate.
- Paragraph breaks were checked from line indents in the r3g0 hOCR (read-only parse) and, wherever the candidate and the indents disagreed, on the page image itself (`page/n{leaf}_w1000.jpg`). Leaf numbers below are those image numbers (leaf = printed page + 5).
- Garnett's spelling, ellipses (`. . .`), British forms and name spellings are kept. Italics are not marked in this edition (the candidate carries none); words printed in italics in my chapters: _t_, _a_ (7:5, 7:101), _Gazetteer_ (7:92), _presentable_ (8:14), _Moscow News_ (8:14), _baiser(s)_ (8:42–43).
- The translator's footnote on "Sprechen Sie Deutsch, Ivan Andreitch" (ch. 8) was already removed from the candidate and stays out. modern-en carries its sense inline in one bracket, as SOURCE.md allows: (said the Russian way, “Deutsch” rhymes with “Andreitch”).

## Paragraph structure (0-based; old = candidate, new = original-en.json)

Chapter 7 (113 → 111):
- old 45 → new 45, 46 (split: a lost line “mine. . . .” and the president's reply run together; leaf 206)
- old 46–53 → new 47–54
- old 54 + 55 → new 55 (no indent before “No, people aren’t…”; leaf 208)
- old 56 → new 56
- old 57 + 58 → new 57 (no indent before “I am fifty…”; leaf 208)
- old 59–69 → new 58–68
- old 70 → new 69, 70 (split: “Just so, just so,” said the president… is its own paragraph, leaf 210)
- old 71–97 → new 71–97
- old 98 + 99 → new 98 (“…Plyushkin?” Sobakevitch whispered in his other ear. is one paragraph; leaf 214)
- old 100–104 → new 99–103
- old 105 + 106 → new 104 (no indent before “The company surrounded him…”; leaf 217)
- old 107–112 → new 105–110

Chapter 8 (57 → 50):
- old 0–13 → new 0–13
- old 14 + 15 + 16 → new 14 (no indent before “Come, a week…” or “To make even a partial explanation…”; leaf 226)
- old 17 + 18 → new 15 (no indent before “I blew my nose…”; leaf 228)
- old 19–23 → new 16–20
- old 24 + 25 → new 21 (no indent before “Only here and there a cap…”; leaf 234)
- old 26–33 → new 22–29
- old 34 + 35 → new 30 (no indent before “Look, look…”; leaf 240)
- old 36–46 → new 31–41
- old 47 + 48 → new 42 (no indent before “And here’s his Excellency…”; leaf 247)
- old 49–53 → new 43–47
- old 54 + 55 → new 48 (no indent before “Who goes there?”; leaf 253)
- old 56 → new 49
- The four-line verse in the letter (new 8:16) is set in lines with `\n`, as printed (leaf 230).

## OCR repairs (ch:¶ with ¶ = candidate paragraph index, before → after, evidence)

- 7:1 `en. tangled` → `entangled` (line-end hyphen; 3 scans)
- 7:4 `legs. and felt` → `legs and felt` (2 of 3 scans)
- 7:4 `the chin ex: DEAD BOUES feney attractive` → `the chin extremely attractive` (running head removed; 3 scans ex-|tremely)
- 7:4 `if you like You were` → `if you like. You were` (page image leaf 196)
- 7:4 `‘I'll set up on my own account now!’ you said, ‘and I won't` → `‘I’ll set up on my own account now!’ you said, ‘and I won’t` (apostrophes; page image leaf 196)
- 7:4 `saying: “This life’s` → `saying: ‘This life’s` (page image leaf 196)
- 7:4 `That — scoundrel Sobakevitch has done me again!”: -` → `That scoundrel Sobakevitch has done me again!”` (page image leaf 197)
- 7:5 `ended in e instead of a,` → `ended in t instead of a,` (page image leaf 197 (italic t))
- 7:5 `casting his e,es` → `casting his eyes` (page image leaf 197)
- 7:5 `what is the good of You You might` → `what is the good of you? You might` (page image leaf 197)
- 7:5 `Popov, a house. . . He` → `Popov, a house-serf. . . . He` (3 scans; page image leaf 198)
- 7:5 `‘Whose man are your’` → `‘Whose man are you?’` (page image leaf 198)
- 7:5 `“Why are you here?” says` → `‘Why are you here?’ says` (page image leaf 198)
- 7:5 `“Why are you lying?” says` → `‘Why are you lying?’ says` (page image leaf 198)
- 7:5 `‘Just so, you answer boldly, ‘I did not give it to him cause got home late` → `‘Just so,’ you answer boldly, ‘I did not give it to him because I got home late` (3 scans; page image leaf 198)
- 7:6 `“Why are you lying again?” says` → `“‘Why are you lying again?’ says` (page image leaf 198)
- 7:6 `‘And why, asks` → `‘And why,’ asks` (page image leaf 198)
- 7:6 `a soldier’s coat and` → `a soldier’s overcoat and` (3 scans over-|coat; page image)
- 7:6 `‘Never yet, you say` → `‘Never yet,’ you say` (page image leaf 198)
- 7:6 `“Then how is it` → `‘Then how is it` (page image leaf 198)
- 7:6 `brought it.” ‘Ah, you brute, you brute,” says` → `brought it.’ ‘Ah, you brute, you brute,’ says` (page image leaf 198)
- 7:7 `“Abakum Fyrov!` → `“Abakum Fryrov!` (3 scans; page image leaf 199 prints Fryrov here (Fyrov twice after))
- 7:7 `hauliers?” .. . At` → `hauliers?” . . . At` (page image leaf 199)
- 7:7 `their Wives` → `their wives` (page image leaf 199)
- 7:9 `“What is thatr”` → `“What is that?”` (page image leaf 201)
- 7:12 `said Manilov. °` → `said Manilov.` (page image leaf 201)
- 7:13 `“Your”` → `“You?”` (page image leaf 201)
- 7:17 `hillock ora step` → `hillock or a step` (2 of 3 scans)
- 7:21 `“T want` → `“I want` (3 scans)
- 7:23 `“T want` → `“I want` (3 scans)
- 7:27 `with a bow, is this` → `with a bow, “is this` (quote mark; 3 scans)
- 7:28 `deeds of sale.”;` → `deeds of sale.”` (page image leaf 205/206)
- 7:34 `his writing.,` → `his writing.` (3 scans)
- 7:35 `“‘is this` → `“is this` (3 scans)
- 7:42 `have you Y brought` → `have you brought` (page image leaf 206)
- 7:43 `I should be glad... I am` → `I should be glad. . . . I am` (page image leaf 206)
- 7:44 `to-day! ... It` → `to-day! . . . It` (page image leaf 206)
- 7:45 `a great friend of “But Ivan` → `a great friend of mine. . . .” ⏎¶ “But Ivan` (page image leaf 206 (lost line 'mine. . . .' and paragraph break))
- 7:46 `understand business. if` → `understand business. . . .”` (page image leaf 206)
- 7:51 `just as strong.”;` → `just as strong.”` (page image leaf 208)
- 7:56 `your lifer”` → `your life?”` (page image leaf 208)
- 7:61 `And HOW! fiat e` → `And now . . .”` (page image leaf 208)
- 7:63 `‘‘I am ready` → `“I am ready` (page image leaf 209)
- 7:70 `do nothing.” ag EN 5 i DEAD SOULS I “Just so` → `do nothing.” ⏎¶ “Just so` (running head removed; page image leaves 209-210 (new paragraph))
- 7:72 `do not give I anything` → `do not give anything` (page image leaf 210)
- 7:72 `some ~order` → `some order` (3 scans)
- 7:81 `“Whore Miheyev dead?”` → `“Who? Miheyev dead?”` (page image leaf 211)
- 7:82 `‘‘and indeed` → `“and indeed` (page image leaf 211)
- 7:83 `‘Come, I’ll sell them, I thought,` → `‘Come, I’ll sell them,’ I thought,` (page image leaf 212)
- 7:83 `he were ting what` → `he were regretting what` (3 scans; page image leaf 212)
- 7:90 `“Ts there` → `“Is there` (page image leaf 212)
- 7:92 `all his grades Dee SOULS and qualifications` → `all his grades and qualifications` (running head removed; page image leaf 213)
- 7:92 `other applicant. »` → `other applicant.` (page image leaf 213)
- 7:94 `bottles of! fizz` → `bottles of fizz` (page image leaf 213)
- 7:95 `we'll stand` → `we’ll stand` (apostrophe)
- 7:95 `it . is our duty` → `it is our duty` (page image leaf 213)
- 7:95 `we'll go, all of us as we are, te. the police-master; he’s our wonder-worker; he has orly` → `we’ll go, all of us as we are, to the police-master; he’s our wonder-worker; he has only` (page image leaf 213)
- 7:96 `walked through BS Ae - ~DEAD- SOULS the clerks’` → `walked through the clerks’` (running head removed; page image leaves 213-214)
- 7:96 `jug scout, bow. ing` → `jug scout, bowing` (page image leaf 214 (prints 'jug scout', kept))
- 7:104 `certainly was a worker:` → `certainly was a wonder-worker:` (3 scans wonder-|worker; page image leaf 214)
- 7:104 `we'll try him.” The merchant` → `we’ll try him.” The merchant` (apostrophe)
- 7:104 `“Hey, Ilyitch, old man` → `“Hey, Ilya Paramonitch, old man` (3 scans Ilya Paramon-|itch)
- 7:104 `“We'll try him` → `“We’ll try him` (apostrophe)
- 7:104 `succeeded in ing great` → `succeeded in gaining great` (3 scans)
- 7:105 `was apparPP. te Nae et Boe 7 he DEAD SOULS; ently` → `was apparently` (running head and library stamp removed; page image leaf 217)
- 7:106 `fortnight: ‘Come,` → `fortnight: “Come,` (page image leaf 217)
- 7:106 `we'll make a match for him?”` → `we’ll make a match for him?”` (apostrophe)
- 7:108 `not such a...er... if` → `not such a . . . er . . . if` (page image leaf 217)
- 7:109 `you want! ...”` → `you want! . . .”` (page image leaf 217)
- 7:110 `“Oh; well, if so, .”` → `“Oh, well, if so. . . .”` (page image leaf 217)
- 7:112 `After the cham they` → `After the champagne they` (3 scans cham-|pagne)
- 7:112 `about a fairs haired bride` → `about a fair-haired bride` (3 scans fair-|haired)
- 7:8 `o'clock` → `o’clock` (apostrophe)
- 8:0 `“‘Of course` → `“Of course` (2 of 3 scans)
- 8:2 `he'll clap` → `he’ll clap` (apostrophe)
- 8:5 `a fortnight ° they` → `a fortnight they` (2 of 3 scans)
- 8:13 `argued 2nd discussed` → `argued and discussed` (2 of 3 scans ('zad','znd'))
- 8:13 `and even iY offered` → `and even offered` (2 of 3 scans)
- 8:14 `Ilya Ilyitch!” ... 2. “I say, Antipator Zaharyevitch, old man!” ... “You are drawing the long bow, Ivan Grigoryevitch, my precious.” ... When` → `Ilya Ilyitch!” . . . “I say, Antipator Zaharyevitch, old man!” . . . “You are drawing the long bow, Ivan Grigoryevitch, my precious.” . . . When` (stray '2.'; 3 scans)
- 8:14 `added: ‘‘Sprechen` → `added: “Sprechen` (2 of 3 scans)
- 8:14 `lift them up. they wouldn’t` → `lift them up, they wouldn’t` (bwb comma; page image leaf 225 damaged comma (lower-case continues))
- 8:14 `he heard nothing but:` → `he heard nothing but: [merge with next ¶]` (page image leaf 226: no indent)
- 8:15 `carried along in triumph. But incomparably more remarkable (truly a marvel!) was the impression which Tchitchikov made upon the ladies.` → `carried along in triumph. But incomparably more remarkable (truly a marvel!) was the impression which Tchitchikov made upon the ladies. [merge with next ¶]` (page image leaf 226: no indent)
- 8:16 `on the other hand . . on the other hand` → `on the other hand . . . on the other hand` (page image leaf 226)
- 8:16 `were... no, I really` → `were . . . no, I really` (page image leaf 226)
- 8:16 `leave a card.. And` → `leave a card. And` (page image leaf 227)
- 8:17 `ladies of RY 5-7 ae DEAD SOULS N. is` → `ladies of N. is` (running head removed; page image leaves 227-228)
- 8:17 `They never said:` → `They never said: [merge with next ¶]` (page image leaf 228: no indent)
- 8:18 `“T blew` → `“I blew` (page image leaf 228)
- 8:19 `tender mother, wha twenty-five` → `tender mother, who twenty-five` (page image leaf 230)
- 8:19 `following verses: “Two turtle doves will show thee Where my cold ashes lie And sadly murmuring tell thee How in tears I did die.”` → `following verses: / “Two turtle doves will show thee / Where my cold ashes lie / And sadly murmuring tell thee / How in tears I did die.”` (verse set in lines as printed; page image leaf 230)
- 8:20 `did not matter. though:` → `did not matter, though:` (page image leaf 230)
- 8:21 `Then, — I need` → `Then, I need` (page image leaf 231)
- 8:24 `The [228] ni light ornaments` → `The light ornaments` (page number removed; page image leaf 234)
- 8:24 `Petersburg, this is Paris!”` → `Petersburg, this is Paris!” [merge with next ¶]` (page image leaf 234: no indent)
- 8:25 `there is no . - “DEIAD- SOUL'S. escaping` → `there is no escaping` (running head removed; page image leaves 234-235)
- 8:26 `how subtle! ...` → `how subtle! . . .` (page image leaf 235)
- 8:27 `“women really are a subject a Taere! he waved his hand hopelessly.` → `“women really are . . . a subject. . . .” Here he waved his hand hopelessly.` (page image leaf 235 (garbled line))
- 8:28 `for a summer low.` → `for a summer bungalow.` (2 of 3 scans bunga-|low)
- 8:28 `difficult to make out. .` → `difficult to make out.` (2 of 3 scans)
- 8:30 `in the style of —““Have` → `in the style of—“Have` (2 of 3 scans)
- 8:31 `who stood fore him` → `who stood before him` (2 of 3 scans)
- 8:31 `Nozdryov’s when . through` → `Nozdryov’s when through` (3 scans)
- 8:34 `with one voice:` → `with one voice: [merge with next ¶]` (page image leaf 240: no indent)
- 8:35 `was mast perfect` → `was most perfect` (2 of 3 scans; page image leaf 240)
- 8:39 `laugh at:t himself` → `laugh at it himself` (3 scans 'at :t')
- 8:39 `province at ovitch Bezpetchny’s` → `province at Sofron Ivanovitch Bezpetchny’s` (3 scans Sofron Ivan-|ovitch)
- 8:39 `—Marie Alexandra Gavrilovna and Adelheida Gavrilovna` → `—Marie Gavrilovna, Alexandra Gavrilovna and Adelheida Gavrilovna` (3 scans)
- 8:41 `a seat next him [239] Sarcastic` → `a seat next him. Sarcastic` (page number removed; page image leaf 244)
- 8:42 `and ex pressing` → `and expressing` (line-end hyphen; 3 scans)
- 8:45 `went on, ‘‘when he said` → `went on, “when he said` (3 scans)
- 8:47 `dead souls for. J: gay, Tchitchikov` → `dead souls for. I say, Tchitchikov` (page image leaf 247)
- 8:47 `no better friend than me. . .` → `no better friend than me. . . . [merge with next ¶]` (page image leaf 247: no indent)
- 8:48 `I should say “Tchitchikov.’` → `I should say ‘Tchitchikov.’` (page image leaf 247)
- 8:48 `imprint a bazser on your cheek` → `imprint a baiser on your cheek` (page image leaf 247)
- 8:48 `one little bazser on your white cheek` → `one little baiser on your snow-white cheek` (3 scans snow-|white; page image leaf 247)
- 8:49 `putting about!”: And` → `putting about!” And` (page image leaf 247/248)
- 8:49 `he too will ° Say afterwards` → `he too will say afterwards` (page image leaf 248)
- 8:49 `indignation: ‘What a silly lie!”` → `indignation: “What a silly lie!”` (page image leaf 248)
- 8:52 `in anger. ‘What are they` → `in anger. “What are they` (1 of 3 scans; continuation of his speech)
- 8:52 `expense oi the` → `expense of the` (page image leaf 250)
- 8:52 `the con. sciences` → `the consciences` (page image leaf 250)
- 8:52 `why a may takes` → `why a man takes` (page image leaf 250)
- 8:52 `and bang: goes` → `and bang goes` (page image leaf 250)
- 8:52 `as it 1s after` → `as it is after` (page image leaf 250)
- 8:53 `chief business. was` → `chief business was` (3 scans)
- 8:53 `it is needles to say` → `it is needless to say` (page image leaf 252)
- 8:54 `Chicken pies and fish pies` → `Chicken pies and salt-fish pies` (3 scans salt-|fish; page image leaf 253)
- 8:54 `at the top of his voice:` → `at the top of his voice: [merge with next ¶]` (page image leaf 253: no indent)
- 8:55 `no one was pass ing,` → `no one was passing,` (page image leaf 253)
- 8:55 `(the “fellow” in the coloured homespun` → `(the “fellow” in the bright-coloured homespun` (3 scans bright-|coloured; page image leaf 253)
- 7:54 `And with a sigh, he went on:` → `And with a sigh, he went on: [merge with next ¶]` (page image leaf 208: no indent)
- 7:57 `“Only think, Ivan Grigoryevitch:` → `“Only think, Ivan Grigoryevitch: [merge with next ¶]` (page image leaf 208: no indent; 2 of 3 scans)
- 7:98 `souls from Plyushkin?”` → `souls from Plyushkin?” [merge with next ¶]` (page image leaf 214: no indent)
- 7:105 `an agreeable smile from our hero.` → `an agreeable smile from our hero. [merge with next ¶]` (page image leaf 217: no indent)
- 7:all, 8:all straight apostrophes `'` → `’` (house typography; 11 instances)

## Printed readings kept as printed (not OCR damage; listed for the editor)

- 7:7 (new 7:7) “Abakum Fryrov!” — the page prints Fryrov here and Fyrov twice in the same paragraph (leaf 199). The candidate had silently harmonised to Fyrov; restored as printed. modern-en uses Fyrov throughout. Suggest HARMONISE: Fyrov.
- 7:96 (new 7:96) “the jug scout” — printed so (leaf 214; all three scans); evidently a misprint for “jug snout”. Kept; modern-en has “jug-snout”.
- 7:104 (new 7:103) “Mihyeitch” — printed so in all three scans; kept.
- 7:4 “Uncle Milhey” — printed so (leaf 196); kept.
- 8:16 (new 8:16) “half a line Then followed” and 8:17 (new 8:17) “the spirit of the day There was” — the full stops are missing in the print (leaf 230); kept. modern-en punctuates normally.
- 8:50 (new 8:44) “forgetting that one should not rump in the third place” — printed “rump” (leaf 248); evidently “trump”. Kept; modern-en: “one must not trump third in hand”.
- 8:54 (new 8:48) “The checks of this melon” — printed “checks” (leaf 252); evidently “cheeks” (the melon is “full-cheeked”). Kept; modern-en: “cheeks”.
- 8:14 (new 8:14) “lift them up. they wouldn’t” — the mark is a damaged comma on the page (leaf 225) and bwb reads a comma; set as a comma (listed above).

## Unresolved readings

None. Every word in the two chapters was settled from the scans or page images.

## modern-en

- One paragraph per Garnett paragraph, same order and count (7: 111, 8: 50). Every paragraph is at least 75% of Garnett's word count (checked with a read-only counter; the lowest is 0.80, 7:12).
- Names as Garnett spells them (Tchitchikov, Sobakevitch, Ivan Antonovitch, Ivan Grigoryevitch, Korobotchka, Nozdryov); “souls” kept throughout; Ivan Antonovitch's nickname as “jug-snout” (GLOSSARY).
- Choices to note: 7:93 “to ‘wet’ the purchase” for Garnett's “sprinkle” (the toast that seals a deal); 7:94–95 “bubbly” for “fizz”; 8:25 “midget beaux” for Garnett's “midget bucks”; 8:44 “trump third in hand” (see printed readings).

## Gate (books/classify-modern-en.py, scratch folder padded with the candidate for the other chapters, `--gate --per-chapter --chapters 7-8`)

```
  ch    7  sim 0.693  REAL        Part One, Chapter 7
  ch    8  sim 0.651  REAL        Part One, Chapter 8
dead-souls original-en -> modern-en  (2 chapters)
  weighted similarity : 0.671   (gate: <= 0.75)
  light+mechanical    : 0/2 = 0.0%   (gate: <= 5%)
  identical long paras: 0/125 = 0.0%   (gate: <= 5%)
  buckets: REAL-HEAVY 0  REAL 2  LIGHT 0  MECHANICAL 0
  wrapped scaffolding : 0   (gate: 0)
  truncated quotations: 0   (gate: 0)
GATE PASS
```

Spot re-read against Garnett after the gate: first three, a middle stretch (7:43–57, 8:20–24) and last three paragraphs of each chapter.

## modern-da

- Translated paragraph for paragraph from the accepted modern-en above (Garnett settling meaning and tone); 111 + 50 paragraphs, same order and count. Written by hand in the conversation; no script or service wrote any of it.
- Titles «Første del, kapitel 7/8», section «Første del», as in the published `notes-from-underground-modern-da`. Dashes: spaced em dash ` — `, as in the published Danish Garnett editions (Karamazov, Notes from Underground).
- No sentence over 60 words (checked with a read-only counter).
- The letter's verse (8:16) keeps four lines and a limping last line, because 8:17 says the last line does not scan.
- Checker: `python3 -I books/tools/check-modern-da.py parts/w4/modern-en.json parts/w4/modern-da.json`

```
ch 7: ok
ch 8: ok
```

### Address (du/De), as applied

- De: Tjitjikov with the clerks, Ivan Antonovitj, the president, Sobakevitj, Manilov; the president and the company to Tjitjikov (plural to him and his hosts: I/jer); the officials debating in 8:0–11; the governor's wife and the ladies to Tjitjikov; Sobakevitj's imagined thought in 7:91 (»Åh, De lyver!«); the letter-writer («Ja, jeg må skrive til Dem!»).
- du: Tjitjikov to the dead and runaway serfs on his lists (I in the plural); the police-captain to the vagrant; the police-master to the merchants Mikhejitj and Ilja Paramonitj (they answer by name and patronymic); Nozdrjov to Tjitjikov; Tjitjikov's inner voice to himself (7:77).
- Nozdrjov to the governor: «Deres Excellence» / «Hans Excellence», De.

### Glossary additions (English → Danish)

Chapter 7: Pyotr Savelyev (Never mind the Trough) → Pjotr Saveljev (Skidt-med-truget); Grigory Never-get-there → Grigorij Kom-aldrig-frem; Nikita Flitter, Anton Flitter → Nikita Flakker, Anton Flakker (speaking name, translated as Garnett translates it; «flakke» = wander); Yeremy Karyakin → Jeremej Karjakin; Stepan Probka → Stepan Probka; Maxim Telyatnikov → Maksim Teljatnikov; Elizaveta Vorobey → Elizaveta Vorobej; Uncle Milhey (as printed) → onkel Mikhej; Abakum Fryrov/Fyrov → Abakum Fryrov/Fyrov (as in modern-en; see HARMONISE suggestion above); Popov, a house-serf → Popov, livegen tjener; Pimenov; Antip Prohorov → Antip Prokhorov; Fedotov; Kapitolina; Tsarevo-Kokshaisk → Tsarevo-Koksjajsk; Vesyegonsk → Vesjegonsk; Torzhok → Torzjok; Fedosey Fedoseyitch → Fedosej Fedosejitj; Miheyev → Mikhejev; Milushkin → Milusjkin; Zolotuha → Zolotukha; Truhatchevsky → Trukhatjevskij; Byegushkin → Begusjkin; Father Kirill → fader Kirill; Mihyeitch → Mikhejitj; Ilya Paramonitch → Ilja Paramonitj; Alexey Ivanovitch (the police-master) → Aleksej Ivanovitj; “Kamarinsky peasant” → «din kamarinske bonde»; Themis, Virgil, Dante, Homer's Zeus → Themis, Vergil, Dante, Homers Zeus; the Gazetteer → Tidenden; collegiate registrar → kollegieregistrator; inspector of the medical board → inspektøren for medicinalkollegiet; the president (Ivan Grigoryevitch) → retspræsidenten; Double Eagle → dobbeltørn; “sprinkle”/“wet” the purchase → «skylle» købet.

Chapter 8: Stepan Dmitryevitch → Stepan Dmitrijevitj; Alexey Ivanitch → Aleksej Ivanitj; superintendent of the government factories → forstanderen for statens fabrikker; Little Russia → Lillerusland; Pyotr Petrovitch Samoylov → Pjotr Petrovitj Samojlov; Lancastrian system → Lancaster-systemet; Ilya Ilyitch → Ilja Iljitj; Antipator Zaharyevitch → Antipator Zakharjevitj; Ivan Andreyevitch → Ivan Andrejevitj (the German jingle keeps «Sprechen Sie Deutsch, Ivan Andreitch?», with the same one-bracket gloss as modern-en); Zhukovsky's “Ludmila” → Zjukovskijs »Ljudmila«; “Tchoo!” → »Tjuh!«; Young's Night Thoughts → Youngs »Nattetanker«; Eckartshausen's The Key to the Mysteries of Nature → Eckartshausens »Nøglen til naturens mysterier«; Karamzin; the Moscow News → Moskvatidende; “modesties” → »blufærdigheder«; “kisses” (sweets) → »kys«; midget beaux → dværgsprader; the Georgian prince Tchiphaihilidzev → den georgiske fyrste Tjifajkhilidzev; Coucou; Perhunovsky → Perkhunovskij; Berebendovsky → Berebendovskij; Zvonsky, Linsky, Lidin, Gremin → Zvonskij, Linskij, Lidin, Gremin; spirit-tax contractor → brændevinsforpagteren; civil councillor → statsråd (GLOSSARY); Sofron Ivanovitch Bezpetchny → Sofron Ivanovitj Bezpetjnyj; Adelaida Sofronovna; Marie, Alexandra, Adelheida Gavrilovna → Marie, Aleksandra, Adelheida Gavrilovna; Fyodor Fyodorovitch Perekroev → Fjodor Fjodorovitj Perekrojev; Frol Vassilyevitch Pobyedonosny → Frol Vasiljevitj Pobedonosnyj; Pyotr Vassilyevitch → Pjotr Vasiljevitj; Katerina Mihailovna → Katerina Mikhajlovna; Rosa, Amilia Fyodorovna → Rosa, Amilia Fjodorovna; Pyotr Varsonofyevitch → Pjotr Varsonofjevitj; Pelageya Yegorovna → Pelageja Jegorovna; Sofya Rostislavna, Sofya and Maklatura Alexandrovna → Sofja Rostislavna, Sofja og Maklatura Aleksandrovna; Simbirsk, Ryazan, Penza, Vyatka → Simbirsk-, Rjazan-, Penza-, Vjatka-guvernementet; Diogenes; St. Nikolay → Sankt Nikolaj; “fellow” → »fyr«; baiser(s) kept in French, as in the English.

Units: nine poods → ni pud; a quarter of a yard deep → en kvart alen dybt; ha’penny / farthing → skilling (idiom, not an amount).
