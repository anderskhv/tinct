# Better primers: proposal (16 Dec 2026, revised)

Status: proposal for Anders. Nothing built. Every "before" below is the live card from production, fetched on 16 Dec 2026 at each length setting. Every "after" is written by hand to the proposed rules.

## The problem

Today's primers say what a text contains. They do not say **why it exists**: what situation made the author write it, and why this chapter comes where it does and is shaped as it is.

There are two kinds of primer:

| | Book primer | Chapter primer |
|---|---|---|
| Source | Authored per book, static (`app/public/lab/library_2/primer-data/<id>.en.json`) | AI at request time, prompt v4 (`app/src/worker/routes/labChapterNotes.ts`, `primer`), cached for every reader |
| Lengths | One version | Brief, Standard (default), Detailed: the reader's AI length setting |
| Parts | Opening, structure, people, context, notice | "In <book>", "How it's built", "Watch for" |
| Gap | The Bible has one primer for all 66 books, so Galatians has none of its own | No "why": the prompt forbids motives ("Do not invent meaning, motives or symbolism") |

## What changes

1. **A new first beat, "Why it's here"** (in an opening chapter: "Why it opens this way"). It is specific to the chapter: why this chapter, at this point, in this shape. An opening chapter's "why" is mostly the book's own reason for being; a middle chapter's is what it does that the chapters before could not.
2. **"In <book>" becomes the second beat**, shorter: where it sits, what it sets up.
3. **"How it's built" and "Watch for" stay**, with ranges.
4. **A "Words" beat** on Standard (two or three terms) and Detailed (up to five).
5. **Every beat stands on its own.** The reader may know nothing about the book. Introduce people and groups on first mention ("teachers in Galatia", not "the rivals"), and never open with "now" or "after" as if the reader had just read a previous card.
6. **Purpose allowed, invention banned.** An author's purpose or occasion only when the text says it or it is the established reading; anything debated marked "probably" or "is debated". Stories stay spoiler-free: for a novel, "why" is about the author and the book, never what happens next, and the beat is left out when nothing sound is known.

### The three lengths

| Setting | Beats | Length | Today |
|---|---|---|---|
| Brief | Why · How it's built · Watch for | About 50 words, one sentence each | About 50 |
| Standard (default) | Why · In <book> · How it's built · Watch for · Words (2–3) | About 115 words | About 95 |
| Detailed | All five, Words up to five terms | About 200 words | About 130 |

## Galatians

### Galatians: the book primer

#### Before

There is no Galatians primer. A reader who opens the Bible's Primer sees the whole Bible's opening ("A brother kills his brother…") and, for this part of the canon, one structure row:

> **Romans–Revelation · Letters arrive, then a vision.** Letters deal with named communities and their quarrels, bereavements, collections and questions about worship. Revelation begins by addressing churches too, then turns to visions whose beasts, thrones and transformed city draw on a vocabulary the prophets have already given the reader.

Accurate, but it says nothing about Galatians.

#### After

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
> How angry the letter is. It is the only one of Paul's letters to churches with no thanksgiving for its readers at the start. And watch the word "freedom": Paul uses it as the opposite of the law, then insists it is not permission to do anything.
>
> **Words**
> *gospel* (good news) the message about Christ · *the law* the commandments of the Jewish scriptures, here especially circumcision, food laws and festivals · *justified* counted right with God · *flesh* human life on its own terms, not just the body · *Cephas* Peter's Aramaic name

About 330 words.


### Galatians 1 (the opening chapter)

An opening chapter: its "why" is largely the letter's own reason for being written.

#### Brief

**Before** (live, 57 words)

> **In Galatians**
> This opening chapter launches Galatians, establishing Paul's authority before his argument begins.
>
> **How it's built**
> A greeting (verses 1–5) leads into a rebuke over a rival gospel (verses 6–10), then Paul's defense of his gospel's divine origin and early history (verses 11–24).
>
> **Watch for**
> Notice Paul's double curse on any 'different gospel,' and his claim to have avoided Jerusalem's apostles early on.

**After** (46 words)

> **Why it opens this way**
> Other teachers had reached Paul's converts in Galatia and seem to have called his message second-hand. So he opens by showing it came straight from Christ, not from Jerusalem.
>
> **How it's built**
> Greeting (verses 1–5), rebuke and curse on any other gospel (6–10), his own story (11–24).
>
> **Watch for**
> No thanksgiving for the readers, unlike his other letters to churches.

#### Standard (the default)

**Before** (live, 105 words)

