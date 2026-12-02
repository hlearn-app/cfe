-- CFE Exam Trainer: accounts with admin approval, per-user history, protected content.
--
-- Flow:
--   sign up (username + email + password)  -> profile status 'pending_email'
--   user clicks the email verification link -> status 'pending', admin gets an email (Confirm / Reject)
--   admin confirms                          -> 'approved' (user gets an email)
--   admin rejects, or 24 h pass             -> user gets an email, account is deleted
-- Only 'approved' users can read questions/explanations or store history (row level security).

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Settings used by the database to call the edge functions (filled in by the setup guide)
create table private.config (
  key text primary key,
  value text not null
);

-- ---------------------------------------------------------------- profiles
create type public.account_status as enum ('pending_email', 'pending', 'approved', 'rejected');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_.]{3,20}$'),
  email text not null,
  status public.account_status not null default 'pending_email',
  approval_token uuid unique,
  requested_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index profiles_username_lower on public.profiles (lower(username));

alter table public.profiles enable row level security;
create policy "read own profile" on public.profiles for select to authenticated using (id = auth.uid());

create or replace function public.is_approved()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved');
$$;

create or replace function public.username_available(name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(name));
$$;

-- ---------------------------------------------------------------- content
create table public.questions (
  id text primary key,
  chapter text not null,
  type text not null check (type in ('mc', 'tf')),
  question text not null,
  options jsonb not null,
  answer int not null,
  why text,
  ref text,
  uncertain boolean not null default false
);
alter table public.questions enable row level security;
create policy "approved users read questions" on public.questions for select to authenticated using (public.is_approved());

create table public.explanations (
  chapter text primary key,
  body text not null,
  updated_at timestamptz not null default now()
);
alter table public.explanations enable row level security;
create policy "approved users read explanations" on public.explanations for select to authenticated using (public.is_approved());

-- ---------------------------------------------------------------- history
create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode text not null check (mode in ('exam', 'mini', 'topic', 'review')),
  section text,
  chapter text,
  created_at timestamptz not null default now(),
  duration_sec int not null,
  answers jsonb not null,
  score int not null,
  total int not null,
  passed boolean
);
create index attempts_user on public.attempts (user_id, created_at);
alter table public.attempts enable row level security;
create policy "own attempts: read" on public.attempts for select to authenticated using (user_id = auth.uid() and public.is_approved());
create policy "own attempts: add" on public.attempts for insert to authenticated with check (user_id = auth.uid() and public.is_approved());
create policy "own attempts: delete" on public.attempts for delete to authenticated using (user_id = auth.uid() and public.is_approved());

-- Explicit grants (required for new Supabase projects)
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.questions, public.explanations to authenticated;
grant select, insert, delete on public.attempts to authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.is_approved() to authenticated;
-- the server functions use service_role (bypasses RLS but still needs table privileges)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------- calling edge functions
create or replace function private.call_function(fn text, body jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  base text := (select value from private.config where key = 'functions_url');
  secret text := (select value from private.config where key = 'job_secret');
begin
  if base is null or secret is null then
    raise warning 'private.config is missing functions_url / job_secret';
    return;
  end if;
  perform net.http_post(
    url := base || '/' || fn,
    body := body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-secret', secret)
  );
end;
$$;

-- New auth user -> profile
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, email)
  values (new.id, new.raw_user_meta_data ->> 'username', new.email);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Email verified -> ask the admin for approval
create or replace function private.handle_email_confirmed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    update public.profiles
       set status = 'pending', approval_token = gen_random_uuid(), requested_at = now()
     where id = new.id and status = 'pending_email';
    if found then
      perform private.call_function('admin-notify', jsonb_build_object('job', 'new', 'user_id', new.id));
    end if;
  end if;
  return new;
end;
$$;
create trigger on_auth_email_confirmed after update of email_confirmed_at on auth.users
  for each row execute function private.handle_email_confirmed();

-- Every 15 minutes: reject requests not confirmed within 24 h
select cron.schedule(
  'cfe-expire-pending',
  '*/15 * * * *',
  $$ select private.call_function('admin-notify', '{"job":"expire"}'::jsonb) $$
);
