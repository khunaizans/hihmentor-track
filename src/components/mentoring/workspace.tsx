import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearch, useLocation } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  DoorOpen,
  Map,
  Users,
  GraduationCap,
  History,
  ChartNoAxesCombined,
  ShieldCheck,
  Activity,
  ArrowUpLeft,
  Search,
  ChevronLeft,
  Menu,
  Download,
  RefreshCw,
  Clock,
  Check,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { operationsOptions, type Participant } from "@/lib/operations";
import { ALL_ROOMS, FLOORS, ROOM_NUMBERS, asFloor, STATUS_LABELS, mentorState, mentorStep, MENTOR_STEP_LABELS, roomLabel, type Floor, type Status } from "@/lib/mentoring";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RoomTeams } from "./teams";
import { teamLabel } from "@/lib/organizer";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import floorPlan from "@/assets/floor-plan.asset.json";
import floorPlanFirst from "@/assets/floor-plan-first.asset.json";
export const NAV = [
  { to: "/", label: "لوحة التحكم", icon: LayoutDashboard },
  { to: "/rooms", label: "القاعات", icon: DoorOpen },
  { to: "/map", label: "الخريطة التفاعلية", icon: Map },
  { to: "/mentors", label: "المرشدون", icon: GraduationCap },
  { to: "/participants", label: "المشاركون", icon: Users },
] as const;
export function useFilters() {
  const search = useSearch({ strict: false });
  const navigate = useNavigate({ from: "/" });
  const location = useLocation();
  const q = search.q ?? "";
  const room = search.room ?? "";
  const status = search.status ?? "";
  const date = search.date ?? "";
  const update = (key: "q" | "room" | "status" | "date", value: string) => {
    const next = { q, room, status, date, [key]: value };
    if (location.pathname.startsWith("/rooms/")) {
      void navigate({
        to: "/rooms/$room",
        params: { room: location.pathname.split("/")[2] ?? "" },
        search: next,
        replace: true,
      });
    } else {
      const target = NAV.find((n) => n.to === location.pathname)?.to ?? "/";
      void navigate({ to: target, search: next, replace: true });
    }
  };
  return {
    q,
    room,
    status,
    date,
    setQ: (v: string) => update("q", v),
    setRoom: (v: string) => update("room", v),
    setStatus: (v: string) => update("status", v),
    setDate: (v: string) => update("date", v),
  };
}

