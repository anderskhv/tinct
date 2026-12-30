# w2 notes: Part One, chapters 3–4 (edition chapters 3–4, scan leaves 61–130)

Worker w2 of the Dead Souls content package (`../../WORKER-BRIEF.md`). Files here: `original-en.json` (proofread Garnett), `modern-en.json`, `modern-da.json` (later commit), this file.

## Step 1: proofreading the Garnett text

Input: `../../candidates/dead-souls-original-en.ocr-candidate.json`, chapters 3 and 4 (202 and 298 paragraphs).
Output: `original-en.json`, chapters 3 and 4 (185 and 291 paragraphs), same numbers, titles and sections.

Method. Every paragraph was read. The candidate was word-aligned against each of the three djvu.txt OCR texts (`deadsouls0000niko_r3g0`, `deadsouls0000niko_a6x8`, `bwb_W9-BDU-636`) to list every disagreement, and every page of both chapters was read on the r3g0 page images (leaves 61–130; leaf = printed page + 5 in this stretch: ch. 3 is pp. 57–86, ch. 4 pp. 87–125). Paragraph breaks were settled only from the images (first-line indent). After the fixes a second alignment against all three OCR texts left only OCR noise.

Leaf numbers below are the leaf on which the paragraph begins (the fix can sit on the following leaf). Paragraph indices are 0-based and refer to the **candidate** (before the structural changes); the map further down gives the new indices.

### Classes of change applied throughout (not listed one by one)

- Straight apostrophes inside words (`I'll`, `won't`, 26 cases) set as `’`, as the print has them.
- Ellipses kept in Garnett's spaced form `. . .`; OCR forms such as `...`, `.. .`, `. .` restored to it where the image shows the spaced form (each instance is in the list below).
- Not marked: the print's italics (`en gros`, `historical`, `subtilement superflues`); the candidate carries no italics anywhere in the book, so none were added. Flag for harmonisation if other workers add italics.

### Printer's errors corrected (the image shows the misprint)

- 3:67 the paragraph ends `our story.”` in print with no opening quote; stray closing quote removed.
- 4:158 print closes the speech with `’` instead of `”`; set as `”`.
- 4:28 print has `Ponomarey` once; the same man is `Ponomarev` in 4:52 (print). Candidate's `Ponomarev` kept.
- 4:202 and 4:203: the full stops after `supple` and `once more` are not visible on the page; added because each ends a sentence before a new paragraph begins.

### Every change (candidate ch:¶ before → after (evidence))

