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
import { ALL_ROOMS, ATTENDANCE_LABELS, ATTENDANCE_STATUSES, attendanceSummary, mentorStatusSummary, FLOORS, ROOM_NUMBERS, asFloor, STATUS_LABELS, mentorState, mentorStep, MENTOR_STEP_LABELS, roomLabel, parseRoomRef, teamRoom, type RoomRef, type Floor, type Status } from "@/lib/mentoring";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FilterSelect } from "./filter-select";
import { RoomTeams } from "./teams";
import { teamLabel } from "@/lib/organizer";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import logoMark from "@/assets/mentoring-logo-mark.png.asset.json";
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
              <img src={logoMark.url} alt="" width={36} height={36} />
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
              <span className="footer-credits">عمل وإشراف: ريان الحبردي، سليمان الخنيزان</span>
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
export function RoomView({ room, floor = "ground" }: { room: RoomRef; floor?: Floor }) {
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
        <RoomTeams manage room={room} floor={floor} participants={d.participants} mentors={d.mentors} progress={d.progress} />
      </section>
    </Workspace>
  );
}
// Room boxes measured on the plan image itself (1920 × 1080): left, top, right, bottom.
const PLAN = { width: 1920, height: 1080 };
type RoomBox = [left: number, top: number, right: number, bottom: number];
export const ROOM_BOXES: Record<Floor, Record<string, RoomBox>> = {
  ground: {
    34: [134, 166, 222, 351],
    35: [222, 166, 312, 351],
    37: [312, 166, 404, 351],
    38: [404, 166, 494, 351],
    67: [1117, 165, 1267, 353],
    68: [1267, 165, 1418, 353],
    70: [1638, 165, 1788, 353],
    "open-hall": [134, 382, 417, 643],
    13: [471, 607, 598, 781],
    14: [598, 607, 757, 781],
    55: [1089, 607, 1162, 784],
    87: [1162, 607, 1236, 784],
    86: [1236, 607, 1309, 784],
    82: [1604, 693, 1788, 858],
  },
  first: {
    59: [1261, 166, 1525, 352],
    63: [1525, 166, 1786, 352],
    75: [1101, 611, 1244, 783],
    74: [1244, 613, 1387, 783],
    72: [1387, 692, 1486, 857],
    71: [1486, 692, 1586, 857],
    69: [1586, 692, 1786, 857],
  },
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
  const boxes = ROOM_BOXES[floor];
  const floorSearch = floor === "first" ? { floor } : {};
  return (
    <section
      className={`panel map-panel ${organizer ? "organizer-map" : ""}`}
      aria-label="الخريطة التفاعلية"
    >
      {organizer && <div className="organizer-contact"><span>إذا واجهت مشكلة الرجاء التواصل مع ريان الحبردي <bdi>0562463233</bdi></span></div>}
      <TransformWrapper
        key={floor}
        minScale={1}
        maxScale={4}
        wheel={{ step: 0.05 }}
        doubleClick={{ disabled: true }}
        panning={{ suppressClickAfterPan: true }}
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <div className="map-tools">
              <div className="floor-switch" role="group" aria-label="اختيار الدور">
                {(["ground", "first"] as const).map((f) => {
                  const props = {
                    className: `btn-outline ${f === floor ? "selected" : ""}`,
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
                  width={PLAN.width}
                  height={PLAN.height}
                  draggable={false}
                  style={floor === "first" ? { clipPath: "inset(0 0 18% 0)" } : undefined}
                />
                {FLOORS[floor].rooms.map((r) => {
                  const box = boxes[r];
                  if (!box) return null;
                  const [left, top, right, bottom] = box;
                  const roomTeams = all.filter((team) => team.active && teamRoom(team) === r && team.floor === floor);
                  const status = roomTeams.some((team) => team.status === "busy")
                    ? "busy"
                    : roomTeams.length > 0 && roomTeams.every((team) => team.status === "completed")
                      ? "completed"
                      : "available";
                  const common = {
                    className: "map-hotspot",
                    draggable: false,
                    style: {
                      left: `${(left / PLAN.width) * 100}%`,
                      top: `${(top / PLAN.height) * 100}%`,
                      width: `${((right - left) / PLAN.width) * 100}%`,
                      height: `${((bottom - top) / PLAN.height) * 100}%`,
                    },
                    "aria-label": `${roomLabel(r, floor)}: ${roomTeams.length} فريق · ${STATUS_LABELS[status]}`,
                    title: `${roomLabel(r, floor)} · ${roomTeams.length} فريق · ${STATUS_LABELS[status]}`,
                  };
                  return organizer ? (
                    <Link key={r} to="/organizer" search={{ room: String(r), ...floorSearch }} {...common} />
                  ) : (
                    <Link key={r} to="/rooms/$room" params={{ room: String(r) }} search={floorSearch} {...common} />
                  );
                })}
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>
      <div className="map-legend">
        <span>اضغط في أي مكان داخل مربع القاعة لعرض الفرق</span>
        {organizer && <span className="organizer-credits">عمل وإشراف: ريان الحبردي، سليمان الخنيزان</span>}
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
      description="اضغط داخل مربع القاعة لعرض الفرق. يمكنك التكبير والسحب لاستكشاف الموقع."
    >
      <FloorPlanMap teams={d.participants} floor={asFloor(useSearch({ strict: false }).floor)} />
      <div className="notice">
        اسحب للتنقل واستخدم إصبعين للتكبير على الهاتف. يفتح كل مربع تفاصيل قاعته.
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
