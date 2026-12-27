import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Plus,
  Upload,
  Download,
  FileSpreadsheet,
  Users,
} from "lucide-react";
import { optimisticWrite, changePerson, refreshState } from "@/lib/store";
import { setPersonActive } from "@/lib/organizer";
import { supabase } from "@/integrations/supabase/client";
import { FLOORS, ROOM_NUMBERS, asFloor, validRoom, matchMentor, matchParticipant, type Floor } from "@/lib/mentoring";
import { MentorCards } from "./mentors";
import { FilterSelect } from "./filter-select";
import { PersonActions, PersonDialog, savePerson, type PeopleKind } from "./people";
import {
  Workspace,
  useOperations,
  useFilters,
  AdminOnly,
  EmptyState,
  SearchField,
  MentorTracking,
} from "./workspace";
import type { Assignment, Mentor, Participant, TeamMentor } from "@/lib/operations";
export async function exportExcel(rows: Record<string, unknown>[], name: string) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("البيانات", { views: [{ rightToLeft: true }] });
  const headers = Object.keys(rows[0] ?? {});
  sheet.columns = headers.map((h) => ({ header: h, key: h, width: 26 }));
  rows.forEach((r) => sheet.addRow(r));
  sheet.getRow(1).font = { bold: true };
  const bytes = await book.xlsx.writeBuffer();
  const blob = new Blob([bytes as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
type People = {
  mentors: Mentor[];
  participants: Participant[];
  assignments: Assignment[];
  progress: TeamMentor[];
};
// Search, add, edit and delete: the same list on the admin pages and in the organizer tabs.
export function PeopleManager({ kind, data: d }: { kind: PeopleKind; data: People }) {
  const qc = useQueryClient();
  const { q, setQ } = useFilters();
  const [adding, setAdding] = useState(false);
  const mentor = kind === "mentors";
  const mentors = d.mentors.filter((m) =>
    matchMentor(m, d.assignments.filter((a) => a.mentor_id === m.id).map((a) => a.team_code), q),
  );
  const teams = d.participants.filter((p) => matchParticipant(p, q));
  const actions = (p: Mentor | Participant) => (
    <div className="row-actions">
      <PersonActions kind={kind} person={p} />
      <button
        type="button"
        onClick={() => {
          if ("mentor_ids" in p && p.status === "busy") {
            toast.error("أنهِ الجلسة قبل إلغاء التفعيل");
            return;
          }
          optimisticWrite(qc, changePerson(kind, { ...p, active: !p.active }), () =>
            setPersonActive(kind, p.id, !p.active),
          ).catch((error: Error) => toast.error(error.message));
        }}
      >
        {p.active ? "إلغاء التفعيل" : "تفعيل"}
      </button>
    </div>
  );
  return (
    <>
      <div className="rooms-toolbar">
        <SearchField
          value={q}
          onChange={setQ}
          placeholder={mentor ? "ابحث باسم المرشد أو رقم الفريق..." : "ابحث برقم الفريق (مثل HIH-229) أو الاسم..."}
        />
        <button className="btn-primary" onClick={() => setAdding(true)}>
          <Plus size={17} /> إضافة {mentor ? "مرشد" : "فريق"}
        </button>
      </div>
      {mentor ? (
        <MentorCards mentors={mentors} assignments={d.assignments} participants={d.participants} progress={d.progress} actions={actions} />
      ) : (
        <section className="panel table-scroll">
          <table className="people-table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>الرقم التعريفي</th>
                <th>الفريق</th>
                <th>القاعة</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td>{p.external_id ?? p.id.slice(0, 8)}</td>
                  <td>{p.team_number ?? "—"}</td>
                  <td>{p.room_number ? `${p.room_number} · ${FLOORS[asFloor(p.floor)].short}` : "—"}</td>
                  <td>{p.active ? "نشط" : "غير نشط"}</td>
                  <td>{actions(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!teams.length && (
            <EmptyState
              icon={Users}
              title={q ? "لا توجد فرق مطابقة" : "لا توجد فرق بعد"}
              description={q ? "جرّب رقم فريق أو اسماً آخر." : "أضف فريقاً بالزر أعلاه."}
            />
          )}
        </section>
      )}
      <PersonDialog kind={kind} open={adding} onOpenChange={setAdding} />
    </>
  );
}
export function PeopleView({ kind }: { kind: PeopleKind }) {
  const d = useOperations();
  const mentor = kind === "mentors";
  return (
    <Workspace
      title={mentor ? "المرشدين" : "المشاركين"}
      description={
        mentor
          ? "المرشدين وأفرقتهم المعيّنة؛ علّم الفريق عند اكتمال متابعته."
          : "إدارة المشاركين وبيانات فرقهم ومتابعة رحلتهم في الإرشاد."
      }
    >
      <PeopleManager kind={kind} data={d} />
      {mentor && (
        <section className="panel mt-6">
          <div className="panel-heading">
            <h2>المتابعة المباشرة</h2>
          </div>
          <MentorTracking />
        </section>
      )}
    </Workspace>
  );
}
export function HistoryView({ reports = false }: { reports?: boolean }) {
  const d = useOperations();
  const { q, setQ, room, setRoom, date, setDate, status, setStatus } = useFilters();
  const rows = d.sessions
    .map((s) => ({
      ...s,
      names: d.links
        .filter((l) => l.session_id === s.id)
        .map((l) => l.participant_name)
        .join("، "),
    }))
    .filter(
      (s) =>
        (s.mentor_name.includes(q) || s.names.includes(q)) &&
        (!room || s.room_number === Number(room)) &&
        (!date || s.started_at.slice(0, 10) === date) &&
        (!status || (status === "completed" ? !!s.ended_at : !s.ended_at)),
    )
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  return (
    <Workspace
      title={reports ? "التقارير" : "سجل الإرشاد"}
      description={
        reports
          ? "ملخص الأثر ونتائج جلسات الإرشاد، مع تقارير قابلة للتصدير."
          : "سجل دائم لجميع الجلسات والمشاركين وأوقات الإرشاد."
      }
    >
      <>
        {reports && (
          <>
            <div className="secondary-stats">
              {[
                ["المرشدون الذين أنهوا الإرشاد", d.stats.completed],
                ["مشاركون حصلوا على الإرشاد", d.stats.mentored],
                [
                  "نسبة الانشغال",
                  `${d.stats.mentors ? Math.round((d.stats.busy / d.stats.mentors) * 100) : 0}%`,
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <div className="report-grid">
              <section className="panel">
                <div className="panel-heading">
                  <h2>إحصاءات إرشاد المشاركين</h2>
                </div>
                <div className="report-bar">
                  <span>حصلوا على الإرشاد</span>
                  <progress value={d.stats.mentored} max={Math.max(1, d.stats.participants)} />
                  <strong>{d.stats.mentored}</strong>
                </div>
                <div className="report-bar">
                  <span>بانتظار الإرشاد</span>
                  <progress
                    value={Math.max(0, d.stats.participants - d.stats.mentored)}
                    max={Math.max(1, d.stats.participants)}
                  />
                  <strong>{Math.max(0, d.stats.participants - d.stats.mentored)}</strong>
                </div>
              </section>
            </div>
          </>
        )}
        <section className="panel">
          <div className="table-filters">
            <SearchField value={q} onChange={setQ} placeholder="ابحث عن مرشد أو مشارك..." />
            <FilterSelect
              value={room}
              onChange={setRoom}
              label="القاعة"
              options={[
                { value: "all", label: "جميع القاعات" },
                ...ROOM_NUMBERS.map((r) => ({ value: String(r), label: `القاعة ${r}` })),
              ]}
            />
            <FilterSelect
              value={status}
              onChange={setStatus}
              label="حالة الجلسة"
              options={[
                { value: "all", label: "جميع الجلسات" },
                { value: "completed", label: "مكتملة" },
                { value: "busy", label: "جارية" },
              ]}
            />
            <input
              aria-label="تاريخ الجلسة"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <button
              className="btn-outline"
              disabled={!rows.length}
              onClick={() =>
                void exportExcel(
                  rows.map((s) => ({
                    المرشد: s.mentor_name,
                    المشاركون: s.names,
                    القاعة: s.room_number,
                    "بداية الجلسة": s.started_at,
                    "نهاية الجلسة": s.ended_at ?? "",
                    الحالة: s.ended_at ? "مكتملة" : "جارية",
                    المنظم: s.organizer_email,
                  })),
                  "سجل الإرشاد",
                ).catch(() => toast.error("تعذر تصدير الملف"))
              }
            >
              <Download size={16} /> تصدير Excel
            </button>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>المرشد</th>
                  <th>المشاركون</th>
                  <th>القاعة</th>
                  <th>بداية الجلسة</th>
                  <th>نهاية الجلسة</th>
                  <th>الحالة</th>
                  <th>المنظم</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td>{s.mentor_name}</td>
                    <td>{s.names}</td>
                    <td>{s.room_number}</td>
                    <td dir="ltr">{new Date(s.started_at).toLocaleString("en-GB")}</td>
                    <td dir="ltr">
                      {s.ended_at ? new Date(s.ended_at).toLocaleString("en-GB") : "—"}
                    </td>
                    <td>{s.ended_at ? "مكتملة" : "جارية"}</td>
                    <td>{s.organizer_email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && (
              <EmptyState
                title="لا توجد جلسات مطابقة"
                description="تُحفظ الجلسات تلقائياً عند بدء الإرشاد وانتهائه."
              />
            )}
          </div>
        </section>
      </>
    </Workspace>
  );
}
type ImportRow = {
  name: string;
  external_id: string | null;
  room_number: number;
  floor: Floor;
  team_number: string | null;
  error: string;
  existing: string | null;
};
export function ImportView() {
  const d = useOperations();
  const qc = useQueryClient();
  const [kind, setKind] = useState<"mentors" | "participants">("mentors");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const mentor = kind === "mentors";
  const template = async (k: "mentors" | "participants") =>
    exportExcel(
      k === "mentors"
        ? [{ "اسم المرشد": "", "رقم القاعة": "", "الرقم التعريفي": "" }]
        : [{ "اسم المشارك": "", "الرقم التعريفي": "", "رقم الفريق": "", "رقم القاعة": "", "الدور": "" }],
      k === "mentors" ? "قالب المرشدين" : "قالب المشاركين",
    );
  return (
    <Workspace
      title="استيراد البيانات"
      description="أضف المرشدين والمشاركين من ملفات Excel مع التحقق من البيانات قبل استيرادها."
    >
      <>
        <div className="import-templates">
          {(["mentors", "participants"] as const).map((k) => (
            <section className="panel template-card" key={k}>
              <span className="stat-icon green">
                <FileSpreadsheet size={27} />
              </span>
              <div>
                <h3>قالب {k === "mentors" ? "المرشدين" : "المشاركين"}</h3>
                <p>
                  {k === "mentors"
                    ? "اسم المرشد، رقم القاعة، الرقم التعريفي"
                    : "اسم المشارك، الرقم التعريفي، رقم الفريق، رقم القاعة، الدور (الأرضي أو الأول)"}
                </p>
              </div>
              <button
                className="btn-outline"
                onClick={() => void template(k).catch(() => toast.error("تعذر تنزيل القالب"))}
              >
                <Download size={16} /> تنزيل القالب
              </button>
            </section>
          ))}
        </div>
        <section className="panel import-panel">
          <h2>استيراد ملف جديد</h2>
          <FilterSelect
            value={kind}
            onChange={(v) => {
              setKind(v === "participants" ? "participants" : "mentors");
              setRows([]);
              setSummary("");
            }}
            label="نوع الاستيراد"
            options={[
              { value: "mentors", label: "استيراد المرشدين" },
              { value: "participants", label: "استيراد المشاركين" },
            ]}
          />
          <label className="upload-zone">
            <span>
              <Upload size={28} />
            </span>
            <strong>اختر ملف Excel لبدء الاستيراد</strong>
            <p>ملفات .xlsx فقط · معاينة والتحقق قبل الحفظ</p>
            <input
              aria-label="ملف Excel"
              type="file"
              accept=".xlsx"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setSummary("");
                try {
                  const { default: ExcelJS } = await import("exceljs");
                  const book = new ExcelJS.Workbook();
                  await book.xlsx.load(await file.arrayBuffer());
                  const sheet = book.worksheets[0];
                  if (!sheet) throw new Error();
                  const header: Record<string, number> = {};
                  sheet.getRow(1).eachCell((cell, index) => {
                    header[cell.text.trim()] = index;
                  });
                  const nameColumn = header[mentor ? "اسم المرشد" : "اسم المشارك"];
                  const roomColumn = header["رقم القاعة"];
                  if (!nameColumn || (mentor && !roomColumn)) {
                    toast.error("الأعمدة المطلوبة غير موجودة؛ استخدم القالب");
                    setRows([]);
                    return;
                  }
                  const seen = new Set<string>();
                  const parsed: ImportRow[] = [];
                  sheet.eachRow((row, index) => {
                    if (index === 1) return;
                    const text = (h: string) =>
                      header[h] ? row.getCell(header[h]!).text.trim() : "";
                    const name = text(mentor ? "اسم المرشد" : "اسم المشارك");
                    const external = text("الرقم التعريفي") || null;
                    const room = Number(text("رقم القاعة"));
                    const floor: Floor = /أول|first|^1$/i.test(text("الدور")) ? "first" : "ground";
                    const people = mentor ? d.mentors : d.participants;
                    const existing = external
                      ? (people.find((p) => p.external_id === external)?.id ?? null)
                      : null;
                    const key = external
                      ? `id:${external}`
                      : `name:${name}:room:${floor}-${room}:team:${text("رقم الفريق")}`;
                    const duplicate = seen.has(key);
                    seen.add(key);
                    parsed.push({
                      name,
                      external_id: external,
                      room_number: room,
                      floor,
                      team_number: text("رقم الفريق") || null,
                      error: !name
                        ? "الاسم مطلوب"
                        : text("رقم القاعة") && !validRoom(room, mentor ? "ground" : floor)
                          ? "رقم القاعة غير صالح"
                          : duplicate
                            ? "صف مكرر في الملف"
                            : !external && people.some((p) => p.name === name)
                              ? "اسم مطابق موجود؛ أضف رقماً تعريفياً للتمييز"
                              : "",
                      existing,
                    });
                  });
                  setRows(parsed);
                } catch {
                  toast.error("تعذر قراءة الملف. تأكد من أنه ملف XLSX صالح.");
                }
              }}
            />
          </label>
        </section>
        {rows.length > 0 && (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>معاينة البيانات</h2>
                <p>
                  {rows.length} صف · {rows.filter((r) => r.error).length} أخطاء ·{" "}
                  {rows.filter((r) => r.existing).length} سجلات موجودة
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>الاسم</th>
                    <th>الرقم التعريفي</th>
                    <th>{mentor ? "القاعة" : "الفريق"}</th>
                    <th>نتيجة التحقق</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.name || "—"}</td>
                      <td>{r.external_id ?? "—"}</td>
                      <td>{mentor ? r.room_number : r.team_number}</td>
                      <td>{r.error || (r.existing ? "موجود مسبقاً" : "صالح للاستيراد")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="import-confirm">
              <label>
                <input
                  type="checkbox"
                  checked={overwrite}
                  onChange={(e) => setOverwrite(e.target.checked)}
                />{" "}
                أوافق على تحديث السجلات المطابقة للرقم التعريفي
              </label>
              <button
                className="btn-primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  let success = 0;
                  let failed = 0;
                  for (const r of rows) {
                    if (r.error || (r.existing && !overwrite)) {
                      failed++;
                      continue;
                    }
                    const res = await savePerson(kind, { ...r, room_number: r.room_number || null }, r.existing, qc);
                    if (res.error) failed++;
                    else success++;
                  }
                  setSummary(`تم استيراد ${success} سجل بنجاح · ${failed} سجل فشل أو تم تجاوزه`);
                  setRows([]);
                  setBusy(false);
                  refreshState(qc);
                }}
              >
                تأكيد الاستيراد
              </button>
            </div>
          </section>
        )}
        {summary && (
          <div className="notice" role="status">
            {summary}
          </div>
        )}
      </>
    </Workspace>
  );
}
export function UsersView() {
  const d = useOperations();
  const [users, setUsers] = useState<
    { user_id: string; email: string | null; role: "admin" | "organizer" | null }[]
  >([]);
  const [loaded, setLoaded] = useState(false);
  const load = async () => {
    const { data, error } = await supabase.rpc("list_app_users");
    if (error) toast.error("تعذر تحميل المستخدمين");
    else {
      setUsers(data);
      setLoaded(true);
    }
  };
  return (
    <Workspace
      title="إدارة المستخدمين"
      description="إدارة صلاحيات المسؤولين والمنظمين. لا يستطيع المستخدم منح نفسه صلاحية."
    >
      <AdminOnly>
        <section className="panel">
          <div className="panel-heading">
            <h2>حسابات المستخدمين</h2>
            <button className="btn-outline" onClick={() => void load()}>
              تحميل المستخدمين
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th>البريد الإلكتروني</th>
                <th>الصلاحية</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.user_id}>
                  <td>{u.email}</td>
                  <td>
                    <FilterSelect
                      value={u.role ?? "none"}
                      onChange={async (v) => {
                        if (v !== "admin" && v !== "organizer") return;
                        const { error } = await supabase.rpc("set_user_role", {
                          _user: u.user_id,
                          _role: v,
                        });
                        if (error) toast.error(error.message);
                        else {
                          toast.success("تم تحديث الصلاحية");
                          await load();
                        }
                      }}
                      label={`صلاحية ${u.email}`}
                      options={[
                        { value: "none", label: "بدون صلاحية" },
                        { value: "admin", label: "المسؤول" },
                        { value: "organizer", label: "المنظم" },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loaded && !users.length && (
            <EmptyState
              title="لا توجد حسابات"
              description="يمكن إنشاء الحسابات من شاشة تسجيل الدخول."
            />
          )}
        </section>
      </AdminOnly>
    </Workspace>
  );
}

