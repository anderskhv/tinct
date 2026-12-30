#!/bin/bash
# Post-deploy smoke test for Tinct
# Run after every npm run deploy to verify nothing is broken.
# Usage: ./scripts/smoke-test.sh [url]
# Default URL: https://tinct.ahvelplund.workers.dev

set -e

URL="${1:-https://tinct.ahvelplund.workers.dev}"
FAILURES=0
TESTS=0

pass() { TESTS=$((TESTS + 1)); echo "  ✓ $1"; }
fail() { TESTS=$((TESTS + 1)); FAILURES=$((FAILURES + 1)); echo "  ✗ $1"; }

bundle_is_javascript() {
  printf '%s' "${1:0:200}" | grep -qE 'var |const |function |Object\.|import '
}

# Cloudflare can serve SPA HTML for a freshly deployed asset for a short window.
fetch_bundle_with_retry() {
  local bundle_url="$1"
  local max_attempts="${2:-12}"
  local wait_secs="${3:-5}"
  local attempt content
  for attempt in $(seq 1 "$max_attempts"); do
    content=$(curl -sf "$bundle_url" 2>/dev/null || echo "")
    if bundle_is_javascript "$content"; then
      printf '%s' "$content"
      return 0
    fi
    if [ "$attempt" -lt "$max_attempts" ]; then
      sleep "$wait_secs"
    fi
  done
  return 1
}

echo "Smoke testing: $URL"
echo ""

# 1. Landing page loads
echo "1. Landing page"
LANDING=$(curl -sf "$URL/" 2>/dev/null || echo "FAIL")
# The home page title ends with "| Tinct" since 1 Dec 2026 (#949: "Read Classics in Modern English … | Tinct").
# The title's wording only reports (Anders, 29 Dec 2026; DECISIONS.md): a page that does not answer still fails.
if [ "$LANDING" = "FAIL" ] || ! printf '%s\n' "$LANDING" | grep -qi '<html'; then
  fail "Landing page did not load"
elif printf '%s\n' "$LANDING" | grep -Eq '<title>[^<]*Tinct[^<]*</title>'; then
  pass "Landing page loads"
else
  pass "Landing page loads (its title is reported below)"
  node "$(dirname "$0")/lib/reportOnly.cjs" "Smoke test: the home page's title has the expected form" "$(printf '%s\n' "$LANDING" | grep -o '<title>[^<]*</title>' | head -1)"
fi

# 1b. Static library hub loads at /read
echo "1b. Library hub"
LIBRARY=$(curl -sLf "$URL/read" 2>/dev/null || echo "FAIL")
if printf '%s\n' "$LIBRARY" | grep -q 'The Tinct Library'; then
  pass "Static library hub loads at /read"
else
  fail "Static library hub did not load at /read"
fi

# 1c. SPA loads at /reader
echo "1c. App"
HTML=$(curl -sf "$URL/reader" 2>/dev/null || echo "FAIL")
# While Cloudflare rolls a version out, a request can still reach the old one:
# its page names the old stylesheet, which the new version no longer serves
# (#372's deploy: an old page at 13:33, then five minutes of 404s for its CSS).
# With the expected bundle known, check the page that names it.
if [ -n "${TINCT_EXPECTED_BUNDLE:-}" ]; then
  for attempt in $(seq 1 60); do
    printf '%s\n' "$HTML" | grep -qF "src=\"$TINCT_EXPECTED_BUNDLE\"" && break
    [ $((attempt % 6)) -eq 1 ] && echo "    /reader still names another bundle (attempt $attempt)"
    sleep 5
    HTML=$(curl -sf "$URL/reader" 2>/dev/null || echo "FAIL")
  done
  if printf '%s\n' "$HTML" | grep -qF "src=\"$TINCT_EXPECTED_BUNDLE\""; then
    pass "/reader names the expected bundle"
  else
    fail "/reader never named the expected bundle $TINCT_EXPECTED_BUNDLE"
  fi
fi
if printf '%s\n' "$HTML" | grep -q '<div id="root"'; then
  pass "SPA loads at /reader with root div"
else
  fail "SPA did not load at /reader"
fi

# 2. JS bundle exists and loads
echo "2. JS Bundle"
JS_FILE="${TINCT_EXPECTED_BUNDLE:-}"
if [ -z "$JS_FILE" ]; then
  JS_FILE=$(printf '%s\n' "$HTML" | sed -n 's/.*src="\(\/assets\/index-[^"]*\.js\)".*/\1/p' | head -1)
