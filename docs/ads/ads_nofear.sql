-- ads_nofear: the Google Ads campaign "nofear-shakespeare", from Tinct's own analytics_events (no Google tag).
-- Read-only; changes no data; safe to run any number of times. Set the two dates in `params`.
-- Same definitions as the admin dashboard (app/src/utils/adsReport.ts):
--   landing        a tab session with a pageview whose stored touch names the campaign
--   second scene   the session showed 2+ distinct scenes/chapters (static pageviews' book+chapter, the reader's scene_view)
--   ai_actions     ai_action rows in landing sessions;  guest limit: sessions with anon_limit_reached
--   signups        devices with a campaign signup_completed row (a signup starts the 30-day Premium trial)
-- Grouped by keyword (utm_term) and by ad (utm_content); Tinct's own testing (payload.internal) is left out.
WITH params AS (
  SELECT timestamptz '2026-12-10' AS from_at, timestamptz '2026-12-19' AS to_at
), rows AS (
  SELECT e.session_id, e.created_at,
         CASE WHEN e.event_type = 'event' THEN e.payload->>'type' ELSE e.event_type END AS name,
         COALESCE(e.payload->>'device_id', e.session_id) AS device,
         e.payload,
         COALESCE(NULLIF(e.payload->'attribution'->'last_touch'->>'utm_term', ''), '(none)') AS term,
         COALESCE(NULLIF(e.payload->'attribution'->'last_touch'->>'utm_content', ''), '(none)') AS content
  FROM public.analytics_events e, params p
  WHERE e.created_at >= p.from_at AND e.created_at < p.to_at
    AND e.payload->'attribution'->'last_touch'->>'utm_campaign' = 'nofear-shakespeare'
    AND COALESCE((e.payload->>'internal')::boolean, false) = false
), sessions AS (
  SELECT session_id,
         (array_agg(term ORDER BY created_at))[1] AS term,
         (array_agg(content ORDER BY created_at))[1] AS content,
         bool_or(name = 'pageview') AS landed,
         count(DISTINCT CASE
           WHEN name = 'pageview' AND payload ? 'book' AND payload ? 'chapter' THEN (payload->>'book') || ':' || (payload->>'chapter')
           WHEN name = 'scene_view' THEN (payload->>'book_id') || ':' || (payload->>'chapter')
         END) AS scenes,
         count(*) FILTER (WHERE name = 'ai_action') AS ai_actions,
         bool_or(name = 'anon_limit_reached') AS hit_limit
  FROM rows GROUP BY session_id
), signups AS (
  SELECT DISTINCT ON (device) device, term, content FROM rows WHERE name = 'signup_completed' ORDER BY device, created_at
), grouped AS (
  SELECT 'keyword' AS by, term AS key, count(*) AS landings,
         count(*) FILTER (WHERE scenes >= 2) AS second_scene, sum(ai_actions) AS ai_actions, count(*) FILTER (WHERE hit_limit) AS hit_limit
  FROM sessions WHERE landed GROUP BY term
  UNION ALL
  SELECT 'ad', content, count(*), count(*) FILTER (WHERE scenes >= 2), sum(ai_actions), count(*) FILTER (WHERE hit_limit)
  FROM sessions WHERE landed GROUP BY content
), signup_counts AS (
  SELECT 'keyword' AS by, term AS key, count(*) AS signups FROM signups GROUP BY term
  UNION ALL
  SELECT 'ad', content, count(*) FROM signups GROUP BY content
)
SELECT COALESCE(g.by, s.by) AS by, COALESCE(g.key, s.key) AS key,
       COALESCE(g.landings, 0) AS landings,
       round(100.0 * COALESCE(g.second_scene, 0) / NULLIF(g.landings, 0), 1) AS pct_second_scene,
       round(1.0 * COALESCE(g.ai_actions, 0) / NULLIF(g.landings, 0), 1) AS ai_actions_per_landing,
       round(100.0 * COALESCE(g.hit_limit, 0) / NULLIF(g.landings, 0), 1) AS pct_guest_limit,
       COALESCE(s.signups, 0) AS signups,
       round(100.0 * COALESCE(s.signups, 0) / NULLIF(g.landings, 0), 1) AS signups_per_100
FROM grouped g FULL JOIN signup_counts s ON s.by = g.by AND s.key = g.key
ORDER BY by DESC, landings DESC, key;