> **In Galatians**
> This opens Galatians, Paul's letter defending his gospel. It sets up the whole book's argument by establishing Paul's authority and the crisis of a rival 'good news' troubling the Galatian churches.
>
> **How it's built**
> A greeting and doxology open the letter (verses 1–5). Paul expresses alarm at the Galatians' desertion and pronounces a curse on false gospels (verses 6–10). He then defends his apostleship through his own history: conversion, early isolation from Jerusalem apostles, and later brief visit to Peter and James (verses 11–24).
>
> **Watch for**
> Notice the sharp curse Paul repeats twice against any 'different good news,' and his insistence that his gospel came by revelation, not from men.

**After** (116 words)

> **Why it opens this way**
> Teachers who came after Paul seem to have said his message was second-hand: learned in Jerusalem, then softened to win converts. So a letter about circumcision opens as an autobiography. Paul must first show where his message came from.
>
> **In Galatians**
> The first of two chapters of Paul's own story. They set up the argument from scripture in chapters 3–4.
>
> **How it's built**
> Verses 1–5: a greeting that already claims an apostleship "not from men". Verses 6–10: a rebuke and a double curse. Verses 11–24: persecutor turned preacher, with one short visit to Jerusalem.
>
> **Watch for**
> Where his other letters to churches thank God for their readers, this one goes straight to rebuke.
>
> **Words**
> *gospel* good news · *anathema* "let him be cursed" · *Cephas* Peter

#### Detailed

**Before** (live, 129 words)

> **In Galatians**
> This opens Galatians, a letter distinct from the Corinthian correspondence just read. Paul addresses the Galatian assemblies directly, establishing his authority and the crisis prompting the letter: a rival teaching threatening to replace the gospel he preached to them.
>
> **How it's built**
> Verses 1–5 give the greeting, naming Paul's apostleship and Christ's saving work. Verses 6–10 express astonishment at the Galatians' quick shift to a different gospel and pronounce a curse on those preaching it. Verses 11–24 turn autobiographical, with Paul tracing his gospel's origin by revelation, his past as a persecutor, his call, and his movements through Arabia, Damascus, Jerusalem, and Syria and Cilicia.
>
> **Watch for**
> Notice the double curse in verses 8–9 and the phrase 'not according to man' in verse 11, which frames everything Paul recounts about his own history afterward.

**After** (200 words)

> **Why it opens this way**
> Teachers who reached Galatia after Paul seem to have said his message was second-hand: learned from the apostles in Jerusalem, then watered down to win converts. So before any argument, Paul defends where his message came from. That is why a letter about circumcision starts as an autobiography.
>
> **In Galatians**
> The first of two chapters of Paul's own story. They set up the argument of chapters 3–4: if the message came straight from Christ, no one in Jerusalem can add conditions to it.
>
> **How it's built**
> Verses 1–5: the greeting, already insisting he is an apostle "not from men". Verses 6–10: where his other letters to churches thank God for their readers, this one rebukes them and twice curses any other gospel. Verses 11–24: his story, persecutor turned preacher, three years before he so much as visited Peter, and then only for fifteen days.
>
> **Watch for**
> The timeline. Every "then", "three years" and "fifteen days" is evidence of how little time he spent with the Jerusalem leaders. And verse 20, "I'm not lying": an oath that only makes sense if his account was being questioned.
>
> **Words**
> *gospel* good news · *let him be cursed* (Greek *anathema*) handed over to God's judgment · *Cephas* Peter · *Arabia* the Nabataean kingdom east and south of Damascus


### Galatians 3 (a middle chapter)

A middle chapter: its "why" is what this chapter does that chapters 1–2 could not.

#### Brief

**Before** (live, 43 words)

> **In Galatians**
> After defending his gospel, Paul now argues its theological basis against the law.
>
> **How it's built**
> Rebuke and questions (1–5), Abraham and faith (6–18), then the law's purpose and purpose's end (19–29).
>
> **Watch for**
> The phrase 'justified by faith' and the image of the law as a tutor.

**After** (52 words)

> **Why it's here**
> Teachers in Galatia were telling Paul's converts to be circumcised, probably citing Abraham. Paul answers from Abraham's own story: God counted him righteous for believing, before any law.
>
> **How it's built**
> Four steps: how you received the Spirit (verses 1–5), faith against the law (6–14), a promise older than the law (15–25), all one in Christ (26–29).
>
> **Watch for**
> Paul calls the law a "tutor": in his world, the slave who walked a boy to school, not his teacher.

#### Standard (the default)

**Before** (live, 105 words)

> **In Galatians**
> Paul has defended his gospel and rebuked Peter for hypocrisy over the law. Now he turns to argument, building the theological case for justification by faith that his personal defense has set up.
>
> **How it's built**
> Verses 1–5 open with sharp questions to the Galatians about how they received the Spirit. Verses 6–14 argue from Abraham's faith and scripture about blessing and curse. Verses 15–25 reason from covenant and law as a tutor. Verses 26–29 close with believers' unity and status as Abraham's heirs.
>
> **Watch for**
> Notice the recurring contrast between 'works of the law' and 'hearing of faith,' and the image of the law as a tutor until Christ.

