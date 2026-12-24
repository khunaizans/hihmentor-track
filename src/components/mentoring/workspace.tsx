import { useEffect, useState, createContext, useContext, type ReactNode } from "react";
import { Link, useRouter, useNavigate, useSearch, useLocation } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  DoorOpen,
  Map,
  Users,
  GraduationCap,
  History,
  Upload,
  ChartNoAxesCombined,
  ShieldCheck,
  Activity,
  ArrowUpLeft,
  Search,
  Bell,
  ChevronLeft,
  LogIn,
  LogOut,
  Menu,
  X,
  Download,
  Plus,
  RefreshCw,
  Clock,
  Check,
  ChevronsUpDown,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { operationsOptions, type Mentor } from "@/lib/operations";
import { ROOM_NUMBERS, STATUS_LABELS, timer, validateSession, type Status } from "@/lib/mentoring";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import floorPlan from "@/assets/floor-plan.asset.json";
export const NAV = [
  { to: "/", label: "لوحة التحكم", icon: LayoutDashboard },
  { to: "/rooms", label: "القاعات", icon: DoorOpen },
  { to: "/map", label: "الخريطة التفاعلية", icon: Map },
  { to: "/mentors", label: "المرشدون", icon: GraduationCap },
  { to: "/participants", label: "المشاركون", icon: Users },
  { to: "/history", label: "سجل الإرشاد", icon: History },
  { to: "/import", label: "استيراد البيانات", icon: Upload },
  { to: "/reports", label: "التقارير", icon: ChartNoAxesCombined },
  { to: "/users", label: "إدارة المستخدمين", icon: ShieldCheck },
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
const ClockOffset = createContext(0);
export function useNow() {
  const offset = useContext(ClockOffset);
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now ? now + offset : 0;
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
  const data = useOperations();
  const qc = useQueryClient();
  const [auth, setAuth] = useState(false);
  const [menu, setMenu] = useState(false);
  const [online, setOnline] = useState(false);
  const [clockOffset, setClockOffset] = useState(0);
  useEffect(() => {
    if (!data.user) return;
    let cancelled = false;
    const before = Date.now();
    void supabase.rpc("server_clock").then(({ data: serverTime, error }) => {
      if (!cancelled && !error && serverTime)
        setClockOffset(Date.parse(serverTime) - (before + Date.now()) / 2);
    });
    const channel = supabase
      .channel(`role-${data.user.id}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_roles",
          filter: `user_id=eq.${data.user.id}`,
        },
        () => void qc.invalidateQueries({ queryKey: ["operations"] }),
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "user_roles",
          filter: `user_id=eq.${data.user.id}`,
        },
        () => void qc.invalidateQueries({ queryKey: ["operations"] }),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void qc.invalidateQueries({ queryKey: ["operations"] });
      });
    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [data.user?.id, qc]);
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void qc.invalidateQueries({ queryKey: ["operations"] });
    });
    return () => subscription.unsubscribe();
  }, [qc]);
  useEffect(() => {
    if (!data.role) return;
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
      .subscribe((status) => {
        setOnline(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") refresh();
      });
    return () => {
      clearTimeout(timeout);
      void supabase.removeChannel(channel);
    };
  }, [data.role, qc]);
  const nav =
    data.role === "organizer" ? NAV.filter((n) => n.to === "/rooms" || n.to === "/map") : NAV;
  return (
    <ClockOffset.Provider value={clockOffset}>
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
          <div className="sidebar-help">
            <span className="help-icon">
              <ShieldCheck size={23} />
            </span>
            <strong>إرشاد يصنع الأثر</strong>
            <p>
              كل جلسة إرشاد.. خطوة أقرب
              <br />
              إلى ابتكار يغيّر الحياة.
            </p>
            <Link to="/map">
              استكشف القاعات <ArrowUpLeft size={15} />
            </Link>
          </div>
          <div className="account">
            <span className="avatar">{data.role === "admin" ? "م" : "ن"}</span>
            <span>
              <strong>
                {data.role === "admin"
                  ? "المسؤول"
                  : data.role === "organizer"
                    ? "المنظم"
                    : "مساحة المتابعة"}
              </strong>
              <small>{data.user ? "حساب مسجل" : "لم يتم تسجيل الدخول"}</small>
            </span>
            <button
              aria-label={data.user ? "تسجيل الخروج" : "تسجيل الدخول"}
              onClick={() => (data.user ? void supabase.auth.signOut() : setAuth(true))}
            >
              {data.user ? <LogOut size={17} /> : <LogIn size={17} />}
            </button>
          </div>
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
              <span className="top-divider" />
              {!data.user ? (
                <button className="login-link" onClick={() => setAuth(true)}>
                  تسجيل الدخول <LogIn size={17} />
                </button>
              ) : (
                <span className="avatar small">{data.role === "admin" ? "م" : "ن"}</span>
              )}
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
            {data.user && !data.role && (
              <div className="notice">
                حسابك مسجل. بانتظار منح صلاحية المنظم أو المسؤول للوصول إلى بيانات الإرشاد.
              </div>
            )}
            {children}
            <footer>
              <span>منصة الإرشاد · هاكاثون الابتكار الصحي</span>
              <span>
                <i /> معاً نحو ابتكار أكثر أثراً
              </span>
            </footer>
          </main>
        </div>
        <AuthDialog open={auth} onOpenChange={setAuth} />
      </div>
    </ClockOffset.Provider>
  );
}
function AuthDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl">
        <DialogTitle>
          {mode === "login"
            ? "تسجيل الدخول"
            : mode === "signup"
              ? "إنشاء حساب"
              : "استعادة كلمة المرور"}
        </DialogTitle>
        <DialogDescription>وصول آمن لإدارة الإرشاد. تُمنح الصلاحيات من المسؤول.</DialogDescription>
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setMessage("");
            try {
              if (mode === "login") {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
                onOpenChange(false);
              } else if (mode === "signup") {
                const { error } = await supabase.auth.signUp({
                  email,
                  password,
                  options: { emailRedirectTo: window.location.origin },
                });
                if (error) throw error;
                setMessage("تحقق من بريدك الإلكتروني لتأكيد الحساب.");
              } else {
                const { error } = await supabase.auth.resetPasswordForEmail(email, {
                  redirectTo: window.location.origin + "/reset-password",
                });
                if (error) throw error;
                setMessage("تم إرسال رابط استعادة كلمة المرور.");
              }
            } catch {
              setMessage("تعذر إكمال الطلب. تحقق من بياناتك وحاول مرة أخرى.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            البريد الإلكتروني
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {mode !== "forgot" && (
            <label>
              كلمة المرور
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {message && <p role="status">{message}</p>}
          <button className="btn-primary" disabled={busy}>
            {busy
              ? "جارٍ الإرسال..."
              : mode === "login"
                ? "تسجيل الدخول"
                : mode === "signup"
                  ? "إنشاء حساب"
                  : "إرسال الرابط"}
          </button>
          <div className="form-links">
            <button type="button" onClick={() => setMode(mode === "signup" ? "login" : "signup")}>
              {mode === "signup" ? "لدي حساب" : "إنشاء حساب جديد"}
            </button>
            <button type="button" onClick={() => setMode(mode === "forgot" ? "login" : "forgot")}>
              {mode === "forgot" ? "تسجيل الدخول" : "نسيت كلمة المرور؟"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function Dashboard() {
  const d = useOperations();
  const s = d.stats;
  const now = useNow();
  if (d.role === "organizer") return <RoomsView />;
  return (
    <Workspace title="لوحة التحكم" description="نظرة شاملة على سير جلسات الإرشاد، لحظة بلحظة.">
      <div className="welcome-banner">
        <div>
          <span className="banner-label">
            <span /> مساحة واحدة، أثر أكبر
          </span>
          <h2>كل فكرة عظيمة تستحق مرشداً.</h2>
          <p>تابع المرشدين، نظّم الجلسات، واصنع تجربة إرشاد مؤثرة.</p>
          <Link to="/rooms">
            إدارة القاعات <ArrowUpLeft size={17} />
          </Link>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="orbit o1" />
          <div className="orbit o2" />
          <div className="orbit o3" />
          <div className="art-center">
            <GraduationCap size={50} />
          </div>
          <div className="floating f1">
            <Users size={22} />
          </div>
          <div className="floating f2">
            <Activity size={22} />
          </div>
          <span className="star star1">✦</span>
          <span className="star star2">✦</span>
        </div>
      </div>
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
      <div className="dashboard-charts">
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
        <section className="panel room-chart">
          <div className="panel-heading">
            <div>
              <h2>جلسات الإرشاد حسب القاعة</h2>
              <p>عدد الجلسات في جميع القاعات</p>
            </div>
            <Link to="/reports">
              عرض التقارير <ChevronLeft size={14} />
            </Link>
          </div>
          <div className="bar-chart">
            <div className="chart-axis">
              <span>{Math.max(5, ...s.per_room.map((r) => r.sessions))}</span>
              <span>4</span>
              <span>3</span>
              <span>2</span>
              <span>1</span>
              <span>0</span>
            </div>
            <div className="chart-bars">
              {ROOM_NUMBERS.map((number) => {
                const count = s.per_room.find((r) => r.number === number)?.sessions ?? 0;
                return (
                  <Link
                    key={number}
                    to="/rooms/$room"
                    params={{ room: String(number) }}
                    className="chart-bar"
                  >
                    <div className="bar-track">
                      <div
                        style={{
                          height: `${count ? Math.max(3, (count / Math.max(5, ...s.per_room.map((r) => r.sessions))) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <span>{number}</span>
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="chart-caption">
            <i /> جلسات الإرشاد <span>{s.sessions} جلسة إجمالاً</span>
          </div>
        </section>
      </div>
      <div className="secondary-stats">
        {[
          ["إجمالي المشاركين", s.participants],
          ["مشاركون حصلوا على الإرشاد", s.mentored],
          ["إجمالي جلسات الإرشاد", s.sessions],
          ["متوسط مدة الجلسة", `${Math.round(s.average / 60)} دقيقة`],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>متابعة المرشدين مباشرة</h2>
            <p>آخر حالات المرشدين وجلسات الإرشاد الحالية</p>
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
  const now = useNow();
  const { q, setQ, room, setRoom, status, setStatus } = useFilters();
  const list = d.mentors.filter(
    (m) =>
      m.active &&
      m.name.includes(q) &&
      (!room || m.room_number === Number(room)) &&
      (!status || m.status === status),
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
              <th>المشاركون</th>
              <th>الحالة</th>
              <th>مدة الجلسة</th>
              <th>الجلسات المكتملة</th>
              <th>آخر تحديث</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.slice(0, compact ? 5 : list.length).map((m) => {
              const session =
                d.sessions.find((s) => s.mentor_id === m.id && !s.ended_at) ??
                d.sessions
                  .filter((s) => s.mentor_id === m.id)
                  .sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
              return (
                <tr key={m.id}>
                  <td>
                    <span className="name-cell">
                      <span className="initial">{m.name.slice(0, 1)}</span>
                      <strong>{m.name}</strong>
                    </span>
                  </td>
                  <td>
                    <span className="room-number">{m.room_number}</span>
                  </td>
                  <td>
                    {m.selected_participants
                      .map((id) => d.participants.find((p) => p.id === id)?.name ?? "")
                      .join("، ") || "—"}
                  </td>
                  <td>
                    <StatusBadge status={m.status} />
                  </td>
                  <td className="timer">
                    {timer(session?.started_at ?? null, session?.ended_at ?? null, now)}
                  </td>
                  <td>{d.sessions.filter((s) => s.mentor_id === m.id && s.ended_at).length}</td>
                  <td>
                    {new Date(m.updated_at).toLocaleTimeString("en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td>
                    <Link
                      aria-label={`فتح القاعة ${m.room_number}`}
                      to="/rooms/$room"
                      params={{ room: String(m.room_number) }}
                    >
                      <ChevronLeft size={16} />
                    </Link>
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
            description={
              d.role
                ? "أضف المرشدين أو استورد بياناتهم للبدء بمتابعة جلسات الإرشاد."
                : "سجّل الدخول بحساب مصرح له لعرض بيانات المرشدين."
            }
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
      description="اختر القاعة للوصول مباشرة إلى المرشدين وإدارة جلسات الإرشاد."
    >
      <div className="rooms-toolbar">
        <SearchField value={q} onChange={setQ} placeholder="ابحث برقم القاعة..." />
        <Link className="btn-outline" to="/map">
          <Map size={17} /> عرض الخريطة
        </Link>
      </div>
      <div className="rooms-grid">
        {ROOM_NUMBERS.filter((r) => String(r).includes(q)).map((r) => {
          const mentors = d.mentors.filter((m) => m.active && m.room_number === r);
          return (
            <Link to="/rooms/$room" params={{ room: String(r) }} className="room-card" key={r}>
              <div className="room-card-top">
                <DoorOpen size={22} />
                <ChevronLeft size={17} />
              </div>
              <span>القاعة</span>
              <h2>{r}</h2>
              <p>{mentors.length} مرشد</p>
              <div className="room-counts">
                <span className="available-text">
                  <i />
                  {mentors.filter((m) => m.status === "available").length} متاح
                </span>
                <span className="busy-text">
                  <i />
                  {mentors.filter((m) => m.status === "busy").length} مشغول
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
export function RoomView({ room }: { room: number }) {
  const d = useOperations();
  return (
    <Workspace
      title={`القاعة ${room}`}
      description="إدارة سريعة لجلسات المرشدين في القاعة. تُحفظ جميع التحديثات تلقائياً."
    >
      <Link to="/rooms" className="back-link">
        القاعات <ChevronLeft size={15} /> القاعة {room}
      </Link>
      <div className="mentor-management">
        {d.mentors
          .filter((m) => m.active && m.room_number === room)
          .map((m) => (
            <MentorCard key={m.id} mentor={m} />
          ))}
        {!d.mentors.some((m) => m.active && m.room_number === room) && (
          <section className="panel">
            <EmptyState
              icon={GraduationCap}
              title="لا يوجد مرشدون في هذه القاعة"
              description={
                d.role
                  ? "يمكن للمسؤول إسناد المرشدين إلى القاعة من صفحة المرشدين."
                  : "سجّل الدخول لعرض المرشدين المسندين إلى هذه القاعة."
              }
            />
          </section>
        )}
      </div>
    </Workspace>
  );
}
function ParticipantPicker({
  value,
  onChange,
  excluded,
  disabled,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  excluded: string[];
  disabled: boolean;
  label: string;
}) {
  const d = useOperations();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button disabled={disabled} className="participant-picker" aria-label={label}>
          {d.participants.find((p) => p.id === value)?.name ?? label}
          <ChevronsUpDown size={14} />
        </button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" className="picker-popover">
        <SearchField value={q} onChange={setQ} placeholder="ابحث عن المشارك..." />
        <div className="picker-list">
          <button
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
          >
            بدون مشارك
          </button>
          {d.participants
            .filter(
              (p) => p.active && p.name.includes(q) && (!excluded.includes(p.id) || p.id === value),
            )
            .map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  onChange(p.id);
                  setOpen(false);
                }}
              >
                {p.name}
                <small>
                  {p.external_id ?? p.id.slice(0, 8)}
                  {p.team_number ? ` · الفريق ${p.team_number}` : ""}
                </small>
              </button>
            ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
function MentorCard({ mentor: m }: { mentor: Mentor }) {
  const d = useOperations();
  const qc = useQueryClient();
  const now = useNow();
  const [selected, setSelected] = useState(m.selected_participants);
  const [saving, setSaving] = useState(false);
  useEffect(() => setSelected(m.selected_participants), [m.updated_at]);
  const session = d.sessions
    .filter((s) => s.mentor_id === m.id)
    .sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
  const save = async (status: Status, ids = selected) => {
    const error = validateSession(status, ids.filter(Boolean));
    if (error) {
      toast.error(error);
      return;
    }
    setSaving(true);
    const result = await supabase.rpc("update_mentoring", {
      _mentor: m.id,
      _status: status,
      _participants: ids.filter(Boolean),
      _expected: m.updated_at,
    });
    if (result.error) toast.error(result.error.message);
    else toast.success("تم حفظ التحديث");
    await qc.invalidateQueries({ queryKey: ["operations"] });
    setSaving(false);
  };
  return (
    <section className="panel mentor-card">
      <div className="mentor-identity">
        <span className="initial">{m.name.slice(0, 1)}</span>
        <div>
          <h3>{m.name}</h3>
          <small>
            آخر تحديث{" "}
            {new Date(m.updated_at).toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </small>
        </div>
        <StatusBadge status={m.status} />
      </div>
      <div className="participant-fields">
        {[0, 1, 2].map((i) => (
          <ParticipantPicker
            key={i}
            label={`المشارك ${i + 1}`}
            value={selected[i] ?? ""}
            excluded={selected}
            disabled={saving || m.status !== "available"}
            onChange={(v) => {
              const next = [selected[0] ?? "", selected[1] ?? "", selected[2] ?? ""];
              next[i] = v;
              setSelected(next);
              void save("available", next);
            }}
          />
        ))}
      </div>
      <div className="session-controls">
        <span className="timer">
          {m.status === "available"
            ? "00:00:00"
            : timer(session?.started_at ?? null, session?.ended_at ?? null, now)}
        </span>
        <button
          className="btn-primary"
          disabled={saving || m.status !== "available"}
          onClick={() => void save("busy")}
        >
          بدء الإرشاد
        </button>
        <button
          className="btn-outline"
          disabled={saving || m.status !== "busy"}
          onClick={() => void save("completed")}
        >
          إنهاء الإرشاد
        </button>
        <button
          className="btn-outline"
          disabled={saving || m.status !== "completed"}
          onClick={() => void save("available", [])}
        >
          متاح مجدداً
        </button>
      </div>
    </section>
  );
}
const COORDS: Record<number, [number, number]> = {
  7: [13.4, 71],
  8: [17.8, 71],
  13: [27.8, 64.2],
  14: [35.3, 64.2],
  34: [9.2, 24],
  35: [13.9, 24],
  37: [18.7, 24],
  38: [23.4, 24],
  40: [31.4, 24],
  55: [58.7, 64.4],
  67: [62.2, 24],
  68: [70, 24],
  69: [79.6, 24],
  70: [89.2, 24],
  74: [85.3, 49],
  82: [88.3, 72],
  83: [78, 72],
  86: [66.3, 64.4],
  87: [62.5, 64.4],
};
export function MapView() {
  const d = useOperations();
  return (
    <Workspace
      title="الخريطة التفاعلية"
      description="اضغط على رقم القاعة لعرض المرشدين. يمكنك التكبير والسحب لاستكشاف الموقع."
    >
      <section className="panel map-panel">
        <TransformWrapper
          minScale={1}
          maxScale={4}
          wheel={{ step: 0.05 }}
          doubleClick={{ disabled: true }}
        >
          {({ zoomIn, zoomOut, resetTransform }) => (
            <>
              <div className="map-tools">
                <button className="btn-outline" aria-label="تكبير الخريطة" onClick={() => zoomIn()}>
                  +
                </button>
                <button
                  className="btn-outline"
                  aria-label="تصغير الخريطة"
                  onClick={() => zoomOut()}
                >
                  −
                </button>
                <button className="btn-outline" onClick={() => resetTransform()}>
                  إعادة العرض
                </button>
              </div>
              <TransformComponent wrapperStyle={{ width: "100%" }} contentStyle={{ width: "100%" }}>
                <div className="floor-plan">
                  <img
                    src={floorPlan.url}
                    alt="مخطط قاعات هاكاثون الابتكار الصحي، الدور الأرضي"
                    fetchPriority="high"
                  />
                  {ROOM_NUMBERS.map((r) => {
                    const c = COORDS[r];
                    if (!c) return null;
                    const mentors = d.mentors.filter((m) => m.active && m.room_number === r);
                    return (
                      <Link
                        key={r}
                        to="/rooms/$room"
                        params={{ room: String(r) }}
                        className={`map-hotspot ${mentors.some((m) => m.status === "busy") ? "occupied" : ""}`}
                        style={{ left: `${c[0]}%`, top: `${c[1]}%` }}
                        aria-label={`القاعة ${r}: ${mentors.length} مرشد، ${mentors.filter((m) => m.status === "available").length} متاح، ${mentors.filter((m) => m.status === "busy").length} مشغول، ${mentors.filter((m) => m.status === "completed").length} انتهى`}
                        title={`القاعة ${r} · ${mentors.length} مرشد`}
                      >
                        {r}
                        <i />
                      </Link>
                    );
                  })}
                </div>
              </TransformComponent>
            </>
          )}
        </TransformWrapper>
        <div className="map-legend">
          <span>
            <i className="live-dot" /> قاعة متاحة
          </span>
          <span className="busy-text">
            <i /> جلسة جارية
          </span>
          <span>19 قاعة إرشاد · المخطط الأصلي</span>
        </div>
      </section>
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
