-- Direct public access to operational tables is closed; the app server reads and writes them.
DROP POLICY IF EXISTS public_mentors_read ON public.mentors;
DROP POLICY IF EXISTS public_mentors_insert ON public.mentors;
DROP POLICY IF EXISTS public_mentors_update ON public.mentors;
DROP POLICY IF EXISTS public_participants_read ON public.participants;
DROP POLICY IF EXISTS public_participants_insert ON public.participants;
DROP POLICY IF EXISTS public_participants_update ON public.participants;
DROP POLICY IF EXISTS public_team_mentors_read ON public.team_mentors;
DROP POLICY IF EXISTS public_team_mentors_insert ON public.team_mentors;
DROP POLICY IF EXISTS public_team_mentors_update ON public.team_mentors;
DROP POLICY IF EXISTS public_assignments_read ON public.mentor_assignments;
DROP POLICY IF EXISTS public_assignments_update ON public.mentor_assignments;

REVOKE ALL ON public.mentors, public.participants, public.team_mentors, public.mentor_assignments FROM anon;
REVOKE ALL ON public.team_mentors, public.mentor_assignments FROM authenticated;
GRANT ALL ON public.mentors, public.participants, public.team_mentors, public.mentor_assignments TO service_role;

-- Retired session RPC could still change mentor records without any check.
REVOKE EXECUTE ON FUNCTION public.update_mentoring(uuid, public.mentor_status, uuid[], timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.dashboard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dashboard_stats() TO authenticated, service_role;

-- Attempt limits for the shared edit code.
CREATE TABLE public.sign_in_attempts (
  key text PRIMARY KEY,
  attempts int NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sign_in_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sign_in_attempts FROM anon, authenticated;
GRANT ALL ON public.sign_in_attempts TO service_role;

CREATE FUNCTION public.take_sign_in_attempt(_key text, _limit int, _window interval)
RETURNS boolean
LANGUAGE sql
SET search_path = ''
AS $$
  INSERT INTO public.sign_in_attempts AS a (key, attempts) VALUES (_key, 1)
  ON CONFLICT (key) DO UPDATE SET
    attempts = CASE WHEN a.window_start < now() - _window THEN 1 ELSE a.attempts + 1 END,
    window_start = CASE WHEN a.window_start < now() - _window THEN now() ELSE a.window_start END
  RETURNING a.attempts <= _limit;
$$;
REVOKE EXECUTE ON FUNCTION public.take_sign_in_attempt(text, int, interval) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_sign_in_attempt(text, int, interval) TO service_role;

CREATE FUNCTION public.return_sign_in_attempt(_key text)
RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  UPDATE public.sign_in_attempts SET attempts = greatest(attempts - 1, 0) WHERE key = _key;
$$;
REVOKE EXECUTE ON FUNCTION public.return_sign_in_attempt(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.return_sign_in_attempt(text) TO service_role;

-- Doorbell: a data-free ping so open pages refresh at once after any change.
CREATE FUNCTION public.ring_mentoring_state()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  BEGIN
    PERFORM realtime.send('{}'::jsonb, 'changed', 'mentoring-state', false);
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ring_mentoring_state() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER ring_mentors AFTER INSERT OR UPDATE OR DELETE ON public.mentors FOR EACH STATEMENT EXECUTE FUNCTION public.ring_mentoring_state();
CREATE TRIGGER ring_participants AFTER INSERT OR UPDATE OR DELETE ON public.participants FOR EACH STATEMENT EXECUTE FUNCTION public.ring_mentoring_state();
CREATE TRIGGER ring_team_mentors AFTER INSERT OR UPDATE OR DELETE ON public.team_mentors FOR EACH STATEMENT EXECUTE FUNCTION public.ring_mentoring_state();
CREATE TRIGGER ring_mentor_assignments AFTER INSERT OR UPDATE OR DELETE ON public.mentor_assignments FOR EACH STATEMENT EXECUTE FUNCTION public.ring_mentoring_state();