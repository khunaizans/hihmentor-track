-- Run through Lovable Cloud data tools, never during page loading.
-- Historical rooms and participant assignments are intentionally retained.
UPDATE public.rooms SET ground_active = false, first_active = false;
INSERT INTO public.rooms (number, map_x, map_y, ground_active, first_active)
SELECT number, 0, 0,
  number IN (13,14,34,35,37,38,55,67,68,70,82,86,87),
  number IN (59,63,69,71,72,74,75)
FROM unnest(ARRAY[13,14,34,35,37,38,55,59,63,67,68,69,70,71,72,74,75,82,86,87]) AS number
ON CONFLICT (number) DO UPDATE
SET ground_active = excluded.ground_active, first_active = excluded.first_active;
-- Keep the current room catalog in sync while preserving inactive historical locations.
UPDATE public.room_locations l SET active = CASE WHEN l.floor = 'ground' THEN r.ground_active ELSE r.first_active END FROM public.rooms r WHERE l.room_number = r.number;
UPDATE public.room_locations SET active = true WHERE key = 'ground-open-hall';
