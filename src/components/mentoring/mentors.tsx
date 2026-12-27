import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { saveAssignmentDone, saveMentorAttendance, saveTeamMentor } from "@/lib/organizer";
import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES, MENTOR_STEP_LABELS, type AttendanceStatus } from "@/lib/mentoring";
import { optimisticWrite, changeAssignment, changeAttendance } from "@/lib/store";
import { type Assignment, type Mentor, type Participant, type TeamMentor } from "@/lib/operations";
import { EmptyState } from "./workspace";

export function MentorCards({
  mentors,
  assignments,
  participants,
  progress,
  actions,
}: {
  participants: Participant[];
  progress: TeamMentor[];
  mentors: Mentor[];
  assignments: Assignment[];
  actions: (mentor: Mentor) => ReactNode;
}) {
  const qc = useQueryClient();
  const toggle = useMutation({
    // The organizer's "أنهى مع الفريق" box and this one are the same value.
    mutationFn: ({ id, done, teamId, mentorId }: { id: string; done: boolean; teamId?: string; mentorId: string }) =>
      optimisticWrite(qc, changeAssignment(id, done, mentorId, teamId), async () => {
        await saveAssignmentDone(id, done);
        if (teamId) await saveTeamMentor(teamId, mentorId, { done });
      }),
    onError: (error) => toast.error(error.message),
  });
  const attendance = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AttendanceStatus }) =>
      optimisticWrite(qc, changeAttendance(id, status), () => saveMentorAttendance(id, status)),
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر حفظ حالة الحضور؛ أُعيدت الحالة السابقة"),
  });
  const teamByCode = new Map(participants.filter((p) => p.active && p.team_number).map((p) => [p.team_number, p]));
  const byMentor = new Map<string, Assignment[]>();
  for (const a of assignments) byMentor.set(a.mentor_id, [...(byMentor.get(a.mentor_id) ?? []), a]);
  if (!mentors.length)
    return (
      <section className="panel">
        <EmptyState
          icon={GraduationCap}
          title="لا يوجد مرشدون مطابقون"
          description="جرّب البحث باسم آخر أو برقم فريق مثل HIH-223."
        />
      </section>
    );
  return (
    <div className="mentor-grid">
      {mentors.map((m) => {
        const teams = (byMentor.get(m.id) ?? []).sort((a, b) => a.slot - b.slot);
        const view = teams.map((t) => {
          const team = teamByCode.get(t.team_code);
          const row = team && progress.find((r) => r.participant_id === team.id && r.mentor_id === m.id);
          // The organizer's value wins once it exists, so both pages always show the same thing.
          const isDone = row ? row.done : t.done;
          return { t, team, isDone, state: isDone ? ("done" as const) : row?.started ? ("started" as const) : ("none" as const) };
        });
        const done = view.filter((v) => v.isDone).length;
        const currentStatus = m.attendance_status === "present" || m.attendance_status === "on_the_way" ? m.attendance_status : "absent";
        return (
          <article key={m.id} className={`mentor-card ${m.active ? "" : "inactive"}`} aria-label={m.name}>
            <header>
              <span className="initial">{m.name.replace(/^(Dr|Eng|Prof)\.?\s*/i, "").slice(0, 1)}</span>
              <div>
                <h3 dir="auto">{m.name}</h3>
                <small>
                  {m.external_id && <b dir="ltr">{m.external_id}</b>}
                  {m.expertise && <span dir="auto">{m.expertise}</span>}
                </small>
              </div>
              <span className="mentor-progress" dir="ltr" aria-label={`اكتمل ${done} من ${teams.length}`}>
                {done}/{teams.length}
              </span>
            </header>
            <div className="mentor-attendance">
              <span>حالة الحضور</span>
              <div className="attendance-options" role="group" aria-label={`حالة حضور ${m.name}`}>
                {ATTENDANCE_STATUSES.map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={`attendance-option attendance-${status}`}
                    aria-pressed={currentStatus === status}
                    disabled={attendance.isPending && attendance.variables?.id === m.id}
                    onClick={() => {
                      if (currentStatus !== status) attendance.mutate({ id: m.id, status });
                    }}
                  >
                    <i aria-hidden="true" />
                    {ATTENDANCE_LABELS[status]}
                  </button>
                ))}
              </div>
            </div>
            {teams.length ? (
              <ul>
                {view.map(({ t, team, isDone, state }) => {
                  return (
                    <li key={t.id}>
                      <label className={isDone ? "done" : ""}>
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={(e) =>
                            toggle.mutate({ id: t.id, done: e.target.checked, mentorId: m.id, ...(team ? { teamId: team.id } : {}) })
                          }
                        />
                        <span dir="ltr">{t.team_code}</span>
                        <em className={`mentor-team-state ${state}`}>{MENTOR_STEP_LABELS[state]}</em>
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mentor-none">لا توجد أفرقة معيّنة</p>
            )}
            {actions(m)}
          </article>
        );
      })}
    </div>
  );
}
