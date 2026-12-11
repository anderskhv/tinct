#!/usr/bin/env bash
# Proves, on a throwaway local PostgreSQL, the referral rules in
# supabase/migrations/20261211_referrals.sql: codes, the 3 months for both
# readers, a paying inviter's Stripe credit and its fallback, and every abuse
# guard (one reward per new account, only new accounts, no self-referral, the
# monthly cap of 10), and that a signed-in reader cannot write the columns.
#
# It builds a Supabase-shaped database (as scripts/check-premium-grant-sql.sh
# does), runs the migration twice, then checks each rule. Synthetic rows only;
# nothing outside the temporary directory is touched; no network.
#
#   bash scripts/check-referrals-sql.sh      (needs PostgreSQL 14+ binaries)
set -euo pipefail

APP="$(cd "$(dirname "$0")/.." && pwd)"
MIGRATION="${MIGRATION:-$APP/supabase/migrations/20261211_referrals.sql}"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$PGBIN/initdb" ] || { echo "PostgreSQL binaries not found (set PGBIN)"; exit 2; }

WORK="$(mktemp -d)"
RUN=()
if [ "$(id -u)" = 0 ]; then chown postgres "$WORK"; RUN=(runuser -u postgres --); fi
cp "$MIGRATION" "$WORK/migration.sql"; chmod a+r "$WORK/migration.sql"
cleanup() { "${RUN[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

"${RUN[@]}" "$PGBIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
"${RUN[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -o "-k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
PSQL=("${RUN[@]}" "$PGBIN/psql" -h "$WORK" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
Q=("${PSQL[@]}" -t -A)

"${PSQL[@]}" <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  subscription_status text,
  subscription_period_end timestamptz,
  stripe_customer_id text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy profiles_select on public.profiles for select using (auth.uid() = id);
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
SQL

echo "migration: first run"
"${PSQL[@]}" -f "$WORK/migration.sql" >/dev/null
echo "migration: second run (idempotent)"
"${PSQL[@]}" -f "$WORK/migration.sql" >/dev/null

fail() { echo "FAIL: $1"; exit 1; }
# account <n> <age> [status] [customer]: a synthetic account made <age> ago.
account() {
  local id; id="$(printf '%08d-0000-4000-8000-000000000000' "$1")"
  "${PSQL[@]}" -c "insert into auth.users (id, created_at) values ('$id', now() - interval '$2');
                   insert into public.profiles (id, subscription_status, stripe_customer_id) values ('$id', ${3:-null}, ${4:-null});"
  echo "$id"
}
code_of() { "${Q[@]}" -c "set role service_role; select public.ensure_referral_code('$1');" | tail -1; }
claim() { "${Q[@]}" -c "set role service_role; select public.claim_referral('$1', '$2', ${3:-null}, ${4:-null});" | tail -1; }
outcome() { echo "$1" | sed -E 's/.*"outcome": "([a-z_]+)".*/\1/'; }
field() { echo "$1" | sed -E "s/.*\"$2\": \"?([^\",}]*)\"?.*/\1/"; }

INVITER="$(account 1 '30 days')"
CODE="$(code_of "$INVITER")"
echo "$CODE" | grep -Eq '^[a-hjkmnp-z2-9]{8}$' || fail "code has the wrong shape: $CODE"
[ "$(code_of "$INVITER")" = "$CODE" ] || fail "a second call made a new code"
echo "ok: a reader's code is made once and kept"

[ "$(outcome "$(claim "$INVITER" "$CODE")")" = self ] || fail "self-referral was not refused"
echo "ok: no self-referral"
[ "$(outcome "$(claim "$INVITER" 'NOT-A-CODE')")" = invalid_code ] || fail "a malformed code was accepted"
[ "$(outcome "$(claim "$INVITER" 'abcdefgh')")" = unknown_code ] || fail "an unknown code was accepted"
echo "ok: malformed and unknown codes refused"

OLD="$(account 2 '2 days')"
[ "$(outcome "$(claim "$OLD" "$CODE")")" = not_new ] || fail "an account older than a day was rewarded"
echo "ok: only accounts under a day old"

NEW="$(account 3 '5 minutes')"
OUT="$(claim "$NEW" "$CODE" "now() + interval '20 days'")"
[ "$(outcome "$OUT")" = rewarded ] || fail "a new account through a code was not rewarded: $OUT"
[ "$(field "$OUT" inviter_reward)" = premium ] || fail "a free inviter did not get premium: $OUT"
"${Q[@]}" -c "select referral_premium_until between now() + interval '20 days' + interval '3 months' - interval '1 minute' and now() + interval '20 days' + interval '3 months' + interval '1 minute' from public.profiles where id = '$NEW'" | grep -qx t || fail "the new account's months do not start after its trial"
"${Q[@]}" -c "select referred_by = '$INVITER' and referred_at is not null from public.profiles where id = '$NEW'" | grep -qx t || fail "the referrer was not stored on the new account"
"${Q[@]}" -c "select referral_premium_until > now() + interval '89 days' from public.profiles where id = '$INVITER'" | grep -qx t || fail "the inviter did not get 3 months"
echo "ok: both readers get 3 months; the referrer is stored on the new account"

[ "$(outcome "$(claim "$NEW" "$CODE")")" = already ] || fail "the same account was rewarded twice"
OTHER="$(account 4 '40 days')"
OTHER_CODE="$(code_of "$OTHER")"
[ "$(outcome "$(claim "$NEW" "$OTHER_CODE")")" = already ] || fail "an account was rewarded through a second code"
echo "ok: one reward per new account"

[ "$(outcome "$(claim "$INVITER" "$(code_of "$NEW")")")" != rewarded ] || fail "the inviter was rewarded through the new account's code"
echo "ok: no referring back"

FLOOR_FAR="$(account 5 '1 minute')"
"${Q[@]}" -c "set role service_role; select public.claim_referral('$FLOOR_FAR', '$OTHER_CODE', now() + interval '5 years');" >/dev/null
"${Q[@]}" -c "select referral_premium_until < now() + interval '1 year' + interval '3 months' + interval '1 minute' from public.profiles where id = '$FLOOR_FAR'" | grep -qx t || fail "a far floor gave more than a year and 3 months"
echo "ok: a wrong floor is capped at a year ahead"

CAPPED="$(account 10 '60 days')"
CAP_CODE="$(code_of "$CAPPED")"
for n in $(seq 11 21); do
  INV="$(account "$n" '2 minutes')"
  LAST="$(claim "$INV" "$CAP_CODE")"
done
[ "$("${Q[@]}" -c "select count(*) from public.referrals where inviter_id = '$CAPPED' and inviter_reward <> 'capped'")" = 10 ] || fail "more than 10 rewarded referrals in a month"
[ "$(field "$LAST" inviter_reward)" = capped ] || fail "the 11th referral was not capped: $LAST"
"${Q[@]}" -c "select referral_premium_until > now() + interval '89 days' and referred_by = '$CAPPED' from public.profiles where id = '$INV'" | grep -qx t || fail "the 11th new account lost its own reward"
echo "ok: at most 10 rewarded referrals per inviter per month; the new account is still rewarded"

PAYING="$(account 30 '90 days' "'active'" "'cus_TEST123'")"
PAY_CODE="$(code_of "$PAYING")"
INV="$(account 31 '1 minute')"
OUT="$(claim "$INV" "$PAY_CODE")"
[ "$(field "$OUT" inviter_reward)" = stripe_credit ] || fail "a paying inviter did not get the Stripe credit: $OUT"
[ "$(field "$OUT" stripe_customer_id)" = cus_TEST123 ] || fail "the claim did not name the inviter's Stripe customer: $OUT"
"${Q[@]}" -c "select referral_premium_until is null from public.profiles where id = '$PAYING'" | grep -qx t || fail "a paying inviter also got free months"
REF="$(field "$OUT" referral_id)"
[ "$("${Q[@]}" -c "select stripe_credit_status from public.referrals where id = '$REF'")" = pending ] || fail "the credit is not pending"
"${Q[@]}" -c "set role service_role; select public.referral_credit_fallback('$REF');" >/dev/null
[ "$("${Q[@]}" -c "select stripe_credit_status from public.referrals where id = '$REF'")" = failed ] || fail "the fallback did not record the failed credit"
"${Q[@]}" -c "select referral_premium_until > now() + interval '89 days' from public.profiles where id = '$PAYING'" | grep -qx t || fail "the fallback did not give 3 months"
[ -z "$("${Q[@]}" -c "set role service_role; select public.referral_credit_fallback('$REF');" | tail -1)" ] || fail "the fallback ran twice"
echo "ok: a paying inviter gets a Stripe credit, or 3 months once if it cannot be made"

as_reader() {
  "${PSQL[@]}" -t -A 2>&1 <<SQL || true
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '$1', true);
$2
commit;
SQL
}
for fn in "ensure_referral_code('$INVITER')" "claim_referral('$INV', '$CODE')" "referral_credit_fallback('$REF')"; do
  out="$(as_reader "$INV" "select public.$fn;")"
  echo "$out" | grep -q 'permission denied' || fail "a reader could call $fn: $out"
done
out="$(as_reader "$INV" "select count(*) from public.referrals;")"
echo "$out" | grep -q 'permission denied' || fail "a reader could read referrals: $out"
"${PSQL[@]}" -c "create policy test_update_own on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);"
for set in "referral_premium_until = now() + interval '10 years'" "referred_by = null" "referral_code = 'zzzzzzzz'"; do
  out="$(as_reader "$INV" "update public.profiles set $set where id = auth.uid();")"
  echo "$out" | grep -q 'referral columns are set by Tinct only' || fail "a reader could set $set: $out"
done
out="$(as_reader "$INV" "update public.profiles set email = 'x@example.invalid' where id = auth.uid();")"
echo "$out" | grep -q ERROR && fail "an unrelated column was blocked: $out"
"${PSQL[@]}" -c "drop policy test_update_own on public.profiles;"
echo "ok: readers cannot call the functions, read referrals or write the columns"

"${PSQL[@]}" -c "delete from auth.users where id = '$INVITER';"
"${Q[@]}" -c "select referred_by is null from public.profiles where id = '$NEW'" | grep -qx t || fail "the deleted inviter is still named on the new account"
"${Q[@]}" -c "select inviter_id is null from public.referrals where invitee_id = '$NEW'" | grep -qx t || fail "the deleted inviter is still on the referral"
"${PSQL[@]}" -c "delete from auth.users where id = '$NEW';"
[ "$("${Q[@]}" -c "select count(*) from public.referrals where invitee_id = '$NEW'")" = 0 ] || fail "the deleted invitee's referral survived"
echo "ok: deleting an account removes or unlinks its referral"
echo "PASS: referrals SQL"
