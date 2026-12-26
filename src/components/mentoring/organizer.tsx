import { useEffect, useState } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Map, Wifi, WifiOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { FloorPlanMap } from "./workspace";
import { RoomTeams } from "./teams";
import { validRoom } from "@/lib/mentoring";
import { organizerOptions } from "@/lib/organizer";

export function OrganizerPage() {
  const data = useSuspenseQuery(organizerOptions).data;
  const search = useSearch({ from: "/organizer" });
  const room = search.room && validRoom(Number(search.room)) ? Number(search.room) : null;
  const qc = useQueryClient();
  const [online, setOnline] = useState(false);
  useEffect(() => {
    let pending: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(pending);
      pending = setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ["organizer"] });
        void qc.invalidateQueries({ queryKey: ["operations"] });
      }, 150);
    };
    const channel = supabase.channel(`organizer-${crypto.randomUUID()}`);
    for (const table of ["mentors", "participants", "team_mentors"])
      for (const event of ["INSERT", "UPDATE"] as const)
        channel.on("postgres_changes", { event, schema: "public", table }, refresh);
    channel.subscribe((state) => { setOnline(state === "SUBSCRIBED"); if (state === "SUBSCRIBED") refresh(); });
    window.addEventListener("online", refresh);
    return () => { clearTimeout(pending); window.removeEventListener("online", refresh); void supabase.removeChannel(channel); };
  }, [qc]);
  return <main className="organizer-page" dir="rtl">
    <header className="organizer-heading"><div><h1>صفحة المنظم</h1><p>{room ? `فرق القاعة ${room}` : "اختر القاعة من الخريطة لإدارة الفرق والمرشدين"}</p></div>
      <span className="organizer-connection" role="status">{online ? <Wifi size={15} /> : <WifiOff size={15} />}{online ? "متصل" : "جارٍ الاتصال"}</span>
    </header>
    {room ? <section className="panel organizer-room" aria-label={`القاعة ${room}`}>
      <div className="organizer-room-heading"><h2>القاعة <b dir="ltr">{room}</b></h2><Link className="btn-outline" to="/organizer" search={{}}><Map size={16} />العودة إلى الخريطة</Link></div>
      <RoomTeams room={room} participants={data.participants} mentors={data.mentors} progress={data.progress} />
    </section> : <FloorPlanMap teams={data.participants} organizer />}
  </main>;
}
