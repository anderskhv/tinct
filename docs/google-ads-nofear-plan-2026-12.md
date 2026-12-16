# Google Ads: "No Fear Shakespeare" searches (plan, 8 Dec 2026)

**Goal:** new accounts from students who search for Shakespeare in modern English.
**Status:** proposal; Anders sets it up in Google Ads and decides the spend. The scene-end box (section 7) needs the coder and a release go-ahead.

## 1. What was checked first (live, 8 Dec, as marked internal traffic)

- **Landing pages exist** for every scene of the five plays with scene pages: Hamlet (20 incl. 1.1), Macbeth (27 + 1.1), Romeo and Juliet (24 + prologue), Julius Caesar (17 + 1.1), Othello (14 + 1.1). Act 1 Scene 1 (or the prologue) is the book page `/read/{play}`.
- **The scene page is the right landing:** on desktop it shows Modern English and Shakespeare's original side by side (No Fear's format), on the phone a Modern English | Original switch. Meta description: "…free in modern English beside the original. No sign-up." The reader (`/reader?...`) shows modern English only, so it is the worse landing for this search.
- **The gap for account conversion:** the scene page never asks for an account. Its end reads "Continue reading: Act 3, Scene 2 → / Your place is saved on this device. No account needed." "Continue reading" goes to the next static scene page, so a student can read the whole play without ever being asked. The account asks live only in the reader: the save-place box at a chapter end ("…create a free account, and try the AI companion and audio free for a month") and the account sheet after 10 free AI actions. A scene-page visitor reaches the reader only through Explain/Ask, Primer, Recap or Quiz me.
- **Tracking:** Tinct loads no Google tag (standing privacy commitment: no third-party advertising scripts). Campaign parameters and ad-click IDs are already recorded first-party and covered by `privacy.html`. Accounts per keyword are therefore counted in Tinct's own analytics, not in Google Ads. Google optimises for clicks only.

## 2. Timing

- **Phase 1: Tue 9 Dec – Fri 19 Dec.** School is in session in the US and UK. Learn the click prices, click-through and on-page behaviour.
- **Pause 20 Dec – 4 Jan** (school holidays; searches drop).
- **Phase 2: from Mon 5 Jan,** with the scene-end box live if approved. Judge on cost per account.

## 3. Campaign settings (Danish labels may differ slightly)

Google Ads → **Kampagner** → **+ Ny kampagne** → create without a goal (*Opret en kampagne uden et mål*) → **Søgning**.

| Setting | Value |
|---|---|
| Name | `nofear-shakespeare-2026-12` |
| Networks (*Netværk*) | Google Search only. Untick search partners and the Display Network. |
| Locations (*Lokationer*) | United States, United Kingdom. Location option: **presence**, people in or regularly in those places (not "interest"). |
| Language (*Sprog*) | English |
| Bidding (*Budgettering*) | **Clicks** (Maximise clicks), maximum cost per click **DKK 8**. No conversion goal: Google can't see accounts. |
| Daily budget | **DKK 100** |
| Ad schedule | All day |
| Devices | All |
| Final URL suffix (*Suffiks for endelig webadresse*), campaign level | `utm_source=google&utm_medium=cpc&utm_campaign=nofear-shakespeare&utm_term={keyword}&utm_content={adgroupid}-{creative}` |
| Auto-tagging | On (the click ID is recorded first-party, as the privacy notice says) |
| Ad rotation | Optimise (default) |
| Old campaigns | Pause the earlier "hamlet angles" / "Moby Dick" campaigns if still running, so they don't compete. |

Phase 1 can spend at most about DKK 1,100.

## 4. Ad groups, keywords and landing pages

Phrase match (in quotes). Each keyword without its own URL uses the ad group's default landing page. Each scene keyword gets a **keyword-level final URL**.

