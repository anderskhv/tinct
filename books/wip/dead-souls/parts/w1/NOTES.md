# w1 notes: Part One, chapters 1–2 (scan leaves 17–62)

Input: `candidates/dead-souls-original-en.ocr-candidate.json` (sha256 `3a0673fb…7dd607`), chapters 1–2.
Evidence: the three djvu texts (`deadsouls0000niko_r3g0`, `deadsouls0000niko_a6x8`, `bwb_W9-BDU-636`), aligned word by word against the candidate, and the r3g0 page images (leaf = printed page + 5 in this stretch: ch. 1 runs pp. 11–27, leaves 16–32; ch. 2 pp. 28–56, leaves 33–61). "3 OCR" = all three scans read so; "img n" = page image leaf n.

## Paragraph structure (Garnett's printed indents)

The candidate had six false paragraph breaks: in each case the next line starts flush left on the page (no indent) and the djvu texts show a plain line break, not a paragraph break.

| Chapter | Old (candidate) → new | Evidence |
|---|---|---|
| 1 | old 5 + old 6 → new 5 (“…the newspapers had said of them that: / “Our town has…”) | img 22, 3 OCR |
| 1 | old 10 + old 11 → new 9 (“…dislodged from it. / They are not fond…”) | img 27, 3 OCR |
| 2 | old 1 + old 2 → new 1 (“…a thick nose and lips. / He was rather…”) | img 34, 3 OCR |
| 2 | old 13 + old 14 → new 12 (“…come into his face. / All these projects…”) | img 41, 3 OCR |
| 2 | old 145 + old 146 → new 143 (“…neither arms nor nose. / “Good-bye, my darlings…”, same speaker) | img 59, 3 OCR |
| 2 | old 159 + old 160 → new 156 (“…make out himself. / Tchitchikov’s strange request…”, top of p. 56, flush left) | img 61 |

Index map. Ch. 1 (14 → 12): old 0–4 → 0–4; old 5–6 → 5; old 7–10 → 6–9 (old 10–11 → 9); old 12 → 10; old 13 → 11. Ch. 2 (161 → 157): old 0 → 0; old 1–2 → 1; old 3–13 → 2–12 (old 13–14 → 12); old 15–145 → 13–143 (old 145–146 → 143); old 147–159 → 144–156 (old 159–160 → 156).
All other breaks were checked against the djvu layout (paragraph = blank line) and, at page junctions, against the images (ch. 2 old 12/13 indented at top of leaf 40, confirmed). No break present in the scans is missing from the candidate in these chapters.

## OCR corrections (old candidate indices, 0-based)

Ellipses: Garnett prints spaced points (“. . .”, “. . . .”); squeezed OCR forms are restored to the printed spacing where noted.

