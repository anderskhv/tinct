-- Referral codes (backlog item A, 11 Dec 2026). NEEDS ANDERS: schema change.
--
-- Every signed-in reader gets a personal code; their invite link is
-- https://tinct.app/?ref=CODE. A new account made through it gives both readers
-- 3 months of Premium. An inviter who already pays gets a Stripe balance credit
-- worth 3 months of their plan instead (the Worker does that part, see
-- app/src/worker/routes/referrals.ts); if that fails, the 3 months as below.
--
-- ANDERS RUNS THIS BY HAND in the Supabase SQL editor. Until it has run, and
-- while the Worker's REFERRALS var is not "1", nothing changes: the invite route
-- answers 404, `/?ref=` is ignored and every entitlement read works as before
-- (lib/aiAllowance.ts fetchEntitlementProfile retries without the new column).
--
-- Idempotent: safe to run more than once.
--
-- Premium by referral is not a subscription: subscription_status, Stripe,
-- payments and the conversion events never change, exactly like the lifetime
-- grant (20261126_premium_grant.sql). The Worker reads referral_premium_until
-- as one more Premium source, after a subscription, a lifetime grant and the
-- trial (a referral's months start when the trial ends).
--
-- Abuse guards, all enforced here (the Worker cannot loosen them):
--   * one reward per new account: referrals.invitee_id is unique, and an
--     account already referred is refused;
--   * only new accounts: the invitee's auth account must be under 24 hours old
--     and younger than the inviter's;
--   * no self-referral, and no referring back the reader who referred you;
--   * at most 10 rewarded referrals per inviter per calendar month (UTC). Past
--     the cap the new account is still rewarded and the referrer still stored;
--     the inviter gets nothing for it (inviter_reward = 'capped').
--
-- Personal data (privacy.html, "Invitations"): who invited whom
-- (profiles.referred_by, referrals) and the code. Kept while the accounts
-- exist; deleting either account removes or unlinks it (on delete cascade /
-- set null below).

-- 1. Columns on profiles -------------------------------------------------------
alter table public.profiles add column if not exists referral_code text;
alter table public.profiles add column if not exists referred_by uuid references auth.users(id) on delete set null;
alter table public.profiles add column if not exists referred_at timestamptz;
alter table public.profiles add column if not exists referral_premium_until timestamptz;

create unique index if not exists profiles_referral_code_key on public.profiles (referral_code) where referral_code is not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_referral_code_format') then
    alter table public.profiles add constraint profiles_referral_code_format
      check (referral_code is null or referral_code ~ '^[a-hjkmnp-z2-9]{8}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_referred_by_not_self') then
    alter table public.profiles add constraint profiles_referred_by_not_self
      check (referred_by is null or referred_by <> id);
  end if;
end $$;

-- 2. The ledger: one row per referred account ----------------------------------
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  inviter_id uuid references auth.users(id) on delete set null,
  invitee_id uuid not null unique references auth.users(id) on delete cascade,
  code text not null,
  invitee_premium_until timestamptz not null,
  -- 'premium': 3 months on referral_premium_until; 'stripe_credit': a paying
  -- inviter, credited by the Worker; 'capped': over the monthly cap, nothing.
  inviter_reward text not null check (inviter_reward in ('premium', 'stripe_credit', 'capped')),
  inviter_premium_until timestamptz,
  -- Stripe credit (inviter_reward = 'stripe_credit'): pending until the Worker
  -- has credited it; 'failed' means it fell back to 3 months of Premium.
  stripe_credit_status text check (stripe_credit_status in ('pending', 'done', 'failed')),
  stripe_credit_cents integer check (stripe_credit_cents is null or stripe_credit_cents between 0 and 100000),
  stripe_balance_transaction text
);

create index if not exists referrals_inviter_month_idx on public.referrals (inviter_id, created_at desc);

alter table public.referrals enable row level security;
-- No policies: only the service role (the Worker) and the SQL editor read or write it.
revoke all on public.referrals from anon, authenticated;

