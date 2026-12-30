# Dead Souls: independent fact-check

Checked 30 December 2026 against the drafts on branch `claude/book-dead-souls-dec30` (commit `273b5e1`). Retrieval date for every URL below: 30 December 2026. Only the passage relied on is quoted; no whole pages are saved. The drafts were not edited.

Files here:
- `acclaim.json`: verified acclaim entries only, in the `{quote, source, context}` shape of `app/public/data/onboarding/anna-karenina.json` on `main`. All translations are ours.
- `portrait.json`: the Commons portrait record.
- This file: verdicts with evidence.

Access notes: az.lib.ru, feb-web.ru, archive.org, id.loc.gov and gramota.ru were reachable. The Wikimedia API, ru.wikisource's API and upload.wikimedia.org often returned HTTP 429. Pages were read as HTML where the API refused.

---

## Task 1: Acclaim

### (a) Pushkin, "Боже, как грустна наша Россия!": VERIFIED (reported by Gogol)

- **Source:** N. V. Gogol, *Выбранные места из переписки с друзьями* (1847), chapter XVIII, "Четыре письма к разным лицам по поводу «Мертвых душ»", letter **3** (dated 1843 in the book). Academy edition: Гоголь, *Полное собрание сочинений*, vol. 8 (Moscow–Leningrad: AN SSSR, 1952), **p. 294**.
- **URLs:**
  - http://feb-web.ru/feb/gogol/texts/ps0/ps8/ps8-286-.htm (the Academy text; the passage falls under the page anchor `$p294`; the text frame is `?cmd=2`)
  - http://az.lib.ru/g/gogolx_n_w/text_0160.shtml (chapter XVIII, letter "3", dated "1843")
- **Exact passage:** «Довольно сказать тебе только то, что когда я начал читать Пушкину первые главы из „Мертвых душ“, в том виде, как они были прежде, то Пушкин, который всегда смеялся при моем чтении (он же был охотник до смеха), начал понемногу становиться все сумрачней, сумрачней, а наконец сделался совершенно мрачен. Когда же чтенье кончилось, он произнес голосом тоски: „Боже, как грустна наша Россия!“»
- **Translation (ours):** "Suffice it to tell you that when I began to read Pushkin the first chapters of *Dead Souls*, in the form they then had, Pushkin, who always laughed when I read (he was fond of laughing), little by little grew more and more sombre, and at last became quite gloomy. When the reading was over, he said in a voice of anguish: 'God, how sad our Russia is!'"
- **Caveats for the copy:** Pushkin's only witness is Gogol, writing about ten years later. This is the author's own account, which Tinct's rule allows. The `context` field says so ("as Gogol recalls"). Pushkin heard early drafts ("в том виде, как они были прежде"), not the 1842 text; Pushkin died in January 1837.
- **JSON:** in `acclaim.json`, entry 1.

### (b) Herzen's diary, 11 June 1842: VERIFIED

- **Source:** A. I. Herzen, *Дневник 1842–1845*, entry **11 June 1842**, Novgorod, under the heading "Июнь месяц". Edition: Герцен, *Собрание сочинений в тридцати томах*, vol. 2 (Moscow: AN SSSR, 1954). I did not confirm a page number. The older Lemke edition is vol. III, p. 29, as cited by the Academy chronology below.
- **URLs:**
  - https://ru.wikisource.org/wiki/Дневник_1842-1845_(Герцен) (text of the 1954 Academy edition)
  - Independent confirmation of the date: М. Михайлова и др., «Даты жизни Н. В. Гоголя (1842–1845)», in Гоголь, *ПСС*, 1952, http://feb-web.ru/feb/gogol/texts/ps0/psc/psc-007-.htm (entry "11 июня. Отзыв А. И. Герцена в его дневнике о «Мертвых душах»").
- **Exact passage (1954 text):** «11. Он привез „Мертвые души“ Гоголя, — удивительная книга, горький упрек современной Руси, но не безнадежный. Там, где взгляд может проникнуть сквозь туман нечистых, навозных испарений, там он видит удалую, полную сил национальность.» "Он" is Ogarev, who brought the book.
- **Variant:** the 1952 Gogol chronology quotes the older Lemke text as "горький упрек современной **России**" and "он **увидит** удалую, полную **силы** национальность". The 1954 Academy text, used here, has "Руси".
- **Translation (ours):** "An astonishing book, a bitter reproach to contemporary Rus', but not a hopeless one. Where the eye can pierce the fog of foul, dung-heap vapours, it sees a bold nationality, full of strength."
- **JSON:** in `acclaim.json`, entry 2 (first sentence only).

