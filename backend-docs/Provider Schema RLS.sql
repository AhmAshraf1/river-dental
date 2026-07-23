-- ═══════════════════════════════════════════════════════════
-- RIVER DENTAL — Provider Dashboard: Schema + RLS Additions
-- Run this entire file in Supabase SQL Editor AFTER the base
-- Database_Schema_for_Project.sql and RLS_Policies.sql.
-- 100% additive — does not alter any existing table/policy.
-- ═══════════════════════════════════════════════════════════

-- ─────────────────────────────────────────
-- STEP 0: New role + new enums
-- ─────────────────────────────────────────

-- Adds 'provider' to the existing user_role enum
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'provider';

CREATE TYPE request_status AS ENUM (
  'pending_admin_review', 'routed', 'proposal_submitted',
  'matched', 'declined', 'expired'
);

CREATE TYPE proposal_status AS ENUM (
  'pending_admin_review', 'sent_to_applicant',
  'accepted', 'rejected_by_admin', 'withdrawn'
);

CREATE TYPE project_status AS ENUM (
  'awaiting_admin', 'awaiting_applicant', 'confirmed',
  'completed', 'cancelled', 'declined', 'expired'
);

-- ─────────────────────────────────────────
-- STEP 1: PROVIDERS (mirrors dsos structurally)
-- ─────────────────────────────────────────

CREATE TABLE providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES users(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'solo',           -- 'solo' | 'institution'
  specialties TEXT[],
  country TEXT,
  contact_name TEXT,
  contact_role TEXT,
  email TEXT,
  phone TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'verified' | 'rejected'
  profile_completion JSONB DEFAULT '{}',        -- e.g. { "credentials": true, "facility": false, "payout_details": false }
  payout_details_status TEXT NOT NULL DEFAULT 'incomplete', -- 'incomplete' | 'complete'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- STEP 2: PROVIDER_REQUESTS
-- One row per (application, provider) routing decision made by admin.
-- Snapshot fields (specialty/country/format) captured at routing time.
-- ─────────────────────────────────────────

CREATE TABLE provider_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES applications(id),
  provider_id UUID REFERENCES providers(id),
  specialty TEXT,
  country TEXT,
  format TEXT,                                  -- duration/format snapshot, e.g. "5 Days / Hands-on"
  status request_status NOT NULL DEFAULT 'routed',
  routed_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- STEP 3: PROPOSALS
-- Submitted by a provider in response to a provider_request.
-- ─────────────────────────────────────────

CREATE TABLE proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES provider_requests(id),
  provider_id UUID REFERENCES providers(id),
  pricing NUMERIC(10,2),
  currency TEXT DEFAULT 'USD',
  proposed_dates TEXT,
  terms TEXT,
  notes TEXT,
  status proposal_status NOT NULL DEFAULT 'pending_admin_review',
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  sent_to_applicant_at TIMESTAMPTZ,
  admin_notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- STEP 4: PROVIDER_PROJECTS
-- Created alongside a proposal submission; progresses through the
-- admin/applicant pipeline stages via `status`.
-- ─────────────────────────────────────────

CREATE TABLE provider_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID REFERENCES proposals(id),
  provider_id UUID REFERENCES providers(id),
  applicant_id UUID REFERENCES users(id),
  status project_status NOT NULL DEFAULT 'awaiting_admin',
  start_date DATE,
  value NUMERIC(10,2),
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- STEP 5: PROVIDER_EARNINGS (ledger)
-- ─────────────────────────────────────────

CREATE TABLE provider_earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID REFERENCES providers(id),
  project_id UUID REFERENCES provider_projects(id),
  amount NUMERIC(10,2),
  period DATE,                                  -- month bucket, e.g. first-of-month date, for trend charting
  paid_status TEXT NOT NULL DEFAULT 'pending',   -- 'pending' | 'paid'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- STEP 6: INDEXES
-- ─────────────────────────────────────────

CREATE INDEX idx_provider_requests_provider ON provider_requests(provider_id);
CREATE INDEX idx_provider_requests_status   ON provider_requests(status);
CREATE INDEX idx_proposals_request          ON proposals(request_id);
CREATE INDEX idx_proposals_provider         ON proposals(provider_id);
CREATE INDEX idx_proposals_status           ON proposals(status);
CREATE INDEX idx_projects_provider          ON provider_projects(provider_id);
CREATE INDEX idx_projects_status            ON provider_projects(status);
CREATE INDEX idx_earnings_provider          ON provider_earnings(provider_id);
CREATE INDEX idx_earnings_period            ON provider_earnings(period);


-- ═══════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY — follows the exact pattern of
-- RLS_Policies.sql (uses the same is_admin() helper already defined there)
-- ═══════════════════════════════════════════════════════════

ALTER TABLE public.providers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_requests  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_projects  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_earnings  ENABLE ROW LEVEL SECURITY;

-- Helper: is this user a provider owner check reused inline below via
-- `provider_id IN (SELECT id FROM providers WHERE owner_id = auth.uid())`
-- (kept inline, same style as `dsos: read own` in RLS_Policies.sql)

-- ── PROVIDERS ──────────────────────────────────────────────
CREATE POLICY "providers: read own"
  ON public.providers FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "providers: update own"
  ON public.providers FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "providers: admin all"
  ON public.providers FOR ALL
  USING (public.is_admin());

-- ── PROVIDER_REQUESTS ──────────────────────────────────────
CREATE POLICY "provider_requests: provider read own"
  ON public.provider_requests FOR SELECT
  USING (
    provider_id IN (SELECT id FROM public.providers WHERE owner_id = auth.uid())
  );

CREATE POLICY "provider_requests: admin all"
  ON public.provider_requests FOR ALL
  USING (public.is_admin());

-- ── PROPOSALS ──────────────────────────────────────────────
CREATE POLICY "proposals: provider read own"
  ON public.proposals FOR SELECT
  USING (
    provider_id IN (SELECT id FROM public.providers WHERE owner_id = auth.uid())
  );

CREATE POLICY "proposals: provider insert own"
  ON public.proposals FOR INSERT
  WITH CHECK (
    provider_id IN (SELECT id FROM public.providers WHERE owner_id = auth.uid())
  );

CREATE POLICY "proposals: admin all"
  ON public.proposals FOR ALL
  USING (public.is_admin());

-- ── PROVIDER_PROJECTS ──────────────────────────────────────
CREATE POLICY "provider_projects: provider read own"
  ON public.provider_projects FOR SELECT
  USING (
    provider_id IN (SELECT id FROM public.providers WHERE owner_id = auth.uid())
  );

CREATE POLICY "provider_projects: admin all"
  ON public.provider_projects FOR ALL
  USING (public.is_admin());

-- ── PROVIDER_EARNINGS ──────────────────────────────────────
CREATE POLICY "provider_earnings: provider read own"
  ON public.provider_earnings FOR SELECT
  USING (
    provider_id IN (SELECT id FROM public.providers WHERE owner_id = auth.uid())
  );

CREATE POLICY "provider_earnings: admin all"
  ON public.provider_earnings FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- VERIFY: Check the new policies were created
-- ═══════════════════════════════════════════════════════════

SELECT
  schemaname,
  tablename,
  policyname,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('providers', 'provider_requests', 'proposals', 'provider_projects', 'provider_earnings')
ORDER BY tablename, policyname;
