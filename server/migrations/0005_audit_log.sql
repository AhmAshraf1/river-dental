-- 0005_audit_log.sql — Admin audit log (D5).
-- Run MANUALLY in the Supabase SQL editor (not applied automatically).
-- The API writes rows with the service key (bypasses RLS); only admins may read via RLS.
-- Until this is run the API simply skips auditing and the admin page shows an install notice.

create table if not exists public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  actor_id    uuid,
  actor_role  text,
  action      text not null,
  method      text,
  path        text,
  entity      text,
  entity_id   text,
  status      int,
  changes     jsonb,
  ip          text,
  request_id  text
);

create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_actor_idx      on public.audit_logs (actor_id);
create index if not exists audit_logs_entity_idx     on public.audit_logs (entity, entity_id);

alter table public.audit_logs enable row level security;

-- Uses the existing public.is_admin() helper (see backend-docs/RLS Policies.sql).
drop policy if exists "Admins can read audit logs" on public.audit_logs;
create policy "Admins can read audit logs"
  on public.audit_logs for select
  using (public.is_admin());

-- No insert/update/delete policies: only the service role (server) can write.
