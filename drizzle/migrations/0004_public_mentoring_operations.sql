GRANT SELECT ON public.rooms, public.mentors, public.participants, public.session_participants TO anon, authenticated;
GRANT SELECT (id,mentor_id,mentor_name,room_number,started_at,ended_at,duration_seconds) ON public.mentoring_sessions TO anon;
CREATE POLICY public_rooms_read ON public.rooms FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY public_mentors_read ON public.mentors FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY public_participants_read ON public.participants FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY public_sessions_read ON public.mentoring_sessions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY public_links_read ON public.session_participants FOR SELECT TO anon, authenticated USING (true);
GRANT INSERT (name,external_id,room_number,active), UPDATE (name,external_id,room_number,active) ON public.mentors TO anon;
GRANT INSERT (name,external_id,team_number,active), UPDATE (name,external_id,team_number,active) ON public.participants TO anon;
CREATE POLICY public_mentors_insert ON public.mentors FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY public_mentors_update ON public.mentors FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY public_participants_insert ON public.participants FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY public_participants_update ON public.participants FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
GRANT EXECUTE ON FUNCTION public.dashboard_stats(), public.server_clock() TO anon, authenticated;
CREATE OR REPLACE FUNCTION public.guard_mentor_state() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$ BEGIN IF current_user IN ('anon','authenticated') AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.selected_participants IS DISTINCT FROM OLD.selected_participants OR NEW.updated_at IS DISTINCT FROM OLD.updated_at) THEN RAISE EXCEPTION 'استخدم أدوات الجلسة لتحديث حالة المرشد'; END IF; IF OLD.status='busy' AND (NEW.room_number IS DISTINCT FROM OLD.room_number OR NEW.active IS DISTINCT FROM OLD.active) THEN RAISE EXCEPTION 'أنهِ الجلسة قبل نقل المرشد أو إلغاء تفعيله'; END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.update_mentoring(_mentor uuid, _status public.mentor_status, _participants uuid[], _expected timestamptz) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE m public.mentors; sid uuid; t timestamptz:=clock_timestamp(); actor uuid:=coalesce(auth.uid(),'00000000-0000-0000-0000-000000000000'::uuid);
BEGIN
IF _status IS NULL OR _participants IS NULL OR _expected IS NULL THEN RAISE EXCEPTION 'بيانات الجلسة غير صالحة'; END IF;
SELECT * INTO m FROM public.mentors WHERE id=_mentor AND active FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'المرشد غير متاح'; END IF;
IF m.updated_at IS DISTINCT FROM _expected THEN RAISE EXCEPTION 'تم التحديث من جهاز آخر؛ أعد المحاولة'; END IF;
IF cardinality(_participants)>3 OR cardinality(_participants)<>(SELECT count(DISTINCT x) FROM unnest(_participants) x) THEN RAISE EXCEPTION 'اختر حتى 3 مشاركين مختلفين'; END IF;
IF EXISTS(SELECT 1 FROM unnest(_participants) x WHERE NOT EXISTS(SELECT 1 FROM public.participants p WHERE p.id=x AND p.active)) THEN RAISE EXCEPTION 'مشارك غير صالح'; END IF;
IF _status='busy' AND cardinality(_participants)=0 THEN RAISE EXCEPTION 'اختر مشاركاً واحداً على الأقل'; END IF;
IF m.status='busy' AND _status='busy' AND m.selected_participants IS DISTINCT FROM _participants THEN RAISE EXCEPTION 'أنهِ الجلسة قبل تغيير المشاركين'; END IF;
IF _status='completed' AND m.status<>'busy' THEN RAISE EXCEPTION 'لا توجد جلسة نشطة'; END IF;
IF m.status='busy' AND _status='available' THEN RAISE EXCEPTION 'أنهِ الجلسة أولاً'; END IF;
IF m.status<>'busy' AND _status='busy' THEN
INSERT INTO public.mentoring_sessions(mentor_id,mentor_name,room_number,started_at,organizer_id,organizer_email) VALUES(m.id,m.name,m.room_number,t,actor,coalesce(auth.jwt()->>'email','')) RETURNING id INTO sid;
INSERT INTO public.session_participants SELECT sid,p.id,p.name FROM public.participants p WHERE p.id=ANY(_participants);
ELSIF m.status='busy' AND _status='completed' THEN
UPDATE public.mentoring_sessions SET ended_at=t,duration_seconds=greatest(0,floor(extract(epoch FROM t-started_at))::integer) WHERE mentor_id=m.id AND ended_at IS NULL;
END IF;
UPDATE public.mentors SET status=_status,selected_participants=CASE WHEN _status='available' AND m.status='completed' THEN '{}'::uuid[] WHEN _status='completed' THEN m.selected_participants ELSE _participants END,updated_at=t WHERE id=m.id;
INSERT INTO public.activity_logs(user_id,action,mentor_id) VALUES(actor,_status::text,m.id);
END $$;
GRANT EXECUTE ON FUNCTION public.update_mentoring(uuid,public.mentor_status,uuid[],timestamptz) TO anon, authenticated;