- 3:1 `off tor”` → `off to?”` (page image leaf 62; scans)
- 3:1 `he is a — good` → `he is a good` (page image leaf 62; scans)
- 3:1 `Bonaparte! .. .”` → `Bonaparte! . . .”` (page image leaf 62; scans)
- 3:3 `now — where` → `now where` (page image leaf 63; scans)
- 3:3 `councillor .. .”` → `councillor . . .”` (page image leaf 63; scans)
- 3:4 `hero’s face, This` → `hero’s face. This` (page image leaf 63; scans)
- 3:4 `the -next` → `the next` (page image leaf 63; scans)
- 3:9 `struck up —not` → `struck up—not` (page image leaf 65; scans)
- 3:10 `a word. .` → `a word.` (page image leaf 65; scans)
- 3:11 `what toad` → `what road` (page image leaf None; scans)
- 3:12 `“T can’t` → `“I can’t` (page image leaf 65; scans)
- 3:13 `that-Selifan` → `that Selifan` (page image leaf 65; scans)
- 3:15 `upset your”` → `upset you?”` (page image leaf 65; scans)
- 3:16 `‘Well, I never` → `“Well, I never` (page image leaf 65; scans)
- 3:20 `because. . . .”` → `because . . .”` (page image leaf 66; scans)
- 3:21 `“T will` → `“I will` (page image leaf 66; scans)
- 3:23 `arrives — somewhere` → `arrives somewhere` (page image leaf 66; scans)
- 3:23 `could I discern` → `could discern` (page image leaf 66; scans)
- 3:23 `Russia — ferocious` → `Russia ferocious` (page image leaf 66; scans)
- 3:31 `opened, There` → `opened. There` (page image leaf 67; scans)
- 3:31 `roubles, I though` → `roubles, though` (page image leaf 67; scans)
- 3:34 `left. - Tchitchikov` → `left. Tchitchikov` (page image leaf 70; scans)
- 3:34 `only — curious` → `only curious` (page image leaf 70; scans)
- 3:43 `wilds. —` → `wilds.` (page image leaf 71; scans)
- 3:45 `sir?” ~' “No thank I but a bed.”` → `sir?” “No thank you, ma’am, I want nothing but a bed.”` (page image leaf 71; text present in the scans' OCR, lost in the candidate)
- 3:47 `muddy. ! must` → `muddy. I must` (page image leaf 71; scans)
- 3:49 `them.” '` → `them.”` (page image leaf 71; scans)
- 3:54 `heel- elite` → `heel-tickling` (page image leaf 72; scans)
- 3:55 `tlie` → `the` (page image leaf 73; scans)
- 3:55 `windew` → `window` (page image leaf 73; scans)
- 3:56 `were kept:` → `were well-kept:` (page image leaf 73; scans)
- 3:58 `goodhumoured` → `good-humoured` (page image leaf 74; scans)
- 3:66 `too.”,` → `too.”` (page image leaf 75; scans)
- 3:67 `awe: stricken` → `awe-stricken` (page image leaf 75; scans)
- 3:67 `dignity ... and` → `dignity . . . and` (page image leaf 75; scans)
- 3:67 `our story.”` → `our story.` (page image leaf 75; scans)
- 3:67 `kingdom— and` → `kingdom—and` (page image leaf 75; scans)
- 3:71 `night. . .”` → `night . . .”` (page image leaf 76; scans)
- 3:73 `namer”` → `name?”` (page image leaf 77; scans)
- 3:83 `ma’am?P”` → `ma’am?”` (page image leaf None; scans)
- 3:98 `dead before` → `dead before.”` (page image leaf 79; scans)
- 3:102 `living. . . .” . .”` → `living. . . .”` (page image leaf 79; scans)
- 3:108 `dead.” I` → `dead.”` (page image leaf 84; scans)
- 3:110 `woman... ech` → `woman . . . ech` (page image leaf 84; scans)
- 3:112 `highly man` → `highly respected man` (page image leaf 84; text present in the scans' OCR, lost in the candidate)
- 3:113 `from I some` → `from some` (page image leaf 81; scans)
- 3:114 `roubles —do` → `roubles—do` (page image leaf 81; scans)
- 3:123 `somehow. . .,”` → `somehow. . . ,”` (page image leaf 82; scans)
- 3:133 `thing ' to sell` → `thing to sell` (page image leaf 82; scans)
- 3:136 `prayers — that` → `prayers that` (page image leaf 82; scans)
- 3:140 `too...” .. .”` → `too . . .”` (page image leaf 83; scans)
- 3:142 `were so I` → `were so hot-tempered I` (page image leaf 83; text present in the scans' OCR, lost in the candidate)
- 3:145 `stream- — ing` → `streaming` (page image leaf 83; scans)
- 3:147 `too, They` → `too. They` (page image leaf 84; scans)
- 3:148 `soaked. I` → `soaked.` (page image leaf 84; scans)
- 3:152 `write rt On...` → `write it on.”` (page image leaf 85; text present in the scans' OCR, lost in the candidate)
- 3:154 `butter.;` → `butter.` (page image leaf 86; scans)
- 3:160 `repeating . this` → `repeating this` (page image leaf 87; scans)
- 3:165 `“T won’t` → `“I won’t` (page image leaf None; scans)
- 3:166 `lady, — following` → `lady, following` (page image leaf 87; scans)
- 3:168 `“T shall` → `“I shall` (page image leaf None; scans)
- 3:174 `It is. hard` → `It is hard` (page image leaf 88; scans)
- 3:180 `Mas dame` → `Madame` (page image leaf 88; scans)
- 3:184 `home- dyed` → `home-dyed` (page image leaf 89; scans)
- 3:185 `covering it with clambered` → `covering it with mud, clambered` (page image leaf 89; text present in the scans' OCR, lost in the candidate)
- 3:191 `pointed — with` → `pointed with` (page image leaf 90; scans)
- 3:191 `between — the` → `between the` (page image leaf 90; scans)
- 3:194 `her I hand` → `her hand` (page image leaf None; scans)
- 4:9 `eldest, son` → `eldest son` (page image leaf 94; scans)
- 4:10 `price. a DEAD SOULS` → `price.` (page image leaf 94; scans)
- 4:11 `approach- ing` → `approaching` (page image leaf 96; scans)
- 4:19 `left.” .` → `left.”` (page image leaf 96; scans)
- 4:23 `“T should` → `“I should` (page image leaf 97; scans)
- 4:27 `of it... dash` → `of it . . . dash` (page image leaf 97; scans)
- 4:27 `my boy ... the staff-captain Potsyeluev... such` → `my boy . . . the staff-captain Potsyeluev . . . such` (page image leaf 97; scans)
- 4:27 `waiter!” he would say` → `waiter!’ he would say` (page image leaf 97; scans)
- 4:27 `Kuvshinnikov . ah,` → `Kuvshinnikov . . . ah,` (page image leaf 97; scans)
- 4:36 `“T won` → `“I won` (page image leaf None; scans)
- 4:38 `“T don’t` → `“I don’t` (page image leaf None; scans)
- 4:40 `“Dash it all!’` → `‘Dash it all!’` (page image leaf 99; scans)
- 4:40 `French. . Would` → `French. . . . Would` (page image leaf 99; scans)
- 4:41 `“IT am` → `“I am` (page image leaf 109; scans)
- 4:43 `“T can’t` → `“I can’t` (page image leaf None; scans)
- 4:46 `“T bet` → `“I bet` (page image leaf 101; scans)
- 4:46 `seer”` → `see?”` (page image leaf 101; scans)
- 4:52 `the fair,” he said` → `the fair,’ he said` (page image leaf 101; scans)
- 4:59 `like a eS canary, the hussy! Kuvshinnikov who was sitting by me, ‘I say, my boy,” says he, there’s a rose that wants gathering.”` → `like a canary, the hussy! Kuvshinnikov who was sitting by me, ‘I say, my boy,’ says he, ‘there’s a rose that wants gathering.’` (page image leaf 101; text present in the scans' OCR, lost in the candidate)
- 4:64 `hime”` → `him?”` (page image leaf 102; scans)
- 4:67 `“T can’t` → `“I can’t` (page image leaf 102; scans)
- 4:71 `ears, ing as` → `ears, saying as` (page image leaf 102; scans)
- 4:73 `the I dog’s` → `the dog’s` (page image leaf 104; scans)
- 4:75 `chaise.:` → `chaise.` (page image leaf 104; scans)
- 4:85 `way of i Soe, UD BADE, SOULS thinking` → `way of thinking` (page image leaf 104; text present in the scans' OCR, lost in the candidate)
- 4:93 `puppy.:` → `puppy.` (page image leaf 104; scans)
- 4:95 `least. especially` → `least, especially` (page image leaf 105; scans)
- 4:97 `he is 3 playing` → `he is playing` (page image leaf 106; text present in the scans' OCR, lost in the candidate)
- 4:97 `shoulders. . Nozdryov` → `shoulders. Nozdryov` (page image leaf 106; text present in the scans' OCR, lost in the candidate)
- 4:97 `a sided man` → `a many-sided man` (page image leaf 106; text present in the scans' OCR, lost in the candidate)
- 4:97 `you like. . Guns` → `you like. Guns` (page image leaf 106; text present in the scans' OCR, lost in the candidate)
- 4:98 `lasted, However` → `lasted. However` (page image leaf 107; scans)
- 4:98 `o1 a jerkin` → `or a jerkin` (page image leaf 107; scans)
- 4:98 `who Say so` → `who say so` (page image leaf 107; scans)
- 4:101 `‘‘He’s` → `“He’s` (page image leaf 109; scans)
- 4:102 `Nozdryov.: tt` → `Nozdryov.` (page image leaf 109; scans)
- 4:107 `needles’;` → `needles”;` (page image leaf 109; text present in the scans' OCR, lost in the candidate)
- 4:107 `his legs,` → `his hind-legs,` (page image leaf 109; text present in the scans' OCR, lost in the candidate)
- 4:110 `on pose!” addressing` → `on purpose!” answered Nozdryov. “Now,” he said, addressing` (page image leaf 110; text present in the scans' OCR, lost in the candidate)
- 4:111 `of . a wooden` → `of a wooden` (page image leaf 110; scans)
- 4:121 `put.in` → `put in` (page image leaf 112; scans)
- 4:121 `pellmell` → `pell-mell` (page image leaf 112; scans)
- 4:126 `go to... ! Very important business that is! .. .”` → `go to . . . ! Very important business that is! . . .”` (page image leaf 114; scans)
- 4:154 `them. . . . that’s` → `them . . . that’s` (page image leaf None; scans)
- 4:156 `schemer There` → `scheme? There` (page image leaf 117; scans)
- 4:156 `rubbish.” -` → `rubbish.”` (page image leaf 117; scans)
- 4:158 `too!’` → `too!”` (page image leaf 117; scans)
- 4:162 `go ing` → `going` (page image leaf 117; scans)
- 4:165 `man!”:` → `man!”` (page image leaf None; scans)
- 4:167 `of that: aca` → `of that . . .”` (page image leaf 117; text present in the scans' OCR, lost in the candidate)
- 4:169 `“T assure` → `“I assure` (page image leaf 117; scans)
- 4:172 `rascal— let` → `rascal—let` (page image leaf 127; scans)
- 4:174 `only - speak` → `only speak` (page image leaf 118; scans)
- 4:175 `‘Tchitchikov` → `Tchitchikov` (page image leaf 118; scans)
- 4:176 `aras cal, ! know` → `a rascal, I know` (page image leaf 118; scans)
- 4:178 `that.” .` → `that.”` (page image leaf None; scans)
- 4:184 `thou sand` → `thousand` (page image leaf 118; scans)
- 4:198 `again!”, [114] At this point` → `again!” At this point` (page image leaf 120; scans)
- 4:198 `knew - what` → `knew what` (page image leaf 120; scans)
- 4:201 `the . coach-house` → `the coach-house` (page image leaf 120; scans)
- 4:201 `only ta give` → `only to give` (page image leaf 120; scans)
- 4:202 `supple “But, you see` → `supple. “But, you see` (page image leaf 120; text present in the scans' OCR, lost in the candidate)
- 4:203 `“T don’t want them!” Tchitchikov said once more “Why` → `“I don’t want them!” Tchitchikov said once more. “Why` (page image leaf 120; text present in the scans' OCR, lost in the candidate)
- 4:205 `You really are... one` → `You really are . . . one` (page image leaf 120; scans)
- 4:207 `such 2 cad. But $ tell` → `such a cad. But I tell` (page image leaf 120; scans)
- 4:213 `indeed, i must` → `indeed, I must` (page image leaf 121; scans)
- 4:215 `added: I am not.”` → `added: “Because I am not.”` (page image leaf 121; text present in the scans' OCR, lost in the candidate)
- 4:223 `to our” On` → `to you.” On` (page image leaf 123; text present in the scans' OCR, lost in the candidate)
- 4:223 `worthx: ‘ ae y Re jar) Dae eres;;; DEAD SOULS less fellow` → `worthless fellow` (page image leaf 123; text present in the scans' OCR, lost in the candidate)
- 4:223 `scandal ... it was bad, it was I bad` → `scandal . . . it was bad, it was bad` (page image leaf 123; text present in the scans' OCR, lost in the candidate)
- 4:226 `Kuvshinnikov.”’` → `Kuvshinnikov.”` (page image leaf 123; scans)
- 4:232 `“T have` → `“I have` (page image leaf 124; scans)
- 4:233 `“T don’t` → `“I don’t` (page image leaf 124; scans)
- 4:234 `“T have` → `“I have` (page image leaf None; scans)
- 4:235 `changer”` → `change?”` (page image leaf 124; scans)
- 4:236 `“T won` → `“I won` (page image leaf None; scans)
- 4:249 `“I I` → `“I won’t, I am a poor player myself.”` (page image leaf None; text present in the scans' OCR, lost in the candidate)
- 4:253 `“T haven’t` → `“I haven’t` (page image leaf 125; scans)
- 4:253 `long! .. . Aie` → `long! . . . Aie` (page image leaf 125; scans)
- 4:258 `“What other one?” i “Why, that other one which is just going to be a` → `“What other one?” “Why, that other one which is just going to be a king.”` (page image leaf 127; text present in the scans' OCR, lost in the candidate)
- 4:262 `turning oe “I see` → `turning crimson. “I see` (page image leaf 127; text present in the scans' OCR, lost in the candidate)
- 4:267 `“T have` → `“I have` (page image leaf 127; scans)
- 4:273 `“’ll make` → `“I’ll make` (page image leaf 127; scans)
- 4:273 `yow have` → `you have` (page image leaf 127; scans)
- 4:273 `moves, We` → `moves. We` (page image leaf 127; scans)
- 4:277 `won’t you said` → `won’t you play?” said Nozdryov, advancing closer.` (page image leaf None; text present in the scans' OCR, lost in the candidate)
- 4:278 `arm ... and` → `arm . . . and` (page image leaf 127; scans)
- 4:280 `wishing . the` → `wishing the` (page image leaf 127; scans)
- 4:281 `gamer”` → `game?”` (page image leaf None; scans)
- 4:282 `serfs we? standing` → `serfs were standing` (page image leaf 127; scans)
- 4:284 `should . but` → `should . . . but` (page image leaf 128; scans)
- 4:290 `“I` → `“I am the police-captain.”` (page image leaf None; text present in the scans' OCR, lost in the candidate)
- 4:292 `“IT have` → `“I have` (page image leaf 129; scans)

Also, after the merges (no candidate index of its own): 4:28+29 joined as `with it?—no better` (the dash begins the next printed line); 3:67 `kingdom— and` → `kingdom—and` is in the list above.

### Paragraph structure: candidate → new index map

All splits and merges follow the indents on the page images. Unlisted paragraphs move only by the cumulative offset.

Chapter 3 (202 → 185):

| Candidate | New | Reason |
|---|---|---|
| 34 | 34 + 35 | new paragraph at “Tchitchikov thanked the old lady” (leaf 70) |
| 45 | 46 + 47 | “No thank you, ma’am…” is its own speech (leaf 71) |
| 52+53 | 54 | one speech of the old lady (leaf 72) |
| 54+55+56 | 55 | one paragraph across a page break (leaves 72–73) |
| 57+58 | 56 | leaf 74 |
| 90+91 | 88 | leaf 78 |
| 92+93 | 89 | leaf 78 |
| 101+102 | 97 | leaf 79 |
| 118+119 | 113 | leaf 81 |
| 124+125 | 118 | leaf 82 |
| 131+132 | 124 | leaf 82 |
| 139+140 | 131 | leaf 83 |
| 153+154 | 144 | leaf 86 |
| 155+156 | 145 | leaf 86 |
| 174+175 | 163 | leaf 88 |
| 178+179+180 | 166 | one paragraph across two false breaks (“her / yard”, “her / farm”), leaf 88 |
| 187+188+189+190 | 173 | one paragraph, leaf 90 |

Chapter 4 (298 → 291):

| Candidate | New | Reason |
|---|---|---|
| 11+12 | 11 | leaf 95 |
| 27+28+29 | 26 | one speech of Nozdryov, leaf 98 |
| 39+40 | 36 | leaf 99 |
| 97+98 | 93 | leaf 107 |
| 99+100 | 94 | leaf 108 |
| 131+132 | 125 | leaf 115 |
| 135+136 | 128 | leaf 115 |
| 202 | 194 + 195 | “But, you see, you’ll have the chaise…” is Nozdryov’s new speech (leaf 120) |
| 203 | 196 + 197 | “Why don’t you want them?” is Nozdryov’s new speech (leaf 120) |
| 223 | 217 + 218 | new paragraph at “On Nozdryov’s departure” (leaf 122) |
| 229+230 | 224 | leaf 124 |
| 258 | 252 + 253 | “Why, that other one which is just going to be a king.” is Tchitchikov’s own line (leaf 126) |
| 260 | deleted | stray fragment `ing` (the lost end of “king.”) |
| 286+287 | 280 | leaf 128 |

Checked and kept as in the candidate: 4:198 (“At this point Nozdryov seizing…” runs on from the previous speech: the line at the top of leaf 120 is not indented), 4:209/210 and 4:52/53 (separate in print).

### Unresolved or judgement readings

- 3:179 (new) `zigzagging`: the print breaks the word at the line end (`zig-|zagging`); the candidate's closed form kept.
- 4:217 (new) `taking him into a room where a bed had been made up for him;` the mark after `him` is unclear on the image (colon or semicolon); two of three OCR texts read `;`, kept.
- No word was left unsettled.

## Step 2: modern English

`modern-en.json`: one modern paragraph per corrected Garnett paragraph (185 + 291), written paragraph by paragraph in the conversation. Length 98% (ch. 3) and 97% (ch. 4) of Garnett's word count; only four dialogue paragraphs fall below 80% (3:49, 4:3, 4:25 by two or three words; checked, nothing dropped).

Decisions:
- Names as Garnett (GLOSSARY.md); “souls”, “census list”, “our poem” kept; Nozdryov's “my boy”, “old man”, “old boy” and Mizhuev's “my boy” kept.
- Period language kept, not softened: “what Jewish instincts you have” (Garnett “Jewish propensities”), “German pantaloon”, “you cattle-breeder”.
- Garnett's “Cypress wine” rendered “Cyprus wine” (the wine of Cyprus; Garnett's spelling is the period one).
- “a game of bank” kept (the card game banque/faro, as Garnett).
- The “black flesh” of the dogs, “whisks round”, the dogs' imperative names and the Russian sayings (“putting on a horse's collar with a pair of pincers”) kept literally, as Garnett has them.
- French and other foreign phrases kept as in Garnett (`en gros`, `subtilement superflues`, “Marlbrook s’en va-t-en guerre”, Cliquot-Matradura, Bon-bon).

### Gate

First run failed (weighted similarity 0.759); the eleven paragraphs contributing most (3:31, 3:55, 3:65, 3:144, 3:166, 4:11, 4:26, 4:36, 4:92, 4:101, 4:218) were rewritten more freely, keeping every detail. Final run, scratch folder padded with the other chapters from the candidate (identical in both editions), `--gate --per-chapter --chapters 3-4`:

```
  ch    3  sim 0.667  REAL        Part One, Chapter 3
  ch    4  sim 0.722  REAL        Part One, Chapter 4
dead-souls original-en -> modern-en  (2 chapters)
  weighted similarity : 0.698   (gate: <= 0.75)
  light+mechanical    : 0/2 = 0.0%   (gate: <= 5%)
  identical long paras: 1/270 = 0.4%   (gate: <= 5%)
  buckets: REAL-HEAVY 0  REAL 2  LIGHT 0  MECHANICAL 0
  wrapped scaffolding : 0   (gate: 0)
  truncated quotations: 0   (gate: 0)
GATE PASS
```

Read again against Garnett after the gate: the first three and last three paragraphs of each chapter, and the middle stretches 3:93–3:120 and 4:140–4:170.

Correction to the step-1 commit message: it says “24 false paragraph breaks merged”; the correct count is 29 merged (19 in ch. 3, 10 in ch. 4), plus 6 missing breaks restored and 1 stray fragment deleted, as the tables above show.

## Step 3: modern Danish

`modern-da.json`: one Danish paragraph per modern-en paragraph (185 + 291), translated from the accepted modern-en in the conversation; Garnett and the Russian (Academy text, az.lib.ru `text_0140`) consulted only to settle address and distances. Speech `»…«`, inner speech `›…‹`, spaced em dash ` — ` as in Tinct's published Danish editions (Anna Karenina, Brothers Karamazov), straight apostrophe, no sentence over 60 words (checked with a read-only count).

### Checker

`python3 -I books/tools/check-modern-da.py parts/w2/modern-en.json parts/w2/modern-da.json`:

```
ch 3: ok
ch 4: ok
```

### Address (du/De)

- **Tjitjikov ↔ Nozdrjov: du both ways.** This departs from the glossary default (“De with every landowner”) because the text requires it: in the Russian, Tchitchikov answers Nozdryov's ты with ты throughout ch. 4 (“Я уже сказал тебе, брат, что не играю”; “Нет, брат, я все ходы считал”; “Нет, брат, дело кончено, я с тобою не стану играть”), and Garnett has him say “my boy”, “my friend”, “my dear fellow”. Proposed for HARMONISE.md so later chapters (Nozdryov in ch. 6–10) match.
- Nozdrjov ↔ Misjujev: du. Nozdrjov → Porfirij, the tavern woman: du. Misjujev → the tavern woman: De.
- Tjitjikov ↔ Korobotjka: De. Korobotjka → Fetinja, Pelageja: du. Tjitjikov → Selifan: du; Selifan → Tjitjikov: De (“herre”, “Deres nåde”). Selifan ↔ Pelageja: du. The servant woman at the gate → Tjitjikov: De. Tjitjikov ↔ the tavern woman: De. Police-captain ↔ Nozdrjov: De.
- Forms of address: ma'am = «frue»; my good sir = «min gode herre»; my good woman = «min gode kone»; your honour = «Deres nåde»; Nozdryov's “my boy / old man / old boy” = «gamle dreng / gamle ven / gamle»; Mizhuev's “my boy” = «gamle dreng»; “my dear soul” = «min kære sjæl».

### Distances

Garnett's miles are round figures here, so they are converted (DANISH.md): “some forty miles” = «en otte-ni mil» (Russian: sixty versts, about 64 km); “two miles from the town” = «knap en halv mil uden for byen» (three versts); “only three miles” = «kun godt en halv mil» (five versts); “for miles around” = «i milevid omkreds». Pood = «pud».

### Period language

“what Jewish instincts you have” (Garnett “Jewish propensities”, Russian “жидовское”) = «hvilke jødiske tilbøjeligheder du har», kept as the text has it; DANISH.md's rule on period words covers only words for Black people, so this is left for the native Danish read.

### Glossary additions (English → Danish)

| English (modern-en) | Danish |
|---|---|
| Porfiry | Porfirij |
| Pavlushka | Pavlusjka |
| Pelageya | Pelageja |
| Kuvshinnikov | Kuvsjinnikov |
| Potsyeluev | Potselujev |
| Ponomarev | Ponomarjov |
| Hvostyrev | Khvostyrev |
| Maximov | Maksimov |
| Father Kirill; Protopopov | fader Kirill; Protopopov |
| Bobrov, Svinyin, Kanapatyev, Harpakin, Trepakin, Plyeshakov | Bobrov, Svinjin, Kanapatjev, Kharpakin, Trepakin, Pljesjakov |
| Blohin, Potchitaev, Mylnoy, Tcheprakov | Blokhin, Potjitajev, Mylnoj, Tjeprakov |
| Pyotr Savelyev Ne-uvazhay-Koryto (Never mind the Trough) | Pjotr Saveljev Ne-uvazjaj-Koryto (Bryd-dig-ikke-om-truget) |
| Korovy-Kirpitch (Cow's Brick) | Korovij-Kirpitj (Komursten) |
| Ivan Koleso (Wheel) | Ivan Koleso (Hjul) |
| Savely Sibiryakov | Savelij Sibirjakov |
| Ivan Petrovitch | Ivan Petrovitj |
| Opodeldoc Ivanitch | Opodeldok Ivanytj |
| Fenardi; Kutuzov; Suvorov; Paul I | Fenardi; Kutuzov; Suvorov; Paul 1. |
| Carlsbad; the Caucasus | Karlsbad; Kaukasus |
| St. Philip's fast | Filipsfasten |
| Cyprus wine; Bon-bon; Cliquot-Matradura | cypernvin; Bon-bon; Cliquot-Matradura |
| chibouk | tjubuk |
| borzoi | mynde |
| draughts; a king (draughts) | dam; en dam |
| a game of bank | en omgang bank |
| barrel-organ; hurdy-gurdy | lirekasse (Nozdrjov: «et orgel») |
| horse collar | kumte |
| stamped paper | stemplet papir |
| government contracts | statsleverancer |
| the dogs' names (Shoot-away, Growl-away, Dash-away, Fire, Cross-eye, Pointer, Bakewell, Scorcher, Swallow, Hasty, Treasure, Caretaker) | Skyd-løs, Brum-løs, Styrt-af, Ild, Skeløje, Peger, Bakewell, Brænder, Svale, Hastig, Skat, Opsynsmand |
