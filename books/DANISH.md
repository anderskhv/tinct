# Modern Danish (`modern-da`): the standing process

**Opt-in per book (Anders, 15 Dec 2026).** Books are English-only unless the request asks for modern Danish ("also modern Danish"). Then the book gets a reviewed `modern-da` edition next to `modern-en`. No request line, no Danish. This file generalises `books/wip/young-readers-danish/` (TRANSLATION-GUIDE, REVIEW-GUIDE, INTEGRATION) and `books/wip/modern-da-quality-20261102/STYLE.md`; those stay as history. Not covered: Danish narration generation, Danish SEO or marketing (separate assignments). Language scope is in [STRATEGY.md](../STRATEGY.md#language-scope).

## Stages

1. **Gate.** Start only when `modern-en` is accepted and has passed its similarity gate. If modern-en changes later, Danish for the changed paragraphs is redone.
2. **Translate** (content stage, `books/wip/{book}/`).
3. **Check** with `books/tools/check-modern-da.py`.
4. **Independent review** (a separate run) and a review log.
5. **Draft the Danish extras** (onboarding, primer, search titles).
6. **Publish** (the integration step, separately assigned).

## 1. Translating

- Translate paragraph for paragraph from the **accepted modern-en**. The original (and any pinned human translation) only settles meaning and tone. Never start from an older Danish file, a published Danish translation or an earlier machine draft.
- Write every paragraph yourself in the conversation. Never use `books/translate-da.py`, any other script, or any API or outside service that writes the translation. Scripts that only search or check (grep, the checker) are fine.
- Output: a `modern-da` edition file in the same shape as modern-en: `{ "chapters": [{ "number", "title", "paragraphs": ["…"] }], "sections": … }`. One Danish paragraph per English one, same order, same count, so the edition is `aligned: true`.
- Everything in the English paragraph is in the Danish one and nothing else: no summaries, notes, invented clarification, sanitising or dropped clauses. Sentences may be split or joined inside a paragraph; no sentence over 60 words.
- Natural Danish, not translated Danish: avoid English word order and calques. Spelling after Retskrivningsordbogen, startkomma used consistently.
- Speech `»…«`, a quote inside speech `›…‹`. When speech runs over several paragraphs, `»` opens every paragraph and `«` closes only the last. Comma and full stop go inside the closing mark.
- `_italics_` stay on the same words. Line breaks (`\n`) in verse, songs and inscriptions stay, with the same number of lines. Dashes as in modern-en. No English left in, apart from names and terms the glossary keeps.
- Measures: keep exact source quantities. Convert only rough numbers (mile → mil, feet → fod, inches → tommer, "a few yards" → "et par meter"). Money keeps its own unit. Record unit decisions in the glossary.
- Preserve each source claim, argument, image, joke, quotation and deliberate ambiguity, including violence and religious content.
- **Period racial words for Black people** (Anders, 16 Dec 2026, same as his Huckleberry Finn decision of 22 Oct 2026): in `modern-da`, "neger", "negre", "negerdanseren" and similar are rendered "sort / de sorte", and "slave / slaver" where the person is property or on the run. The English editions stay as they are. The rule covers only words for Black people; words for other groups are not covered, so leave them for the native Danish read. Record any case that fits neither rendering in the book's glossary.

### Register

- **Adult books** (philosophy, essays, plays, novels for adults): natural contemporary Danish with fidelity and literary voice. Keep necessary precision: modern syntax must not swap a concept for a vague everyday approximation; fix each key term once in the glossary. Plays must be speakable; keep speaker tags and stage directions. Keep meaningful social differences in character voices; do not flatten everyone to one casual voice.
- **Young readers** (children's and family fiction): a Danish 12-year-old must read it with pleasure and an adult reading it aloud too. Plain words, fairy-tale cadence kept ("Der var engang"), no needless vocabulary barriers. Flag archaic words (hys, græmme, thi, ej, skønt) in context; keep one deliberately only when it is clear and literary.
- Use hr., fru, frøken in narrative and dialogue where natural.

### Address (du/De)

Decide per relationship in the glossary and keep it. Default: du between family, friends, children and in modern-register narration to the reader; De only where the social setting calls for it (servant to master, courtiers, formal strangers in period settings), and then consistently. Do not shift inside a conversation without a reason in the text. Plays need a full-book policy before translating (for example whether Polonius says De to the Queen).

### GLOSSARY.md (per book)

Written before translation, in `books/wip/{book}/GLOSSARY.md`: names and places (kept or Danish), recurring terms, key concepts, titles of address, du/De per relationship, unit decisions. Every translator and reviewer follows it. Names or terms decided later are added with the English beside them; later harmonising decisions go in `HARMONISE.md` and win over the glossary.

## 2. The checker

```
python3 -I books/tools/check-modern-da.py <modern-en.json> <modern-da.json> [chapter ...]
```

Read-only. Per chapter it prints `ch N: ok`, or lists problems: valid JSON, same paragraph count as modern-en, no empty paragraphs or titles, line breaks match, length ratio vs modern-en (flags short paragraphs under 0.7, long over 1.8), English words left in, English quote marks, `»…«` / `›…‹` balance, italics marks. Run it after each chapter, fix every report, and finish only when every chapter prints ok (or a flag is explained in the notes). A pass is necessary, not acceptance: the review still applies.

## 3. Independent review

A separate run (not the translator) reads every Danish paragraph against modern-en, with the glossary, `HARMONISE.md` and the translator's notes. Change a paragraph only for: (1) meaning (mistranslated, left out, added); (2) Danish a Danish editor would not pass (calques, wrong word or preposition, stiff wording, a sentence a reader stumbles on); (3) grammar, spelling, commas; (4) names and terms against the glossary; (5) du/De used against the rules; (6) marks (»…«, ›…‹, italics, dashes, line breaks). Taste alone is no reason; the translator's voice stays. Changing about one paragraph in ten to twenty is normal; if most of a chapter changes, stop and say so.

- Edit the Danish edition in place, one paragraph at a time, JSON kept valid, checker run after each chapter.
- **Review log** `books/wip/{book}/review/{batch}.json`: a list of `{ "chapter", "i", "before", "after", "why" }` for every changed paragraph.
- By hand: no scripts or APIs that rewrite text.
- Final message (at most ten lines): chapters reviewed, changes per kind, checker's last line, open questions as chapter:¶.
- Adult philosophy and high-stakes literary passages also need a source-language check where the Danish rests on an intermediary translation: record which one.
- A reviewer's own pass is not human review. If a native Danish read is still pending, say so in the PR and never describe it as done.

## 4. Danish extras (drafted in `books/wip/{book}/`)

- **Onboarding**: `app/public/data/onboarding/{id}.da.json`, same shape as the English file next to it.
- **Primer**: `app/public/lab/library_2/primer-data/{id}.da.json`, same shape as the English primer.
- **Search titles**: Danish titles readers search by (`localTitles`), carried in `app/src/data/danishTitles.ts`. Use a title Tinct's own Danish text uses or a long-established Danish title; never invent one. A title not certain is left out and listed for Anders.

- **Introduction page**: `app/public/lab/library_2/primer-data/{id}.da.json`, the Danish primer for the introduction page, with Danish suggested prerequisites (same `bookId` links as the English file). The rest of the introduction page (hook, `intro-data`, opening, author flap) stays English; see [README.md](README.md#introduction-page).

In the content stage these are drafts in `books/wip/{book}/`; the files go to `app/public/` in the publish step.

## 5. Publish (integration step)

Model: `books/wip/young-readers-danish/INTEGRATION.md`.

1. Copy the edition to `app/public/data/editions/{id}-modern-da.json`, with the Danish onboarding and primer to their paths above. Paragraph correspondence with `modern-en` is exact, so the edition is `aligned: true`.
2. `app/src/data/bookRegistry.ts`: add to the book's `editions`
   `{ key: 'modern-da', language: 'da', style: 'modern', label: 'Moderne Dansk', aligned: true, hasAudio: false }`.
3. Chapter shards: `node scripts/split-edition-chapters.cjs --write-registry` for the new edition id (`app/public/data/editions-chapters/`, `app/src/data/editionShardRegistry.ts`).
4. `app/scripts/check-book-publication.cjs`: add the book to `NARRATED_EDITIONS` with `['modern-en','original-en','modern-da']` (the book's own edition list), and update its comment.
5. Danish search titles in `danishTitles.ts` (check how the other Danish books carry theirs).
6. Generated files that list editions or languages (library catalogue, `app/public/read/{id}/book.html`, `chapterPages.generated.json`, sitemap, the `/nudansk` list): run the build and let the generators decide; restore sitemap files that change only by date.
7. **Publication switch**: add `'{id}/modern-da'` to `OFFERED_DANISH_EDITIONS` in `app/src/data/editionAvailability.ts` **only with Anders's go-ahead for that book**. Without it the edition ships held.
8. Narration: no recorded Danish audio; Play streams, as for every offered Danish edition.
9. Privacy: no personal-data change.
10. **Danish QA on phone and desktop** before release: open the book in Danish; Compare with Modern English and the original in chapter 1, a middle chapter and the last; every verse paragraph; a reader with Dansk as reading language gets the Danish edition on first open; saved position survives switching editions.

Releases follow the normal rule: ask Anders before each one.
