ALTER TABLE public.participants ADD COLUMN floor text NOT NULL DEFAULT 'ground' CHECK (floor IN ('ground','first'));
GRANT INSERT (floor), UPDATE (floor) ON public.participants TO anon, authenticated;
INSERT INTO public.rooms (number, map_x, map_y) VALUES (59,0,0),(61,0,0),(63,0,0),(71,0,0),(72,0,0),(75,0,0) ON CONFLICT (number) DO NOTHING;
COMMENT ON COLUMN public.participants.first_mentor_id IS 'DEPRECATED: the "started first" mark was removed; unused';