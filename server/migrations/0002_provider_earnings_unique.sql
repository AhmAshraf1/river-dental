-- Run in the Supabase SQL Editor before deploying Plan B1.
-- One earnings row per completed project (prevents double-crediting on retry).
CREATE UNIQUE INDEX IF NOT EXISTS uniq_earnings_project
  ON public.provider_earnings (project_id);