### Hamlet (default landing: `https://tinct.app/read/hamlet`)
- `"no fear shakespeare hamlet"`, `"hamlet no fear"`, `"hamlet modern english"`, `"hamlet modern translation"`, `"hamlet translation"`, `"hamlet in plain english"`, `"read hamlet online free"`
- `"hamlet act 1 scene 5"` → `/read/hamlet/act-1-scene-5`
- `"hamlet act 2 scene 2"` → `/read/hamlet/act-2-scene-2`
- `"hamlet act 3 scene 1"` → `/read/hamlet/act-3-scene-1`
- `"hamlet act 3 scene 2"` → `/read/hamlet/act-3-scene-2`
- `"hamlet act 3 scene 4"` → `/read/hamlet/act-3-scene-4`
- `"hamlet act 5 scene 1"` → `/read/hamlet/act-5-scene-1`
- `"hamlet act 5 scene 2"` → `/read/hamlet/act-5-scene-2`

### Macbeth (default: `https://tinct.app/read/macbeth`)
- `"no fear shakespeare macbeth"`, `"macbeth no fear"`, `"macbeth modern english"`, `"macbeth modern translation"`, `"macbeth translation"`, `"macbeth in plain english"`, `"read macbeth online free"`
- Scenes, each → `/read/macbeth/act-N-scene-M`: 1.3, 1.5, 1.7, 2.1, 2.2, 4.1, 5.1, 5.5 (keyword `"macbeth act 1 scene 3"` etc.)

### Romeo and Juliet (default: `https://tinct.app/read/romeo-and-juliet`, the prologue)
- `"no fear shakespeare romeo and juliet"`, `"romeo and juliet no fear"`, `"romeo and juliet modern english"`, `"romeo and juliet modern translation"`, `"romeo and juliet translation"`, `"romeo and juliet in plain english"`, `"romeo and juliet prologue modern english"`
- Scenes → `/read/romeo-and-juliet/act-N-scene-M`: 1.5, 2.2, 3.1, 3.5, 5.3

### Julius Caesar (default: `https://tinct.app/read/julius-caesar`)
- `"no fear shakespeare julius caesar"`, `"julius caesar no fear"`, `"julius caesar modern english"`, `"julius caesar modern translation"`, `"julius caesar translation"`, `"julius caesar in plain english"`
- Scenes → `/read/julius-caesar/act-N-scene-M`: 1.2, 2.1, 3.1, 3.2, 4.3, 5.5

### Othello (default: `https://tinct.app/read/othello`)
- `"no fear shakespeare othello"`, `"othello no fear"`, `"othello modern english"`, `"othello modern translation"`, `"othello translation"`, `"othello in plain english"`
- Scenes → `/read/othello/act-N-scene-M`: 1.3, 3.3, 4.3, 5.2

All scene addresses above were opened on 8 Dec and return 200.

### Negative keywords (campaign level, phrase)
`summary`, `analysis`, `essay`, `themes`, `characters`, `pdf`, `download`, `epub`, `buy`, `amazon`, `price`, `paperback`, `movie`, `film`, `cast`, `tickets`, `sparknotes login`, `sparknotes plus`, `cancel`

Tinct has no summaries (decision of 5 Oct 2026), so "summary" searchers would bounce. Check the search-terms report (*Søgetermer*) every few days and add more.

## 5. Ads (one responsive search ad per ad group)

