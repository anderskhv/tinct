# Guest AI usage check (backlog item B, 11 Dec 2026)

Question from Anders: how many AI actions does a signed-out device use, and how
many devices hit the free limit and then sign up? Is a 3-vs-10 free-action A/B
worth running? This is a report only. No A/B is built.

The query below has not been run: agents do not read production analytics
without Anders's go-ahead for the task (AGENTS.md, Privacy). Anders runs it.

## Where the data is

| What | Where | Notes |
|---|---|---|
| Signed-out AI gate | `app/src/lab/labAccountPrompt.ts` `gateLabAiAction` | 10 free actions per device (`LAB_FREE_AI_ACTIONS`), counted in the browser under `tinct:lab-ai-actions`. Chat, Explain, the library assistant and Free mode share it. |
| First AI use | `analytics_events`, `payload->>'type' = 'ai_first_use'` | Once per device, with `signed_in`. |
| Limit reached | `analytics_events`, `payload->>'type' = 'anon_limit_reached'` | Every blocked attempt, so it means the device used all 10 and then tried again. Library recaps send it with `feature = 'recap'`. |
| Device | `analytics_events.payload->>'device_id'` | Stays the same through the first sign-in on that device (`reconcileLabDeviceIdentity`), so the guest rows and the new account's rows share it. |
| Each AI call by a guest | `ai_usage_events` with `user_id is null` | Keyed by `guest_key`, a keyed hash of the IP, not the device (#991, #998, #1001 count real cost against the daily guest ceiling here). |

**What we cannot know exactly.** No event is sent for each guest AI action, so
analytics cannot tell a device that used 2 actions from one that used 7. The
query gives two views:

1. **Per device (analytics):** 0 actions, 1 to 10 actions, and "used all 10 and
   tried again". Exact for these three groups.
2. **Per guest key (AI ledger):** the full buckets 1, 2, 3, 4-9 and 10+. A key is
   an IP, not a device: a phone that changes networks counts as several keys, and
   people behind one network count as one. Treat this as the shape of the curve,
   not exact counts. Rows are calls, not gated actions (a Talk session is one row;
   Explain calls before 11 Oct 2026 include prefetches, which got their own
   feature name, `explain_speculative`, that day).

Bucket 0 exists only in view 1: a key with no AI calls has no ledger rows.

If the answer needs exact per-device buckets, the smallest fix is one event,
`anon_ai_action` with the device's new count, sent from `gateLabAiAction`. That
needs no new data category (the count is already on the device) but would
need a line in the funnel event list. Not built.

## The query (read only, counts only)

Supabase SQL editor: https://supabase.com/dashboard/project/yazjyiqsxjystvpkyouk/sql/new

It reads `analytics_events`, `ai_usage_events`, `auth.users`, `profiles` and
`reader_profiles`, changes nothing and is safe to run any number of times. The
output is counts only: no device ids, guest keys, user ids or emails. Tinct's own
checks (`internal`), test accounts (`profiles.is_test`) and internal accounts
(`reader_profiles.internal`) are left out. Change `since` to move the start
(default: 6 Oct 2026, when the 10-action gate and its events shipped).

```sql
-- Guest AI usage check. Read only; counts only.
with params as (
  select timestamptz '2026-10-06 00:00:00+00' as since
),
ev as (
  select e.created_at, e.user_id, e.payload->>'device_id' as device,
         e.payload->>'type' as type, e.payload->>'signed_in' as signed_in
  from public.analytics_events e, params p
  where e.created_at >= p.since
    and e.payload ? 'device_id'
    and e.payload->>'device_id' not like 'server-%'
    and coalesce(e.payload->>'internal', 'false') <> 'true'
),
real_accounts as (
  select u.id, u.created_at
  from auth.users u
  left join public.profiles pr on pr.id = u.id
  left join public.reader_profiles rp on rp.id = u.id
  where not coalesce(pr.is_test, false) and not coalesce(rp.internal, false)
),
guest_devices as (
  select device,
         min(created_at) as first_seen,
         bool_or(type = 'ai_first_use' and signed_in = 'false') as used_ai,
         min(created_at) filter (where type = 'anon_limit_reached') as first_limit_at
  from ev
  where user_id is null
  group by device
),
-- A new account first seen on a device: signed up there.
device_signups as (
  select ev.device, min(a.created_at) as account_created
  from ev
  join real_accounts a on a.id = ev.user_id
  group by ev.device, a.id
),
guest_outcome as (
  select g.*,
         case when g.first_limit_at is not null then 'hit limit (10 used, tried again)'
              when g.used_ai then 'used AI, did not hit limit (1-10)'
              else 'no AI (0)' end as grp,
         exists (select 1 from device_signups s where s.device = g.device and s.account_created >= g.first_seen) as signed_up,
         exists (select 1 from device_signups s where s.device = g.device and s.account_created >= g.first_limit_at) as signed_up_after_limit,
         exists (select 1 from device_signups s where s.device = g.device and s.account_created >= g.first_limit_at
                   and s.account_created < g.first_limit_at + interval '1 day') as signed_up_within_1d,
         exists (select 1 from device_signups s where s.device = g.device and s.account_created >= g.first_limit_at
                   and s.account_created < g.first_limit_at + interval '7 days') as signed_up_within_7d
  from guest_devices g
),
guest_keys as (
  select u.guest_key, count(*) as calls
  from public.ai_usage_events u, params p
  where u.created_at >= p.since
    and u.user_id is null
    and u.guest_key is not null
    and u.guest_key not in ('warm', 'check')
    and u.feature in ('chat', 'explain', 'librarian', 'recap', 'chapter_notes', 'catch_up', 'lab_chat', 'talk')
  group by u.guest_key
)
-- 1. Per device: AI use groups, and sign-up rate in each
select 1 as part, 'devices by AI use' as section, grp as bucket,
       count(*) as n,
       count(*) filter (where signed_up) as signed_up,
       round(100.0 * count(*) filter (where signed_up) / nullif(count(*), 0), 2) as signup_pct
from guest_outcome group by grp
union all
-- 2. Hit the limit, then signed up
select 2, 'limit then signup', 'hit limit', count(*), null, null from guest_outcome where first_limit_at is not null
union all
select 2, 'limit then signup', 'signed up after the limit (any time)', count(*) filter (where signed_up_after_limit), null,
       round(100.0 * count(*) filter (where signed_up_after_limit) / nullif(count(*), 0), 2)
from guest_outcome where first_limit_at is not null
union all
select 2, 'limit then signup', 'within 1 day', count(*) filter (where signed_up_within_1d), null,
       round(100.0 * count(*) filter (where signed_up_within_1d) / nullif(count(*), 0), 2)
from guest_outcome where first_limit_at is not null
union all
select 2, 'limit then signup', 'within 7 days', count(*) filter (where signed_up_within_7d), null,
       round(100.0 * count(*) filter (where signed_up_within_7d) / nullif(count(*), 0), 2)
from guest_outcome where first_limit_at is not null
union all
-- 3. Per guest key (IP-based): AI calls in buckets 1, 2, 3, 4-9, 10+
select 3, 'guest keys by AI calls',
       case when calls = 1 then '1' when calls = 2 then '2' when calls = 3 then '3'
            when calls between 4 and 9 then '4-9' else '10+' end,
       count(*), null, round(100.0 * count(*) / nullif(sum(count(*)) over (), 0), 2)
from guest_keys
group by 3
union all
-- 4. Volume: AI-using guest devices per week, for the sample size below
select 4, 'volume', 'AI-using guest devices per week',
       round(count(*) filter (where used_ai) / greatest(1, extract(epoch from now() - (select since from params)) / 604800))::bigint,
       null, null
from guest_outcome
order by part, bucket;
```

## Should we run a 3-vs-10 A/B?

The test would compare signed-out devices that get 3 free actions with those
that get 10, on **sign-up rate among devices that use AI at least once**
(secondary: paid conversion, guest AI cost per device).

Read the results in this order:

1. **Does the 3 cap ever bind?** Take the share of guest keys in buckets 4-9 and
   10+ (part 3). If fewer than about 20% of AI-using guests go past 3 actions,
   a 3 cap changes nothing for 80% of the test, the effect is diluted to
   almost nothing, and the test is not worth running. Lowering the limit would
   then save little cost either.
2. **Does the wall convert?** Compare "signed up after the limit" (part 2) with
   the sign-up rate of "used AI, did not hit limit" (part 1). If devices that hit
   the wall sign up at several times the rate of those that stop earlier, an
   earlier wall may convert more of them, and the A/B is worth a look. If the
   rates are close, the wall is not what makes people sign up; leave it at 10.
3. **Is there enough traffic?** With baseline sign-up rate p among AI-using
   guest devices, the devices needed per arm to detect a 25% relative lift
   (two-sided 5%, 80% power):

   | Baseline p | Lift to | Devices per arm | Both arms |
   |---|---|---|---|
   | 2% | 2.5% | ~13,800 | ~27,600 |
   | 4% | 5% | ~6,700 | ~13,500 |
   | 10% | 12.5% | ~2,500 | ~5,000 |
   | 20% | 25% | ~1,100 | ~2,200 |

   Formula: n = (1.96 + 0.84)^2 x [p1(1 - p1) + p2(1 - p2)] / (p2 - p1)^2. If only
   a share s of devices would ever pass 3 actions, the visible lift shrinks by s
   and the devices needed grow by about 1 / s^2 (s = 0.3 means about 11 times
   more). Divide the "both arms" figure by the weekly volume (part 4): more than
   about 8 weeks is too long to be worth it at today's traffic.

**Recommendation rule.** Run the A/B only when all three hold: at least 20% of
AI-using guests pass 3 actions, devices that hit the wall sign up at least twice
as often as those that stop earlier, and the needed sample (adjusted for s)
fits in 8 weeks of traffic. Otherwise keep 10, and look at the wall's wording
and timing instead. With paid traffic starting, re-run the query a month after
the first campaign: paid visitors may use AI differently from search visitors.
