import { Link, useSearch } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { GraduationCap, Map, Users, Wifi, WifiOff } from "lucide-react";
import { useLiveSync } from "@/lib/store";
import { FloorPlanMap } from "./workspace";
import { RoomTeams } from "./teams";
import { PeopleManager } from "./admin";
import { FLOORS, asFloor, roomLabel, validRoom } from "@/lib/mentoring";
import { organizerOptions } from "@/lib/organizer";

export function OrganizerPage() {
  const data = useSuspenseQuery(organizerOptions).data;
  const search = useSearch({ from: "/organizer" });
  const floor = asFloor(search.floor);
  const room = search.room && validRoom(Number(search.room), floor) ? Number(search.room) : null;
  const online = useLiveSync();
  const view = search.view === "mentors" || search.view === "participants" ? search.view : null;
  return <main className="organizer-page" dir="rtl">
    <header className="organizer-heading"><div><h1>صفحة المنظم</h1><p>{view === "mentors" ? "إضافة المرشدين وتعديلهم وتسجيل حضورهم" : view ? "إضافة الفرق وتعديلها وتحديد قاعاتها" : room ? `فرق ${roomLabel(room, floor)}` : "اختر القاعة من الخريطة لإدارة الفرق والمرشدين"}</p></div>
      <span className="organizer-connection" role="status">{online ? <Wifi size={15} /> : <WifiOff size={15} />}{online ? "متصل" : "جارٍ الاتصال"}</span>
    </header>
    <nav className="organizer-tabs" aria-label="أقسام صفحة المنظم">
      <Link className={`btn-outline ${!view ? "selected" : ""}`} to="/organizer" search={{}}><Map size={16} />الخريطة</Link>
      <Link className={`btn-outline ${view === "mentors" ? "selected" : ""}`} to="/organizer" search={{ view: "mentors" }}><GraduationCap size={16} />المرشدين</Link>
      <Link className={`btn-outline ${view === "participants" ? "selected" : ""}`} to="/organizer" search={{ view: "participants" }}><Users size={16} />الفرق</Link>
    </nav>
    {view ? <PeopleManager kind={view} data={data} /> : room ? <section className="panel organizer-room" aria-label={roomLabel(room, floor)}>
      <div className="organizer-room-heading"><h2>القاعة <b dir="ltr">{room}</b> · {FLOORS[floor].label}</h2><Link className="btn-outline" to="/organizer" search={floor === "first" ? { floor } : {}}><Map size={16} />العودة إلى الخريطة</Link></div>
      <RoomTeams room={room} floor={floor} participants={data.participants} mentors={data.mentors} progress={data.progress} />
    </section> : <FloorPlanMap teams={data.participants} floor={floor} organizer />}
  </main>;
}
