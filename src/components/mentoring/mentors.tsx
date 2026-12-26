import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { saveAssignmentDone } from "@/lib/organizer";
import { operationsOptions, type Assignment, type Mentor } from "@/lib/operations";
import { EmptyState } from "./workspace";

export function MentorCards({
  mentors,
  assignments,
  actions,
}: {
  mentors: Mentor[];
  assignments: Assignment[];
  actions: (mentor: Mentor) => ReactNode;
}) {
  const qc = useQueryClient();
  const toggle = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => saveAssignmentDone(id, done),
    onMutate: ({ id, done }) => {
      qc.setQueryData(operationsOptions.queryKey, (old) =>
        old && {
          ...old,
          assignments: old.assignments.map((a) => (a.id === id ? { ...a, done } : a)),
        },
      );
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => qc.invalidateQueries({ queryKey: ["operations"] }),
  });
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
        const done = teams.filter((t) => t.done).length;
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
            {teams.length ? (
              <ul>
                {teams.map((t) => (
                  <li key={t.id}>
                    <label className={t.done ? "done" : ""}>
                      <input
                        type="checkbox"
                        checked={t.done}
                        onChange={(e) => toggle.mutate({ id: t.id, done: e.target.checked })}
                      />
                      <span dir="ltr">{t.team_code}</span>
                    </label>
                  </li>
                ))}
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
