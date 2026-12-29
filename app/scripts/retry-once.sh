#!/usr/bin/env bash
# Run a post-deploy check, and once more if it fails (Anders, 20 Nov 2026; release review of 14-19 Nov).
# Nine of eighteen rollbacks that week were a single dropped connection, timeout or slow edge: the same check
# passed when run again. A check that fails twice still fails the job and rolls production back. A pass on
# the second try is never silent: it is a warning on the run and a line in the job summary.
#
# A page that did not load in time (Anders, 29 Dec 2026; DECISIONS.md): when the second try also fails and its output
# shows a page that never loaded, the check is run a third time some minutes later (RETRY_LATE_SECONDS, 240 by
# default), alone, before the job fails and production rolls back. Five of the last nine rollbacks were pages that did
# not load in time; three of them passed on the same commit later. A third try only ever runs the whole check again:
# a fault it finds still fails. Any other failure, and a third failure of any kind, fails the job exactly as before.
set -u
LATE_SECONDS="${RETRY_LATE_SECONDS:-240}"
# What a page that did not load in time looks like in a check's output: a Playwright navigation that timed out, any
# Playwright wait of 15 s or more that timed out (the checks give a page 15 to 60 s to load; their other waits are
# shorter), and the checks' own words for a reader or library that never opened.
LOAD_TIMEOUT='(page|frame)\.(goto|reload|goBack|goForward|waitForURL|waitForLoadState|waitForNavigation): Timeout [0-9]+ms exceeded|Timeout ([1-9][0-9]{5,}|1[5-9][0-9]{3}|[2-9][0-9]{4})ms exceeded|Reader boot failed|the reader never opened|LIBRARY_STALL|BOOK_OPEN_STALL'
log=$(mktemp)
trap 'rm -f "$log"' EXIT
attempt() { set -o pipefail; "$@" 2>&1 | tee "$log"; }

attempt "$@" && exit 0
first=$?
FIRST_SECONDS="${RETRY_FIRST_SECONDS:-20}"
echo "::warning title=Check passed only on retry::'$*' failed (exit $first); running it once more in ${FIRST_SECONDS} s"
sleep "$FIRST_SECONDS"
attempt "$@"
second=$?
if [ "$second" -eq 0 ]; then
  echo "- Passed only on retry: \`$*\` (first try exit $first)" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
  exit 0
fi
if ! grep -Eq "$LOAD_TIMEOUT" "$log"; then
  echo "- Failed twice: \`$*\` (exits $first, $second)" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
  exit "$second"
fi
echo "::warning title=A page did not load in time::'$*' failed twice, the second time on a page that did not load in time; one more try in ${LATE_SECONDS} s before it fails"
sleep "$LATE_SECONDS"
attempt "$@"
third=$?
if [ "$third" -eq 0 ]; then
  echo "::warning title=Check passed only on a late retry::'$*' passed on its third try, ${LATE_SECONDS} s after a page did not load in time (exits $first, $second)"
  echo "- Passed only on a late retry (a page did not load in time): \`$*\` (exits $first, $second, then 0 after ${LATE_SECONDS} s)" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
else
  echo "- Failed three times (the last ${LATE_SECONDS} s later, after a page did not load in time): \`$*\` (exits $first, $second, $third)" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
fi
exit "$third"
