# CMO memory: Tinct marketing state

**Read this first in any marketing, SEO or growth conversation with Anders. Update it at the end of each one** (overwrite stale lines, keep it short). Last updated: 8 Dec 2026.

## How Anders likes to work
- **Plain language, short answers,** a clear recommendation rather than a survey of options. "Explain like I'm 13" when he asks.
- **The Google Ads interface is in Danish:** give click paths with the Danish labels. Answer in Danish when he writes Danish.
- **He wants honesty, including "this is a waste of time".** No AI slop on the site, ever.
- **Spending, pricing and new external services are his decisions.** Code changes go to the coder as paste-ready prompts.

## The goal
**100 fans** (people who read in at least 2 different weeks, or finish a book). Visitors are not the goal. Fans today: **2–5** (as of 18 Nov).

## Live experiments and dates
| What | Status | Next check |
|---|---|---|
| Google Ads "hamlet angles" + "Moby Dick" | Landing on scene/book pages, `utm_term={keyword}` in the campaign suffix, pdf/download negatives, Moby ads without the word "Dick" (appeal rejected). 16–19 Nov: ~DKK 460, 25 real visitors, 3 read ≥ 1 min, 0 accounts. Only "read X online / full text" searches produced readers. | **24 Nov:** screenshot + customer-success numbers. **30 Nov:** decide. Continue only if ≤ DKK 50 per engaged reader; stop at DKK 500 spent with no reader. Recommended: only "read it" keywords, DKK 50/day total. Card payment was declined 18 Nov. **17–23 Nov:** ads ran every day: 67 clicks, 1,280 impressions, avg CPC DKK 14.16, DKK 949. The new SEO landing has been live since ~20 Nov, so ads from 20 Nov test the new pages. Asked customer success for read rates before and after 20 Nov. |
| SEO chapter/scene pages | Live (#838, #839): all books, wave 1 (15 novels) indexed, hubs `/read/shelf/*`. Hamlet 3.1 confirmed indexed 16 Nov. Requested indexing for the top 12 URLs. | **Mid-Dec:** Search Console → which wave 1 pages get impressions; then decide wave 2 (Odyssey first). |
| Bing | Ranks Tinct position 6–8 on 517 queries (19 Nov), 2% click-through. | With the Google check. |

## SEO shipped (live since ~20 Nov, #887; /modern-english #894)
- Book page `/read/{book}` opens on Chapter 1 (option B). Chapter pages: single-column Modern English, Original | Modern | Both switch, "of N", Continue reading. Titles by intent ("Read {Book} online free, in modern English"). Structure pill. Wave 2 indexed (odyssey, oresteia, the-histories, beowulf; master-and-margarita awaits note wording). `/modern-english` hub. llms.txt rewritten.
- Next: Anders requests indexing for key pages; Search Console/Bing review in mid-December.

## Search baseline (7 Dec 2026, from two agent reports Anders shared; claims checked against the live site and repo)
- **Numbers, last 3 months:** Google 7 clicks / 477 impressions / avg position 43.9 / 283 indexed vs 4,530 not; Bing 22 clicks / 1.6K impressions / 271 indexed. Backlinks: Bing sees one referring domain, Google only reddit.com. Copilot citations fell from ~1,700 to ~525 a month.
- **Why citations fell:** the AI summary/themes/cast pages were removed on 5 Oct 2026 (Anders's decision, `DECISIONS.md`). They earned citations but almost no clicks. Both agents recommended bringing them back without knowing this. **Advice given: keep the decision**; never title a page "Summary" without one. Counted facts ("how many chapters") are fine.
- **Verified and worth fixing:** (1) **IndexNow has never run:** the deploy's `indexnow` job skipped on 3 Dec because the `INDEXNOW_KEY` Actions secret is not set. (2) Sitemap: 2,832 URLs, 2,785 with the same lastmod; use real dates. (3) Organization structured data has no `sameAs`; add the social profiles once they exist. (4) Symposium is on a temporary hold and answers 200 + noindex: fine if the hold is long, 503 if it returns within weeks (ask the coder).
- **Authority is the real limit** (position ~44, brand query not first): links from free-book, teacher and homeschool resource lists. "tinct" is also a dictionary word, so skip a "What is Tinct" page.
- **Watch in the mid-Dec review:** GSC still showed the pre-1-Dec state (2,378 discovered-not-indexed). 1,032 Danish URLs joined the sitemap on 1–2 Dec; check whether the Danish chapter pages get indexed or add to the not-indexed pile.

- **SEO priorities given 7 Dec (ranked, awaiting Anders):** (1) earn links: resource-list pitches, a linkable data page (reading hours and difficulty for every book), Danish teachers/media for the nudansk editions, Show HN in January; (2) set `INDEXNOW_KEY` so Bing hears about pages; (3) aim at searches only Tinct answers ("{play} act/scene modern English", "{philosophy or politics text} in plain/modern English") rather than "summary" or bare "read online"; check volumes in Bing's keyword tool before retitling; (4) add no new page types or waves until indexed pages rise above 283; (5) real sitemap dates and `sameAs`. Not doing: summaries, paid SEO tools, a "What is Tinct" page.

## Link outreach, batch 1 (7 Dec 2026, drafted; Anders sends from his own email)
- **Angle:** pages that still send students to No Fear Shakespeare, which SparkNotes now lists under its paid plan ($29.99/yr, sparknotes.com/plus; Anders to confirm on a live No Fear page before sending). Offer `tinct.app/shakespeare` (26 plays, line beside line, no account, no ads). Always disclose: AI-drafted, checked by a separate AI review; paid companion exists.
- **Verified targets (each page checked 7 Dec):** Slippery Rock University guide (sru.libguides.com/english/shakespeare, named English librarian on the page); Lane Community College (libraryguides.lanecc.edu/shakespeare); Ohio Dominican (ohiodominican.libguides.com/shakespeare/sites); Freedom Homeschooling ("Teaching Shakespeare With Free Resources", Mar 2025, plus its "Submit a Free Resource" form; must be free long-term); Open Culture (mail@openculture.com, "Suggest a Link"; low odds, pitch `/modern-english`).
- **Status 8 Dec:** email 1 (Slippery Rock) finalised in Anders's own wording and sent from anders@tinct.app (he asked "what's next" after the final check; confirm). Tone he chose: friendly to No Fear ("a great resource… a free option next to it"), no bashing, Elsinore line, asks for the librarian's honest take first and the listing second, states the 5 USD premium option. Emails 2–5 drafted in the same wording: Lane (library contact form), Ohio Dominican (refdesk@ohiodominican.edu), Freedom Homeschooling (form), Open Culture.
- **Inbound 7 Dec:** Stephanie Liverani (homeschools a 5- and 7-year-old; co-founder of KidMagic, an iPad app of AI stories starring your kids) emailed contact@tinct.app after Anders's X kids post, asking him to try it. Likely an agent: X keyword search, the post's details pulled out, the site footer's contact address, a template. It missed that the post argued for old classics over modern kids' books. Suggested reply: swap feedback (her kids fit the 5–7 read-aloud shelf). Lesson for our own outreach: quote the person's own words, make a small ask, and read the post closely. In Denmark, unsolicited marketing email is restricted, so keep ours few and personal.
- **Rules:** 3 emails a day, first line personal to the page, one follow-up after a week, then stop. Expect about 1 answer in 5. Log replies here.
- **Not done yet:** Danish list (teachers' sites, media) and a second batch of 20 guides.

## /about review (8 Dec 2026, findings given; changes need the coder and a release go-ahead)
Checked live on desktop and phone: the redesigned page (#968) works (demo cycles Explain, Argue, Modern, Listen; phone tabs work; no console errors), pricing and AI wording match what outreach emails say. Proposed changes, ranked: (1) no person behind it: add a short "Who makes Tinct" block (name, photo, two lines, contact), since librarians and teachers click About to judge trust; (2) Free column says "Create a free account" but never "no account needed to read" or "no ads", which the emails promise; (3) nothing for teachers or Shakespeare: add a line and link to `/shakespeare`; (4) browser title says "Modern Classics" (means 20th-century books); (5) phone shows Premium before Free under "Reading is free"; (6) three names for one feature: margin tutor / margin companion / AI companion; (7) footer: social links once the accounts exist, and a link to the Android app the FAQ mentions.

## Proposed focus (1 Dec 2026, awaiting Anders's decision)
**Go where a reading schedule already exists; stop buying one-time visitors.** Evidence: ads (~DKK 1,400, 0 accounts), Reddit (923 views, 0 replies) and X reach people once; the only repeat reading seen is Anders's own three kids.
- **Bet 1: classical/Charlotte Mason homeschool families.** AmblesideOnline's booklists match the young-readers shelf (Pyle's Robin Hood and Hawthorne's Wonder Book Y2, Nesbit Y1–3, Pyle's King Arthur Y5, Church's Odyssey/Iliad Y6). Weekly schedule = fans. Anders-as-dad is the voice. Risk: screen and AI distrust; pitch modern English as help for the parent. Test: 5 families by hand, one book over 2 weeks.
- **Bet 2: teachers, "the free No Fear Shakespeare".** SparkNotes paywalled most No Fear in April 2022 (PLUS $29.99/yr). One class ≈ 25 fans. r/ELATeachers: modmail sent/drafted, else Self-Promotion Friday. Email 10 teachers directly.
- **Stop/hold:** pause Google Ads (rule was ≤ DKK 50 per engaged reader; at 2–3×) unless customer-success numbers say otherwise; no cold Reddit posts; hold Product Hunt/HN. Founders-and-classics research (`research_notes/founders-and-classics/`) feeds Anders's own X posts only.
- **Needs a release go-ahead:** young-readers path as a real tinct.app page (mention matching homeschool years).

## Messaging gaps (2 Dec 2026, proposed; from a review of the founder's own usage, details kept out of the repo)
- **We market the translation; fan behaviour is the conversation.** Lead with the companion ("a tutor at your elbow who knows your page"), translation second. It also reframes AI from "AI rewrote the book" to "AI helps you read the real one".
- **The fan-making feature needs an account, and SEO/ad landing pages never ask for one.** Possible cause of 0 accounts from ads. If extras are still free with a free account until early January, say so in every post.
- **A daily-chapter text creates the daily habit.** The Bible is in the library but absent from marketing; it fits the homeschool bet. Distinctive angle: the tradition's voices (Calvin, Keller, Augustine, the Catholic view) beside the great books. Sensitive and crowded: Anders decides; test with one post first.
- **The barrier is motivation and orientation ("why should I care?", "who is who?"), not hard words.** Abandonment came from boredom. The free reading angle is unmarketed.
- **Own books (EPUB/PDF/papers) never appear in posts**; likely the better hook for the X audience.
- **Caveat:** one reader, the founder. Check against the other fans' companion use (needs Anders's approval).
- **Note:** `STRATEGY.md` records kids editions dropped 2026-03-25; the homeschool bet uses the real children's classics, not simplified editions.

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
- **Launch video** (92s, Suno music: check the licence before posting). 24 Nov advice: post on X/LinkedIn now as a soft "here's what I'm building" (not a big launch), with one ask (reading group / Founding Readers / feedback), tagged link (`utm_source=x&utm_campaign=launch-video`). Measure 7-day return of X visitors vs cold ad visitors. **Hold Product Hunt and Show HN** until ~20 fans, a few testimonials and a return loop. Make a 20–25s cut for Reddit.
- **Young readers path** (30 Nov): illustrated age-by-age page (5–7 read aloud → 8–10 → 10–12 retellings → 13–15 full texts in modern English → 16+), threads Greek myths / Shakespeare / adventure. Draft artifact only: https://claude.ai/artifact/7AEDf8oDewH91dsQy4bLMW. Possible uses: a /try-style parents page, a teacher/homeschool handout, a Pinterest/Reddit (r/homeschool) post. Not live on tinct.app.
- **Content assets (30 Nov–1 Dec):** (1) Young-readers carousel: 5 warm 4:5 cards, public-domain first-edition covers/paintings (X allows 4 images: cards 1–4 in the post, card 5 in the reply). (2) "How hard is it, really?" chart: 51 classics, difficulty (sentence length + uncommon-word share, wordfreq Zipf<3) × reading hours at 250 wpm, computed from repo texts. Finding: Garnett's Dostoevsky is easy, Beowulf hardest, Shakespeare mid. (3) Gutenberg-vs-Tinct X post: Gutenberg is clean text, not scans; disclose AI in the post or first reply.
- **Verified quotes for posts:** Einstein "Dostojewski gives me more than any scientist, more than Gauss!" (Moszkowski 1921); Oppenheimer learned Sanskrit for the Gita; Paul Graham calls Austen "the best novelist of all time"; Jobs "I loved King Lear" (Isaacson, teen years); Tolkien "spent most of my time learning Latin and Greek… Shakespeare (which I disliked cordially)" (letter to Auden 1955); J.S. Mill Greek at 3; Dylan read the Odyssey "in grammar school" (Nobel lecture). **Rejected:** Einstein "fairy tales", Feynman "ornithology", Jobs "afternoon with Socrates" (unchecked).
- **r/ELATeachers post** drafted 1 Dec: "No Fear"-style framing, AI disclosed, links tinct.app/shakespeare, asks two questions. Check the result.
- **X account (2–3 Dec, advice given, awaiting Anders):** rename the Tinct account "Tinct by Anders" with his face (handle stays @tinctapp), bio "Dad of three, reading the classics. Building Tinct, a free way to read them."; personal account keeps the founder story and quote-posts. Don't copy roll-call posts ("show that you exist") from a small account; reply inside other people's instead. Own post idea: "What's the one classic you want to finally read in 2027? Reply with the title and I'll tell you how many hours it takes" (answer from the measured reading times). Late December: launch a January reading group. **Gutenberg post final text** agreed 1 Dec ("One of the coolest facts about the internet…", Epictetus image pair, first reply discloses AI and links /read/the-manual); check whether it went out.
- **More visits (7 Dec, ideas given, awaiting Anders):** he is setting up Instagram, Facebook and X for Tinct and plans daily posts (translations, feature videos). Advice: make one piece a day and post it everywhere, with a tagged link per channel (`utm_source=instagram` etc.). Ranked ideas: (1) short video, original line → modern English, the only format that reaches non-followers from a new account; (2) Pinterest, with the young-readers cards and the difficulty chart as pins (clickable links, homeschool/teacher audience); (3) a "How long does it take to read…?" page built from the measured reading times (facts from data; needs the coder and a release go-ahead; none exists on main); (4) ask for listings on free-book and homeschool resource pages (Open Culture and similar), "the free No Fear Shakespeare" pitch; (5) Facebook groups as himself, not the Page; (6) Show HN in January together with the reading group. Feature videos are the weakest format for strangers: show the book, not the app. Instagram captions have no clickable links, so expect few visits from it.
- **"Why I left" X post:** drafts in `docs/x-post-ideas.md`.
- **SEO tooling:** the OpenSEO method is adapted in `docs/seo-method.md`. Claude SEO plugin (free) suggested for Anders's Mac. DataForSEO only as a $1 test.

## Where the details live
`MARKETING.md` (Reddit rules, review checklist, lessons log §8) · `docs/seo-method.md` (method + SEO strategy, see 'Strategy' section) · `docs/google-ads-plan-2026-11.md` · `docs/seo-chapter-pages-brief-2026-11-16.md` · `docs/x-post-ideas.md` · `GROWTH-PLAN.md` · `STRATEGY.md`
