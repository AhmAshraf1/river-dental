-- 0003_retire_clinic_role.sql — NOT APPLIED. Run manually in the Supabase SQL Editor,
-- one step at a time, AFTER the code that retires the clinic role is deployed.

-- Step 1 (read-only): who still has the role?
-- SELECT id, email, first_name, last_name, created_at FROM public.users WHERE role = 'clinic';

-- Step 2 (read-only): are they referenced anywhere? (expect 0s)
-- SELECT 'bookings', count(*) FROM public.bookings WHERE user_id IN (SELECT id FROM public.users WHERE role='clinic')
-- UNION ALL SELECT 'applications', count(*) FROM public.applications WHERE user_id IN (SELECT id FROM public.users WHERE role='clinic')
-- UNION ALL SELECT 'case_logs', count(*) FROM public.case_logs WHERE user_id IN (SELECT id FROM public.users WHERE role='clinic');

-- Step 3a (recommended): block sign-in but keep the rows
-- UPDATE auth.users SET banned_until = '2999-12-31 00:00:00+00'
--  WHERE id IN (SELECT id FROM public.users WHERE role = 'clinic');
-- Step 3b (alternative): delete via Dashboard > Authentication > Users (cascades to public.users; FK errors = safe stop).

-- Step 4: drop clinic RLS + helper (no CASCADE — if it errors, something else depends on it; stop and review)
-- DROP POLICY IF EXISTS "case_logs: clinic insert" ON public.case_logs;
-- DROP POLICY IF EXISTS "case_logs: clinic read"   ON public.case_logs;
-- DROP FUNCTION IF EXISTS public.is_clinic();

-- Step 5: prevent new clinic rows (the enum value stays — Postgres cannot safely drop enum values)
-- ALTER TABLE public.users ADD CONSTRAINT users_role_not_clinic CHECK (role::text <> 'clinic') NOT VALID;

-- Step 6 (optional): enforce one case log per booking (closes the POST race)
-- SELECT booking_id, count(*) FROM public.case_logs GROUP BY 1 HAVING count(*) > 1;  -- must return 0 rows first
-- CREATE UNIQUE INDEX IF NOT EXISTS uniq_case_logs_booking ON public.case_logs (booking_id);
