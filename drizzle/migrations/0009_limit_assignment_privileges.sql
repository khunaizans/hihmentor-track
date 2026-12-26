REVOKE ALL ON public.mentor_assignments FROM anon, authenticated;
GRANT SELECT ON public.mentor_assignments TO anon, authenticated;
GRANT UPDATE (done) ON public.mentor_assignments TO anon, authenticated;