**After** (118 words)

> **Why it's here**
> Other teachers had told the Galatians they must be circumcised, most likely pointing to Abraham, whose covenant with God was sealed by circumcision. After two chapters of his own story, Paul answers with Abraham too, from an earlier page: Abraham "believed God" and was counted righteous, before any law.
>
> **In Galatians**
> The turn from story to argument, after the clash with Peter that ends chapter 2.
>
> **How it's built**
> Verses 1–5: how did you receive the Spirit? Verses 6–14: Abraham's blessing against the law's curse. Verses 15–25: a promise made 430 years before the law. Verses 26–29: all one in Christ.
>
> **Watch for**
> He argues first from what the Galatians themselves experienced, and only then from scripture.
>
> **Words**
> *bewitched* cast the evil eye on · *tutor* the slave who minded a boy · *seed* offspring

#### Detailed

**Before** (live, 146 words)

> **In Galatians**
> Paul has just confronted Peter over faith and the law at Antioch. Now he turns from narrating his own history to arguing doctrine directly with the Galatians, building the case for justification by faith that his confrontation with Peter introduced.
>
> **How it's built**
> Paul opens with sharp rebuke and questions about the Galatians' experience of the Spirit (verses 1–5). He then turns to Abraham as the model of righteousness by faith (verses 6–9), contrasts this with the curse of the law (verses 10–14), and works through the relationship between the promise to Abraham, the law given later, and Christ as the promised seed (verses 15–25). He closes with a statement of unity and sonship in Christ (verses 26–29).
>
> **Watch for**
> Notice the legal image of the law as a 'tutor' and the declaration that in Christ there is 'neither Jew nor Greek, neither slave nor free man, neither male nor female.'

**After** (218 words)

> **Why it's here**
> After two chapters defending his authority, Paul turns to the question itself: must non-Jewish believers be circumcised? The teachers urging it most likely made their case from Abraham: God's covenant with him was sealed by circumcision (Genesis 17), so Abraham's children must be circumcised. Paul does not avoid Abraham. He claims him first, from an earlier page: Abraham "believed God" (Genesis 15:6) before any law or circumcision.
>
> **In Galatians**
> The turn from story to argument. Chapters 1–2 showed where Paul's message came from; chapters 3–4 argue from scripture that it needs nothing added.
>
> **How it's built**
> Verses 1–5 appeal to experience: did the Spirit come by keeping the law or by believing what you heard? Verses 6–14 set Abraham's blessing against the law's curse, through six quotations. Verses 15–25: a promise cannot be changed by a law given 430 years later, so what was the law for? Verses 26–29 end with one people: "neither Jew nor Greek, neither slave nor free man, neither male nor female".
>
> **Watch for**
> How Paul reads "seed" as singular in verse 16, to mean Christ. And verse 28: it is the conclusion of the argument, not a slogan on its own.
>
> **Words**
> *bewitched* cast the evil eye on · *tutor* (Greek *paidagōgos*) the slave who took a boy to school and minded him · *seed* offspring · *justified* counted right with God · *flesh* human effort on its own


## The Manual (Epictetus)

### The Manual: the book primer

#### Before

The current book primer opens:

> Someone insults you, a plan falls apart, a person whose approval you wanted looks elsewhere. Epictetus treats these ordinary injuries as evidence of a dangerous arrangement: your peace depends on things other people can withhold. A former slave, he proposes a discipline severe enough to survive that discovery…

It then has three structure rows ("Sections 1–3 · The opening distinction", "Sections 4–32 · A series of rehearsals", "Sections 33–52 · The difficulty of becoming a student"), two "people" (Judgment, A role), a note that Arrian collected the teaching, and two things to notice. It is good. What it lacks is a plain account of where the book came from and what it was for.

#### After

New parts at the top of the existing primer (the opening, structure and notes stay):

