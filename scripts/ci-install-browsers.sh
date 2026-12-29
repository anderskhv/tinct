#!/usr/bin/env bash
# Install Playwright's browsers and their system packages in CI: ci-install-browsers.sh chromium webkit
#
# The Ubuntu mirror next to the runner sometimes sends packages at a crawl: this step took 13 to 50 min in nine jobs
# of 22-27 Dec 2026, and rolled back a good release. So the packages are downloaded first, on their own (stopping a
# download leaves nothing half installed): 5 min from the nearest mirror, then 5 min from Ubuntu's own. What arrived
# is kept in the archive folder, and the install after it fetches only what is still missing, with no limit of ours.
set -euo pipefail
limit="${CI_APT_DOWNLOAD_LIMIT:-300}"
mirrors="${CI_APT_MIRRORS_FILE:-/etc/apt/apt-mirrors.txt}"

packages=$(npx playwright install-deps --dry-run "$@" | sed -n 's/.*--no-install-recommends \([^"]*\)".*/\1/p')
download() {
  sudo timeout --kill-after=10 "$limit" sh -c "apt-get update -qq && apt-get install -y -qq --no-install-recommends --download-only $packages"
}
if [ -z "$packages" ]; then
  echo '::warning::Playwright named no system packages; installing without a separate download'
elif ! download; then
  echo "::warning::system packages did not arrive in ${limit}s; trying Ubuntu's own mirror"
  if [ -f "$mirrors" ]; then echo 'http://archive.ubuntu.com/ubuntu/' | sudo tee "$mirrors" > /dev/null; fi
  download || echo '::warning::still not complete; the install fetches the rest'
fi

# One failed apt or browser download rolled a release back on 19 Nov 2026 before any check ran: try once more.
npx playwright install --with-deps "$@" || {
  echo '::warning::browser install failed; retrying in 30 s'
  sleep "${CI_RETRY_WAIT:-30}"
  sudo apt-get update -qq || true
  npx playwright install --with-deps "$@"
}