### (c) Belinsky, 1842 review in *Otechestvennye zapiski*: VERIFIED

- **Source:** V. G. Belinsky, «Похождения Чичикова, или Мертвые души. Поэма Н. Гоголя. Москва. 1842», *Отечественные записки*, 1842, vol. XXIII, no. 7, section VI "Библиографическая хроника", **pp. 1–12** (the passage is near the start; I did not confirm the exact page).
- **URL:** http://az.lib.ru/b/belinskij_w_g/text_1842_pohogdeniya_chichikova.shtml (the publication note on the page reads: "Впервые опубликовано: «Отечественные записки», 1842, т. XXIII, N 7, отд. VI «Библиографическая хроника», с. 1–12"). ru.wikisource has the same text as «Похождения Чичикова, или Мёртвые души. Поэма Н. Гоголя (1842) (Белинский)» (search hit read; full page rate-limited).
- **Exact passage:** «…вдруг, словно освежительный блеск молнии среди томительной и тлетворной духоты и засухи, является творение чисто русское, национальное, выхваченное из тайника народной жизни, столько же истинное, сколько и патриотическое, беспощадно сдергивающее покров с действительности и дышащее страстною, нервистою, кровною любовию к плодовитому зерну русской жизни; творение необъятно художественное по концепции и выполнению…»
- **Translation (ours):** "…suddenly, like a refreshing flash of lightning amid the oppressive, noxious stuffiness and drought, there appears a creation purely Russian, national, snatched from the hidden depths of the people's life, as truthful as it is patriotic, mercilessly tearing the veil from reality and breathing a passionate, nervous, blood-deep love for the fertile seed of Russian life; a creation immensely artistic in conception and execution…"
- **Do not confuse:** az.lib.ru `text_0250.shtml` is Belinsky's **1846** review of the second edition, which is critical of the lyrical passages and is not the source.
- **JSON:** in `acclaim.json`, entry 3.

### (d) Further verdict: VERIFIED, Herzen, 1851

- **Source:** A. I. Herzen, *Du développement des idées révolutionnaires en Russie* (written in French, 1851), the section on literature after 1825. Russian translation: Герцен, *Собрание сочинений в тридцати томах*, vol. 7 (Moscow: AN SSSR, 1956).
- **URLs:**
  - French original: http://az.lib.ru/g/gercen_a_i/text_0350.shtml
  - Russian (1956 Academy translation): http://az.lib.ru/g/gercen_a_i/text_0360.shtml
