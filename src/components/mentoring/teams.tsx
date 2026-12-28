import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { DUPLICATE_MENTOR, TEAM_STATUS_LABELS, mentorStep, teamRoom, type RoomRef, type Floor, type Status } from "@/lib/mentoring";
import { saveTeam, saveTeamMentor, teamLabel } from "@/lib/organizer";
import { optimisticWrite, changeTeam, changeProgress } from "@/lib/store";
import type { Mentor, Participant, TeamMentor } from "@/lib/operations";
import { PersonActions, PersonDialog } from "./people";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from "@/components/ui/command";

function MentorPicker({ value, mentors, label, disabled, onChange }: {
  value: string; mentors: Mentor[]; label: string; disabled: boolean; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = mentors.find((m) => m.id === value);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button className="participant-picker" role="combobox" aria-expanded={open} aria-label={label} disabled={disabled}>
        <span>{current?.name ?? label}</span><ChevronsUpDown size={15} />
      </button>
    </PopoverTrigger>
    <PopoverContent className="organizer-team-popover" dir="rtl" align="start">
      <Command>
        <CommandInput placeholder="ابحث باسم المرشد..." aria-label="البحث عن مرشد" />
        <CommandList>
          <CommandEmpty>لا يوجد مرشدون مطابقون</CommandEmpty>
          <CommandItem value="بدون مرشد" onSelect={() => { onChange(""); setOpen(false); }}>بدون مرشد</CommandItem>
          {mentors.filter((m) => m.active || m.id === value).map((m) =>
            <CommandItem key={m.id} value={`${m.name} ${m.id}`} onSelect={() => { onChange(m.id); setOpen(false); }}>
              {m.name}{m.id === value && <Check size={14} />}
            </CommandItem>)}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}

function TeamCard({ team, mentors, progress, ready, manage }: { team: Participant; mentors: Mentor[]; progress: TeamMentor[]; ready: boolean; manage: boolean }) {
  const qc = useQueryClient();
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const mutation = useMutation({
    mutationFn: (patch: { mentor_ids?: string[]; status?: Status }) => optimisticWrite(qc, changeTeam(team.id, { ...patch, ...(patch.mentor_ids ? { mentor_ids: patch.mentor_ids.filter(Boolean) } : {}) }), () => saveTeam(team.id, patch)),
    onMutate: () => { setFailed(false); setMessage("جارٍ الحفظ…"); },
    onSuccess: () => setMessage("تم الحفظ"),
    onError: (error) => { setFailed(true); setMessage(error.message); },
  });
  // A mentor's own state never changes the team's state, and the other way round.
  const step = useMutation({
    mutationFn: ({ mentorId, patch }: { mentorId: string; patch: { started?: boolean; done?: boolean } }) =>
      optimisticWrite(qc, changeProgress(team.id, mentorId, patch, team.team_number), () => saveTeamMentor(team.id, mentorId, patch, team.team_number)),
    onMutate: () => { setFailed(false); setMessage("جارٍ الحفظ…"); },
    onSuccess: () => setMessage("تم الحفظ"),
    onError: (error) => { setFailed(true); setMessage(error.message); },
  });
  const saving = !ready || mutation.isPending || step.isPending;
  return <article className="organizer-mentor" aria-label={`الفريق ${team.name}`}>
    <div className="organizer-identity"><span className="initial">{team.name.slice(0, 1)}</span><div><h3>{teamLabel(team)}</h3>
      <span className={`status ${team.status}`}><i />{TEAM_STATUS_LABELS[team.status]}</span>
      {manage && <div className="row-actions"><PersonActions kind="participants" person={team} /></div>}</div></div>
    <div className="organizer-block"><h4>حالة المرشدين</h4><div className="organizer-teams">
      {[0, 1, 2].map((i) => { const id = team.mentor_ids[i]; const row = progress.find((r) => r.participant_id === team.id && r.mentor_id === id);
        const state = id ? mentorStep(id, team, progress) : "none"; const name = mentors.find((m) => m.id === id)?.name ?? "";
        return <div className="mentor-slot" key={i}>{manage ? <MentorPicker label={`المرشد ${i + 1}`} value={team.mentor_ids[i] ?? ""} mentors={mentors} disabled={saving}
        onChange={(value) => {
          const next = [0, 1, 2].map((slot) => team.mentor_ids[slot] ?? "");
          if (value && next.some((id, slot) => slot !== i && id === value)) {
            setFailed(true);
            setMessage(DUPLICATE_MENTOR);
            return;
          }
          next[i] = value;
          mutation.mutate({ mentor_ids: next });
        }} /> : <p className="mentor-assigned"><small>المرشد {i + 1}</small>{id ? <strong><bdi>{name}</bdi></strong> : <span>لم يُحدَّد</span>}</p>}
        {id && <div className="mentor-slot-state" role="group" aria-label={`متابعة ${name}`}>
          <button className="mentor-opt none" aria-pressed={state === "none"} disabled={!ready}
            onClick={() => step.mutate({ mentorId: id, patch: { started: false, done: false } })}>لم يبدأ</button>
          <button className="mentor-opt started" aria-pressed={state === "started"} disabled={!ready}
            onClick={() => step.mutate({ mentorId: id, patch: { started: true, done: false } })}>بدأ</button>
          <label className={`mentor-opt done ${row?.done ? "on" : ""}`}><input type="checkbox" checked={row?.done ?? false} disabled={!ready} aria-label={`${name} أنهى الإرشاد مع هذا الفريق`}
            onChange={(e) => step.mutate({ mentorId: id, patch: { done: e.target.checked } })} /><span>أنهى مع الفريق</span></label>
        </div>}
        </div>; })}
    </div></div>
    <div className="organizer-block"><h4>حالة الفريق</h4><div className="organizer-statuses" role="group" aria-label="حالة الفريق">
      {(["available", "busy", "completed"] as const).map((status) => <button key={status}
        className={`organizer-status ${status}`} aria-pressed={team.status === status}
        disabled={saving || team.status === status}
        onClick={() => mutation.mutate({ status })}>{TEAM_STATUS_LABELS[status]}</button>)}
    </div></div>
    <p className={`organizer-save ${failed ? "save-error" : ""}`} role="status">{message || "تُحفظ التغييرات تلقائياً"}</p>
  </article>;
}

// `manage` adds team add/edit/delete and mentor selection: admin pages only, never the organizer page.
export function RoomTeams({ room, floor = "ground", participants, mentors, progress, manage = false }: { manage?: boolean; room: RoomRef; floor?: Floor; participants: Participant[]; mentors: Mentor[]; progress: TeamMentor[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const teams = participants.filter((p) => p.active && teamRoom(p) === room && p.floor === floor);
  const [adding, setAdding] = useState(false);
  return <>
    {manage && <div className="room-actions"><button className="btn-primary" disabled={!ready} onClick={() => setAdding(true)}><Plus size={16} /> إضافة فريق للقاعة</button></div>}
    {teams.length
      ? teams.map((team) => <TeamCard key={team.id} team={team} mentors={mentors} progress={progress} ready={ready} manage={manage} />)
      : <p className="organizer-empty">لا توجد فرق في هذه القاعة بعد.{manage && " أضف أول فريق بالزر أعلاه."}</p>}
    {manage && <PersonDialog kind="participants" room={`${floor}-${room}`} open={adding} onOpenChange={setAdding} />}
  </>;
}
