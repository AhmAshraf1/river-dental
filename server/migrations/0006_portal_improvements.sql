-- 0006_portal_improvements.sql — Phase F Wave 2: enquiry triage, DSO associate requests,
-- provider profile change requests, provider decline reasons.
-- Run MANUALLY in the Supabase SQL editor (not applied automatically). Idempotent.
-- Until it is run, the affected admin endpoints return { items: [], notInstalled: true }
-- (lists) or 503 { code: "MIGRATION_REQUIRED" } (writes).

-- ── Enquiry triage columns ───────────────────────────────────────────────────
alter table public.dso_consultations
  add column if not exists status      text not null default 'new',
  add column if not exists admin_notes text,
  add column if not exists updated_at  timestamptz default now();

alter table public.contact_messages
  add column if not exists status      text not null default 'new',
  add column if not exists admin_notes text,
  add column if not exists updated_at  timestamptz default now(),
  add column if not exists user_id     uuid references public.users(id),
  add column if not exists booking_id  uuid references public.bookings(id);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'dso_consultations_status_check') then
    alter table public.dso_consultations
      add constraint dso_consultations_status_check check (status in ('new','contacted','closed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_status_check') then
    alter table public.contact_messages
      add constraint contact_messages_status_check check (status in ('new','contacted','closed'));
  end if;
end $$;

create index if not exists dso_consultations_status_idx on public.dso_consultations (status, created_at desc);
create index if not exists contact_messages_status_idx  on public.contact_messages  (status, created_at desc);

-- ── DSO associate requests ───────────────────────────────────────────────────
create table if not exists public.dso_associate_requests (
  id           uuid primary key default gen_random_uuid(),
  dso_id       uuid not null references public.dsos(id) on delete cascade,
  cohort_id    uuid references public.cohorts(id) on delete set null,
  requested_by uuid references public.users(id),
  associates   jsonb not null default '[]',
  note         text,
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_notes  text,
  created_at   timestamptz default now(),
  decided_at   timestamptz
);
create index if not exists dso_associate_requests_dso_idx    on public.dso_associate_requests (dso_id);
create index if not exists dso_associate_requests_status_idx on public.dso_associate_requests (status, created_at desc);

-- ── Provider profile change requests ─────────────────────────────────────────
create table if not exists public.provider_change_requests (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references public.providers(id) on delete cascade,
  requested_by uuid references public.users(id),
  changes      jsonb not null,
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_notes  text,
  created_at   timestamptz default now(),
  decided_at   timestamptz
);
create index if not exists provider_change_requests_provider_idx on public.provider_change_requests (provider_id);
create index if not exists provider_change_requests_status_idx   on public.provider_change_requests (status, created_at desc);

-- ── Provider request decline reason ──────────────────────────────────────────
alter table public.provider_requests
  add column if not exists decline_reason text,
  add column if not exists declined_at    timestamptz;

-- ── RLS (API writes with the service role, which bypasses RLS) ───────────────
alter table public.dso_associate_requests   enable row level security;
alter table public.provider_change_requests enable row level security;

drop policy if exists "Admins read associate requests" on public.dso_associate_requests;
create policy "Admins read associate requests"
  on public.dso_associate_requests for select
  using (public.is_admin());

drop policy if exists "DSO owner reads own associate requests" on public.dso_associate_requests;
create policy "DSO owner reads own associate requests"
  on public.dso_associate_requests for select
  using (dso_id in (select id from public.dsos where owner_id = auth.uid()));

drop policy if exists "Admins read provider change requests" on public.provider_change_requests;
create policy "Admins read provider change requests"
  on public.provider_change_requests for select
  using (public.is_admin());

drop policy if exists "Provider owner reads own change requests" on public.provider_change_requests;
create policy "Provider owner reads own change requests"
  on public.provider_change_requests for select
  using (provider_id in (select id from public.providers where owner_id = auth.uid()));

-- No insert/update/delete policies: only the service role (server) can write.