- **Exact passage (French original):** «Les Ames Mortes secouèrent toute la Russie. Une pareille accusation était nécessaire à la Russie contemporaine. C'est l'histoire de la maladie faite de main de maître. La poésie de Gogol est un cri de terreur et de honte…» (az.lib.ru's OCR prints "ê" for "é"; corrected here.)
- **Russian (1956):** «„Мертвые души“ потрясли всю Россию. Предъявить современной России подобное обвинение было необходимо. Это история болезни, написанная рукою мастера.»
- **Translation (ours, from the French):** "*Dead Souls* shook all Russia. Such an indictment was necessary to contemporary Russia. It is the history of a disease, written by a master's hand. Gogol's poetry is a cry of terror and shame…"
- **JSON:** in `acclaim.json`, entry 4. The ellipsis there skips one sentence.

### Not used

- Nabokov, *Nikolai Gogol* (1944): strong verdicts on the book, but the text is in copyright and I could not show a primary-source passage online. Not included.
- Konstantin Aksakov's 1842 brochure comparing Gogol with Homer: a real primary source, but it is a comparison rather than a usable verdict, and I did not check its wording. Not included.

---

## Task 2: Front matter

Key: **OK** = supported. **WRONG** = needs the correction given. **UNVERIFIABLE** = not shown either way here. **NOTE** = accurate, with a nuance the copy could use.

Sources used for Task 2:
- [T] Garnett text: `raw/garnett-1923-modern-library-r3g0-djvu.txt` (same scan as the candidate).
- [AC] Gogol, *Авторская исповедь* (written 1847, published 1855), http://az.lib.ru/g/gogolx_n_w/text_1847_ispoved.shtml
- [CHR] «Даты жизни Н. В. Гоголя (1842–1845)», Academy *ПСС* 1952, http://feb-web.ru/feb/gogol/texts/ps0/psc/psc-007-.htm
- [RUW] ru.wikipedia «Мёртвые души» (raw wikitext, read 30 Dec 2026; it cites Yu. Mann, *В поисках живой души*, 1984).

### Dates and history

| Claim (where) | Verdict | Evidence / correction |
|---|---|---|
| Began in 1835 (onboarding about) | OK | Gogol to Pushkin, 7 October 1835: «Начал писать Мертвых душ. Сюжет растянулся на предлинный роман…» [RUW, citing Mann 1984, p. 7]. This is the first documented mention. |
| "on a plot Pushkin had given him" (about); Pushkin urged a long work and pointed to Cervantes (primer, prerequisites) | OK | [AC]: «привел мне в пример Сервантеса, который хотя и написал несколько очень замечательных и хороших повестей, но, если бы не принялся за „Донкишота“, никогда бы не занял того места… и в заключенье всего отдал мне свой собственный сюжет… Это был сюжет „Мертвых душ“.» |
| "wrote most of Part One in Rome" (about) | OK | Work in Rome from late 1837 to early 1839 and the final revision there from September 1840 to August 1841, with parts written in Switzerland, Paris and Castellammare [RUW]. "Most" is fair. |
| Published 1842 (era, primer, intro) | OK | Censor's approval 9 March 1842 [CHR]. Gogol gave copies to the Aksakovs on 21 May; advertised 23 May; on sale in St Petersburg 26 May 1842 [CHR]. |
| "the censors had forced a new title, The Adventures of Tchitchikov" (about) | NOTE | Correct in substance, but the imposed title was *Похождения Чичикова, или Мертвые души* ("The Adventures of Tchitchikov, or Dead Souls"). Gogol designed the cover with "Похождения Чичикова, или" in small type and "Мертвые души" large [RUW]. The 1842 advertisement reads «Похождения Чичикова или Мертвые души, поэма Н. Гоголя» [CHR]. Suggested: "after the censors had made him put *The Adventures of Tchitchikov* in front of the title". |
| "and cut the Postmaster's tale of Captain Kopeykin" (about) | **WRONG** | The censor banned the tale (approval of 9 March 1842 "без «Повести о капитане Копейкине», подвергшейся запрещению"). Gogol "лучше решился переделать его, чем лишиться вовсе", rewrote it 5–10 April, sent the new version on 10 April, and received the approved tale between 11 and 15 May [CHR]. A toned-down Kopeykin **was printed in 1842**, and the tale is in this edition (Garnett, Part One ch. 10). Suggested: "…and made him rewrite the Postmaster's tale of Captain Kopeykin, which they had banned." |
| "He meant two more parts to follow, in which his rogue would be redeemed" (about); three parts (primer, whyItMatters) | OK | Three volumes planned, with Chichikov's moral rebirth [RUW]; Gogol himself refers to "другие томы" in Selected Passages, letter 3. |
| Dante comparison "critics have long compared" / "often compared" (whyItMatters, primer) | OK | [RUW]: Soviet criticism identifies the three-part structure with *Inferno / Purgatorio / Paradiso*; Gogol "подобно Данте" planned three volumes. Keep the hedged wording; Gogol never said so explicitly. |
| "He worked on Part Two for ten years" (about); "his last ten years" (whyItMatters) | NOTE | He started Part Two in about 1840 [RUW] and worked on it until 1852. "Ten years" counts from the 1842 publication and is acceptable as round wording. |
| Burned the manuscript in February 1852, days before his death (about, primer, intro, SOURCE.md) | OK | Night of 11–12 February 1852 (Old Style); died 21 February (O.S.) = 4 March 1852 (N.S.), nine days later. [RUW] lists the versions (deliberate burning; burning the fair copy by mistake). SOURCE.md's "burned the fair copy" is the usual reading but contested. He had also burned an earlier version of Part Two in 1845: Gogol says so himself in Selected Passages, "Four Letters…", letter 4 (dated 1846): «Затем сожжен второй том „Мертвых душ“, что так было нужно» (az.lib.ru `gogolx_n_w/text_0160`). |
| Surviving chapters published 1855 (primer, SOURCE.md) | OK | First published summer 1855 [RUW], in the posthumous *Сочинения Н. В. Гоголя, найденные после его смерти* (Moscow, 1855), the same volume that first printed the Author's Confession [AC, editor's note]. |
| Second edition 1846 (SOURCE.md) | OK | Belinsky's 1846 review is headed «…Издание второе. Москва. 1846» (az.lib.ru `belinskij_w_g/text_0250`). |
| Gogol 1809–1852; "Ukrainian-born Russian writer and dramatist" (intro) | OK | Standard. Born 1809 in Sorochintsy, Poltava governorate. |
| "In the Russia of the 1830s… paid tax on every one of them until the next census" (about, primer, intro) | OK | The revision ("ревизская сказка") counted male serfs, who stayed taxable until the next revision. [T] uses "census" 16 times and has the mortgage scheme in ch. 11. |
| "the secret the book keeps until its last chapter" (about) | OK | Explained in Part One ch. 11 [T]: he plans to mortgage "several hundred" peasants to the Trustee Committee. |
| "several hundred souls" (about) | OK | [T]: "almost four hundred souls". |

