-- 0007_terms_acceptance.sql — records when each dentist / DSO accepted the terms, and which version.
-- provider_applications already has agreement_accepted_at / agreement_version. Idempotent.
-- Must be run BEFORE deploying the API version that writes these columns.
alter table public.applications
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version     text;

alter table public.dso_consultations
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version     text;
