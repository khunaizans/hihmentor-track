REVOKE ALL ON public.activity_logs, public.user_roles, public.mentoring_sessions, public.session_participants, public.rooms, public.mentors, public.participants FROM anon, authenticated;

GRANT SELECT ON public.rooms, public.mentors, public.participants, public.session_participants TO anon, authenticated;
GRANT SELECT (id, mentor_id, mentor_name, room_number, started_at, ended_at, duration_seconds) ON public.mentoring_sessions TO anon, authenticated;
GRANT INSERT (name, external_id, room_number, active), UPDATE (name, external_id, room_number, active) ON public.mentors TO anon, authenticated;
GRANT INSERT (name, external_id, team_number, active), UPDATE (name, external_id, team_number, active) ON public.participants TO anon, authenticated;
GRANT SELECT ON public.user_roles, public.activity_logs TO authenticated;