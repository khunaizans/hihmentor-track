import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Clock, Map, Wifi, WifiOff } from "lucide-react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { supabase } from "@/integrations/supabase/client";
import { COORDS } from "./workspace";
import { ROOM_NUMBERS, timer, validRoom, type Status } from "@/lib/mentoring";
import { organizerOptions, ORGANIZER_STATUSES, saveOrganizerMentor, teamLabel } from "@/lib/organizer";
import type { Mentor, Participant, Session } from "@/lib/operations";
import floorPlan from "@/assets/floor-plan.asset.json";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from "@/components/ui/command";

function TeamPicker({ value, selected, participants, label, disabled, onChange }: {
  value: string; selected: string[]; participants: Participant[]; label: string;
  disabled: boolean; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const participant = participants.find((p) => p.id === value);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button className="participant-picker" role="combobox" aria-expanded={open} aria-label={label} disabled={disabled}>
        <span>{participant ? teamLabel(participant) : label}</span><ChevronsUpDown size={15} />
      </button>
    </PopoverTrigger>
    <PopoverContent className="organizer-team-popover" dir="rtl" align="start">
      <Command>
        <CommandInput placeholder="ابحث باسم المشارك أو رقم الفريق..." aria-label="البحث عن فريق" />
        <CommandList>
          <CommandEmpty>لا توجد فرق مطابقة</CommandEmpty>
          <CommandItem value="بدون فريق" onSelect={() => { onChange(""); setOpen(false); }}>بدون فريق</CommandItem>
          {participants.filter((p) => p.active && (!selected.includes(p.id) || p.id === value)).map((p) =>
            <CommandItem key={p.id} value={`${teamLabel(p)} ${p.external_id ?? ""} ${p.id}`} onSelect={() => { onChange(p.id); setOpen(false); }}>
              {teamLabel(p)}{p.id === value && <Check size={14} />}
            </CommandItem>)}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}

function OrganizerMentor({ mentor, participants, sessions, now, ready }: {
  mentor: Mentor; participants: Participant[]; sessions: Session[]; now: number; ready: boolean;
}) {
  const qc = useQueryClient();
  const lock = useRef(false);
  const [message, setMessage] = useState("");
  const mutation = useMutation({
    mutationFn: ({ status, ids }: { status: Status; ids: string[] }) => saveOrganizerMentor(mentor, status, ids),
    onMutate: () => setMessage("جارٍ الحفظ…"),
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["organizer"] }), qc.invalidateQueries({ queryKey: ["operations"] })]);
      setMessage("تم الحفظ");
    },
    onError: async (error) => {
      setMessage(error instanceof Error ? error.message : "تعذر الحفظ؛ أعد المحاولة");
      await qc.invalidateQueries({ queryKey: ["organizer"] });
    },
    onSettled: () => { lock.current = false; },
  });
  const save = (status: Status, ids = mentor.selected_participants) => {
    if (lock.current) return;
    lock.current = true;
    mutation.mutate({ status, ids });
  };
  const session = sessions.filter((s) => s.mentor_id === mentor.id).sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
  return <article className="organizer-mentor" aria-label={`المرشد ${mentor.name}`}>
    <div className="organizer-identity"><span className="initial">{mentor.name.slice(0, 1)}</span><h3>{mentor.name}</h3></div>
    <div className="organizer-teams">
      {[0, 1, 2].map((i) => <TeamPicker key={i} label={`الفريق ${i + 1}`} value={mentor.selected_participants[i] ?? ""}
        selected={mentor.selected_participants} participants={participants} disabled={!ready || mutation.isPending || mentor.status !== "available"}
        onChange={(value) => {
          const next = [mentor.selected_participants[0] ?? "", mentor.selected_participants[1] ?? "", mentor.selected_participants[2] ?? ""];
          next[i] = value;
          save("available", next);
        }} />)}
    </div>
    <div className="organizer-statuses" role="group" aria-label="حالة الإرشاد">
      {(["available", "busy", "completed"] as const).map((status) => <button key={status}
        className={`organizer-status ${status}`} aria-pressed={mentor.status === status}
        disabled={!ready || mutation.isPending || mentor.status === status || (status === "completed" && mentor.status !== "busy")}
        onClick={() => save(status)}>{ORGANIZER_STATUSES[status]}</button>)}
    </div>
    <div className="organizer-timer"><Clock size={16} /><output className="timer" aria-label="مدة الإرشاد">
      {mentor.status === "available" || !now ? "00:00:00" : timer(session?.started_at ?? null, session?.ended_at ?? null, now)}
    </output></div>
    <p className={`organizer-save ${mutation.isError ? "save-error" : ""}`} role="status">
      {message || (mentor.status !== "available" ? "أنهِ الجلسة ثم اختر متاح لتغيير الفرق" : "تُحفظ التغييرات تلقائياً")}
    </p>
  </article>;
}