**Never write "No Fear" in the ad text** (SparkNotes' trademark; as a keyword it is allowed). Don't use keyword insertion, for the same reason. Every claim below is true of the live pages.

**Headlines, the same in every ad group** (each ≤ 30 characters, checked):
- Every Line Beside the Original
- Original Text + Modern English
- Free to Read, No Sign-Up
- No Ads, No Account Needed
- Shakespeare Side by Side
- Scene by Scene, Line by Line
- Ask About Any Line
- One Tap to the Original

**Headlines per play** (add these four):
- Hamlet: Hamlet in Modern English · Read Hamlet Free Online · Stuck on Hamlet? Read This · To Be or Not to Be, Explained
- Macbeth: Macbeth in Modern English · Read Macbeth Free Online · Stuck on Macbeth? Read This · Macbeth, Every Line Explained
- Romeo and Juliet: Romeo & Juliet, Modern English · Read Romeo and Juliet Free · Stuck on Romeo and Juliet? · Romeo and Juliet, Line by Line
- Julius Caesar: Julius Caesar, Modern English · Read Julius Caesar Free · Stuck on Julius Caesar? · Julius Caesar, Line by Line
- Othello: Othello in Modern English · Read Othello Free Online · Stuck on Othello? Read This · Othello, Line by Line

**Descriptions** (each ≤ 90 characters, checked; put the play's name in the first):
1. Read {Play}: each line of Shakespeare beside the same line in modern English.
2. Free to read. No ads, no sign-up. Highlight any line to have it explained.
3. Stuck on a scene? Switch between the original and modern English with one tap.
4. Make a free account to keep your place and notes on your phone and laptop.

**Display path:** `tinct.app/read/{play}` (e.g. path fields `hamlet` / `modern-english`).

## 6. Measuring (Tinct's own analytics, aggregates via customer success)

Filter `utm_campaign=nofear-shakespeare`, split by `utm_term` and `utm_content`:
1. Visitors (should match Google's clicks within ~20%)
2. Read ≥ 1 minute
3. Used Explain/Ask on the scene page, or opened the reader
4. `save_place_prompt_shown` / `save_place_prompt_clicked`
5. **Accounts created** with this campaign
6. Came back in a second week (fan)

**Checks:** Fri 12 Dec (search terms, negatives, click prices) · Fri 19 Dec (phase 1 review, then pause) · Fri 16 Jan (phase 2 decision).

**Rules (proposed; the value of an account isn't known yet):**
- Phase 1 judges engagement, because the scene pages don't ask for an account yet. Keep going if an engaged reader (≥ 1 minute) costs ≤ DKK 50. Stop early if DKK 500 is spent with fewer than 5 engaged readers.
- Phase 2 judges accounts. ≤ DKK 150 per account: double the budget and add plays once they have scene pages. DKK 150–300: keep tuning. > DKK 300 after DKK 1,500 spent: stop.
- Rough expectation: DKK 1,100 buys about 80–200 clicks at DKK 5–14 a click. Without the scene-end box, expect very few accounts (0–3) in phase 1.

## 7. Coder brief: an account box at the end of scene and chapter pages (needs Anders's go-ahead and a release)

> On the public scene pages (`/read/{play}/{scene}`, `src/seo/scenePages.tsx`) and the chapter pages, the end currently reads "Continue reading: … / Your place is saved on this device. No account needed." A signed-out visitor is never asked to create an account, because "Continue reading" goes to the next static page.
>
> Under "Continue reading", for signed-out visitors only, show the reader's save-place box (`LabSavePlaceBox`, same gold tint and wording rules): "You've read {scene} of {play}. Keep your place on every device: create a free account, and try the AI companion and audio free for a month." Button: "Create a free account" → the sign-up sheet / `/sign-in?mode=create`, returning to the next scene. Keep one quiet line under it: "Reading stays free without one." Signed-in visitors (session on the device) see no box.
>
> Fire `save_place_prompt_shown` / `save_place_prompt_clicked` with `moment: 'scene_page'` (or `'chapter_page'`) and the book and chapter ids. Verify end to end that an account created after landing on a scene page with `utm_*` parameters records that campaign on the profile, as the privacy notice describes. No new data, no new third party. Keep the page's text, layout and the "place saved on this device" behaviour unchanged otherwise. Update `check-chapter-pages.mjs` for the new box.

## 8. Not doing

- **No Google tag or conversion upload.** Uploading which clicks became accounts would send reader data to an advertising company, against a standing commitment. That's Anders's decision, and not worth it at this size.
- **No "No Fear" in ad text or on the site.**
- **No Display Network, no search partners.**
- **Later, if phase 2 works:** quote searches ("to be or not to be meaning"), more plays once they have scene pages, Microsoft Ads (Bing) with the same setup.
