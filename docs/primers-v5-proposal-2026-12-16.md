# Better primers: proposal (16 Dec 2026)

Status: proposal for Anders. Nothing built.

## The problem

Today's primers orient the reader, but they do not say **why the text exists**. A reader opening Galatians learns where they are and how the chapter is laid out, never what crisis made Paul write, or why he opens this letter as he does.

There are two primers today:

| | Book primer | Chapter primer |
|---|---|---|
| Source | Authored per book, static: `app/public/lab/library_2/primer-data/<id>.en.json` | AI at request time, prompt v4: `app/src/worker/routes/labChapterNotes.ts` (`primer`), cached for every reader in the shared card store |
| Parts | Opening, how the book unfolds (structure), people, context, notice | Three beats: "In <book>", "How it's built", "Watch for" |
| Length | About 400 words for a whole book | About 100 words (standard length: 35 + 42 + 25) |
| Gap | The Bible has **one** primer for all 66 books. Galatians has none of its own: the reader gets one row, "Romans–Revelation · Letters arrive, then a vision". | No "why". The prompt forbids motives ("Do not invent meaning, motives or symbolism"), so the occasion of a text never appears, even where it is well documented. |

## What a great primer does

1. **Why it was written.** Who wrote it, for whom, and what situation it answers. For the Bible's letters and prophets this is the single most useful fact a reader can have.
2. **What is at stake.** The question the text is trying to settle, in one or two sentences.
3. **How it is built.** As today, with verse or section ranges.
4. **What to watch for.** As today, concrete.
5. **Words.** The handful of terms that carry the argument, glossed.

It is a bit longer than today's (book primer about 350 words; chapter primer about 170), but every line still names, instructs or informs. No filler, no praise.

## Example: Galatians (the book)

### Before

There is no Galatians primer. A reader who opens the Bible's Primer sees the whole Bible's opening ("A brother kills his brother…") and, for this part of the canon, one structure row:

> **Romans–Revelation · Letters arrive, then a vision.** Letters deal with named communities and their quarrels, bereavements, collections and questions about worship. Revelation begins by addressing churches too, then turns to visions whose beasts, thrones and transformed city draw on a vocabulary the prophets have already given the reader.

Accurate, but it says nothing about Galatians.

### After

> **Why Paul wrote it**
> Paul had founded churches in Galatia, in what is now central Turkey, among people who were not Jewish. After he left, other teachers arrived and told these converts that to belong fully to God's people they must be circumcised and keep the Jewish law. Paul writes in alarm. The letter was probably written around AD 50; the exact date and which Galatian churches it addresses are both debated.
>
> **What is at stake**
> Whether faith in Christ is enough, or whether non-Jews must also become Jews. Behind it is a practical question: can Jewish and non-Jewish believers eat at the same table as equals? For Paul, adding the law to faith does not complete the message; it replaces it.
>
> **How it's built**
> Chapters 1–2: Paul's own story, told to show that his message came from Christ and not from the leaders in Jerusalem, ending with his public clash with Peter at Antioch. Chapters 3–4: the argument from scripture, built on Abraham, who was counted righteous by believing God and received a promise 430 years before the law was given, and on the image of heirs who come of age. Chapters 5–6: what freedom looks like in practice, life led by the Spirit rather than by the "flesh", and a closing in Paul's own large handwriting.
>
> **Watch for**
> How angry the letter is. It is the only one of Paul's letters with no thanksgiving for its readers at the start. And watch the word "freedom": Paul uses it as the opposite of the law, then insists it is not permission to do anything.
>
> **Words**
> *gospel* (good news) the message about Christ · *the law* the commandments of the Jewish scriptures, here especially circumcision, food laws and festivals · *justified* counted right with God · *flesh* human life on its own terms, not just the body · *Cephas* Peter's Aramaic name

About 330 words.

## Example: Galatians 1 (the chapter)

### Before

The live card, fetched from production on 16 Dec 2026 (prompt v4, default length, generated for this request):

> **In Galatians**
> This opens Galatians, a letter distinct from the Corinthian correspondence just read. Paul addresses the Galatian assemblies directly, establishing his authority and the crisis prompting the letter: a rival teaching threatening to replace the gospel he preached to them.
>
> **How it's built**
> Verses 1–5 give the greeting, naming Paul's apostleship and Christ's saving work. Verses 6–10 express astonishment at the Galatians' quick shift to a different gospel and pronounce a curse on those preaching it. Verses 11–24 turn autobiographical, with Paul tracing his gospel's origin by revelation, his past as a persecutor, his call, and his movements through Arabia, Damascus, Jerusalem, and Syria and Cilicia.
>
> **Watch for**
> Notice the double curse in verses 8–9 and the phrase 'not according to man' in verse 11, which frames everything Paul recounts about his own history afterward.

