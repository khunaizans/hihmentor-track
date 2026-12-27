ALTER TABLE public.mentors ADD COLUMN attendance_status text NOT NULL DEFAULT 'absent';
ALTER TABLE public.mentors ADD CONSTRAINT mentors_attendance_status_valid CHECK (attendance_status IN ('absent','on_the_way','present'));
ALTER TABLE public.rooms ADD COLUMN ground_active boolean NOT NULL DEFAULT false;
ALTER TABLE public.rooms ADD COLUMN first_active boolean NOT NULL DEFAULT false;
UPDATE public.rooms SET ground_active = number IN (13,14,34,35,37,38,55,67,68,70,74,82,86,87), first_active = number IN (59,63,74,75,69,71,72,61);
CREATE OR REPLACE FUNCTION public.dashboard_stats() RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public' AS $function$
WITH ms AS (
 SELECT m.attendance_status, CASE
 WHEN EXISTS (SELECT 1 FROM participants p WHERE p.active AND p.status='busy' AND m.id=ANY(p.mentor_ids)) THEN 'busy'
 WHEN EXISTS (SELECT 1 FROM participants p WHERE p.active AND p.status='completed' AND m.id=ANY(p.mentor_ids)) THEN 'completed'
 ELSE 'available' END st FROM mentors m WHERE m.active)
SELECT jsonb_build_object(
 'mentors',(SELECT count(*) FROM ms),
 'rooms',(SELECT count(*) FILTER (WHERE ground_active) + count(*) FILTER (WHERE first_active) FROM rooms),
 'attendance',(SELECT jsonb_build_object('absent',count(*) FILTER (WHERE attendance_status='absent'),'on_the_way',count(*) FILTER (WHERE attendance_status='on_the_way'),'present',count(*) FILTER (WHERE attendance_status='present')) FROM ms),
 'participants',(SELECT count(*) FROM participants WHERE active),
 'available',(SELECT count(*) FROM ms WHERE st='available'),
 'busy',(SELECT count(*) FROM ms WHERE st='busy'),
 'completed',(SELECT count(*) FROM ms WHERE st='completed'),
 'sessions',(SELECT count(*) FROM mentoring_sessions),
 'mentored',(SELECT count(*) FROM participants WHERE active AND status='completed'),
 'average',0,
 'per_room','[]'::jsonb,'durations','[]'::jsonb)
$function$;