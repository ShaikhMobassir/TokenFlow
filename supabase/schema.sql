-- =============================================================================
-- TokenFlow — PostgreSQL reference schema
-- =============================================================================
-- This file is a reviewed reference for the Supabase project that backs the
-- TokenFlow Next.js application. It is NOT applied automatically by the app.
--
-- Before running it on a live project:
--   1. Review it against your existing schema (every statement is idempotent
--      where possible, but constraints and columns may already exist).
--   2. Apply it with the Supabase CLI (`supabase db push`) or the SQL editor.
--   3. Configure the objects listed in the "Prerequisites" section at the
--      bottom of this file (RLS policies, profile provisioning, storage and
--      the `delete_user` RPC), which depend on your project configuration.
--
-- The application ships with a backward-compatible fallback in
-- `src/app/(app)/departments/actions.ts`: it calls `join_queue_atomic` first
-- and only falls back to the legacy "max + 1 then insert" path when the
-- function has not been deployed yet (PostgREST error PGRST202 / SQLSTATE
-- 42883). Race protection for queue numbers only applies once this function
-- exists in the database.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- departments — service counters (offices) students can queue at
-- -----------------------------------------------------------------------------
create table if not exists public.departments (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null unique,
  location_zone         text,
  avg_service_minutes   integer not null default 5 check (avg_service_minutes > 0),
  is_active             boolean not null default true,
  created_at            timestamptz not null default now()
);

comment on table public.departments is 'Queue destinations shown to students on the department directory and 2D campus map.';

-- -----------------------------------------------------------------------------
-- profiles — one row per Supabase Auth user
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  role          text not null default 'student' check (role in ('student', 'staff', 'admin')),
  full_name     text,
  department_id uuid references public.departments(id) on delete set null,
  avatar_url    text,
  year          text,
  branch        text,
  status        text not null default 'active' check (status in ('active', 'suspended')),
  created_at    timestamptz not null default now()
);

comment on table public.profiles is 'Application profile for each Auth user. `role` drives staff and admin capabilities; `status` allows administrators to suspend accounts.';

-- -----------------------------------------------------------------------------
-- tokens — queue tickets
-- -----------------------------------------------------------------------------
create table if not exists public.tokens (
  id                  uuid primary key default gen_random_uuid(),
  student_id          uuid not null references public.profiles(id) on delete cascade,
  department_id       uuid not null references public.departments(id) on delete cascade,
  daily_queue_number  integer not null check (daily_queue_number > 0),
  status              text not null default 'waiting'
                        check (status in ('waiting', 'called', 'completed', 'cancelled', 'snoozed', 'resolved')),
  joined_at           timestamptz not null default now()
);

comment on table public.tokens is 'Queue tickets. `daily_queue_number` is the position shown to students for a given department.';

-- -----------------------------------------------------------------------------
-- feedbacks — anonymous student feedback with an optional staff reply
-- -----------------------------------------------------------------------------
create table if not exists public.feedbacks (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references public.profiles(id) on delete cascade,
  department_id  uuid not null references public.departments(id) on delete cascade,
  message        text not null check (length(trim(message)) > 0),
  status         text not null default 'pending' check (status in ('pending', 'resolved')),
  reply_message  text,
  created_at     timestamptz not null default now()
);

comment on table public.feedbacks is 'Student feedback per department. The UI never exposes the author to staff or other students.';

-- -----------------------------------------------------------------------------
-- staff_codes — single-use registration codes for staff accounts
-- -----------------------------------------------------------------------------
create table if not exists public.staff_codes (
  code           text primary key,
  assigned_name  text not null,
  is_used        boolean not null default false,
  created_at     timestamptz not null default now()
);

comment on table public.staff_codes is 'One-time codes that bind a staff registration to a pre-assigned name. Redemption is validated server-side during signup and OTP verification.';

-- -----------------------------------------------------------------------------
-- Indexes
-- -----------------------------------------------------------------------------
create index if not exists profiles_role_idx              on public.profiles (role);
create index if not exists profiles_department_idx        on public.profiles (department_id);
create index if not exists tokens_department_status_idx   on public.tokens (department_id, status);
create index if not exists tokens_student_status_idx      on public.tokens (student_id, status);
create index if not exists tokens_joined_at_idx           on public.tokens (joined_at);
create index if not exists feedbacks_department_created_idx on public.feedbacks (department_id, created_at desc);

-- -----------------------------------------------------------------------------
-- department_wait_counts — waiting tickets per department
-- -----------------------------------------------------------------------------
-- Includes departments with no waiting tickets (count = 0) so the UI can render
-- a complete heatmap. `security_invoker` is enabled where the platform
-- supports it (PostgreSQL 15+) so that the view respects the row level
-- security policies of the underlying tables.
-- -----------------------------------------------------------------------------
create or replace view public.department_wait_counts as
select
  d.id as department_id,
  count(t.id) filter (where t.status = 'waiting') as waiting_count