About 120 words. Accurate, but it says what the chapter contains, not why Paul wrote it this way. It also says "establishing", a verb the prompt bans, and spends its first sentence on the letter not being Corinthians.

### After

> **Why it opens this way**
> Paul's rivals seem to have said his message was second-hand: learned from the apostles in Jerusalem, then watered down to win converts. So before any argument, Paul defends where his message came from. That is why a letter about circumcision starts as an autobiography.
>
> **In Galatians**
> The first of two chapters of Paul's own story. They set up the argument of chapters 3–4: if the message came straight from Christ, no one in Jerusalem can add conditions to it.
>
> **How it's built**
> Verses 1–5: the greeting, already insisting he is an apostle "not from men". Verses 6–10: where his other letters thank God for their readers, this one rebukes them and twice curses any other gospel. Verses 11–24: his story, persecutor turned preacher, three years before he so much as visited Peter, and only for fifteen days.
>
> **Watch for**
> The timeline. Every "then", "three years" and "fifteen days" is evidence: Paul is showing how little time he spent with the Jerusalem leaders. And verse 20, "I'm not lying": an oath that only makes sense if his account was being questioned.
>
> **Words**
> *gospel* good news · *let him be cursed* (Greek *anathema*) handed over to God's judgment · *Cephas* Peter · *Arabia* the Nabataean kingdom east and south of Damascus

About 190 words.

## The new rules

Changes to the chapter primer prompt (labChapterNotes.ts, `primer`, to be v5):

1. **Add a first beat, "Why it's here"** (for the Bible's letters and prophets: "Why it opens this way" or "Why it was written", as fits). It answers why the author wrote this chapter, this way, at this point.
2. **Allow purpose, ban invention.** Replace "Do not invent meaning, motives or symbolism" with: state an author's purpose or occasion only when the text says it or it is the established scholarly reading; mark anything debated ("probably", "is debated"); never invent a motive or symbol.
3. **Stories stay spoiler-free.** For a novel or play, "why" is about the author and the book (when and why it was written, what it answers), never about what happens later. If nothing sound is known about why a chapter was written, the beat is left out rather than filled.
4. **Add an optional "Words" beat**: up to five terms the chapter turns on, as Moby-Dick's canned primer already does.
5. **New lengths**: standard about 170–200 words (why ≤ 50, in ≤ 40, built ≤ 60, watch ≤ 35, words ≤ 5 terms); brief stays about 80.

Changes to the book primer data (primer-data `<id>.en.json`):

1. **New field `why`**: two parts, "Why it was written" and "What is at stake". Shown first in the Primer sheet.
2. **New field `words`**: up to six glossed terms.
3. **The Bible gets one primer per biblical book** (66, in a `books` map keyed by the same slugs Bible place pins use, `labReadingCoverage.ts`). The Primer sheet shows the current biblical book's primer, with the whole-Bible one a tap away.

## Implementation plan

| Step | What | Who / cost |
|---|---|---|
| 1 | Approve the Galatians examples and the rules above (this doc) | Anders |
| 2 | Write chapter prompt v5 and its tests (`worker.primer.test.ts`, `primerParse.test.ts`, length lines, `CHAPTER_NOTES_PROMPT_VERSIONS.primer` bump) | Claude, code PR |
| 3 | Card: the new beats in the new reader's primer card (margin card and phone sheet), with "Words" in the existing term style | Claude, code PR |
| 4 | Book primer schema: `why`, `words`, Bible `books` map; `parseBookPrimer` and `check-primer-data.mjs` extended; old files stay valid | Claude, code PR |
| 5 | Write the 66 biblical-book primers and `why` for the other library books in the conversation (no API spend), each checked against a primary or standard reference source | Claude, content PRs in batches; Anders reviews a sample |
| 6 | Release behind the version bump. Old cached chapter primers retire and regenerate on first open | Production model spend: one generation per chapter opened, shared by every reader after |

Cost note for step 6: the version bump retires every cached chapter primer. To limit spend, pre-make the most-opened books' chapter primers (Bible letters, the current reading list) in the conversation and ship them as premade summaries, as other books already have.

## Questions for Anders

1. Is about 190 words right for a chapter primer, or should "Why" and "Words" sit behind a "More" so the first view stays short?
2. For novels, keep "Why it's here" only at book level (author's occasion) and leave chapter primers without it?
3. Bible first (66 primers), or the whole library's `why` first?
