ALTER TABLE public.mentors
  ADD COLUMN expertise text,
  ADD COLUMN expertise_detail text;

CREATE TABLE public.mentor_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id uuid NOT NULL REFERENCES public.mentors(id) ON DELETE CASCADE,
  slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 5),
  team_code text NOT NULL CHECK (btrim(team_code) <> ''),
  done boolean NOT NULL DEFAULT false,
  UNIQUE (mentor_id, slot),
  UNIQUE (mentor_id, team_code)
);
CREATE INDEX mentor_assignments_team_code_idx ON public.mentor_assignments (team_code);
GRANT SELECT ON public.mentor_assignments TO anon, authenticated;
GRANT UPDATE (done) ON public.mentor_assignments TO anon, authenticated;
GRANT ALL ON public.mentor_assignments TO service_role;
ALTER TABLE public.mentor_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_assignments_read ON public.mentor_assignments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY public_assignments_update ON public.mentor_assignments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.mentor_assignments;