from public.departments d
left join public.tokens t on t.department_id = d.id
group by d.id;

do $$
begin
  if current_setting('server_version_num')::integer >= 150000 then
    execute 'alter view public.department_wait_counts set (security_invoker = on)';
  end if;
end
$$;

grant select on public.department_wait_counts to anon, authenticated;

-- -----------------------------------------------------------------------------
-- join_queue_atomic — race-free queue join
-- -----------------------------------------------------------------------------
-- Assigns the next `daily_queue_number` for a department and inserts the
-- ticket inside a single transaction.
--
-- Concurrency: the department row is locked with `FOR UPDATE`, so two students
-- joining the same department at the same time are serialized and can never
-- receive the same queue number. The legacy application fallback has no such
-- guarantee.
--
-- Security: the function is `security definer` with a fixed `search_path` so it
-- can read the caller's profile while still relying on Supabase Auth for the
-- caller's identity (`auth.uid()`). Execution is granted to `authenticated`
-- only.
--
-- Note: no unique constraint is placed on (department_id, daily_queue_number)
-- because staff reordering swaps numbers between two tickets. The row lock
-- above provides the uniqueness guarantee for newly joined tickets.
-- -----------------------------------------------------------------------------
create or replace function public.join_queue_atomic(p_department_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id    uuid := auth.uid();
  v_status     text;
  v_next       integer;
  v_token_id   uuid;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select status into v_status
  from public.profiles
  where id = v_user_id;

  if not found then
    raise exception 'Profile not found for the authenticated user.' using errcode = 'P0001';
  end if;

  if v_status = 'suspended' then
    raise exception 'Your account has been suspended indefinitely. You cannot join any queues.'
      using errcode = 'P0001';
  end if;

  -- Serialize queue-number assignment for this department.
  perform id from public.departments where id = p_department_id for update;
  if not found then
    raise exception 'The selected department does not exist.' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.tokens
    where student_id = v_user_id
      and status in ('waiting', 'snoozed', 'called')
  ) then
    raise exception 'You are already in a queue. Please cancel or complete your current token first.'
      using errcode = 'P0001';
  end if;

  -- `current_date` follows the database session time zone (UTC on Supabase),
  -- which matches the local-midnight boundary used by the application.
  select coalesce(max(t.daily_queue_number), 0) + 1
    into v_next
  from public.tokens t
  where t.department_id = p_department_id
    and (t.status in ('waiting', 'snoozed', 'called') or t.joined_at >= current_date::timestamptz);

  insert into public.tokens (student_id, department_id, daily_queue_number, status)
  values (v_user_id, p_department_id, v_next, 'waiting')
  returning id into v_token_id;

  return v_token_id;
end;
$$;

revoke all on function public.join_queue_atomic(uuid) from public;
grant execute on function public.join_queue_atomic(uuid) to authenticated;

-- =============================================================================
-- Prerequisites that are NOT created by this file
-- =============================================================================
-- These depend on your Supabase project configuration and must be applied or
-- verified separately:
--
-- 1. Row level security
--    The tables above are created without RLS policies so that this reference
--    file does not silently change the behaviour of an existing project.
--    Configure policies so that:
--      * students can read active departments, their own profile and tokens;
--      * students can insert/delete only their own tokens and feedback;
--      * staff can read and update tokens/feedback for their department;
--      * `staff_codes` is never exposed to the `anon` role — registration code
--        validation must be server-side only. This is a known limitation of the
--        current design and should be closed before production use.
--
-- 2. Profile provisioning
--    `profiles` rows are expected to exist for every Auth user. Add a trigger
--    on `auth.users` if your project does not already create them, e.g.:
--
--      create or replace function public.handle_new_user()
--      returns trigger language plpgsql security definer set search_path = public as $$
--      begin
--        insert into public.profiles (id, full_name)
--        values (new.id, new.raw_user_meta_data ->> 'full_name')
--        on conflict (id) do nothing;
--        return new;
--      end $$;
--
--      create trigger on_auth_user_created
--        after insert on auth.users
--        for each row execute function public.handle_new_user();
--
--    The application updates `profiles.role` after signup/OTP verification, so
--    the trigger must never overwrite an existing role.
--
-- 3. `delete_user` RPC
--    `src/app/(app)/profile/actions.ts` calls a `delete_user` RPC that is
--    expected to remove the profile, tokens, feedback and the Auth user in a
--    single transaction. Provide it in your project (it is intentionally not
--    defined here because it needs service-role level access to `auth.users`).
--
-- 4. Storage bucket
--    Profile avatars are uploaded to a public bucket named `avatars`.
--
-- 5. Realtime
--    Add `tokens`, `departments` and `feedbacks` to the `supabase_realtime`
--    publication so the live queue updates work.
-- =============================================================================
