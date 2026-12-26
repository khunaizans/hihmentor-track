ALTER TABLE public.participants
  ADD COLUMN room_number integer REFERENCES public.rooms(number),
  ADD COLUMN mentor_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN status public.mentor_status NOT NULL DEFAULT 'available';
CREATE INDEX participants_room_number_idx ON public.participants (room_number);
GRANT INSERT (room_number, mentor_ids, status), UPDATE (room_number, mentor_ids, status) ON public.participants TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.validate_participant_record()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$ BEGIN
  IF btrim(NEW.name)='' THEN RAISE EXCEPTION 'اسم المشارك مطلوب'; END IF;
  IF cardinality(NEW.mentor_ids) > 3 THEN RAISE EXCEPTION 'اختر حتى 3 مرشدين'; END IF;
  IF (SELECT count(DISTINCT x) FROM unnest(NEW.mentor_ids) x) <> cardinality(NEW.mentor_ids) THEN RAISE EXCEPTION 'لا يمكن اختيار المرشد نفسه مرتين'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(NEW.mentor_ids) x WHERE NOT EXISTS (SELECT 1 FROM public.mentors m WHERE m.id = x)) THEN RAISE EXCEPTION 'المرشد غير موجود'; END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.dashboard_stats()
 RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public'
AS $function$
WITH ms AS (
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM participants p WHERE p.active AND p.status='busy' AND m.id = ANY(p.mentor_ids)) THEN 'busy'
    WHEN EXISTS (SELECT 1 FROM participants p WHERE p.active AND p.status='completed' AND m.id = ANY(p.mentor_ids)) THEN 'completed'
    ELSE 'available' END st
  FROM mentors m WHERE m.active)
SELECT jsonb_build_object(
  'mentors',(SELECT count(*) FROM ms),
  'participants',(SELECT count(*) FROM participants WHERE active),
  'available',(SELECT count(*) FROM ms WHERE st='available'),
  'busy',(SELECT count(*) FROM ms WHERE st='busy'),
  'completed',(SELECT count(*) FROM ms WHERE st='completed'),
  'sessions',(SELECT count(*) FROM mentoring_sessions),
  'mentored',(SELECT count(*) FROM participants WHERE active AND status='completed'),
  'average',0,
  'per_room',(SELECT coalesce(jsonb_agg(t),'[]') FROM (SELECT r.number,count(s.id) sessions FROM rooms r LEFT JOIN mentoring_sessions s ON s.room_number=r.number GROUP BY r.number ORDER BY r.number)t),
  'durations','[]'::jsonb) $function$;