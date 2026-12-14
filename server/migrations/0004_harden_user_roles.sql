-- 0004_harden_user_roles.sql — OPTIONAL, NOT APPLIED. Test on a Supabase branch first.
-- Inspect the LIVE definitions before changing anything (the docs may be out of date).

-- Step 1 (read-only):
-- SELECT pg_get_functiondef('public.handle_new_user'::regproc);
-- SELECT polname, pg_get_expr(polqual, polrelid) AS using_expr, pg_get_expr(polwithcheck, polrelid) AS check_expr
--   FROM pg_policy WHERE polrelid = 'public.users'::regclass;

-- Step 2 (S1): only self-service roles are taken from signup metadata; the server sets other roles with the service key.
-- CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
-- BEGIN
--   INSERT INTO public.users (id, email, role)
--   VALUES (NEW.id, NEW.email,
--     CASE WHEN NEW.raw_user_meta_data->>'role' IN ('dentist','dso') THEN (NEW.raw_user_meta_data->>'role')::user_role ELSE 'dentist' END)
--   ON CONFLICT (id) DO NOTHING;
--   RETURN NEW;
-- END; $$;

-- Step 3 (S2): users cannot change their own role (admins via is_admin(), service key and SQL editor still can).
-- CREATE OR REPLACE FUNCTION public.prevent_role_self_change() RETURNS trigger LANGUAGE plpgsql AS $$
-- BEGIN
--   IF NEW.role IS DISTINCT FROM OLD.role
--      AND current_user NOT IN ('postgres','service_role','supabase_admin')
--      AND NOT public.is_admin() THEN
--     RAISE EXCEPTION 'Changing role is not allowed';
--   END IF;
--   RETURN NEW;
-- END; $$;
-- CREATE TRIGGER users_prevent_role_self_change BEFORE UPDATE ON public.users
--   FOR EACH ROW EXECUTE FUNCTION public.prevent_role_self_change();