- 1:0 `middling sort’—` → `middling sort”—` (img 16)
- 1:1 `a long coat made` → `a long frock-coat made` (3 OCR, img 17); `outer facade` → `outer façade` (img 17)
- 1:2 `con veyed` → `conveyed` (3 OCR)
- 1:5 `in nq way` → `in no way` (img 21: broken type in the print); `foreigifer’’` → `foreigner”` (img 21); `drawn; Pack and` → `drawn back and` (2 OCR, img 22); `just . made` → `just made` (img 22)
- 1:7 `. . . .I1 am` → `. . . . I am` (img 23)
- 1:8 `distance —in fact` → `distance—in fact` (spacing)
- 1:9 `ta brush` → `to brush` (bwb)
- 1:10 `a la diable` → `à la diable` (img 27, bwb; italic in print, no italics kept in this edition)
- 1:11 `Their coats. are` → `Their coats are` (3 OCR)
- 2:0 `heart. . But` → `heart. . . . But` (img 33)
- 2:2 `a iong time` → `a long time`; `himself: ‘You are` → `himself: “You are` (img 35); `readers” attention` → `readers’ attention` (img 35); `God knows —cast` → `God knows—cast` (img 35)
- 2:3 `from. head` → `from head`; `operation \` only` → `operation only`; `It wag not` → `It was not` (img 36)
- 2:4 `a shaped beard` → `a wedge-shaped beard` (3 OCR)
- 2:9 `to he twenty` → `to be twenty`; `light- ~grey` → `light-grey`; `a cock. herald` → `a cock, herald` (OCR)
- 2:13 `“‘so-so,”` → `“so-so,”` (2 OCR)
- 2:14 `words. however.` → `words, however.` (img 41); `His wife was... however` → `His wife was . . . however` (img 42); `Madame Manilov but, I` → `Madame Manilov . . . but, I` (2 OCR)
- 2:19 `highly-cultured? . . Please` → `. . . Please` (2 OCR)
- 2:25 `on which, she` → `on which she`
- 2:26 `I told her, he will come.` → `I told her, ‘he will come.’` (img 45); `a May day . a festival` → `a May day . . . a festival` (img 45)
- 2:35 `handis work` → `handiwork`; stray trailing `I` removed (OCR)
- 2:46 `t¢ some` → `to some`; `no one. . . . times` → `no one. . . . Sometimes` (img 47); `Fatherland: i! '` → `Fatherland. . . .”` (img 47; title italic in print)
- 2:50 `conversation . .”` → `conversation . . .”` (img 47)
- 2:51 `agree-abler I am` → `agreeable? I am` (img 47)
- 2:53 `greatest .”` → `greatest . . .”` (2 OCR)
- 2:55 stray ` .` after closing quote removed
- 2:57 `servan‘` → `servant`
- 2:61 stray ` - .` removed
- 2:72 `‘Thank you` → `“Thank you`
- 2:83 `Why note”` → `Why not?”` (OCR)
- 2:84 `“T am` → `“I am`
- 2:85 `excellent and cultured man` → `excellent and highly-cultured man` (3 OCR)
- 2:87 `question .. .,”` → `question . . .,”`; `return?”;` → `return?”`
- 2:91 `him-. self` → `himself`; `mornIng` → `morning`
- 2:105 `peasants...”` → `peasants . . .”` (img 54)
- 2:107 `dead ones .. .”` → `dead ones . . .”` (img 54)
- 2:108 `fancied 1 heard` → `fancied I heard`; `odd. . .”` → `odd . . .”` (img 54)
- 2:109 `TchitchiOv.` → `said Tchitchikov.` (img 54; 2 OCR)
- 2:110 `and alarm looked` → `and in alarm looked` (img 54)
- 2:111 `or — convey` → `or convey`; `best?’’ 5` → `best?”` (img 55)
- 2:113 `“TI believe` → `“I believe` (img 55)
- 2:114 `“I? I. . no` → `“I? . . . no`; `pardon me... I` → `pardon me . . . I` (img 55)
- 2:118 `What ... a sale` → `What . . . a sale` (img 55)
- 2:119 `the law —before` → `the law—before` (img 55)
- 2:120 stray trailing `I` removed
- 2:128 `price. .` → `price . . .”` (img 56)
- 2:129 `expenses - myself` → `expenses myself` (img 57)
- 2:130 `to — moments` → `to moments`; `at nim` → `at him` (img 57)
- 2:133 `o- family` → `or family` (img 57: broken type in the print); `waves... what usage` → `waves . . . what ill-usage` (img 57, 3 OCR); `distress! .” .”` → `distress! . . .”` (img 58)
- 2:135 `ta the town` → `to the town` (img 58)
- 2:140 `here is where ”he laid` → `here is where . . .”—he laid` (img 58)
- 2:141 `dis- cuss` → `discuss`
- 2:142 `Ma- . . ne Manilov’s` → `Madame Manilov’s` (img 59)
- 2:146 `[ will bring` → `I will bring` (img 59)
- 2:148 `wouldn’t your”` → `wouldn’t you?”` (img 59)
- 2:150 `Toorrrr ... roo ta-ta.` → `Toorrrr . . . roo . . . tra-ta-ta, ta-ta-ta.` (img 59, 2 OCR)