fi
if [ -n "$JS_FILE" ]; then
  pass "JS bundle found: $JS_FILE"
  if ! JS_CONTENT=$(fetch_bundle_with_retry "$URL$JS_FILE"); then
    JS_CONTENT=""
  fi

  # 2b. JS file contains actual JavaScript (not HTML fallback)
  if bundle_is_javascript "$JS_CONTENT"; then
    pass "JS bundle contains JavaScript code"
  else
    fail "JS bundle returns HTML instead of JavaScript — CRITICAL: app will not render"
    JS_CONTENT=""
  fi

  # Shared configuration can be factored into a statically imported chunk.
  if [ -n "$JS_CONTENT" ]; then
    CONFIG_MARKERS=$(node "$(dirname "$0")/check-deployed-config.cjs" "$URL$JS_FILE")
  else
    CONFIG_MARKERS=""
  fi
  # 3. Supabase URL baked in
  echo "3. Supabase"
  if grep -q "supabase-url" <<<"$CONFIG_MARKERS"; then
    pass "Supabase URL is in bundle"
  else
    fail "Supabase URL MISSING from bundle — auth will be broken"
  fi

  # 3b. Supabase anon key (JWT — always starts with eyJhbGciOi)
  # Catches the 2026-04-22/23 outage mode: URL present but anon key empty.
  if grep -q "supabase-key" <<<"$CONFIG_MARKERS"; then
    pass "Supabase anon key is in bundle"
  else
    fail "Supabase anon key MISSING from bundle — auth will return \"Auth not configured\""
  fi

  # 4. Worker audio route baked in
  echo "4. Audio (Worker)"
  if grep -q "audio-route" <<<"$CONFIG_MARKERS"; then
    pass "Worker audio route is in bundle"
  else
    fail "Worker audio route MISSING from bundle — audio will be broken"
  fi

else
  fail "JS bundle not found in HTML"
fi

# 5. Chat API endpoint responds (expects 401 for unauthenticated, which proves the endpoint is alive)
echo "5. Chat API"
CHAT_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$URL/api/chat" \
  -H "Content-Type: application/json" \
  -H "x-tinct-check: 1" \
  -d '{"messages":[{"role":"user","content":"ping"}]}' 2>/dev/null || echo "000")
if [ "$CHAT_STATUS" = "401" ] || [ "$CHAT_STATUS" = "200" ] || [ "$CHAT_STATUS" = "429" ]; then
  pass "Chat API responds (HTTP $CHAT_STATUS)"
else
  fail "Chat API returned unexpected HTTP $CHAT_STATUS"
fi

# 6. Audio manifest accessible through Worker
echo "6. Audio files (Worker)"
MANIFEST=$(curl -sf "$URL/api/audio-manifest?path=odyssey/original-en/ch1/manifest.json" 2>/dev/null || echo "FAIL")
if printf '%s\n' "$MANIFEST" | grep -q '"paragraphs"'; then
  pass "Audio manifest loads through Worker"
else
  fail "Audio manifest not accessible through Worker"
fi

# 7. Sample audio file accessible
AUDIO_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "$URL/api/audio-file?path=odyssey/original-en/ch1/p0.mp3" 2>/dev/null || echo "000")
if [ "$AUDIO_STATUS" = "200" ]; then
  pass "Sample audio file loads (200)"
else
  fail "Sample audio file returned $AUDIO_STATUS"
fi

# 8. CSP allows same-origin media playback (regression guard: without
#    `media-src`, audio falls back to default-src and browser policy changes
#    causing audio play to silently cascade through the chapter.)
echo "8. CSP audio allowlist"
CSP_HEADER=$(curl -sI "$URL/reader" 2>/dev/null | tr -d '\r' | awk -F': ' 'tolower($1)=="content-security-policy" { $1=""; sub(/^ /, ""); print }')
if [ -z "$CSP_HEADER" ]; then
  fail "CSP header missing from /reader"
elif printf '%s\n' "$CSP_HEADER" | grep -q "media-src 'self'"; then
  pass "CSP media-src allows same-origin audio"
else
  fail "CSP does not permit same-origin media — audio playback may fail"
fi

# 9. CSS loads
echo "9. CSS"
CSS_FILE=$(printf '%s\n' "$HTML" | sed -n 's/.*href="\(\/assets\/index-[^"]*\.css\)".*/\1/p' | head -1)
if [ -n "$CSS_FILE" ]; then
  # Straight after a deploy the edge can serve the new page before the
  # stylesheet it names: 11 s after #191's rollout, over 30 s after #195's,
  # over two minutes after #275's and #281's (a freshly uploaded stylesheet
  # answered 404 at the runner's edge while the new bundle was served).
  # Retry for up to five minutes, logging each miss; a real miss still fails.
  for attempt in $(seq 1 60); do
    CSS_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$URL$CSS_FILE" 2>/dev/null)
    [ -n "$CSS_STATUS" ] || CSS_STATUS="000"
    [ "$CSS_STATUS" = "200" ] && break
    [ $((attempt % 6)) -eq 1 ] && echo "    stylesheet $CSS_FILE: $CSS_STATUS (attempt $attempt)"
    sleep 5
  done
  [ "$CSS_STATUS" = "200" ] && [ "$attempt" -gt 1 ] && echo "    stylesheet served after $attempt attempt(s)"
  if [ "$CSS_STATUS" = "200" ]; then
    pass "CSS loads (200)"
  else
    fail "CSS returned $CSS_STATUS"
    # Headers of the miss (which edge, cache status) for diagnosing it.
    curl -sI "$URL$CSS_FILE" 2>/dev/null | grep -iE '^(HTTP|cf-ray|cf-cache-status|age|cache-control|server|content-type)' | sed 's/^/    /'
  fi
