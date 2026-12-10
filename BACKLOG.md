# Tinct — Backlog

> **Language scope — 2026-09-21:** English is the current delivery strategy. Danish is no longer a launch, publication, translation, audio, QA or marketing requirement; older Danish tasks below are superseded. Keep future localization straightforward without starting another language rollout. See [the approved language strategy](STRATEGY.md#language-scope). Existing assets and historical findings are preserved; this note does not change shipped behavior.

**Last updated:** 2026-10-20

---

## Now — Google Ads results from our own analytics (added 2026-12-10)

**Google Ads results readable from our own analytics (no Google tag, no new cookies).** Campaign "nofear-shakespeare-2026-12" went live 10 Dec 2026 (US, UK, IE, CA; DKK 100/day; ends 18 Dec, restarts 4 Jan). It lands on `/read/{play}/act-X-scene-Y`, `/read/{play}` and `/shakespeare` with `utm_source=google&utm_medium=cpc&utm_campaign=nofear-shakespeare&utm_term={keyword}&utm_content={adgroupid}-{creative}` plus `gclid`. The brief forbids a Google tag, so first-party `analytics_events` (attribution.ts, analytics.ts) is the only measure. Branch `analytics/ads-nofear-attribution`; queued behind the round-2 reader release; no merge or deploy without Anders's go.

1. **Landing is recorded** (most important): a pageview with attribution fires on the static scene pages and `/shakespeare`, not only once the reader app opens; confirm a row with `payload.attribution.last_touch.utm_term` set.
2. **Events carry attribution:** `scene_view` (second scene in the same `session_id`); `ai_action` per explain/ask with a guest flag; `guest_limit_hit` at the 11th guest action (limit 10 per device, labAccountPrompt.ts); `signup` with utm_* and gclid on the new account (`attr_*` metadata); `trial_started` if Premium starts.
3. **Report** `ads_nofear` (saved SQL view or admin metric), grouped by `utm_term` and by `utm_content`, date-filterable: landings, % of sessions with a second scene, ai_actions per landing, % hitting the guest limit, signups, trials. Targets: ≥40% open a second scene; ≥2 signups per 100 clicks.
4. **Guest-limit prompt:** confirm what the 11th-action prompt offers; if it pushes a free account (which /about says has no AI companion), propose leading with "First month of Premium free, no card" (wording for Anders to approve).
5. **Copy fixes for Anders to approve:** /about lists Explain only under Premium though guests get 10 free actions (suggest "Try 10 explanations free, no sign-up"); the reader meta description says "in modern English beside the original" but phones open in modern English with a toggle.

Privacy: keep withholdAnalytics and no third-party scripts; check privacy.html stays true.

**Paid-traffic plan (agreed 10 Dec 2026, via Anders's Aside agent).** Each builds on its own branch/PR after the design release; no merge or deploy without Anders's go.

- **A. Referral codes (Now).** Every signed-in user gets a personal invite link (e.g. `tinct.app/?ref=CODE`). A new user signing up through it gives both 3 months of Premium; a paying inviter gets their paid period extended or a 3-month credit. Store the referrer on the new account; log `referral_signup` with attribution (trackEvent pipeline). Link in the account menu with a one-line explainer (wording: Anders approves; no AI-written public copy). Abuse guards: one reward per new account, no self-referral (same device or email), cap of about 10 rewarded referrals per inviter per month. *Needs a schema change (referrer + reward ledger) and touches billing: Anders approves the design before build; privacy.html updated.*
- **B. Guest AI limit: check first, then maybe A/B (Now).** (1) From Supabase, aggregate only: the distribution of AI actions per guest device since launch (0, 1, 2, 3, 4–9, 10+), how many hit the 11th-action prompt, and how many of those then signed up. Delivered as read-only SQL for Anders to run (per CLAUDE.md "SQL for Anders"). (2) Report the numbers to Anders with a recommendation; if most guests stop before 3, skip the test. (3) Only with Anders's approval: a sticky per-device 50/50 A/B of 3 vs 10 free guest actions, arm logged on analytics events; compare sign-up rate, day-7 return and second-scene reads per arm.
- **C. Annual-first offer with card, adult pages only (LATER: Feb, waiting for first paid-cohort data; don't start without Anders's go).** On adult landing pages (Stoics, philosophy, novels; not Shakespeare student pages), lead with $50/year, first month free with a card.

## Now — margin reader launch (updated 2026-10-20)

In order. Decisions are in DECISIONS.md (20 Oct rows).

1. **Night run 20→21 Oct** — desktop margin view: place writes back to the account; highlights/notes shared with the normal reader and phone; margin cards stored in the existing chat history; Listen in margin view.
2. **Phone launch to everyone** — today's reader + selection bar, chapter pills, cards (#502), on Anders's go after he tests `?margin=1`.
3. **Margin view as the desktop default** — books in progress keep their layout; newly opened books start in Margin. iPad by width (landscape desktop layouts with Margin default, portrait phone reader with cards).
4. **Notebook in the chapter pill** (phone + desktop): Contents · Notebook, book order with a Recent switch, quiz entries show the reader's own answers.
5. **Aa / t port** (approved mockup claude.ai/artifact/5uCBTerCmkccmf7Xbdx6PV): Aa = Layout, Theme, type, Advanced; t = Chat · Talk, Summarize, Catch me up, Reading settings, Profile.
6. **Talk and Cast in margin view.**
7. **Paste any text** — "+ Add → Paste text": keep formatting from clipboard HTML or Markdown (headings, lists, emphasis, quotes, links); strip page chrome by rule with start/end trim handles; title/author prefilled; stored as a private own book read in margin view with sections, marks, primer and quiz. Proposed: fixed-width allowed only inside pasted preformatted blocks; rule-based clean-up first (AI clean-up later if needed). One privacy-notice line. ~1–2 days.
8. **Library card OCR progress** (ownOcrShelf.ts / library_2).
9. **Later / on request** — phone scroll mode (Advanced: Pages / Scroll, ~2–3 days); page flips in margin view (~1 week); latency measurement vs Gloss; one-tap mutual invite link (needs a privacy line).

---

## What's Built

| Feature | Status |
|---|---|
| 60 books in registry | Done |
| Legacy multi-edition support (including existing Danish assets) | Historical implementation; Danish is not a current delivery requirement |
| Side-by-side reading (paragraph-aligned) | Done |
| AI chat (page-aware, self-aware about Tinct features) | Done |
| Cast (character tracker, spoiler-aware) | Done |
| Highlights (5 colors, cross-edition navigation) | Done |
| Notes & Feed (freeform, from-chat, AI cleanup, timeline) | Done |
| Reading journal (end-of-book AI summary) | Done |
| Chapter reflection prompts | Done |
| Audiobook player (R2-hosted, paragraph-sync, position restore) | Done |
| Book Onboarding v1 (3-step: edition / angle / cast) | Done — being replaced |
| **Feature Tour** (post-signup coachmark walkthrough, 10 steps) | Done (2026-04-29) |
| Dark mode | Done |
| Cross-device sync (Supabase real-time) | Done |
| Auth (email + Google OAuth) | Done |
| Mobile responsive (5-tab nav, tap-to-turn, chapter advance) | Done |
| Stripe billing ($5/mo since 2026-10-05; $3/100 chat packs) | Done |
| 30-day free trial + trial expiry banner + email reminder (Brevo) | Done |
| Subscription management (cancel, resubscribe, message tracking) | Done |
| Deployed to tinct.app | Done |

---

## Current Sprint — Book Onboarding v2 + Landing Page (April 2026)

### Book Onboarding v2 — SHIPPED 2026-04-29

**Goal:** Replace v1's 3-step flow with a 6-step flow that leads with substance ("why this is worth your time today") before asking the user to commit to an edition.

**New flow:**
1. About + Acclaim (verified primary-source endorsements)
2. Why It Still Matters (3 items in calibrated voice)
3. Pick edition (Compare defaults to inverse, not empty)
4. Cast
5. Reading angles (card-pick replaces AngleChat — simpler, free, no AI)
6. Account *(anonymous only)* — Feature Tour fires post-signup

**Status:** Live at https://tinct.app (commit f7b8eeb, version `d1a99346…`).
- [x] Voice calibrated on Niels Lyhne + Notes from Underground
- [x] JSON schema settled (`acclaim`, `whyItMatters`, drop `preReadingChat`)
- [x] All 60 books updated with new schema
- [x] BookOnboarding.tsx refactored — 6-step flow, Compare default = inverse, angle card-pick replaces AngleChat
- [x] CSS for new sections (acclaim, why-matters, angle-skip)
- [x] Build clean, 16/16 guard tests, 14/14 smoke tests
- [x] Deployed to production
- [ ] Acclaim follow-up: apply fact-checked quotes from research agent for the 46 books currently shipping with empty acclaim arrays. Agent was running at end of session.
- [ ] Cleanup: delete dead AngleChat helper + unbuilt manifesto HTML.

**Voice calibration (locked):**
- Lead with what the book deals with (book-focused, descriptive verbs: deals with, asks, follows, traces, casts off)
- ONE brief contemporary line per `whyItMatters` item
- Avoid: first-person plural commentary, aphorisms, "Both. Neither." parallelism, steelman bothsidesing
- Acclaim: primary-source quotes only, fact-checked against Wikipedia + original letters/essays

### Landing page update (NEXT — 2026-04-30)

Anders wants to bring the new onboarding feel to the landing page. Discussion topic for next session.

- [ ] Decide what from book onboarding (acclaim quotes? why-it-matters? aesthetic?) translates to landing
- [ ] Apply new design tokens (teal accent, Playfair / EB Garamond / IBM Plex Mono) if not already
- [ ] Update book count to 60 (currently shows 33)
- [ ] Update pricing references if any are stale

---

## Recently Completed

### Feature Tour ✓ (2026-04-29)
10-step coachmark walkthrough. Mobile + desktop orderings, conditional per tier, fires on first sign-up, replays from Settings.

### Bible Empty-Page Bug ✓ (2026-04-29)
`primaryData` cleared on bookId change so Reader shows spinner instead of stale paragraphs during book-switch.

### Pricing Consolidation ✓ (2026-04-21)
$5/mo references all updated to $3/mo across `TrialBanner.tsx`, `PricingModal.tsx`, `AccountDecision.tsx`, `UsageDashboard.tsx`, `worker.ts`.

### Offline Mode ✓
DownloadManager.tsx + service worker caching.

### Content Expansion (ongoing)
60 public books in `bookRegistry.ts`.

### Android App (IN PROGRESS)
- Capacitor build in `app/android/`
- Play Store listing drafted
- [ ] E-ink optimizations
- [ ] Physical button support for page turning
- [ ] Submit to Play Store

---

## Up Next (after Book Onboarding v2 ships)

### Angle Iteration Chat (NEW — April 2026)
After user picks a reading angle, AI responds with "here's what you might notice with this angle" and iterates over 2-3 turns before lock-in. Free tier gets this specific chat (capped at ~5 messages) as a taste of the AI companion — low cost, high conversion signal. In-book chat remains Premium.

### Account Onboarding manifesto — RETIRED
The unbuilt 6-step manifesto in `Design refs/Account Onboarding.html` is dropped. What we mean by "post-signup onboarding" is the Feature Tour. No further work needed here.

### SEO & Public Launch
- [ ] Meta tags, Open Graph, structured data on landing.html
- [ ] Google Search Console setup
- [ ] Content marketing (book summaries as SEO pages)

### More Languages
- Additional-language rollout deferred; no first expansion language selected. Keep current work localization-ready.
- [ ] EPUB import ("Your book, your way")

### Apple OAuth
- [ ] Apple Developer Program + Supabase config
- [ ] Wire Apple sign-in alongside Google

---

## Backlog (post-launch)

### Flashcards & Spaced Repetition
- [ ] AI-generated flashcards from highlights and notes
- [ ] Spaced repetition scheduler (SM-2)
- [ ] Review UI (card flip, confidence rating)
- [ ] Premium-gated

### Translation Quality
- Retired from the active queue (2026-09-21): Danish translation style guide (5 structural patterns identified from FoR comparison). Future language work needs a new scope decision.
- Retired from the active queue (2026-09-21): Second-pass proofreading prompt for Danish. Future language work needs a new scope decision.
- Retired from the active queue (2026-09-21): German as expansion language. Future language work needs a new scope decision.

### B2B / Education
- [ ] Teacher landing page ("Assign The Odyssey on Tinct")
- [ ] Classroom pricing (per-student)
- [ ] Reading progress dashboard for teachers

### Social & Community
- [ ] Book clubs (shared reading, group highlights)
- [ ] Export highlights/notes as Markdown or PDF
- [ ] Reading statistics

### Additional Features
- [ ] Bionic reading mode
- [ ] 3+ translation comparison
- [ ] Email reminders for reading streaks
- [x] Annual subscription option ($50/year) — checkout + account page, 2026-10-06
