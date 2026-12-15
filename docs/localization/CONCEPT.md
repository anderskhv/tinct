# Localization: concept, Danish first (30 Nov 2026)

A concept for Anders to decide on. It builds on `docs/danish-plan-2026-10-19.md` and STRATEGY.md "Language scope". Danish is optional; nothing here is approved yet.

## What a Danish reader already gets (main, 30 Nov)

- **Editions:** 70 books in modern Danish (`OFFERED_DANISH_EDITIONS`), up from 4 in October. 116 Danish files exist on disk.
- **A way in:** `/nudansk` lists the Danish books and is in the sitemap. `/nudansk/<Danish title>` opens that book in modern Danish.
- **Reader:** free mode has a **Nudansk** view. Signed-in readers keep their place across languages.
- **Listening:** Danish narration streams in Danish (Grok).
- **Smaller pieces:** a reading-language preference (English, Danish), Danish titles in library search, and Danish dictation.

## What is still English

1. **The companion.** Explain, Simplify and Ask answer in English, even on Danish text. Nothing in the chat prompts sets a reply language.
2. **The interface:** menus, the selection bar, cards, buttons, sign-in and settings. A few thousand strings, written inline, with no copy tables.
3. **Search pages:** the English chapter pages have no Danish counterparts.
4. **Everything outside the reader:** the landing page, Try page, emails, pricing (in USD) and the App Store/Play listing.

## The idea: a language is one setting plus content

- **Treat a language as a package,** not a pile of special cases. One entry per language:
  - **code:** `da`;
  - **edition key:** `modern-da`;
  - **switch label:** Nudansk;
  - **narration voice;**
  - **companion reply language;**
  - **copy table** for the interface;
  - **search slug:** `nudansk`.
- **Adding language three** (Swedish, German) would then mean filling in that entry plus the content work, with no new code paths.
- **The reader's language decides two things together:** the interface copy and the companion's reply language.
- **How the language is chosen:** opening from `/nudansk` or a Danish link sets it, or the reader picks it under Settings → Sprog. It is never guessed from location.
- **Fallback:** English for any string not yet translated.

## Order, smallest first

| Step | What | Size | Why first |
|---|---|---|---|
| 1 | **The companion speaks Danish** on Danish editions and for Danish readers. Simplify gives plain Danish; Define and Explain answer in Danish. | Small (prompt and language plumbing in the Worker) | Biggest gap for the least work. An English answer to a Danish sentence breaks the experience. |
| 2 | **The reader's interface in Danish:** only what a reader touches (top bar, edition switch, selection bar, cards, T menu, end of chapter, free mode, `/nudansk`). Introduce the copy table here. | Medium (about 300 strings) | After step 2 a Danish reader never meets English while reading. |
| 3 | **Danish chapter pages** for search, mirroring the English ones: `/nudansk/<titel>/kapitel-1`. Start with an allowlist of 10 books. | Medium | Search brought our only real readers in English. This tests whether Danish searches do the same. |
| 4 | **Danish entry and account:** Danish sign-in, the welcome email, and `/nudansk` as a Danish landing page. | Medium | Only once steps 1–3 show Danes read. |
| 5 | **Old Danish into modern Danish:** Golden Age texts (Kalliope, Runeberg) with a modern-Danish edition, the way English books get modern English. | Large | A reason to use Tinct that exists only in Danish. Later. |

**Not yet:** DKK pricing, Danish App Store copy, and translating the whole app (settings, admin, social).

## Quality rules (unchanged)

- Every Danish edition and every piece of interface copy gets a native-speaker spot check before it is offered.
- Never claim a human translation. The edition note says it is made with AI, from which source.
- Content is made through the book workflow, with no paid API calls in development.

## How we'll know it's worth more

- **Track separately for visitors who arrive in Danish:** reading 1+ minute, and a third reading day, compared with English.
- **The rule:** if Danish readers do at least as well as English readers after steps 1–3, go on to step 4. If not, stop at step 3; the content stays available either way.

## Decisions for Anders

1. **Reopen Danish as a real scope** in STRATEGY.md, beyond "optional"? Recommendation: yes, for steps 1–3 only.
2. **How much of the interface to translate:** recommendation, only the reading surface (step 2), not the whole app.
3. **How the language is chosen:** recommendation, set by the Danish link or chosen in Settings, never guessed.
4. **Who spot-checks:** Anders, plus one or two Danish readers, one chapter per book and the copy table once.

## Signed-in readers (Anders, 30 Nov)

- **The language follows the book:** reading a Danish edition means Danish screens and Danish AI answers. An English book keeps everything in English, as today. Nothing to set up.
- **Sprog in the T menu:** "Følg bogen" (follow the book, the default), "Dansk" or "English". The choice is saved with the account, so it follows the reader across devices. Store it alongside the existing reading-languages profile setting; if that needs a schema change, ask Anders first.
- **Shown once:** the first time a Danish edition opens after the change, one quiet line: "Tinct taler nu dansk her. Skift under menuen → Sprog." No pop-up.
