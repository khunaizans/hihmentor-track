import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Star } from "lucide-react";
import { DUPLICATE_MENTOR, MENTOR_STEP_LABELS, TEAM_STATUS_LABELS, firstStarter, mentorStep, type Status } from "@/lib/mentoring";
import { saveTeam, saveTeamMentor, teamLabel } from "@/lib/organizer";
import type { Mentor, Participant, TeamMentor } from "@/lib/operations";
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

function TeamCard({ team, mentors, progress, ready }: { team: Participant; mentors: Mentor[]; progress: TeamMentor[]; ready: boolean }) {
  const qc = useQueryClient();
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const mutation = useMutation({
    mutationFn: (patch: { mentor_ids?: string[]; status?: Status; first_mentor_id?: string | null }) => saveTeam(team.id, patch),
    onMutate: () => { setFailed(false); setMessage("جارٍ الحفظ…"); },
    onSuccess: () => setMessage("تم الحفظ"),
    onError: (error) => { setFailed(true); setMessage(error.message); },
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: ["organizer"] }),
      qc.invalidateQueries({ queryKey: ["operations"] }),
    ]),
  });
  // A mentor starting moves a waiting team to "مع مرشد" so the two states never disagree.
  const step = useMutation({
    mutationFn: async ({ mentorId, patch }: { mentorId: string; patch: { started?: boolean; done?: boolean } }) => {
      await saveTeamMentor(team.id, mentorId, patch);
      if (patch.started && team.status === "available") await saveTeam(team.id, { status: "busy" });
    },
    onMutate: () => { setFailed(false); setMessage("جارٍ الحفظ…"); },
    onSuccess: () => setMessage("تم الحفظ"),
    onError: (error) => { setFailed(true); setMessage(error.message); },
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: ["organizer"] }),
      qc.invalidateQueries({ queryKey: ["operations"] }),
    ]),
  });
  const locked = !ready || mutation.isPending || step.isPending;
  const first = firstStarter(team, progress);
  return <article className="organizer-mentor" aria-label={`الفريق ${team.name}`}>
    <div className="organizer-identity"><span className="initial">{team.name.slice(0, 1)}</span><div><h3>{teamLabel(team)}</h3>
      <span className={`status ${team.status}`}><i />{TEAM_STATUS_LABELS[team.status]}</span></div></div>
    <div className="organizer-teams">
      {[0, 1, 2].map((i) => { const id = team.mentor_ids[i]; const row = progress.find((r) => r.participant_id === team.id && r.mentor_id === id);
        const state = id ? mentorStep(id, team, progress) : "none"; const name = mentors.find((m) => m.id === id)?.name ?? "";
        return <div className="mentor-slot" key={i}><MentorPicker label={`المرشد ${i + 1}`} value={team.mentor_ids[i] ?? ""} mentors={mentors} disabled={locked}
        onChange={(value) => {
          const next = [0, 1, 2].map((slot) => team.mentor_ids[slot] ?? "");
          if (value && next.some((id, slot) => slot !== i && id === value)) {
            setFailed(true);
            setMessage(DUPLICATE_MENTOR);
            return;
          }
          next[i] = value;
          mutation.mutate({ mentor_ids: next });
        }} />
        {id && <div className="mentor-slot-state" role="group" aria-label={`متابعة ${name}`}>
          <span className={`mentor-step ${state}`}>{first === id && <Star size={11} fill="currentColor" aria-hidden />}{MENTOR_STEP_LABELS[state]}{state === "done" && first === id ? " · الأول" : ""}</span>
          {!row?.started && !row?.done && <button className="mentor-step-btn start" disabled={locked} onClick={() => step.mutate({ mentorId: id, patch: { started: true } })}>بدأ</button>}
          {row?.started && first !== id && <button className="mentor-step-btn" disabled={locked} aria-label={`تعيين ${name} كأول من بدأ`} onClick={() => mutation.mutate({ first_mentor_id: id })}><Star size={11} aria-hidden />الأول</button>}
          {row?.started && !row.done && <button className="mentor-step-btn" disabled={locked} aria-label={`تراجع عن بدء ${name}`} onClick={() => step.mutate({ mentorId: id, patch: { started: false } })}>تراجع</button>}
          <label className="mentor-done" title="أنهى الإرشاد مع هذا الفريق"><input type="checkbox" checked={row?.done ?? false} disabled={locked} aria-label={`${name} أنهى الإرشاد مع هذا الفريق`}
            onChange={(e) => step.mutate({ mentorId: id, patch: { done: e.target.checked } })} /><span>أنهى مع الفريق</span></label>
        </div>}
        </div>; })}
    </div>
    <div className="organizer-statuses" role="group" aria-label="حالة الفريق">
      {(["available", "busy", "completed"] as const).map((status) => <button key={status}
        className={`organizer-status ${status}`} aria-pressed={team.status === status}
        disabled={locked || team.status === status}
        onClick={() => mutation.mutate({ status })}>{TEAM_STATUS_LABELS[status]}</button>)}
    </div>
    <p className={`organizer-save ${failed ? "save-error" : ""}`} role="status">{message || "تُحفظ التغييرات تلقائياً"}</p>
  </article>;
}

export function RoomTeams({ room, participants, mentors, progress }: { room: number; participants: Participant[]; mentors: Mentor[]; progress: TeamMentor[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const teams = participants.filter((p) => p.active && p.room_number === room);
  if (!teams.length) return <p className="organizer-empty">لا يوجد مشاركون أو فرق في هذه القاعة بعد. أضفهم من صفحة المشاركين مع تحديد القاعة.</p>;
  return <>{teams.map((team) => <TeamCard key={team.id} team={team} mentors={mentors} progress={progress} ready={ready} />)}</>;
}