### Words that became common nouns (whyItMatters)

| Claim | Verdict | Evidence |
|---|---|---|
| *manilovshchina* for idle daydreaming | OK | Большой толковый словарь (Kuznetsov), via gramota.ru: «МАНИЛОВЩИНА… Неодобр. Мечтательно-бездеятельное отношение к окружающему, беспочвенное благодушие… По фамилии Манилова». Also in the Russian orthographic dictionary. |
| "a plyushkin for a hoarder" | NOTE | Same dictionary: «ПЛЮШКИН… Неодобр. О чрезмерно скупом, жадном человеке» (a miser). Everyday usage today often means a hoarder of junk, but the dictionary meaning is "miser". Suggested: "a plyushkin for a miser who hoards". |

### Characters and scenes (onboarding about/cast, intro gallery, primer, characters proposal), checked against [T]

All **OK** unless marked:
- Opening sentence (onboarding `openingText`) matches Garnett ch. 1.
- Tchitchikov: "collegiate councillor" (4×); "not handsome but not bad-looking"; blows his nose "extremely loud"; stayed "for over a week" in town before visiting the estates (supports "within a week" loosely).
- Selifan's three horses; Petrushka "liked… the process of reading, the fact that the letters continually made up a word"; his "own peculiar odour".
- Manilov: book "with a marker at the fourteenth page, which he had been reading for the last two years"; "underground passage" and "bridge over the pond"; Themistoclus, Alkides, "Lizanka"; boarding-school wife.
- Korobotchka: stormy night; hemp, honey, lard; afraid of selling too cheaply. **NOTE** (angle card "Korobotchka's chests of money"): the text describes such ladies saving money "in different drawers of their chests… in one little bag… roubles, in another the half roubles". "Money hidden in her chests" would be more exact.
- Nozdryov: dogs, barrel-organ, gambling for the souls; Mizhuev "fair-haired".
- Sobakevitch: furniture saying "I too am very like Sobakevitch!" (the gallery's "I too am Sobakevitch" is a fair paraphrase, but it is not a direct quote; suggest "seems to say it too is Sobakevitch"); praises "Probka Stepan the carpenter" (onboarding "his dead carpenters" plural: one carpenter plus other craftsmen; minor). Feoduliya Ivanovna.
- Plyushkin: "more than a thousand serfs"; taken for the housekeeper; his daughter Alexandra Stepanovna "brought him a cake for tea" (the "stale cake" he hoards). OK.
- Officials: the governor embroiders on net; the police-master "father and benefactor of the town"; the prosecutor "very black thick eyebrows and… the left eye given to winking"; the governor's daughter "a young girl of sixteen", met when the carriages collide; Ivan Antonovitch's face "popularly called a 'jug-snout'".
- Kopeykin: lost "an arm and a leg" in "the campaign of 1812" (the postmaster first says "one arm… the left" and the police-master objects that he had said an arm and a leg: Gogol's own joke).
- Part Two: Tyentyetnikov in his dressing-gown planning "a work… to deal with all Russia from every point of view"; Ulinka; Platonov agrees to travel with Tchitchikov; Skudronzhoglo's face "betrayed its southern origin" (**NOTE**: "of foreign descent" in onboarding cast is a stretch; the text says "southern origin"); Lyenitsyn's baby spoils Tchitchikov's coat; Hlobuev; Koshkaryov; the prince.
- **NOTE** Murazov "tax-farmer" (onboarding cast, intro gallery, characters proposal): Russian «откупщик» is a tax-farmer, but Garnett calls him "our government contractor, Murazov". Either keep "tax-farmer" as the gloss or use Garnett's phrase for consistency with the reading text.
- **UNVERIFIABLE** primer: "Tchitchikov travels on through the estates of a different province". The surviving chapters do not say whether Part Two is in another province. Suggest "through new estates".

### SOURCE.md rights statements

| Claim | Verdict | Evidence |
|---|---|---|
| Copyright page "COPYRIGHT, 1923, BY MRS. EDWARD GARNETT"; "INTRODUCTION COPYRIGHT, 1936" | OK | [T], copyright page. |
| US public domain since 1 January 2019 (95-year term for 1923) | OK | Works published in 1923 entered the US public domain on 1 January 2019. |
| Garnett died 17 December 1946; EU life + 70 expired 31 December 2016 | OK | Library of Congress name authority n50015174: "died 17 Dec. 1946 in Limpsfield Chart" (https://id.loc.gov/authorities/names/n50015174.html). |
| First published as vols. 1–2 of *The Works of Nikolay Gogol*, Chatto & Windus, London, 1922 | OK (in part) | archive.org `deadsoulspoem01gogo`: "Dead souls; a poem", London: Chatto & Windus, 1922, "v.1". The series title was not confirmed here. |
| Odets (d. 1963) introduction excluded | OK | Clifford Odets died 1963. The introduction is © 1936 and is rightly excluded. |
| Hogarth: LoC "Hogarth, Charles J, 1869-1942" | OK | id.loc.gov n79089945: "Charles James Hogarth, 1869-1942". Wikipedia's "5 April 1945" could not be checked (HTTP 429). Either date puts the 1915 translation in the EU public domain, so the conclusion holds. |
| Cournos's introduction (d. 1966) not public domain in the EU | OK | John Cournos died 1966. |
| Gogol's text is public domain everywhere | OK | Died 1852. |
| Part Two contents: "surviving early-redaction chapters 1–4 plus 'one of the last chapters'" | UNVERIFIABLE (flag) | The standard account [RUW] is that the usual printed text gives the **later** redaction of chapters 1–4, with "one of the last chapters" from an **earlier** redaction. Which redaction Garnett's chapters 1–4 follow should be checked against both az.lib.ru texts before this line ships. This is not a rights issue. |

### Draft author-portrait.json (outside the task list; found while doing Task 3)

- **WRONG:** Moller's dates "1812–1875". The death year is **1874** (Great Russian Encyclopedia: 21 July / 2 August 1874; the Commons Artist field says "1812–1874").
- **NOTE:** "c. 1840–41". Commons gives "early 1840s" and calls the Tretyakov canvas an author's replica of the 1841 Rome portrait. See `portrait.json`.

---

## Task 3: Portrait

`portrait.json` records the Commons file **"N.Gogol by F.Moller (1840, Tretyakov gallery).jpg"**:
- File page: https://commons.wikimedia.org/wiki/File:N.Gogol_by_F.Moller_(1840,_Tretyakov_gallery).jpg
- Original file: https://upload.wikimedia.org/wikipedia/commons/b/b2/N.Gogol_by_F.Moller_%281840%2C_Tretyakov_gallery%29.jpg
- Creator: Fyodor Antonovich Moller (1812–1874).
- Licence: PD-Art (PD-old-100-expired).

Still open at integration (Wikimedia returned HTTP 429 here):
- the raw licence template;
- the file bytes and sha256.
