import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { allRows, type Mentor, type Participant, type Session } from "./operations";
import { validateSession, type Status } from "./mentoring";

export const organizerOptions = queryOptions({
  queryKey: ["organizer"],
  queryFn: async () => {
    const [mentors, participants, sessions] = await Promise.all([
      allRows<Mentor>("mentors"),
      allRows<Participant>("participants"),
      allRows<Session>("mentoring_sessions"),
    ]);
    return { mentors, participants, sessions };
  },
  staleTime: 10_000,
});

export const ORGANIZER_STATUSES: Record<Status, string> = {
  available: "متاح",
  busy: "مع فريق",
  completed: "انتهى من الإرشاد",
};

export function teamLabel(participant: Pick<Participant, "name" | "team_number">) {
  return participant.team_number
    ? `الفريق ${participant.team_number} · ${participant.name}`
    : participant.name;
}

export async function saveOrganizerMentor(mentor: Mentor, status: Status, selections: string[]) {
  const ids = selections.filter(Boolean);
  const validation = validateSession(status, ids);
  if (validation) throw new Error(validation);
  if (mentor.status === "busy" && status === "busy" &&
      JSON.stringify(ids) !== JSON.stringify(mentor.selected_participants)) {
    throw new Error("أنهِ الجلسة قبل تغيير الفرق");
  }
  if (status === "completed" && mentor.status !== "busy") {
    throw new Error("لا توجد جلسة نشطة");
  }
  const update = async (nextStatus: Status, expected: string, participants: string[]) => {
    const result = await supabase.rpc("update_mentoring", {
      _mentor: mentor.id, _status: nextStatus, _participants: participants, _expected: expected,
    });
    if (result.error) throw new Error(result.error.message);
  };
  // Close the active session before returning to available; never discard its history.
  if (mentor.status === "busy" && status === "available") {
    await update("completed", mentor.updated_at, mentor.selected_participants);
    const { data, error } = await supabase.from("mentors").select("updated_at").eq("id", mentor.id).single();
    if (error) throw new Error(error.message);
    await update("available", data.updated_at, []);
  } else {
    await update(status, mentor.updated_at, ids);
  }
}