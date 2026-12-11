-- Ads campaigns: every utm_campaign side by side (nofear-shakespeare, adult-classics, ...), from Tinct's own
-- analytics_events (no Google tag). Read-only; changes no data; safe to run any number of times.
-- Set the two dates in `params`; set `only_campaign` to one campaign's name to see only it, or leave it NULL.
-- Same definitions as the admin dashboard (app/src/utils/adsReport.ts):
--   landing        a tab session with a pageview whose stored touch names the campaign
--   second scene   the session showed 2+ distinct scenes/chapters (static pageviews' book+chapter, the reader's scene_view)
--   ai_actions     ai_action rows in landing sessions;  guest limit: sessions with anon_limit_reached
--   signups        devices with a campaign signup_completed row (a signup starts the 30-day Premium trial)
-- One row per campaign (by = 'campaign'), then per campaign by keyword (utm_term), ad (utm_content) and landing page
-- (the touch's path and its book, e.g. /library?book=odyssey). Tinct's own testing (payload.internal) is left out.
WITH params AS (
  SELECT timestamptz '2026-12-10' AS from_at, timestamptz '2027-02-01' AS to_at, NULL::text AS only_campaign
), rows AS (
  SELECT e.session_id, e.created_at,
         e.payload->'attribution'->'last_touch'->>'utm_campaign' AS campaign,
         CASE WHEN e.event_type = 'event' THEN e.payload->>'type' ELSE e.event_type END AS name,
         COALESCE(e.payload->>'device_id', e.session_id) AS device,
         e.payload,
         COALESCE(NULLIF(e.payload->'attribution'->'last_touch'->>'utm_term', ''), '(none)') AS term,
         COALESCE(NULLIF(e.payload->'attribution'->'last_touch'->>'utm_content', ''), '(none)') AS content,
         CASE WHEN e.payload->'attribution'->'last_touch'->>'landing_path' LIKE '/%'
           THEN split_part(e.payload->'attribution'->'last_touch'->>'landing_path', '?', 1)
             || COALESCE('?book=' || substring(e.payload->'attribution'->'last_touch'->>'landing_path' FROM '[?&]book=([^&#]*)'), '')
           ELSE '(none)' END AS landing
  FROM public.analytics_events e, params p
  WHERE e.created_at >= p.from_at AND e.created_at < p.to_at
    AND COALESCE(e.payload->'attribution'->'last_touch'->>'utm_campaign', '') <> ''
    AND (p.only_campaign IS NULL OR e.payload->'attribution'->'last_touch'->>'utm_campaign' = p.only_campaign)
    AND COALESCE((e.payload->>'internal')::boolean, false) = false
), sessions AS (
  SELECT campaign, session_id,
         (array_agg(term ORDER BY created_at))[1] AS term,
         (array_agg(content ORDER BY created_at))[1] AS content,
         (array_agg(landing ORDER BY created_at))[1] AS landing,
         bool_or(name = 'pageview') AS landed,
         count(DISTINCT CASE
           WHEN name = 'pageview' AND payload ? 'book' AND payload ? 'chapter' THEN (payload->>'book') || ':' || (payload->>'chapter')
           WHEN name = 'scene_view' THEN (payload->>'book_id') || ':' || (payload->>'chapter')
         END) AS scenes,
         count(*) FILTER (WHERE name = 'ai_action') AS ai_actions,
         bool_or(name = 'anon_limit_reached') AS hit_limit
  FROM rows GROUP BY campaign, session_id
), signups AS (
  SELECT DISTINCT ON (campaign, device) campaign, device, term, content, landing
  FROM rows WHERE name = 'signup_completed' ORDER BY campaign, device, created_at
), keyed AS (
  SELECT campaign, 'campaign' AS by, 'All' AS key, scenes, ai_actions, hit_limit FROM sessions WHERE landed
  UNION ALL SELECT campaign, 'keyword', term, scenes, ai_actions, hit_limit FROM sessions WHERE landed
  UNION ALL SELECT campaign, 'ad', content, scenes, ai_actions, hit_limit FROM sessions WHERE landed
  UNION ALL SELECT campaign, 'landing', landing, scenes, ai_actions, hit_limit FROM sessions WHERE landed
), grouped AS (
  SELECT campaign, by, key, count(*) AS landings, count(*) FILTER (WHERE scenes >= 2) AS second_scene,
         sum(ai_actions) AS ai_actions, count(*) FILTER (WHERE hit_limit) AS hit_limit
  FROM keyed GROUP BY campaign, by, key
), signup_counts AS (
  SELECT campaign, 'campaign' AS by, 'All' AS key, count(*) AS signups FROM signups GROUP BY campaign
  UNION ALL SELECT campaign, 'keyword', term, count(*) FROM signups GROUP BY campaign, term
  UNION ALL SELECT campaign, 'ad', content, count(*) FROM signups GROUP BY campaign, content
  UNION ALL SELECT campaign, 'landing', landing, count(*) FROM signups GROUP BY campaign, landing
)
SELECT COALESCE(g.campaign, s.campaign) AS campaign, COALESCE(g.by, s.by) AS by, COALESCE(g.key, s.key) AS key,
       COALESCE(g.landings, 0) AS landings,
       round(100.0 * COALESCE(g.second_scene, 0) / NULLIF(g.landings, 0), 1) AS pct_second_scene,
       round(1.0 * COALESCE(g.ai_actions, 0) / NULLIF(g.landings, 0), 1) AS ai_actions_per_landing,
       round(100.0 * COALESCE(g.hit_limit, 0) / NULLIF(g.landings, 0), 1) AS pct_guest_limit,
       COALESCE(s.signups, 0) AS signups,
       round(100.0 * COALESCE(s.signups, 0) / NULLIF(g.landings, 0), 1) AS signups_per_100
FROM grouped g FULL JOIN signup_counts s ON s.campaign = g.campaign AND s.by = g.by AND s.key = g.key
ORDER BY CASE COALESCE(g.by, s.by) WHEN 'campaign' THEN 0 WHEN 'keyword' THEN 1 WHEN 'ad' THEN 2 ELSE 3 END,
         campaign, landings DESC, key;