else
  fail "CSS file not found in HTML"
fi

# 10. Search engines: the *.workers.dev address is kept out of the index (src/worker/lib/workersDev.ts); on
#     tinct.app the public pages stay indexable. Never a redirect between the two.
echo "10. Robots for this host"
HOST=$(printf '%s' "$URL" | sed -E 's#^[a-z]+://##; s#[:/].*$##')
ROBOTS=$(curl -sf "$URL/robots.txt" 2>/dev/null || echo "FAIL")
HUB_ROBOTS=$(curl -sI "$URL/read/" 2>/dev/null | tr -d '\r' | awk -F': ' 'tolower($1)=="x-robots-tag" { $1=""; sub(/^ /, ""); print }')
case "$HOST" in
  *.workers.dev)
    if [ "$ROBOTS" = "$(printf 'User-agent: *\nDisallow: /')" ] && printf '%s' "$HUB_ROBOTS" | grep -q 'noindex, nofollow'; then
      pass "$HOST: robots.txt disallows everything and pages answer noindex, nofollow"
    else
      fail "$HOST: robots.txt or X-Robots-Tag does not keep the workers.dev address out of the index"
    fi ;;
  *)
    if printf '%s\n' "$ROBOTS" | grep -q '^Sitemap: https://tinct.app/sitemap.xml' && [ -z "$HUB_ROBOTS" ]; then
      pass "$HOST: robots.txt lists the sitemap and /read/ is indexable"
    else
      fail "$HOST: robots.txt has no sitemap line, or /read/ answers X-Robots-Tag: $HUB_ROBOTS"
    fi ;;
esac

# 11. Google sign-in callback. Google sends scope=https://www.googleapis.com/auth/... in the query string; a zone
#     redirect rule that matched "www." anywhere in the full URL once sent this callback to googleapis.com and broke
#     Google sign-in (15 Dec 2026). The Worker must answer 302 to /sign-in?callback=google#... itself.
echo "11. Google sign-in callback"
CALLBACK_QUERY='state=smoke&code=smoke&scope=email+profile+https://www.googleapis.com/auth/userinfo.email+openid+https://www.googleapis.com/auth/userinfo.profile&authuser=0&prompt=consent'
CALLBACK_HEADERS=$(curl -sI "$URL/auth/google/callback?$CALLBACK_QUERY" 2>/dev/null | tr -d '\r')
CALLBACK_STATUS=$(printf '%s\n' "$CALLBACK_HEADERS" | awk 'NR==1 { print $2 }')
CALLBACK_LOCATION=$(printf '%s\n' "$CALLBACK_HEADERS" | awk -F': ' 'tolower($1)=="location" { $1=""; sub(/^ /, ""); print }')
case "$CALLBACK_LOCATION" in
  /sign-in\?callback=google#*|"$URL"/sign-in\?callback=google#*) CALLBACK_OK=1 ;;
  *) CALLBACK_OK=0 ;;
esac
if [ "$CALLBACK_STATUS" = "302" ] && [ "$CALLBACK_OK" = 1 ]; then
  pass "/auth/google/callback answers 302 to /sign-in?callback=google#..."
else
  fail "/auth/google/callback answered HTTP ${CALLBACK_STATUS:-none} to '${CALLBACK_LOCATION:-no Location}' — Google sign-in is broken"
fi

# 11b. On tinct.app the www host still redirects to the apex with path and query (http and https).
if [ "$HOST" = "tinct.app" ]; then
  for WWW_SCHEME in https http; do
    WWW_HEADERS=$(curl -sI "$WWW_SCHEME://www.tinct.app/read/?smoke=1" 2>/dev/null | tr -d '\r')
    WWW_STATUS=$(printf '%s\n' "$WWW_HEADERS" | awk 'NR==1 { print $2 }')
    WWW_LOCATION=$(printf '%s\n' "$WWW_HEADERS" | awk -F': ' 'tolower($1)=="location" { $1=""; sub(/^ /, ""); print }')
    if [ "$WWW_STATUS" = "301" ] && [ "$WWW_LOCATION" = "https://tinct.app/read/?smoke=1" ]; then
      pass "$WWW_SCHEME://www.tinct.app redirects 301 to the apex"
    else
      fail "$WWW_SCHEME://www.tinct.app answered HTTP ${WWW_STATUS:-none} to '${WWW_LOCATION:-no Location}'"
    fi
  done
fi

# Summary
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [ $FAILURES -eq 0 ]; then
  echo "  All $TESTS tests passed ✓"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  exit 0
else
  echo "  $FAILURES of $TESTS tests FAILED ✗"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  exit 1
fi