-- 3. Readers can never set these columns themselves -----------------------------
-- profiles has a select-own policy and no write policy today; this keeps the
-- referral columns Tinct's own whatever policies are added later (as
-- protect_premium_grant does for the lifetime grant).
create or replace function public.protect_referral_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.referral_code is not null or new.referred_by is not null or new.referred_at is not null or new.referral_premium_until is not null then
        raise exception 'referral columns are set by Tinct only' using errcode = '42501';
      end if;
    elsif new.referral_code is distinct from old.referral_code
       or new.referred_by is distinct from old.referred_by
       or new.referred_at is distinct from old.referred_at
       or new.referral_premium_until is distinct from old.referral_premium_until then
      raise exception 'referral columns are set by Tinct only' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_referral_columns() from public, anon, authenticated;

drop trigger if exists profiles_protect_referral_columns on public.profiles;
create trigger profiles_protect_referral_columns
  before insert or update of referral_code, referred_by, referred_at, referral_premium_until on public.profiles
  for each row execute function public.protect_referral_columns();

-- 4. A reader's code, made the first time it is asked for ------------------------
create or replace function public.ensure_referral_code(p_user uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_try int := 0;
begin
  select referral_code into v_code from public.profiles where id = p_user;
  if not found then return null; end if;
  if v_code is not null then return v_code; end if;
  loop
    v_try := v_try + 1;
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    begin
      update public.profiles set referral_code = v_code where id = p_user and referral_code is null;
      if not found then
        -- Made by a concurrent call: return that one.
        select referral_code into v_code from public.profiles where id = p_user;
      end if;
      return v_code;
    exception when unique_violation then
      if v_try >= 5 then raise; end if;
    end;
  end loop;
end;
$$;

-- 5. Claim: a new account made through a code --------------------------------------
-- p_invitee_floor / p_inviter_floor: when each reader's current free Premium
-- (the trial) ends, worked out by the Worker (lib/aiAllowance.ts trialEndsAt),
-- so the 3 months start after it instead of overlapping it. Capped at a year
-- ahead, so a wrong floor can never give more than that.
create or replace function public.claim_referral(
  p_invitee uuid,
  p_code text,
  p_invitee_floor timestamptz default null,
  p_inviter_floor timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_months constant interval := interval '3 months';
  c_cap constant int := 10;
  c_new_account constant interval := interval '24 hours';
  v_now timestamptz := transaction_timestamp();
  v_code text := lower(btrim(coalesce(p_code, '')));
  v_inviter uuid;
  v_inviter_created timestamptz;
  v_invitee_created timestamptz;
  v_invitee public.profiles%rowtype;
  v_inviter_row public.profiles%rowtype;
  v_rewarded int;
  v_reward text;
  v_invitee_until timestamptz;
  v_inviter_until timestamptz;
  v_id uuid;
begin
  if v_code !~ '^[a-hjkmnp-z2-9]{8}$' then
    return jsonb_build_object('outcome', 'invalid_code');
  end if;
  select id into v_inviter from public.profiles where referral_code = v_code;
  if v_inviter is null then return jsonb_build_object('outcome', 'unknown_code'); end if;
  if v_inviter = p_invitee then return jsonb_build_object('outcome', 'self'); end if;

  -- Both rows locked, in a fixed order, so concurrent claims (the same invitee
  -- twice, or two invitees of one inviter at the cap) run one after another.
  perform 1 from public.profiles where id in (v_inviter, p_invitee) order by id for update;

  select * into v_invitee from public.profiles where id = p_invitee;
  if not found then return jsonb_build_object('outcome', 'no_account'); end if;
  select * into v_inviter_row from public.profiles where id = v_inviter;

  select created_at into v_invitee_created from auth.users where id = p_invitee;
  select created_at into v_inviter_created from auth.users where id = v_inviter;
  if v_invitee_created is null or v_invitee_created < v_now - c_new_account then
    return jsonb_build_object('outcome', 'not_new');
  end if;
  if v_inviter_created is null or v_inviter_created >= v_invitee_created then
    return jsonb_build_object('outcome', 'not_new');
  end if;
  if v_invitee.referred_by is not null or exists (select 1 from public.referrals where invitee_id = p_invitee) then
    return jsonb_build_object('outcome', 'already');
  end if;
  if v_inviter_row.referred_by = p_invitee then
    return jsonb_build_object('outcome', 'self');
  end if;

  -- The new account: 3 months, after anything free or paid-through it has now.
  v_invitee_until := greatest(
    v_now,
    least(coalesce(p_invitee_floor, v_now), v_now + interval '1 year'),
    coalesce(v_invitee.referral_premium_until, v_now),
    case when v_invitee.subscription_status = 'canceled' then coalesce(v_invitee.subscription_period_end, v_now) else v_now end
  ) + c_months;
  update public.profiles
     set referred_by = v_inviter, referred_at = v_now, referral_premium_until = v_invitee_until
   where id = p_invitee;

  -- The inviter: capped, a Stripe credit (paying), or 3 months.
  select count(*) into v_rewarded from public.referrals
   where inviter_id = v_inviter and inviter_reward <> 'capped'
     and created_at >= (date_trunc('month', v_now at time zone 'UTC') at time zone 'UTC');
  if v_rewarded >= c_cap then
    v_reward := 'capped';
  elsif v_inviter_row.stripe_customer_id is not null
     and v_inviter_row.subscription_status in ('active', 'trialing', 'past_due') then
    v_reward := 'stripe_credit';
  else
    v_reward := 'premium';
    v_inviter_until := greatest(
      v_now,
      least(coalesce(p_inviter_floor, v_now), v_now + interval '1 year'),
      coalesce(v_inviter_row.referral_premium_until, v_now),
      case when v_inviter_row.subscription_status = 'canceled' then coalesce(v_inviter_row.subscription_period_end, v_now) else v_now end
    ) + c_months;
    update public.profiles set referral_premium_until = v_inviter_until where id = v_inviter;
  end if;

  insert into public.referrals (inviter_id, invitee_id, code, invitee_premium_until, inviter_reward, inviter_premium_until, stripe_credit_status)
  values (v_inviter, p_invitee, v_code, v_invitee_until, v_reward, v_inviter_until, case when v_reward = 'stripe_credit' then 'pending' end)
  returning id into v_id;

  return jsonb_build_object(
    'outcome', 'rewarded',
    'referral_id', v_id,
    'inviter_reward', v_reward,
    'invitee_premium_until', v_invitee_until,
    'inviter_premium_until', v_inviter_until,
    'stripe_customer_id', case when v_reward = 'stripe_credit' then v_inviter_row.stripe_customer_id end
  );
exception when unique_violation then
  return jsonb_build_object('outcome', 'already');
end;
$$;

-- 6. A paying inviter's Stripe credit could not be made: 3 months instead --------
-- Only for a referral still waiting on its credit; a second call changes nothing.
create or replace function public.referral_credit_fallback(p_referral uuid, p_inviter_floor timestamptz default null)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := transaction_timestamp();
  v_ref public.referrals%rowtype;
  v_row public.profiles%rowtype;
  v_until timestamptz;
begin
  select * into v_ref from public.referrals where id = p_referral for update;
  if not found or v_ref.inviter_reward <> 'stripe_credit' or v_ref.stripe_credit_status <> 'pending' or v_ref.inviter_id is null then
    return null;
  end if;
  select * into v_row from public.profiles where id = v_ref.inviter_id for update;
  v_until := greatest(
    v_now,
    least(coalesce(p_inviter_floor, v_now), v_now + interval '1 year'),
    coalesce(v_row.referral_premium_until, v_now),
    case when v_row.subscription_status = 'canceled' then coalesce(v_row.subscription_period_end, v_now) else v_now end
  ) + interval '3 months';
  update public.profiles set referral_premium_until = v_until where id = v_ref.inviter_id;
  update public.referrals set stripe_credit_status = 'failed', inviter_premium_until = v_until where id = p_referral;
  return v_until;
end;
$$;

revoke all on function public.ensure_referral_code(uuid) from public, anon, authenticated;
revoke all on function public.claim_referral(uuid, text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.referral_credit_fallback(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.ensure_referral_code(uuid) to service_role;
grant execute on function public.claim_referral(uuid, text, timestamptz, timestamptz) to service_role;
grant execute on function public.referral_credit_fallback(uuid, timestamptz) to service_role;

-- 7. Check (read only): the table, the trigger and the functions exist.
select
  to_regclass('public.referrals') is not null as referrals_table,
  exists (select 1 from pg_trigger where tgname = 'profiles_protect_referral_columns' and not tgisinternal) as columns_protected,
  to_regprocedure('public.claim_referral(uuid, text, timestamptz, timestamptz)') is not null as claim_function;