Kept as printed: 2:30 “and have I spent a most agreeable time” (img 45; Garnett's word order, modernised in modern-en); 2:151 “Look what storm-clouds.” (img 59); 2:3 “firwoods”.
No translator's footnotes occur in chapters 1–2.

## Unresolved readings

None.

## modern-en

- One paragraph per corrected Garnett paragraph: ch. 1 12/12, ch. 2 157/157.
- Names as Garnett (Tchitchikov, Selifan, Petrushka, Manilov, Lizanka, Themistoclus, Alkides, Sobakevitch, Nozdryov, Zamanilovka). “souls” kept; “the poem” kept (2:1).
- Choices: “Son of the Fatherland” left without italics, as in this edition's original-en; “pint of sour cabbage soup” and “with every tap turned on” kept as Garnett has them; the drum sound kept letter for letter.
- Short paragraphs that Garnett already writes in plain modern English (e.g. “But why?”, “Tchitchikov sat down.”, “Petersburg,” answered Themistoclus.) are left close to her wording; there is nothing to modernise.

### Gate (scratch folder with only ch. 1–2, `--chapters 1-2`)

```
  ch    1  sim 0.697  REAL        Part One, Chapter 1
  ch    2  sim 0.715  REAL        Part One, Chapter 2
dead-souls original-en -> modern-en  (2 chapters)
  weighted similarity : 0.708   (gate: <= 0.75)
  light+mechanical    : 0/2 = 0.0%   (gate: <= 5%)
  identical long paras: 0/120 = 0.0%   (gate: <= 5%)
  buckets: REAL-HEAVY 0  REAL 2  LIGHT 0  MECHANICAL 0
  wrapped scaffolding : 0   (gate: 0)
  truncated quotations: 0   (gate: 0)
GATE PASS
```

Length: every paragraph is at least 75% of Garnett's word count (lowest: ch. 2 ¶43 “That’s true, that’s true” 0.75 from contractions only).
Re-read against Garnett after the gate: first three, a middle stretch (ch. 1 ¶5–7; ch. 2 ¶55–75) and last three paragraphs of each chapter.

## modern-da

Translated paragraph for paragraph from the accepted modern-en above (ch. 1 12/12, ch. 2 157/157); Garnett checked for meaning and tone. Written by hand in the conversation; no scripts or services wrote any text.

Checker (`python3 -I books/tools/check-modern-da.py parts/w1/modern-en.json parts/w1/modern-da.json`):

```
ch 1: ok
ch 2: ok
```

No sentence over 60 words (longest 56 words, ch. 2 ¶44, counting Manilov's first speech with its dialogue tag; Gogol's long sentences are split where needed).

Decisions:
- Address: Tjitjikov says *De* to Manilov, fru Manilov and the peasants; Manilov and his wife say *De* to Tjitjikov and *du* to each other (›Hvorfor kommer din ven ikke?‹); Tjitjikov says *du* to Petrusjka and to each Manilov boy, *I/jer* to both boys together; Manilov says *du* to Themistoklus; the peasants and the steward say *De* to the gentlemen. Petrusjka's unspoken retort (»Du er også en køn én …«) keeps *du*, as in Gogol's «А ты, однако ж, хорош»: it is a thought, not speech to his master's face. Nozdrjov's familiarity is rendered as «begyndte at sige du til ham» (ch. 1 ¶10), which is exactly what «addressed him familiarly» means.
- Miles: Garnett's "ten miles" (Gogol's versts, loosely converted) cannot become Danish «mil» (≈ 7.5 km) without making the distances absurd. First mention in each chapter is «ti engelske mil» (ch. 1 ¶9, ch. 2 ¶3); later mentions in the same passage are «mil». Flag for `HARMONISE.md`: the other workers' chapters will meet the same problem (alternatives: «verst» with Gogol's figures, or «engelske mil» throughout).
- "pint of sour cabbage soup" → «en halv pot sur kålsuppe» (rough measure, per DANISH.md).
- Idioms rendered by Danish equivalents: "neither flesh, fowl, nor good red herring" → «hverken fugl eller fisk»; "make ducks and drakes of" (modern-en "fritter away") → «sætte over styr»; "with every tap turned on" → «med alle haner åbne».
- Dashes: spaced en dash « – » where modern-en has an em dash (Danish typography).
- The drum sound is kept letter for letter («toorrrr . . . roo . . . tra-ta-ta, ta-ta-ta»).
- "Son of the Fatherland" (the journal Сын отечества) → «Fædrelandets Søn».
- "civil councillors" (ch. 1 ¶6) → «statsråder» per the glossary's rank list.

### Glossary additions (not in GLOSSARY.md)

| English (Garnett / modern-en) | Danish | Note |
|---|---|---|
| Vassily Fyodorov | Vasilij Fjodorov | hatter's sign, ch. 1 ¶5 |
| Poplyovin; Mademoiselle Zyablov | Popljovin; mademoiselle Zjablov | actors on the poster, ch. 1 ¶5 |
| Agashka | Agasjka | steward's wife, ch. 2 ¶89 |
| Tula (breastpin) | Tula | ch. 1 ¶0 |
| deputy governor | viceguvernør | |
| spirit-tax contractor | brændevinsforpagter | |
| colonel of the gendarmes | gendarmeriobersten | |
| court councillors | hofråder | ch. 2 ¶1 |
| steward | forvalter | |
| census return / census list / census | mandtalsliste / mandtalslisten / mandtal | per glossary |
| deed of sale | skøde | |
| chaise | kaleche | per glossary |
| Son of the Fatherland | Fædrelandets Søn | |
| Pavel Ivanitch (Manilov's short form) | Pavel Ivanitj | ch. 2 ¶139 |
