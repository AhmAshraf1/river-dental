-- Already applied in production (verified 2026-12-13). Kept so a fresh database can be rebuilt.
CREATE OR REPLACE FUNCTION increment_rep_leads(p_rep_id UUID)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE reps
  SET leads_count = leads_count + 1
  WHERE id = p_rep_id;
END;
$$;