export function useOperations() {
  return useSuspenseQuery(operationsOptions).data;
}
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`status ${status}`}>
      <i />
      {STATUS_LABELS[status]}
    </span>
  );
}
export function FilterSelect({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  label: string;
}) {
  return (
    <Select dir="rtl" value={value || "all"} onValueChange={(v) => onChange(v === "all" ? "" : v)}>
      <SelectTrigger aria-label={label} className="filter-select">
        <SelectValue>
          {options.find((option) => option.value === (value || "all"))?.label}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <div className="search-field">
      <Search size={17} />
      {ready ? (
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <span className="text-xs">{placeholder}</span>
      )}
    </div>
  );
}
export function Workspace({
  children,
  title,
  description,
}: {
  children: ReactNode;
  title: string;
  description: string;
}) {
  const qc = useQueryClient();
  const [menu, setMenu] = useState(false);
  const [online, setOnline] = useState(false);
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => void qc.invalidateQueries({ queryKey: ["operations"] }), 150);
    };
    const channel = supabase
      .channel(`operations-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "mentoring_sessions" },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "mentoring_sessions" },
        refresh,
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "mentors" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mentors" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "participants" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "participants" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "mentor_assignments" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "team_mentors" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "team_mentors" }, refresh)
      .subscribe((status) => {
        setOnline(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") refresh();
      });
    return () => {
      clearTimeout(timeout);
      void supabase.removeChannel(channel);
    };
  }, [qc]);
  const nav = NAV;
  return (
    <>
      <div className="app-shell" dir="rtl">
        <aside className={`sidebar ${menu ? "open" : ""}`}>
          <Link to="/" className="brand">
            <span className="brand-mark">
              <Activity size={24} />
            </span>
            <span>
              <strong>منصة الإرشاد</strong>
              <small>هاكاثون الابتكار الصحي</small>
            </span>
          </Link>
          <div className="sidebar-label">مساحة العمل</div>
          <nav>
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setMenu(false)}
                className="nav-link"
                activeProps={{ className: "nav-link active" }}
                activeOptions={{ exact: true }}
              >
                <n.icon size={20} />
                <span>{n.label}</span>
                {n.to === "/rooms" && <em>19</em>}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="main-column">
          <header className="topbar">
            <div className="breadcrumb">
              <button className="mobile-menu" aria-label="القائمة" onClick={() => setMenu(!menu)}>
                <Menu size={22} />
              </button>
              <span>مساحة العمل</span>
              <ChevronLeft size={14} />
              <strong>{title}</strong>
            </div>
            <div className="top-actions">
              <span className={`connection ${online ? "connected" : ""}`}>
                <i />
                {online ? "متصل مباشرة" : "متابعة الإرشاد"}
              </span>
              <button
                aria-label="تحديث البيانات"
                onClick={() => void qc.invalidateQueries({ queryKey: ["operations"] })}
              >
                <RefreshCw size={18} />
              </button>
            </div>
          </header>
          <main>
            <div className="page-heading">
              <div>
                <div className="eyebrow">
                  هاكاثون الابتكار الصحي <span> / </span> إدارة الإرشاد
                </div>
                <h1>{title}</h1>
                <p>{description}</p>
              </div>
              <div className="heading-date">
                <Clock size={16} />
                <span>متابعة لحظية للعمليات</span>
              </div>
            </div>
            {children}
            <footer>
              <span>منصة الإرشاد · هاكاثون الابتكار الصحي</span>
              <span>
                <i /> معاً نحو ابتكار أكثر أثراً
              </span>
            </footer>
          </main>
        </div>
      </div>
    </>
  );
}
export function Dashboard() {
  const d = useOperations();
  const s = d.stats;
  return (
    <Workspace title="لوحة التحكم" description="نظرة شاملة على سير جلسات الإرشاد، لحظة بلحظة.">
      <div className="section-title">
        <h2>نظرة عامة</h2>
        <span>
          <i className="live-dot" /> يتم التحديث تلقائياً
        </span>
      </div>
      <div className="stats-grid">
        {[
          {
            label: "إجمالي القاعات",
            value: 19,
            icon: DoorOpen,
            tone: "purple",
            note: "قاعات مخصصة للإرشاد",
          },
          {
            label: "إجمالي المرشدين",
            value: s.mentors,
            icon: GraduationCap,
            tone: "indigo",
            note: "مرشدون في جميع القاعات",
          },
          {
            label: "المرشدون المتاحون",
            value: s.available,
            icon: Check,
            tone: "green",
            note: "جاهزون لاستقبال المشاركين",
          },
          {
            label: "المرشدون مع المشاركين",
            value: s.busy,
            icon: Users,
            tone: "orange",
            note: "جلسات إرشاد جارية",
          },
        ].map((x) => (
          <div className="stat-card" key={x.label}>
            <div className="stat-top">
              <span>{x.label}</span>
              <span className={`stat-icon ${x.tone}`}>
                <x.icon size={20} />
              </span>
            </div>
            <strong>{x.value}</strong>
            <small>{x.note}</small>
          </div>
        ))}
      </div>
      <div className="dashboard-charts" style={{ gridTemplateColumns: "1fr", marginBottom: 18 }}>
        <section className="panel status-panel">
          <div className="panel-heading">
            <div>
              <h2>حالة المرشدين</h2>
              <p>توزيع المرشدين حسب الحالة الحالية</p>
            </div>
            <ChartNoAxesCombined size={19} />
          </div>
          <div className="donut-content">
            <div
              className="donut"
              style={{
                background: s.mentors
                  ? `conic-gradient(var(--success) 0 ${(s.available / s.mentors) * 100}%,var(--warning) ${(s.available / s.mentors) * 100}% ${((s.available + s.busy) / s.mentors) * 100}%,var(--info) 0 100%)`
                  : "var(--muted)",
              }}
            >
              <div>
                <strong>{s.mentors}</strong>
                <span>إجمالي المرشدين</span>
              </div>
            </div>
            <div className="legend">
              {(["available", "busy", "completed"] as const).map((status) => (
                <div key={status}>
                  <StatusBadge status={status} />
                  <strong>{s[status]}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="panel-bottom">
            <span>نسبة انشغال المرشدين</span>
            <strong>{s.mentors ? Math.round((s.busy / s.mentors) * 100) : 0}%</strong>
          </div>
        </section>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>متابعة المرشدين مباشرة</h2>
            <p>آخر حالات المرشدين والفرق التي اختارتهم</p>
          </div>
          <Link to="/mentors">
            عرض جميع المرشدين <ChevronLeft size={14} />
          </Link>
        </div>
        <MentorTracking compact />
      </section>
      <div className="quick-grid">
        <Link to="/rooms">
          <span className="quick-icon">
            <DoorOpen size={23} />
          </span>
          <div>
            <h3>القاعات</h3>
            <p>الوصول السريع إلى القاعات والمرشدين</p>
          </div>
          <ArrowUpLeft size={20} />
        </Link>
        <Link to="/map">
          <span className="quick-icon">
            <Map size={23} />
          </span>
          <div>
            <h3>الخريطة التفاعلية</h3>
            <p>استكشف موقع القاعات في الهاكاثون</p>
          </div>
          <ArrowUpLeft size={20} />
        </Link>
      </div>
    </Workspace>
  );
}
export function MentorTracking({ compact = false }: { compact?: boolean }) {
  const d = useOperations();
  const { q, setQ, room, setRoom, status, setStatus } = useFilters();
  const list = d.mentors.filter(
    (m) =>
      m.active &&
      m.name.includes(q) &&
      (!room || m.room_number === Number(room)) &&
      (!status || mentorState(m.id, d.participants) === status),
  );
  return (
    <>
      <div className="table-filters">
        <SearchField value={q} onChange={setQ} placeholder="ابحث عن اسم المرشد..." />
        <FilterSelect
          value={room}
          onChange={setRoom}
          label="تصفية حسب القاعة"
          options={[
            { value: "all", label: "جميع القاعات" },
            ...ROOM_NUMBERS.map((r) => ({ value: String(r), label: `القاعة ${r}` })),
          ]}
        />
        <FilterSelect
          value={status}
          onChange={setStatus}
          label="تصفية حسب الحالة"
          options={[
            { value: "all", label: "جميع الحالات" },
            ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
          ]}
        />
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>المرشد</th>
              <th>القاعة</th>
              <th>الفرق</th>
              <th>الحالة</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.slice(0, compact ? 5 : list.length).map((m) => {
              return (
                <tr key={m.id}>
                  <td>
                    <span className="name-cell">
                      <span className="initial">{m.name.slice(0, 1)}</span>
                      <strong>{m.name}</strong>
                    </span>
                  </td>
                  <td>
                    <span className="room-number">{m.room_number ?? "—"}</span>
                  </td>
                  <td>
                    {d.participants
                      .filter((p) => p.active && p.mentor_ids.includes(m.id))
                      .map((p) => `${teamLabel(p)} (${MENTOR_STEP_LABELS[mentorStep(m.id, p, d.progress)]})`)
                      .join("، ") || "—"}
                  </td>
                  <td>
                    <StatusBadge status={mentorState(m.id, d.participants)} />
                  </td>
                  <td>
                    {m.room_number && (
                      <Link
                        aria-label={`فتح القاعة ${m.room_number}`}
                        to="/rooms/$room"
                        params={{ room: String(m.room_number) }}
                      >
                        <ChevronLeft size={16} />
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && (
          <EmptyState
            icon={GraduationCap}
            title="لا يوجد مرشدون لعرضهم"
            description="أضف المرشدين للبدء بمتابعة جلسات الإرشاد."
          />
        )}
      </div>
      <div className="table-footer">
        <span>
          عرض {Math.min(list.length, compact ? 5 : list.length)} من {list.length} مرشد
        </span>
        <span>
          تحديثات آمنة ومباشرة <ShieldCheck size={14} />
        </span>
      </div>
    </>
  );
}
export function EmptyState({
  icon: Icon = Users,
  title,
  description,
}: {
  icon?: typeof Users;
  title: string;
  description: string;
}) {
  return (
    <div className="empty-state">
      <span>
        <Icon size={28} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
export function RoomsView() {
  const d = useOperations();
  const { q, setQ } = useFilters();
  return (
    <Workspace
      title="القاعات"
      description="اختر القاعة للوصول مباشرة إلى فرقها واختيار المرشدين."
    >
      <div className="rooms-toolbar">
        <SearchField value={q} onChange={setQ} placeholder="ابحث برقم القاعة..." />
        <Link className="btn-outline" to="/map">
          <Map size={17} /> عرض الخريطة
        </Link>
      </div>
      <div className="rooms-grid">
        {ALL_ROOMS.filter((x) => String(x.number).includes(q)).map(({ number: r, floor, key }) => {
          const mentors = d.participants.filter((m) => m.active && m.room_number === r && m.floor === floor);
          return (
            <Link to="/rooms/$room" params={{ room: String(r) }} search={floor === "first" ? { floor } : {}} className="room-card" key={key} aria-label={roomLabel(r, floor)}>
              <div className="room-card-top">
                <DoorOpen size={22} />
                <ChevronLeft size={17} />
              </div>
              <span>القاعة · {FLOORS[floor].label}</span>
              <h2>{r}</h2>
              <p>{mentors.length} فريق</p>
              <div className="room-counts">
                <span className="available-text">
                  <i />
                  {mentors.filter((m) => m.status === "available").length} بانتظار
                </span>
                <span className="busy-text">
                  <i />
                  {mentors.filter((m) => m.status === "busy").length} مع مرشد
                </span>
                <span>{mentors.filter((m) => m.status === "completed").length} انتهى</span>
              </div>
            </Link>
          );
        })}
      </div>
    </Workspace>
  );
}
export function RoomView({ room, floor = "ground" }: { room: number; floor?: Floor }) {
  const d = useOperations();
  return (
    <Workspace
      title={roomLabel(room, floor)}
      description="فرق القاعة والمرشدون المختارون لكل فريق. تُحفظ جميع التحديثات تلقائياً."
    >
      <Link to="/rooms" className="back-link">
        القاعات <ChevronLeft size={15} /> {roomLabel(room, floor)}
      </Link>
      <section className="panel organizer-room">
        <RoomTeams room={room} floor={floor} participants={d.participants} mentors={d.mentors} progress={d.progress} />
      </section>
    </Workspace>
  );
}
// Room bounds measured on the unchanged 1920 × 1080 floor plan.
export const COORDS: Record<number, [number, number, number, number]> = {
  7: [11.2738, 62.8906, 4.2460, 16.5365],
  8: [15.6662, 62.8906, 4.3192, 16.5365],
  13: [24.5974, 56.3802, 6.5154, 15.8854],
  14: [31.2592, 56.3802, 8.0527, 15.8854],
  34: [7.0278, 15.4948, 4.4656, 16.9271],
  35: [11.6398, 15.4948, 4.6120, 16.9271],
  37: [16.3982, 15.4948, 4.5388, 16.9271],
  38: [21.0835, 15.4948, 5.1245, 16.9271],
  40: [26.3543, 15.4948, 10.5417, 16.9271],
  55: [56.8082, 56.3802, 3.7335, 15.8854],
  67: [58.2723, 15.4948, 7.8331, 17.0573],
  68: [66.2518, 15.4948, 8.2723, 17.0573],
  69: [74.6706, 15.4948, 10.6149, 17.0573],
  70: [85.4319, 15.4948, 7.5403, 17.0573],
  74: [77.6720, 36.9792, 15.3001, 23.4375],
  82: [83.3089, 64.4531, 9.6633, 14.9740],
  83: [72.3280, 64.4531, 10.8346, 14.9740],
  86: [64.4949, 56.3802, 3.6603, 15.8854],
  87: [60.6881, 56.3802, 3.6603, 15.8854],
};
// First floor: only the plain numbered rooms, measured on its 1920 × 1080 plan.
const COORDS_FIRST: Record<number, [number, number, number, number]> = {
  59: [67.1875, 15.463, 12.2396, 17.1296],
  63: [79.4271, 15.463, 13.6458, 17.1296],
  75: [57.2917, 56.6667, 7.5, 15.9259],
  74: [64.7917, 56.6667, 7.4479, 15.9259],
  72: [72.2396, 64.0741, 5.2083, 15.2778],
  71: [77.4479, 64.0741, 5.2083, 15.2778],
  69: [82.6563, 64.0741, 5.2083, 15.2778],
  61: [87.8646, 64.0741, 5.2083, 15.2778],
};
export function FloorPlanMap({
  teams: all,
  organizer = false,
  floor = "ground",
}: {
  teams: Participant[];
  organizer?: boolean;
  floor?: Floor;
}) {
  const coords = floor === "first" ? COORDS_FIRST : COORDS;
  const floorSearch = floor === "first" ? { floor } : {};
  return (
    <section
      className={`panel map-panel ${organizer ? "organizer-map" : ""}`}
      aria-label="الخريطة التفاعلية"
    >
      <TransformWrapper
        key={floor}
        minScale={1}
        maxScale={4}
        wheel={{ step: 0.05 }}
        doubleClick={{ disabled: true }}
        panning={{ excluded: ["a", "button"] }}
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <div className="map-tools">
              <div className="floor-switch" role="group" aria-label="اختيار الدور">
                {(["ground", "first"] as const).map((f) => {
                  const props = {
                    className: "btn-outline",
                    "aria-current": f === floor ? ("true" as const) : undefined,
                    search: f === "first" ? { floor: f } : {},
                  };
                  return organizer ? (
                    <Link key={f} to="/organizer" {...props}>{FLOORS[f].label}</Link>
                  ) : (
                    <Link key={f} to="/map" {...props}>{FLOORS[f].label}</Link>
                  );
                })}
              </div>
              <button className="btn-outline" aria-label="تكبير الخريطة" onClick={() => zoomIn()}>
                +
              </button>
              <button className="btn-outline" aria-label="تصغير الخريطة" onClick={() => zoomOut()}>
                −
              </button>
              <button className="btn-outline" onClick={() => resetTransform()}>
                إعادة العرض
              </button>
            </div>
            <TransformComponent wrapperStyle={{ width: "100%" }} contentStyle={{ width: "100%" }}>
              <div className="floor-plan">
                <img
                  src={floor === "first" ? floorPlanFirst.url : floorPlan.url}
                  alt={`مخطط قاعات هاكاثون الابتكار الصحي، ${FLOORS[floor].label}`}
                  fetchPriority="high"
                  width={1920}
                  height={1080}
                />
                {FLOORS[floor].rooms.map((r) => {
                  const c = coords[r];
                  if (!c) return null;
                  const mentors = all.filter((m) => m.active && m.room_number === r && m.floor === floor);
                  const common = {
                    className: "map-hotspot",
                    style: { left: `${c[0]}%`, top: `${c[1]}%`, width: `${c[2]}%`, height: `${c[3]}%` },
                    "aria-label": `${roomLabel(r, floor)}: ${mentors.length} فريق`,
                    title: `${roomLabel(r, floor)} · ${mentors.length} فريق`,
                  };
                  return organizer ? (
                    <Link key={r} to="/organizer" search={{ room: String(r), ...floorSearch }} {...common}>
                    </Link>
                  ) : (
                    <Link key={r} to="/rooms/$room" params={{ room: String(r) }} search={floorSearch} {...common}>
                    </Link>
                  );
                })}
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>
      <div className="map-legend">
        <span>اضغط على رقم القاعة لعرض الفرق</span>
        <span>{FLOORS[floor].rooms.length} قاعة إرشاد · {FLOORS[floor].label}</span>
      </div>
    </section>
  );
}
export function MapView() {
  const d = useOperations();
  return (
    <Workspace
      title="الخريطة التفاعلية"
      description="اضغط على رقم القاعة لعرض الفرق. يمكنك التكبير والسحب لاستكشاف الموقع."
    >
      <FloorPlanMap teams={d.participants} floor={asFloor(useSearch({ strict: false }).floor)} />
      <div className="notice">
        اسحب للتنقل واستخدم إصبعين للتكبير على الهاتف. يعرض كل رقم القاعة المرتبطة به.
      </div>
    </Workspace>
  );
}
export function AdminOnly({ children }: { children: ReactNode }) {
  const d = useOperations();
  return d.role === "admin" ? (
    children
  ) : (
    <section className="panel">
      <EmptyState
        icon={ShieldCheck}
        title="مساحة خاصة بالمسؤول"
        description="سجّل الدخول بحساب مسؤول للوصول إلى أدوات الإدارة. لا يتم عرض أي بيانات خاصة قبل التحقق من الصلاحية."
      />
    </section>
  );
}
