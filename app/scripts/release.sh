#!/usr/bin/env bash
# Staged release commands. Use these through the npm scripts, never raw wrangler:
#   npm run release:upload            build + verify + upload a Worker Version (NOT live)
#   npm run release:promote -- <id>   send 100% of production traffic to that version
#   npm run rollback                  return production to the previous deployment
#   npm run rollback -- <version-id>  return production to a specific version
#   npm run deploy:staging            the built dist/, unchanged, to the staging rehearsal (tinct-staging)
#   npm run switch:book3d -- off|on|status   the 3D book's remote off switch (KV key switch:book3d, production)
set -euo pipefail
cd "$(dirname "$0")/.."

# Local runs read app/.env; CI supplies CLOUDFLARE_* in the environment.
set -a
if [ -f .env ]; then
  # shellcheck disable=SC1091
  source .env
fi
set +a

cmd="${1:-}"
shift || true

case "$cmd" in
  upload)
    node scripts/release-tools.cjs assert-release-command
    # The staged build when staging accepted one (TINCT_STAGED_DIST), else a fresh npm run build.
    node scripts/staged-dist.mjs build
    npm run verify-bundle
    node scripts/check-release-activation.mjs
    node scripts/check-deploy-source.cjs --head-only
    node scripts/release-tools.cjs assert-repair-live
    npx wrangler versions upload \
      --tag "$(git rev-parse --short=12 HEAD)" \
      --message "$(git log -1 --format=%s | cut -c1-100)"
    ;;
  promote)
    id="${1:?usage: release.sh promote <version-id>}"
    node scripts/release-tools.cjs assert-release-command
    node scripts/check-deploy-source.cjs
    if [ "${TINCT_RELEASE_PHASE:-}" = reader ]; then
      serving=$(node scripts/release-tools.cjs current-version)
      node scripts/release-tools.cjs verify-reader-floor "${serving#version_id=}"
    elif [ "${TINCT_RELEASE_PHASE:-}" = repair ]; then
      node scripts/release-tools.cjs assert-repair-live
    fi
    npx wrangler versions deploy "${id}@100%" --yes --message "promote $(git rev-parse --short=12 HEAD)"
    ;;
  staging)
    # The staging rehearsal (wrangler.jsonc env.staging, Worker tinct-staging): the dist/ this release built with
    # npm run build, unchanged, so production later gets exactly what staging tested. Never production: no
    # rollout-phase or main-branch guard is needed, and none of production's bindings is touched.
    if [ ! -f dist/app.html ]; then
      echo "deploy:staging needs the release's built dist/ (npm run build first)" >&2
      exit 1
    fi
    npm run verify-bundle
    node scripts/check-release-activation.mjs
    args=(--env staging)
    # Worker secrets for staging, as a JSON file outside the checkout (deploy.yml writes it from Actions secrets).
    if [ -n "${TINCT_STAGING_SECRETS_FILE:-}" ]; then args+=(--secrets-file "$TINCT_STAGING_SECRETS_FILE"); fi
    npx wrangler deploy "${args[@]}"
    ;;
  rollback)
    # No id: Cloudflare rolls back to the previous deployment.
    # Cloudflare refuses if a Durable Object migration landed in between.
    if [ -n "${1:-}" ]; then
      npx wrangler rollback "$1" --yes --message "rollback to $1"
    else
      npx wrangler rollback --yes --message "rollback to previous deployment"
    fi
    ;;
  switch-book3d)
    # The 3D book's remote off switch (src/worker/routes/readerSwitches.ts): the KV key switch:book3d in production's
    # RATE_LIMIT namespace. No Worker version is made, so no release is involved; readers see it within ~2 minutes.
    # TINCT_SWITCH_ENV=staging turns staging's instead.
    what="${1:-status}"
    env_args=()
    if [ "${TINCT_SWITCH_ENV:-}" = staging ]; then env_args=(--env staging); fi
    case "$what" in
      off) npx wrangler kv key put switch:book3d off --binding RATE_LIMIT --remote "${env_args[@]}"; echo "3D book: switched OFF for everyone (readers see it within about 2 minutes)" ;;
      on) npx wrangler kv key delete switch:book3d --binding RATE_LIMIT --remote "${env_args[@]}"; echo "3D book: switch removed, the default (on where supported) is back within about 2 minutes" ;;
      status)
        value=$(npx wrangler kv key get switch:book3d --binding RATE_LIMIT --remote "${env_args[@]}" 2>/dev/null || true)
        if [ "$(printf '%s' "$value" | tr -d '[:space:]' | tr '[:upper:]' '[:lower:]')" = off ]; then echo "3D book switch: off"; else echo "3D book switch: on (key value: ${value:-none})"; fi
        ;;
      *) echo "usage: npm run switch:book3d -- off | on | status" >&2; exit 2 ;;
    esac
    ;;
  *)
    echo "usage: release.sh upload | promote <version-id> | staging | rollback [version-id] | switch-book3d off|on|status" >&2
    exit 2
    ;;
esac
