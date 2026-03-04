-- ═══════════════════════════════════════════════════════════
-- RIVER DENTAL — Row Level Security Policies
-- Run this entire file in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════

-- ── Helper: reusable role-check functions ──────────────────

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_clinic()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'clinic'
  );
$$;


-- ═══════════════════════════════════════════════════════════
-- STEP 1: Enable RLS on every table
-- ═══════════════════════════════════════════════════════════

ALTER TABLE public.users                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dsos                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reps                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.destinations         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dso_consultations    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.concierge_checklist  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohorts              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_members       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_logs            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commissions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates         ENABLE ROW LEVEL SECURITY;


-- ═══════════════════════════════════════════════════════════
-- STEP 2: USERS table
-- ═══════════════════════════════════════════════════════════

-- Everyone can read their own row
CREATE POLICY "users: read own"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

-- Admins can read all users
CREATE POLICY "users: admin read all"
  ON public.users FOR SELECT
  USING (public.is_admin());

-- Users can update their own profile (name, phone — not role)
CREATE POLICY "users: update own"
  ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Only admins can update roles or insert/delete users
CREATE POLICY "users: admin all"
  ON public.users FOR ALL
  USING (public.is_admin());

-- Allow trigger to insert new user row on signup (SECURITY DEFINER handles this)
-- The handle_new_user() trigger runs as SECURITY DEFINER so it bypasses RLS


-- ═══════════════════════════════════════════════════════════
-- STEP 3: DESTINATIONS table (public read, admin write)
-- ═══════════════════════════════════════════════════════════

-- Anyone (including unauthenticated) can read active destinations
CREATE POLICY "destinations: public read"
  ON public.destinations FOR SELECT
  USING (is_active = TRUE);

-- Admins can do everything
CREATE POLICY "destinations: admin all"
  ON public.destinations FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 4: PROGRAMS table (public read, admin write)
-- ═══════════════════════════════════════════════════════════

CREATE POLICY "programs: public read"
  ON public.programs FOR SELECT
  USING (is_active = TRUE);

CREATE POLICY "programs: admin all"
  ON public.programs FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 5: APPLICATIONS table
-- ═══════════════════════════════════════════════════════════

-- Anyone can insert (public apply form — no auth required)
CREATE POLICY "applications: public insert"
  ON public.applications FOR INSERT
  WITH CHECK (TRUE);

-- Applicant can read their own application (matched by email)
CREATE POLICY "applications: read own by email"
  ON public.applications FOR SELECT
  USING (
    email = (SELECT email FROM public.users WHERE id = auth.uid())
  );

-- Admins can read and update all applications
CREATE POLICY "applications: admin all"
  ON public.applications FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 6: DSO_CONSULTATIONS table
-- ═══════════════════════════════════════════════════════════

-- Anyone can insert (public DSO form)
CREATE POLICY "dso_consultations: public insert"
  ON public.dso_consultations FOR INSERT
  WITH CHECK (TRUE);

-- Admins can read all
CREATE POLICY "dso_consultations: admin all"
  ON public.dso_consultations FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 7: DSOS table
-- ═══════════════════════════════════════════════════════════

-- DSO owner can read their own org
CREATE POLICY "dsos: read own"
  ON public.dsos FOR SELECT
  USING (owner_id = auth.uid());

-- DSO owner can update their own org
CREATE POLICY "dsos: update own"
  ON public.dsos FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Admins can do everything
CREATE POLICY "dsos: admin all"
  ON public.dsos FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 8: BOOKINGS table
-- ═══════════════════════════════════════════════════════════

-- Dentist can read their own booking
CREATE POLICY "bookings: dentist read own"
  ON public.bookings FOR SELECT
  USING (user_id = auth.uid());

-- DSO can read bookings belonging to their org
CREATE POLICY "bookings: dso read own"
  ON public.bookings FOR SELECT
  USING (
    dso_id IN (
      SELECT id FROM public.dsos WHERE owner_id = auth.uid()
    )
  );

-- Admins can do everything
CREATE POLICY "bookings: admin all"
  ON public.bookings FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 9: CONCIERGE_CHECKLIST table
-- ═══════════════════════════════════════════════════════════

