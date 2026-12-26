import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown } from "lucide-react";
import { DUPLICATE_MENTOR, TEAM_STATUS_LABELS, type Status } from "@/lib/mentoring";
import { saveTeam, teamLabel } from "@/lib/organizer";
import type { Mentor, Participant } from "@/lib/operations";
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

function TeamCard({ team, mentors, ready }: { team: Participant; mentors: Mentor[]; ready: boolean }) {
  const qc = useQueryClient();
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const mutation = useMutation({
    mutationFn: (patch: { mentor_ids?: string[]; status?: Status }) => saveTeam(team.id, patch),
    onMutate: () => { setFailed(false); setMessage("جارٍ الحفظ…"); },
    onSuccess: () => setMessage("تم الحفظ"),
    onError: (error) => { setFailed(true); setMessage(error.message); },
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: ["organizer"] }),
      qc.invalidateQueries({ queryKey: ["operations"] }),
    ]),
  });
  const locked = !ready || mutation.isPending;
  return <article className="organizer-mentor" aria-label={`الفريق ${team.name}`}>
    <div className="organizer-identity"><span className="initial">{team.name.slice(0, 1)}</span><div><h3>{teamLabel(team)}</h3>
      <span className={`status ${team.status}`}><i />{TEAM_STATUS_LABELS[team.status]}</span></div></div>
    <div className="organizer-teams">
      {[0, 1, 2].map((i) => <MentorPicker key={i} label={`المرشد ${i + 1}`} value={team.mentor_ids[i] ?? ""} mentors={mentors} disabled={locked}
        onChange={(value) => {
          const next = [0, 1, 2].map((slot) => team.mentor_ids[slot] ?? "");
          if (value && next.some((id, slot) => slot !== i && id === value)) {
            setFailed(true);
            setMessage(DUPLICATE_MENTOR);
            return;
          }
          next[i] = value;
          mutation.mutate({ mentor_ids: next });
        }} />)}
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

export function RoomTeams({ room, participants, mentors }: { room: number; participants: Participant[]; mentors: Mentor[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const teams = participants.filter((p) => p.active && p.room_number === room);
  if (!teams.length) return <p className="organizer-empty">لا يوجد مشاركون أو فرق في هذه القاعة بعد. أضفهم من صفحة المشاركين مع تحديد القاعة.</p>;
  return <>{teams.map((team) => <TeamCard key={team.id} team={team} mentors={mentors} ready={ready} />)}</>;
}