export function OrganizerPage() {
  const data = useSuspenseQuery(organizerOptions).data;
  const search = useSearch({ from: "/organizer" });
  const room = search.room && validRoom(Number(search.room)) ? Number(search.room) : null;
  const qc = useQueryClient();
  const [online, setOnline] = useState(false);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => {
    setReady(true);
    let offset = 0;
    let cancelled = false;
    const before = Date.now();
    void supabase.rpc("server_clock").then(({ data: time, error }) => {
      if (!cancelled && !error && time) offset = Date.parse(time) - (before + Date.now()) / 2;
    });
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now() + offset), 1000);
    let pending: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(pending);
      pending = setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ["organizer"] });
        void qc.invalidateQueries({ queryKey: ["operations"] });
      }, 150);
    };
    const channel = supabase.channel(`organizer-${crypto.randomUUID()}`);
    for (const table of ["mentors", "participants", "mentoring_sessions"])
      for (const event of ["INSERT", "UPDATE"] as const)
        channel.on("postgres_changes", { event, schema: "public", table }, refresh);
    channel.subscribe((state) => { setOnline(state === "SUBSCRIBED"); if (state === "SUBSCRIBED") refresh(); });
    const reconnect = () => refresh();
    window.addEventListener("online", reconnect);
    return () => { cancelled = true; clearInterval(tick); clearTimeout(pending); window.removeEventListener("online", reconnect); void supabase.removeChannel(channel); };
  }, [qc]);
  const mentors = data.mentors.filter((m) => m.active && m.room_number === room);
  return <main className="organizer-page" dir="rtl">
    <header className="organizer-heading"><div><h1>صفحة المنظم</h1><p>{room ? `مرشدو القاعة ${room}` : "اختر القاعة من الخريطة لإدارة جلسات الإرشاد"}</p></div>
      <span className="organizer-connection" role="status">{online ? <Wifi size={15} /> : <WifiOff size={15} />}{online ? "متصل" : "جارٍ الاتصال"}</span>
    </header>
    {room ? <section className="panel organizer-room" aria-label={`القاعة ${room}`}>
      <div className="organizer-room-heading"><h2>القاعة <b dir="ltr">{room}</b></h2><Link className="btn-outline" to="/organizer" search={{}}><Map size={16} />العودة إلى الخريطة</Link></div>
      {mentors.length ? mentors.map((mentor) => <OrganizerMentor key={mentor.id} mentor={mentor} participants={data.participants} sessions={data.sessions} now={now} ready={ready} />)
        : <p className="organizer-empty">لا يوجد مرشدون في هذه القاعة</p>}
    </section> : <section className="panel map-panel organizer-map" aria-label="الخريطة التفاعلية">
      <TransformWrapper minScale={1} maxScale={4} wheel={{ step: 0.05 }} doubleClick={{ disabled: true }} panning={{ excluded: ["a", "button"] }}>
        {({ zoomIn, zoomOut, resetTransform }) => <>
          <div className="map-tools"><button className="btn-outline" aria-label="تكبير الخريطة" disabled={!ready} onClick={() => zoomIn()}>+</button>
            <button className="btn-outline" aria-label="تصغير الخريطة" onClick={() => zoomOut()}>−</button>
            <button className="btn-outline" onClick={() => resetTransform()}>إعادة العرض</button></div>
          <TransformComponent wrapperStyle={{ width: "100%" }} contentStyle={{ width: "100%" }}>
            <div className="floor-plan"><img src={floorPlan.url} alt="مخطط قاعات هاكاثون الابتكار الصحي، الدور الأرضي" fetchPriority="high" />
              {ROOM_NUMBERS.map((number) => {
                const coords = COORDS[number];
                if (!coords) return null;
                return <Link key={number} to="/organizer" search={{ room: String(number) }}
                  className={`map-hotspot ${data.mentors.some((m) => m.active && m.room_number === number && m.status === "busy") ? "occupied" : ""}`}
                  style={{ left: `${coords[0]}%`, top: `${coords[1]}%` }} aria-label={`القاعة ${number}`}>{number}</Link>;
              })}
            </div>
          </TransformComponent>
        </>}
      </TransformWrapper>
      <p className="organizer-map-help">اضغط على رقم القاعة · اسحب للتنقل واستخدم إصبعين للتكبير</p>
    </section>}
  </main>;
}