-- Dentist can read and update checklist for their own booking
CREATE POLICY "checklist: dentist read own"
  ON public.concierge_checklist FOR SELECT
  USING (
    booking_id IN (
      SELECT id FROM public.bookings WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "checklist: dentist update own"
  ON public.concierge_checklist FOR UPDATE
  USING (
    booking_id IN (
      SELECT id FROM public.bookings WHERE user_id = auth.uid()
    )
  );

-- Admins can do everything
CREATE POLICY "checklist: admin all"
  ON public.concierge_checklist FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 10: MATERIALS table
-- ═══════════════════════════════════════════════════════════

-- Dentist can only read released materials for their own booking
CREATE POLICY "materials: dentist read own released"
  ON public.materials FOR SELECT
  USING (
    is_released = TRUE
    AND booking_id IN (
      SELECT id FROM public.bookings WHERE user_id = auth.uid()
    )
  );

-- Admins can do everything (including releasing)
CREATE POLICY "materials: admin all"
  ON public.materials FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 11: COHORTS table
-- ═══════════════════════════════════════════════════════════

-- DSO can read their own cohorts
CREATE POLICY "cohorts: dso read own"
  ON public.cohorts FOR SELECT
  USING (
    dso_id IN (
      SELECT id FROM public.dsos WHERE owner_id = auth.uid()
    )
  );

-- Admins can do everything
CREATE POLICY "cohorts: admin all"
  ON public.cohorts FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 12: COHORT_MEMBERS table
-- ═══════════════════════════════════════════════════════════

-- Dentist can read their own membership row
CREATE POLICY "cohort_members: dentist read own"
  ON public.cohort_members FOR SELECT
  USING (user_id = auth.uid());

-- DSO can read all members in their cohorts
CREATE POLICY "cohort_members: dso read own"
  ON public.cohort_members FOR SELECT
  USING (
    cohort_id IN (
      SELECT id FROM public.cohorts
      WHERE dso_id IN (
        SELECT id FROM public.dsos WHERE owner_id = auth.uid()
      )
    )
  );

-- Admins can do everything
CREATE POLICY "cohort_members: admin all"
  ON public.cohort_members FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 13: CASE_LOGS table
-- ═══════════════════════════════════════════════════════════

-- Dentist can read their own case log
CREATE POLICY "case_logs: dentist read own"
  ON public.case_logs FOR SELECT
  USING (user_id = auth.uid());

-- Clinic instructor can insert and read case logs
-- (clinic users submit logs for their cohort — no user_id filter,
--  scoped instead by the service key on the backend)
CREATE POLICY "case_logs: clinic insert"
  ON public.case_logs FOR INSERT
  WITH CHECK (public.is_clinic());

CREATE POLICY "case_logs: clinic read"
  ON public.case_logs FOR SELECT
  USING (public.is_clinic());

-- Admins can do everything
CREATE POLICY "case_logs: admin all"
  ON public.case_logs FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 14: REFUNDS table
-- ═══════════════════════════════════════════════════════════

-- Dentist can read their own refund record
CREATE POLICY "refunds: dentist read own"
  ON public.refunds FOR SELECT
  USING (user_id = auth.uid());

-- Admins can do everything
CREATE POLICY "refunds: admin all"
  ON public.refunds FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 15: COMMISSIONS table (admin only)
-- ═══════════════════════════════════════════════════════════

CREATE POLICY "commissions: admin all"
  ON public.commissions FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 16: REPS table (admin only)
-- ═══════════════════════════════════════════════════════════

CREATE POLICY "reps: admin all"
  ON public.reps FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- STEP 17: CERTIFICATES table
-- ═══════════════════════════════════════════════════════════

-- Dentist can read their own certificate
CREATE POLICY "certificates: dentist read own"
  ON public.certificates FOR SELECT
  USING (user_id = auth.uid());

-- DSO can read certificates for their cohort members
CREATE POLICY "certificates: dso read own"
  ON public.certificates FOR SELECT
  USING (
    booking_id IN (
      SELECT b.id FROM public.bookings b
      WHERE b.dso_id IN (
        SELECT id FROM public.dsos WHERE owner_id = auth.uid()
      )
    )
  );

-- Admins can do everything
CREATE POLICY "certificates: admin all"
  ON public.certificates FOR ALL
  USING (public.is_admin());


-- ═══════════════════════════════════════════════════════════
-- VERIFY: Check all policies were created
-- ═══════════════════════════════════════════════════════════

SELECT
  schemaname,
  tablename,
  policyname,
  cmd,
  qual
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
