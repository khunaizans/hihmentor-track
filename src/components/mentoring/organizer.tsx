import { Link, useSearch } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Map, Wifi, WifiOff } from "lucide-react";
import { useLiveSync } from "@/lib/store";
import { FloorPlanMap } from "./workspace";
import { RoomTeams } from "./teams";
import { FLOORS, asFloor, roomLabel, validRoom } from "@/lib/mentoring";
import { organizerOptions } from "@/lib/organizer";

export function OrganizerPage() {
  const data = useSuspenseQuery(organizerOptions).data;
  const search = useSearch({ from: "/organizer" });
  const floor = asFloor(search.floor);
  const room = search.room && validRoom(Number(search.room), floor) ? Number(search.room) : null;
  const online = useLiveSync();
  return <main className="organizer-page" dir="rtl">
    <header className="organizer-heading"><div><h1>صفحة المنظم</h1><p>{room ? `فرق ${roomLabel(room, floor)}` : "اختر القاعة من الخريطة لمتابعة حالة الفرق والمرشدين"}</p></div>
      <span className="organizer-connection" role="status">{online ? <Wifi size={15} /> : <WifiOff size={15} />}{online ? "متصل" : "جارٍ الاتصال"}</span>
    </header>
    {room ? <section className="panel organizer-room" aria-label={roomLabel(room, floor)}>
      <div className="organizer-room-heading"><h2>القاعة <b dir="ltr">{room}</b> · {FLOORS[floor].label}</h2><Link className="btn-outline" to="/organizer" search={floor === "first" ? { floor } : {}}><Map size={16} />العودة إلى الخريطة</Link></div>
      <RoomTeams room={room} floor={floor} participants={data.participants} mentors={data.mentors} progress={data.progress} />
    </section> : <FloorPlanMap teams={data.participants} floor={floor} organizer />}
  </main>;
}