> **Why it was written**
> Epictetus, born a slave around AD 50, taught philosophy at Nicopolis in western Greece after the emperor Domitian expelled philosophers from Rome. He wrote nothing. His student Arrian took down his lectures as the Discourses, and the core of them was condensed into this handbook. *Enchiridion*, its Greek title, means "ready to hand": it was meant to be carried and used in the moment, not studied once.
>
> **What is at stake**
> Whether a person can stay free and calm whatever others do to them. Epictetus says yes, but only if they stop counting as their own anything that can be taken from them, including their body and their reputation.
>
> **Watch for**
> The second person. These are commands, not arguments; the arguments are in the Discourses. And how severe the examples get: a cup, then a child.
>
> **Words**
> *within our control* (Greek *eph' hēmin*, "up to us") · *impression* what appears to the mind before you judge it · *assent* agreeing that an impression is true · *in accordance with nature* as a reasoning person is made to live

About 170 words added.

### Section 1 (the opening section)

An opening section: its "why" is why the handbook starts with this distinction.

#### Brief

**Before** (live, 45 words)

> **In The Manual**
> This opening section sets the book's foundational distinction before any further guidance is given.
>
> **How it's built**
> It defines what lies within and outside our control, then gives a practice for testing impressions.
>
> **Watch for**
> Notice the phrase 'You are an impression, not the reality' and the test of control.

**After** (47 words)

> **Why it opens this way**
> Every later instruction rests on one test, so Epictetus gives it first: is this within my control?
>
> **How it's built**
> The distinction and what follows from it, its price, then a drill for hard moments.
>
> **Watch for**
> The sentence to say to a difficult moment: "You are an impression, not the reality."

#### Standard (the default)

**Before** (live, 76 words)

> **In The Manual**
> This opens the book, laying the foundation the rest will build on: the line between what is and isn't within one's control.
>
> **How it's built**
> The chapter states the core distinction between things within and outside control, then explains the consequences of confusing the two, and closes with a practical exercise for testing impressions against this rule.
>
> **Watch for**
> Notice the phrase "this is nothing to me" and the claim that confusing what belongs to others with your own causes grief.

**After** (109 words)

> **Why it opens this way**
> A handbook for hard moments needs one test that works in seconds. Arrian puts it before anything else: some things are within our control, others are not. The other 51 sections apply it.
>
> **In The Manual**
> The foundation. Section 2 applies it to desire and aversion; the practical exercises begin in section 3.
>
> **How it's built**
> First, the two lists and what happens when you confuse them. Then the price: you cannot half-want freedom and also wealth and power. Last, the drill.
>
> **Watch for**
> What sits on the list of things not ours: the body and reputation, not only possessions.
>
> **Words**
> *impression* what appears to the mind before you judge it · *nothing to me* not my concern

#### Detailed

**Before** (live, 136 words)

> **In The Manual**
> This is the opening section, setting the foundation for everything that follows. It establishes the single distinction the rest of the work builds on, before later sections apply it to grief, desire, insult, and daily conduct.
>
> **How it's built**
> The section opens with a двойной division: what lies within one's control (opinion, impulse, desire, aversion) against what does not (body, reputation, possessions, power). It then explains the consequence of confusing the two, describing the frustration and blame that follow. It closes with a practical instruction: test every impression by asking whether its object is within your control, and dismiss it as 'nothing to me' if not.
>
> **Watch for**
> Notice the phrase 'nothing to me' and the instruction to say to a difficult impression, 'You are an impression, not the reality' — the core practice the rest of the book returns to.

**After** (200 words)

> **Why it opens this way**
> Epictetus wrote nothing. His student Arrian took down his lectures and condensed their core into this handbook, meant to be carried and used in the moment. He opens with the one distinction the lectures return to again and again, because every later section is an application of it: some things are within our control, others are not.
>
> **In The Manual**
> The foundation. Section 2 applies the distinction to desire and aversion; from section 3 the exercises begin, small cases first.
>
> **How it's built**
> First paragraph: the two lists, why what is ours is free and what is not belongs to others, and the grief that follows from confusing them. Second paragraph: the price, since you cannot pursue inner freedom and also wealth and power. Then the drill: name the impression, test it, and if it is not within your control, say "This is nothing to me."
>
> **Watch for**
> How short the first list is: opinions, impulses, desires and aversions. Your body and your reputation are on the other one.
>
> **Words**
> *within our control* (Greek *eph' hēmin*, "up to us") · *impression* what appears to the mind before you judge it · *aversion* turning away from something · *nothing to me* not my concern, not that it does not matter


### Section 3 (a middle section)

A middle section: its "why" is why the training starts here, and this small.

#### Brief

**Before** (live, 49 words)

> **In The Manual**
> Desire and aversion are set aside; now attachment to things and people comes under scrutiny.
>
> **How it's built**
> A principle on remembering a thing's true nature, then two examples: a clay cup and a kiss.
>
> **Watch for**
> Notice the phrase 'it is a clay cup that I love' and its parallel with the kiss.

**After** (43 words)

> **Why it's here**
> Section 1 gave the rule: only your own judgments are truly yours. Here the practice begins, with the smallest case: a cup, before the people you love.
>
> **How it's built**
> One instruction, then two examples rising in difficulty: a clay cup, then a kiss.
>
> **Watch for**
> The same sentence shape for the cup and for the child.

#### Standard (the default)

**Before** (live, 97 words)

> **In The Manual**
> Section 2 narrowed desire and aversion to what lies within control. Section 3 builds on that by applying the distinction to loved things, preparing the reader for later sections on loss and judgment.
>
> **How it's built**
> The chapter opens with a general instruction: remind yourself of the nature of anything pleasing or dear. It then gives two concrete examples, moving from a small object, the clay cup, to a closer attachment, a kissed child or wife.
>
> **Watch for**
> Notice the progression from cup to person, and the phrase 'it is a human being I am kissing' as the hinge of the example.

**After** (118 words)

> **Why it's here**
> Sections 1–2 gave the rule; section 3 starts the practice and says how: "Start with small things." Loss is rehearsed on a cup so the habit is in place before it meets a person.
>
> **In The Manual**
> The first of the rehearsals that run to section 32. Section 4 moves from loss to an outing to the baths.
>
> **How it's built**
> One instruction, remind yourself what a thing is, then two cases, the clay cup and the kissed child or wife, each ending "you will not be disturbed".
>
> **Watch for**
> Whether the second case convinces you as easily as the first. The section is built to make you ask.
>
> **Words**
> *nature* what a thing is, including how it can end · *disturbed* thrown by your own judgment

#### Detailed

**Before** (live, 109 words)

> **In The Manual**
> Section 2 drew the line between desire and aversion and what lies within control. Section 3 continues this early sequence, building a practical habit from that same distinction before the work moves further into daily application.
>
> **How it's built**
> The chapter opens with a general instruction: remind yourself of the nature of anything you love or value. It then moves through two concrete examples, starting small with an object, a clay cup, before moving to a closer case, a kiss given to a child or spouse.
>
> **Watch for**
> Notice the phrase used for the cup and how the same formula is applied to a person; watch how the small example prepares the larger one.

**After** (172 words)

> **Why it's here**
> Sections 1–2 gave the rule; section 3 turns it into training, and says how training works: "Start with small things." Loss is rehearsed on a cup, where it costs nothing, so the habit is in place when it meets a person. In the Discourses (3.24) Epictetus goes further: while kissing your child, say quietly, "Tomorrow you will die."
>
> **In The Manual**
> The first of the rehearsals that run to section 32. Section 4 moves from loss to the irritations of an outing to the baths.
>
> **How it's built**
> One instruction, whenever something pleases you or is dear to you, remind yourself what it is, then two cases in rising order: the clay cup, and the child or wife you kiss. Both end the same way: "you will not be disturbed".
>
> **Watch for**
> The word "nature": a cup is the kind of thing that breaks, a person the kind that dies. Epictetus does not say not to love them.
>
> **Words**
> *nature* what a thing is, including how it can end · *disturbed* thrown by your own judgment of an event, not unfeeling


## Testing the prompt: War and Peace, Book One, chapter 4

A novel chapter: the hardest case, because the reader has not read it yet.

### Today's prompt (v4), live from production

#### Brief (59 words)

> **In War and Peace**
> Still at Anna Pavlovna's soirée, the chapter widens its cast with new arrivals among the assembled guests.
>
> **How it's built**
> Prince Andrei enters and talks with Anna Pavlovna, his wife, and Pierre; then Prince Vasili and Hélène depart amid a private hallway exchange with Princess Drubetskaya.
>
> **Watch for**
> Prince Andrei's weariness toward his own wife, and what exactly Anna Mikhaylovna extracts from Prince Vasili.

#### Standard (95 words)

> **In War and Peace**
> Anna Pavlovna's soirée continues as early chapters introduce the Petersburg aristocracy. This chapter adds new figures to the gathering, widening the cast before the evening's talk and maneuvering develop further.
>
> **How it's built**
> Prince Andrei Bolkonski arrives and exchanges clipped remarks with his wife and Anna Pavlovna, then greets Pierre warmly. Prince Vasili and Hélène depart, pausing for a pointed exchange with him. The chapter closes with Princess Drubetskaya's urgent, persistent plea to Prince Vasili on her son's behalf.
>
> **Watch for**
> Notice Prince Andrei's visible weariness toward his wife, and the bargaining tone of Anna Mikhaylovna's pleading with Prince Vasili.

#### Detailed (134 words)

> **In War and Peace**
> Anna Pavlovna's party is in full swing, her guests arranged into talking groups around the vicomte and the abbé. This chapter adds new figures to the gathering and shows the private business being conducted beneath its social surface.
>
> **How it's built**
> The chapter opens with Prince Andrei Bolkonski's entrance and his cool exchange with Anna Pavlovna and his wife Lise, followed by a warm, contrasting moment with Pierre. It then turns to Prince Vasili's departure with his daughter Hélène, and closes with a long private dialogue in the hall between Prince Vasili and Princess Drubetskaya over a favor for her son.}
>
> **Watch for**
> Notice Prince Andrei's visible boredom with everyone, especially his own wife, against his sudden genuine smile for Pierre. Watch how Princess Drubetskaya shifts between a careworn face and a practiced, pleading smile while pressing Prince Vasili.

### What v4 gets wrong here

These are failures of the prompt, not one-off bad luck. Each one has a cause in the prompt:

| Fault | Example | Cause in v4 |
|---|---|---|
| Tells the chapter's events before you read them | "Prince Vasili and Hélène depart", "Princess Drubetskaya's urgent, persistent plea to Prince Vasili on her son's behalf", "what exactly Anna Mikhaylovna extracts" | The spoiler rule exists, but "How it's built" asks for the chapter's parts "by subject" in the same breath. The model takes subject to mean plot. No example of a story's "How it's built" is given |
| Names without introductions | "Hélène", "Princess Drubetskaya" | Nothing asks for people to be introduced; the model writes for someone who already knows the book |
| One person, two names, no link | "Princess Drubetskaya" in one beat, "Anna Mikhaylovna" in the next | No rule to keep one name per person |
| An empty first beat | "widens its cast with new arrivals", "adds new figures to the gathering" | The beat asks what the chapter "does for the whole" but gives the model nothing to say for a story without spoiling, so it says nothing |
| No "why" | All three | Motives are banned outright ("Do not invent meaning, motives or symbolism") |
| A broken character | "on her son's behalf.}" | JSON debris reaches the reader; the parser does not clean or reject it |
| Wrong language, banned verbs | "двойной" (The Manual), "establishing" (4 of 12 cards) | Same: no check on what comes back |

## Prompt v5 (draft)

Replaces `CHAPTER_NOTES_PROMPTS.primer` and `CHAPTER_NOTES_LENGTH_LINES.primer` in `app/src/worker/routes/labChapterNotes.ts`. Written as instructions to the model; the comments for the code stay as they are.

```text
You write the primer a reader sees just before starting a chapter. It answers, in order: why is this chapter here, where does it sit, how is it built, what should I watch for, and which words will I need. It is not a recap.

THE READER. Assume the reader knows nothing about this book: not its people, its places or its plot. Every beat must make sense read on its own, in any order.
- Introduce every person, group or place on first mention with a short identifying phrase: "Prince Andrei, a young officer", "teachers who came to Galatia after Paul". Never "the rivals", "his friend", "she" without a name already given in that beat or an earlier one.
- One name per person. If the chapter uses two (a first name and a title), use the one the chapter uses most, and give the other once in brackets.
- Never open a beat with "Now", "Here", "Next", "After this" or "Still", as if the reader had just read something else.

BEAT 1, "Why it's here" ("Why it opens this way" for a book's first chapter). Why the author put this chapter at this point, in this shape: what it does that the chapters before it did not. For a first chapter, why the book begins this way, which is largely why the book was written.
- Allowed grounds: what the text itself says, including a narrator's comments; the well-known overall design of the work; for scripture, history and philosophy, the established scholarly account of who wrote it, for whom and why.
- Mark anything debated with "probably", "likely" or "is debated". Never invent a motive, a symbol or a fact.
- For a story, the reason is about the author's design (who is brought in, what kind of scene, what the book needs at this point), never about what happens in this chapter or later.

BEAT 2, "In <book>". Where the chapter sits: "The fourth chapter of…", "The turn from story to argument…". At most one sentence on where things stand at the end of the previous chapter. "<book>" is the single work under WHERE THIS CHAPTER SITS (for the Bible, the biblical book: "In Galatians", never "In The Bible").

BEAT 3, "How it's built". Two to four parts, in order.
- Scripture, philosophy, history, essays, letters, laws: name each part's content and give its range when the text is numbered ("Verses 6–14: …").
- Stories (novels, plays, narrative poems): name each part only by its kind of scene and place: "an arrival in the drawing room", "a departure", "a long private conversation in the entrance hall", "a letter", "a night journey". Never say who leaves, what anyone asks for, decides, gets or learns, or how a scene ends.

BEAT 4, "Watch for". One or two concrete things to notice: a phrase (quoted exactly), an object, a contrast, a habit of speech. For a story, point at something to look at, never at what will happen to it. Good: "How Prince Andrei looks at his wife, and how he looks at Pierre." Bad: "What Anna Mikhaylovna gets from Prince Vasili."

BEAT 5, "Words". Terms in this chapter a modern reader may not know (ranks, institutions, foreign or old words, technical terms), each glossed in at most eight words, as *term* gloss, separated by " · ". Leave the beat out if there are none.

SPOILERS. For a story: nothing that happens in this chapter or later, beyond what its first paragraph sets up (who is present at the start, where and when). Scripture, history, philosophy, essays, letters, laws and poems have no surprise to protect: name their content plainly.

STYLE. Plain, declarative English in the present tense. No praise, no selling, no advice, no morals, no rhetorical questions, no "we" or "us", no balanced flourishes such as "not X but Y". Never use the verbs list, record, document, establish, detail, reveal, examine, explore or delve. English only: no word from any other language unless it is the term being glossed.

BEFORE YOU ANSWER, check every beat: Does it stand alone for someone who has never opened the book? Is every name introduced, and each person called by one name? For a story, does any beat say what happens? Is anything stated that the text and the well-known facts do not support? Any banned verb, any non-English word? Fix what fails, then answer.

Answer with JSON only, nothing around it:
{"beats":[{"title":"Why it's here","text":"…"},{"title":"In …","text":"…"},{"title":"How it's built","text":"…"},{"title":"Watch for","text":"…"},{"title":"Words","text":"…"}]}
```

Length lines (the reader's AI setting; Detailed is the prompt as written):

| Setting | Line added to the prompt |
|---|---|
| Brief | Three beats only: "Why it's here", "How it's built", "Watch for". Each one sentence; at most 25, 20 and 15 words. |
| Standard | All five beats. Why at most 45 words; In at most 25; How it's built at most 30; Watch for at most 25; Words two or three terms. |
| Detailed | All five beats. Why at most 65 words; In at most 40; How it's built at most 50; Watch for at most 40; Words up to five terms. |

Parser changes, so faults never reach the reader (`parseChapterNotesBeats` and the route):
1. Reject a card containing characters outside the edition's script, or stray `{ } [ ]` in text, and retry once.
2. Reject a card containing a banned verb, and retry once.
3. Accept beats only in the five titles above, in order. "Words" is optional; on Brief, only three beats are allowed.

### v5 on War and Peace 1.4

These were written by me, applying the v5 draft above word for word, as a stand-in for the model. The development ban on API spend means I could not run it through the production model (`claude-sonnet-5`). How to run it for real is below.

#### Brief (49 words)

> **Why it's here**
> Tolstoy opens the novel at one Petersburg party to gather the families it will follow; this chapter brings in two more of them.
>
> **How it's built**
> An arrival in the drawing room, a departure, then a long private conversation in the entrance hall.
>
> **Watch for**
> The narrator calling social influence "a form of capital".

#### Standard (126 words)

> **Why it's here**
> War and Peace opens at one evening party in Petersburg, in July 1805, where Tolstoy gathers the families the novel will follow. This chapter brings in two more of the people it will follow, and moves from the drawing room's general talk to private conversation.
>
> **In War and Peace**
> The fourth chapter of that opening party, given by Anna Pavlovna Scherer, a society hostess close to the Empress.
>
> **How it's built**
> An arrival in the drawing room, a departure that interrupts the talk, then a long private conversation in the entrance hall.
>
> **Watch for**
> How Prince Andrei, a young officer, looks at his wife, and how he looks at Pierre. And the narrator calling influence "a form of capital".
>
> **Words**
> *aide-de-camp* a general's personal staff officer · *the Guards* the elite regiments close to the Emperor

#### Detailed (207 words)

> **Why it's here**
> War and Peace does not open on a battlefield. It opens at one evening party in Petersburg, in July 1805, as Russia prepares for war with Napoleon, and Tolstoy uses that evening to bring together the families the novel will follow. This chapter brings in two more of the people it will follow, and moves from the drawing room's talk about Napoleon to conversations held away from it.
>
> **In War and Peace**
> The fourth chapter of the party given by Anna Pavlovna Scherer, a society hostess close to the Empress. Pierre, the awkward young man the hostess was anxious about in chapter 2, is still here.
>
> **How it's built**
> Three movements: an arrival in the drawing room; a departure that interrupts the vicomte's story; then a long private conversation in the entrance hall, away from the guests.
>
> **Watch for**
> How Prince Andrei Bolkonski, a young officer about to leave for the war, looks at his wife and how he looks at Pierre. And the narrator's aside that social influence is "a form of capital that must be spent carefully".
>
> **Words**
> *aide-de-camp* a general's personal staff officer · *the Guards* the elite regiments close to the Emperor · *Kutuzov* the real Russian general given command against Napoleon in 1805 · *benefactor* a patron who does you a favour

### Running v5 for real

To test the prompt rather than my reading of it, run both prompts through the production model on a fixed set of chapters and compare them side by side:

- **Set:** Galatians 1 and 3; The Manual, sections 1 and 3; War and Peace 1.4 and one mid-book battle chapter; Moby-Dick 1; one Shakespeare scene; one own PDF chapter.
- **Settings:** all three lengths, so 9 × 3 × 2 = 54 generations.
- **Tool:** a small script (`app/scripts/primer-eval.mjs`) that builds each request exactly as the Worker does and writes a side-by-side page.
- **Who pays:** it runs in the `Claude (grant)` workflow, which is paid by the grant. It needs you to start it with `@claude` on the PR.
- **Scoring:** each card is checked against the v5 self-check (stands alone, names introduced, no story events, no banned verbs, English only), automatically where possible and by eye for the rest.


## Keeping consecutive primers from repeating

**The risk.** A reader going through War and Peace's first six chapters (all one party) would get six "Why it's here" beats that each open "War and Peace opens at one evening party in Petersburg…". Each card is built to stand alone, so each restates the book's premise.

**The balance.** "Stands alone" means a stranger can follow the card. It does not mean re-explaining the book every time. The premise belongs in the book's first chapter, and briefly in the first chapter of a new book or part. After that, each card opens with what is new in its own chapter.

**How it is implemented:**

1. **A rule in the prompt.** "The reader has very likely read the previous chapter's primer. Restate what the book is only in its first chapter, or in the first chapter of a new book or part. Otherwise open "Why it's here" with what is specific to this chapter: who is new, what changes, what this chapter does that the last one did not. Never begin with the book's title or the words 'This chapter'."
2. **The previous primer as context.** When the previous chapter's primer is already stored (same prompt version and length), the Worker sends its text under PREVIOUS PRIMER, marked "do not repeat its points or wording". It costs one read from the shared store. If none is stored, nothing is sent and nothing waits: there is no chain of generations.
3. **Position facts the Worker already has.** "First chapter of the book", "first chapter of Book Two" and "chapter 4 of 25 in Book One" are sent as facts, so the model knows when restating the premise is right.
4. **Introductions stay per card.** A person is still introduced in a few words on every card ("Prince Andrei, a young officer"), because a reader may jump in anywhere. That costs a few words, not a sentence.

**How it is tested.** The eval generates whole runs of consecutive chapters, in order, so rule 2 is exercised:

- **The runs:** War and Peace Book One, chapters 1–8 (the party, then Moscow); Galatians 1–6; The Manual, sections 1–8; Moby-Dick 1–6.
- **Measured on each run, at Standard length:**
  - identical first three words in the "Why" beat of two chapters: at most one pair per run;
  - word-trigram overlap between consecutive "Why" beats below 15%;
  - the book's premise phrase (for War and Peace, "evening party" or "July 1805") outside the first chapter: zero.
- **Read by eye.** Each run is read straight through as a reader would see it. The automatic measures catch copying; only reading catches a card that says the same thing in other words.

## Faults in today's live cards

These turned up while fetching the "before" cards:

- **A Russian word in an English primer.** The cached Detailed primer for The Manual, section 1, reads "The section opens with a двойной division" ("двойной" means "double"). It is stored and served to every reader at that length. Fix: delete that one stored card so it regenerates, and add a check to the primer parser that rejects text outside the edition's script.
- **Banned verbs get through.** "Establishing" appears in four of the twelve cards, although the prompt bans it. Fix: the same parser check, retrying once on a banned verb.
- **Openings that say nothing.** "This opens Galatians, a letter distinct from the Corinthian correspondence just read." The new "Why" beat replaces this sentence.

## Implementation plan

| Step | What | Who / cost |
|---|---|---|
| 1 | Approve these examples, the beats and the three lengths | Anders |
| 2 | Chapter prompt v5: the beats above, the purpose rule, the length lines for Brief and Standard (`CHAPTER_NOTES_LENGTH_LINES.primer`), the version bump, and tests (`worker.primer.test.ts`, `primerParse.test.ts`) | Claude, code PR |
| 3 | Parser checks: a fixed beat order, Words parsed as terms (as Moby-Dick's canned card already is), rejection of other scripts and banned verbs | Claude, same PR |
| 4 | The new reader's primer card and phone sheet draw the new beats; Words in the existing term style | Claude, code PR |
| 5 | Book primer schema: `why`, `stake`, `words` fields, and a `books` map so the Bible has one primer per biblical book; `parseBookPrimer` and `check-primer-data.mjs` extended; old files stay valid | Claude, code PR |
| 6 | Content: the 66 biblical-book primers and `why` for the other library books, written in the conversation and checked against standard references | Claude, content PRs in batches; Anders reviews samples |
| 7 | Release. The version bump retires every cached chapter primer; each regenerates when first opened | Production model spend: one call per chapter and length opened, shared by everyone after |

To limit step 7's spend, pre-make the most-read books' chapter primers at Standard length in the conversation and ship them as premade summaries, as other books already have.

Cost of this proposal: 12 paid generations to fetch the live "before" cards (Anders approved, 16 Dec).

## Questions for Anders

1. Do the three lengths feel right: about 50, 115 and 200 words?
2. The book primer is one authored version. Should its new "Why" and "What is at stake" show first, with the rest behind "More"?
3. Bible first (66 primers), or the whole library's `why` first?
