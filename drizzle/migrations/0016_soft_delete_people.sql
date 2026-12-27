ALTER TABLE public.mentors ADD COLUMN deleted_at timestamptz;
ALTER TABLE public.participants ADD COLUMN deleted_at timestamptz;
ALTER TABLE public.mentors DROP CONSTRAINT mentors_external_id_key;
ALTER TABLE public.participants DROP CONSTRAINT participants_external_id_key;
CREATE UNIQUE INDEX mentors_external_id_live_key ON public.mentors (external_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX participants_external_id_live_key ON public.participants (external_id) WHERE deleted_at IS NULL;