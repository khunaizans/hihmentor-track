CREATE TABLE public.team_mentors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  mentor_id uuid NOT NULL REFERENCES public.mentors(id) ON DELETE CASCADE,
  started boolean NOT NULL DEFAULT false,
  started_at timestamptz,
  done boolean NOT NULL DEFAULT false,
  UNIQUE (participant_id, mentor_id)
);
CREATE INDEX team_mentors_mentor_id_idx ON public.team_mentors (mentor_id);
REVOKE ALL ON public.team_mentors FROM anon, authenticated;
GRANT SELECT ON public.team_mentors TO anon, authenticated;
GRANT INSERT (participant_id, mentor_id, started, done) ON public.team_mentors TO anon, authenticated;
GRANT UPDATE (participant_id, mentor_id, started, done) ON public.team_mentors TO anon, authenticated;
GRANT ALL ON public.team_mentors TO service_role;
ALTER TABLE public.team_mentors ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_team_mentors_read ON public.team_mentors FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY public_team_mentors_insert ON public.team_mentors FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY public_team_mentors_update ON public.team_mentors FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE FUNCTION public.stamp_team_mentor_start() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT NEW.started THEN
    NEW.started_at := NULL;
  ELSIF TG_OP = 'INSERT' OR OLD.started_at IS NULL THEN
    NEW.started_at := now();
  ELSE
    NEW.started_at := OLD.started_at;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER team_mentors_stamp BEFORE INSERT OR UPDATE ON public.team_mentors
  FOR EACH ROW EXECUTE FUNCTION public.stamp_team_mentor_start();

ALTER TABLE public.participants ADD COLUMN first_mentor_id uuid REFERENCES public.mentors(id) ON DELETE SET NULL;
CREATE INDEX participants_first_mentor_id_idx ON public.participants (first_mentor_id);
GRANT INSERT (first_mentor_id), UPDATE (first_mentor_id) ON public.participants TO anon, authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.team_mentors;