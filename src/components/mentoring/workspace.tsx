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
  Search,
  ChevronLeft,
  Menu,
  Download,
  RefreshCw,
  Clock,
  Check,
} from "lucide-react";
import { useLiveSync } from "@/lib/store";
import { operationsOptions, type Participant } from "@/lib/operations";
import { ALL_ROOMS, ATTENDANCE_LABELS, ATTENDANCE_STATUSES, attendanceSummary, mentorStatusSummary, FLOORS, ROOM_NUMBERS, asFloor, STATUS_LABELS, mentorState, mentorStep, MENTOR_STEP_LABELS, roomLabel, type Floor, type Status } from "@/lib/mentoring";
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
import floorPlan from "@/assets/floor-plan-ground-clean.asset.json";
import floorPlanFirst from "@/assets/floor-plan-first-clean.asset.json";
export const NAV = [
  { to: "/", label: "لوحة التحكم", icon: LayoutDashboard },
  { to: "/map", label: "الخريطة التفاعلية", icon: Map },
  { to: "/mentors", label: "المرشدين", icon: GraduationCap },
  { to: "/participants", label: "المشاركين", icon: Users },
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
export function AttendanceBadge({ status }: { status: string }) {
  const value = status === "present" || status === "on_the_way" ? status : "absent";
  return <span className={`status attendance-${value}`}><i />{ATTENDANCE_LABELS[value]}</span>;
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
  const online = useLiveSync();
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
type DonutSegment = { key: string; count: number; color: string; badge: ReactNode };
function StatusDonutPanel({
  title,
  description,
  total,
  segments,
  footerLabel,
  percentage,
}: {
  title: string;
  description: string;
  total: number;
  segments: DonutSegment[];
  footerLabel: string;
  percentage: number;
}) {
  let start = 0;
  const stops = segments.map((segment) => {
    const end = start + (total ? (segment.count / total) * 100 : 0);
    const stop = `${segment.color} ${start}% ${end}%`;
    start = end;
    return stop;
  });
  return (
    <section className="panel status-panel">
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <ChartNoAxesCombined size={19} />
      </div>
      <div className="donut-content">
        <div
          className="donut"
          role="img"
          aria-label={`${title}: الإجمالي ${total}`}
          style={{ background: total ? `conic-gradient(${stops.join(", ")})` : "var(--muted)" }}
        >
          <div>
            <strong>{total}</strong>
            <span>إجمالي المرشدين</span>
          </div>
        </div>
        <div className="legend">
          {segments.map((segment) => (
            <div key={segment.key}>
              {segment.badge}
              <strong>{segment.count}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="panel-bottom">
        <span>{footerLabel}</span>
        <strong>{percentage}%</strong>
      </div>
    </section>
  );
}

export function Dashboard() {
  const d = useOperations();
  const s = d.stats;
  const attendance = attendanceSummary(d.mentors);
  const operational = mentorStatusSummary(d.mentors, d.participants);
  const attendanceColors = {
    absent: "var(--muted-foreground)",
    on_the_way: "var(--warning)",
    present: "var(--success)",
  } as const;
  const operationalColors: Record<Status, string> = {
    available: "var(--success)",
    busy: "var(--warning)",
    completed: "var(--info)",
  };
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
            value: s.rooms ?? ALL_ROOMS.length,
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
            label: "المرشدين الحاضرين",
            value: attendance.counts.present,
            icon: Check,
            tone: "green",
            note: "وصلوا إلى موقع الهاكاثون",
          },
          {
            label: "المرشدين في الطريق",
            value: attendance.counts.on_the_way,
            icon: Users,
            tone: "orange",
            note: "في الطريق إلى الهاكاثون",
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
      <div className="dashboard-charts">
        <StatusDonutPanel
          title="حالة حضور المرشدين"
          description="توزيع المرشدين حسب حالة الحضور"
          total={attendance.total}
          segments={ATTENDANCE_STATUSES.map((status) => ({
            key: status,
            count: attendance.counts[status],
            color: attendanceColors[status],
            badge: <AttendanceBadge status={status} />,
          }))}
          footerLabel="نسبة حضور المرشدين"
          percentage={attendance.percentage}
        />
        <StatusDonutPanel
          title="حالة المرشدين"
          description="توزيع المرشدين حسب الحالة الحالية"
          total={operational.total}
          segments={(Object.keys(STATUS_LABELS) as Status[]).map((status) => ({
            key: status,
            count: operational.counts[status],
            color: operationalColors[status],
            badge: <StatusBadge status={status} />,
          }))}
          footerLabel="نسبة انشغال المرشدين"
          percentage={operational.percentage}
        />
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
export function RoomView({ room, floor = "ground" }: { room: number; floor?: Floor }) {
  const d = useOperations();
  return (
    <Workspace
      title={roomLabel(room, floor)}
      description="فرق القاعة والمرشدون المختارون لكل فريق. تُحفظ جميع التحديثات تلقائياً."
    >
      <Link to="/map" search={floor === "first" ? { floor } : {}} className="back-link">
        الخريطة التفاعلية <ChevronLeft size={15} /> {roomLabel(room, floor)}
      </Link>
      <section className="panel organizer-room">
        <RoomTeams room={room} floor={floor} participants={d.participants} mentors={d.mentors} progress={d.progress} />
      </section>
    </Workspace>
  );
}
// Transparent targets measured over original number labels in the uploaded 1366 × 768 plans.
export const COORDS: Record<number, [number, number, number, number]> = {
  13: [26.0615, 61.7188, 3.5139, 5.2083],
  14: [33.5286, 61.7188, 3.5139, 5.2083],
  34: [7.3939, 21.3542, 3.5139, 5.2083],
  35: [12.1523, 21.3542, 3.5139, 5.2083],
  37: [16.9107, 21.3542, 3.5139, 5.2083],
  38: [21.6691, 21.3542, 3.5139, 5.2083],
  55: [56.8082, 61.8490, 3.5139, 5.2083],
  67: [60.3953, 21.3542, 3.5139, 5.2083],
  68: [68.2284, 21.3542, 3.5139, 5.2083],
  70: [87.4817, 21.3542, 3.5139, 5.2083],
  74: [83.6018, 46.2240, 3.5139, 5.2083],
  82: [86.6032, 69.1406, 3.5139, 5.2083],
  86: [64.5681, 61.8490, 3.5139, 5.2083],
  87: [60.7613, 61.8490, 3.5139, 5.2083],
};
// First floor: seven confirmed, active numbered rooms; room 61 is unused.
export const COORDS_FIRST: Record<number, [number, number, number, number]> = {
  59: [70.8638, 21.4844, 3.5139, 5.2083],
  63: [84.4070, 21.4844, 3.5139, 5.2083],
  75: [59.2972, 61.8490, 3.5139, 5.2083],
  74: [66.6911, 61.9792, 3.5139, 5.2083],
  72: [73.1332, 69.1406, 3.5139, 5.2083],
  71: [78.2577, 69.1406, 3.5139, 5.2083],
  69: [86.0908, 69.1406, 3.5139, 5.2083],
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
                  width={1366}
                  height={768}
                  style={floor === "first" ? { clipPath: "inset(0 0 18% 0)" } : undefined}
                />
                {FLOORS[floor].rooms.map((r) => {
                  const c = coords[r];
                  if (!c) return null;
                  const roomTeams = all.filter((team) => team.active && team.room_number === r && team.floor === floor);
                  const status = roomTeams.some((team) => team.status === "busy")
                    ? "busy"
                    : roomTeams.length > 0 && roomTeams.every((team) => team.status === "completed")
                      ? "completed"
                      : "available";
                  const common = {
                    className: `map-hotspot ${status}`,
                    style: { left: `${c[0]}%`, top: `${c[1]}%`, width: `${c[2]}%`, height: `${c[3]}%` },
                    "aria-label": `${roomLabel(r, floor)}: ${roomTeams.length} فريق · ${STATUS_LABELS[status]}`,
                    title: `${roomLabel(r, floor)} · ${roomTeams.length} فريق · ${STATUS_LABELS[status]}`,
                  };
                  const dot = <span className="map-status-dot" aria-hidden="true" />;
                  return organizer ? (
                    <Link key={r} to="/organizer" search={{ room: String(r), ...floorSearch }} {...common}>
                      {dot}
                    </Link>
                  ) : (
                    <Link key={r} to="/rooms/$room" params={{ room: String(r) }} search={floorSearch} {...common}>
                      {dot}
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
