# CMO memory: Tinct marketing state

**Read this first in any marketing, SEO or growth conversation with Anders. Update it at the end of each one** (overwrite stale lines, keep it short). Last updated: 7 Dec 2026.

## How Anders likes to work
- **Plain language, short answers,** a clear recommendation rather than a survey of options. "Explain like I'm 13" when he asks.
- **The Google Ads interface is in Danish:** give click paths with the Danish labels. Answer in Danish when he writes Danish.
- **He wants honesty, including "this is a waste of time".** No AI slop on the site, ever.
- **Spending, pricing and new external services are his decisions.** Code changes go to the coder as paste-ready prompts.

## The goal
**100 fans** (people who read in at least 2 different weeks, or finish a book). Visitors are not the goal. Fans today: **6 outside the family** (regulars, 7 Dec), about 5 dormant. Readers outside the family: ~98 h since Sept, ~31 h since the launch, two thirds of it from one reader.

## What the data says (7 Dec 2026, customer-success stream)
- **The bottleneck is visits from people looking for a specific book.** About 1 in 3 people who read for 3+ minutes come back, but organic visits are 6–15 a day. Blended, ~1.5% of visitors become regulars.
- **Intent channels make readers, feeds don't.** X launch (25 Nov): 52 visitors, 14 sign-ups (offer-driven), **0 second-day readers**. Loyal readers came from Bing, a Google ad for that title, and ChatGPT (`utm_source=chatgpt.com` is added by ChatGPT itself).
- **Paid ads paused (Anders, ~26 Nov).** Hamlet ads drew bot-like bursts; Moby-Dick produced one regular.
- **The library is not the bottleneck:** library entrants read as often as direct reader entrants (6% read 3+ min). Phone library weighs ~4 MB; a diet brief was given 7 Dec.
- **Return window is 3 days:** 16 of 19 returners came back within 1–3 days.
- **Email consent box restored 2 Dec (#958);** before that only 1 of 54 November accounts could be emailed.

## Acceleration plan (7 Dec 2026)
1. **Founder outreach, daily:** 2–3 replies to "I'm stuck on X" threads (r/classicliterature, r/books, r/EnglishLearning, r/Stoicism, r/Kierkegaard), with disclosure and `utm_source=reddit`.
2. **Get listed where people look for free classics:** "alternatives to SparkNotes / No Fear Shakespeare" lists, free-ebook and open-education resource lists, AlternativeTo. Each listing is also a backlink.
3. **Teachers and course leaders:** 20 personal emails a week to people who set Plato, Shakespeare, Dostoevsky or Homer; `utm_source=teacher`.
4. **Intent-only paid test, brought forward if Anders agrees:** Bing/Microsoft Ads and Google "read X online" keywords only, landing in Chapter 1, small daily cap.
5. **Weekly check:** ask ChatGPT/Perplexity "read X in modern English free" for 10 books; note where Tinct appears.
6. **Measure one number weekly:** visits from search and AI, and how many read on a second day.

## Live experiments and dates
| What | Status | Next check |
|---|---|---|
| Google Ads "hamlet angles" + "Moby Dick" (**paused ~26 Nov**) | Landing on scene/book pages, `utm_term={keyword}` in the campaign suffix, pdf/download negatives, Moby ads without the word "Dick" (appeal rejected). 16–19 Nov: ~DKK 460, 25 real visitors, 3 read ≥ 1 min, 0 accounts. Only "read X online / full text" searches produced readers. | **24 Nov:** screenshot + customer-success numbers. **30 Nov:** decide. Continue only if ≤ DKK 50 per engaged reader; stop at DKK 500 spent with no reader. Recommended: only "read it" keywords, DKK 50/day total. Card payment was declined 18 Nov: Anders to fix. |
| SEO chapter/scene pages | Live (#838, #839): all books, wave 1 (15 novels) indexed, hubs `/read/shelf/*`. Hamlet 3.1 confirmed indexed 16 Nov. Requested indexing for the top 12 URLs. | **Mid-Dec:** Search Console → which wave 1 pages get impressions; then decide wave 2 (Odyssey first). |
| Bing | Ranks Tinct position 6–8 on 517 queries (19 Nov), 2% click-through. | With the Google check. |
| AI search (3 Dec 2026, PR waiting for release) | `llms-full.txt` now lists every live book (122: author, URL, structure, source, editions, Danish page, audio), generated at each build from the sitemap's book list; IndexNow pings Bing (which ChatGPT Search and others read) after every green deploy, once the `INDEXNOW_KEY` Actions secret is set (same value as the Worker secret). Save-place boxes now offer "try the AI companion and audio free for a month". | After release: confirm the deploy's `indexnow` job ran (or add the secret); watch `save_place_prompt_clicked` and sign-ups from the boxes for 2 weeks. |
| SEO allowlist, wave 3 (1 Dec 2026) | Anders's Search Console audit: the Histories' 1,524 chapter pages were about half the sitemap with zero impressions, and "Discovered – currently not indexed" had spiked to 2,377. The Histories' chapter pages left the allowlist (its book page stays indexed; the Ancient History hub turns noindex). Added: Ivan Ilyich (Maude translation dated 1935) and wave 3, chosen because they already get page-1 impressions: Art of War, Gilgamesh, The Prince, The Awakening, Federalist Papers (its note waits for Anders), Descartes' Meditations, Antigone, Medea, Nicomachean Ethics. Sitemap 3,099 → 1,800 URLs. | **Re-check GSC in 2–4 weeks** (mid–late Dec): not-indexed count, impressions on the new chapter pages. |

## Briefs waiting for the coder (check whether shipped)
- **Allowlist:** odyssey, oresteia, the-histories, master-and-margarita, beowulf. Structure line "38 chapters" on book pages, "Chapter N of total" on chapter pages, plain-HTML chapter lists.
- **Titles by intent:** "Read {Book} online free" on the first chapter, "all N chapters" on the book page. Curly quotes in the modern column. "Continue reading" at the end of chapters.
- **`/modern-english` hub** listing every modern edition.
- **Search landing (decided 19 Nov: option B):** the book page `/read/{book}` opens straight into Chapter 1 text; chapter-1 URL canonical to the book page; the cinematic hero stays in library/app.
- **Chapter pages (approved mockups 19 Nov):** single column Modern English by default; desktop switch `Original | Modern | Both` in the top bar (italic serif, approved exception); phone `Modern English | Original` under the heading; Shakespeare keeps side by side on desktop; "Chapter N of total"; "Continue reading" + "Your place is saved on this device" (only if true); edition note now says "The original is one tap away". Brief given in chat 19 Nov; not shipped yet.

## Decisions made (do not reopen)
- Publish modern-English text openly as crawlable HTML, by allowlist waves.
- **Edition note wording is fixed:** "drafted with AI from {translator}'s public-domain translation ({year}), then checked by a separate AI review…". Never claim human review.
- No AI summaries, FAQs or "themes" pages. Facts counted from data are fine.
- **Headline:** "No text is beyond you." Subheading built on "Read the books you thought were too hard, with help right on the page…"
- Keep the name Tinct for now (rename explored: no candidate Anders loved; the naming-story research is in `reports/Tinct naming story.md`).

## Ads test planned
- January, after the new landing ships: one "read-online" campaign, 8–10 books (one ad group each, chosen from Bing keyword volumes), landing in Chapter 1, DKK 50/day, ~DKK 700. Success: ≥ 25% read ≥ 1 min; rank books by cost per engaged reader. Needs: Anders sends Bing Keyword Research volumes for 15–20 candidates.

## Open ideas, not yet done
- **Founding Readers** (first 100 get Premium free for a year, in exchange for feedback). Pricing decision, pending.
- **Talk to the 2–5 fans:** why they came back, what nearly stopped them, who else they know.
- **First reading group** ("Hamlet in 4 weeks" or "Odyssey in 6 weeks"); 3–5 book clubs; teachers and homeschool groups; LinkedIn.
- **Launch video** (92s, Suno music: check the licence before posting). Post on Anders's X and LinkedIn as the reveal. Make a 20–25s cut for Reddit.
- **"Why I left" X post:** drafts in `docs/x-post-ideas.md`.
- **SEO tooling:** the OpenSEO method is adapted in `docs/seo-method.md`. Claude SEO plugin (free) suggested for Anders's Mac. DataForSEO only as a $1 test.

## Where the details live
`MARKETING.md` (Reddit rules, review checklist, lessons log §8) · `docs/seo-method.md` (method + SEO strategy, see 'Strategy' section) · `docs/google-ads-plan-2026-11.md` · `docs/seo-chapter-pages-brief-2026-11-16.md` · `docs/x-post-ideas.md` · `GROWTH-PLAN.md` · `STRATEGY.md`
