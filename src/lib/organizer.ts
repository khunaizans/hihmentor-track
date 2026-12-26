import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { allRows, type Mentor, type Participant, type TeamMentor } from "./operations";
import { validateMentors, type Status } from "./mentoring";

export const organizerOptions = queryOptions({
  queryKey: ["organizer"],
  queryFn: async ({ signal }) => {
    const [mentors, participants, progress] = await Promise.all([
      allRows<Mentor>("mentors"),
      allRows<Participant>("participants"),
      allRows<TeamMentor>("team_mentors"),
    ]);
    signal.throwIfAborted();
    return { mentors, participants, progress };
  },
  staleTime: 10_000,
  refetchOnWindowFocus: false,
});

export function teamLabel(participant: Pick<Participant, "name" | "team_number">) {
  return participant.team_number
    ? `الفريق ${participant.team_number} · ${participant.name}`
    : participant.name;
}

export async function saveTeam(id: string, patch: { mentor_ids?: string[]; status?: Status },
) {
  const next = { ...patch };
  if (patch.mentor_ids) {
    const ids = patch.mentor_ids.filter(Boolean);
    const problem = validateMentors(ids);
    if (problem) throw new Error(problem);
    next.mentor_ids = ids;
  }
  const { error } = await supabase.from("participants").update(next).eq("id", id);
  if (error) throw new Error("تعذر الحفظ؛ أعد المحاولة");
}

export async function saveAssignmentDone(id: string, done: boolean) {
  const { error } = await supabase.from("mentor_assignments").update({ done }).eq("id", id);
  if (error) throw new Error("تعذر الحفظ؛ أعد المحاولة");
}

// One mentor's progress with one team: whether they started and whether they finished.
export async function saveTeamMentor(
  participantId: string,
  mentorId: string,
  patch: { started?: boolean; done?: boolean },
  teamCode?: string | null,
) {
  const { error } = await supabase
    .from("team_mentors")
    .upsert(
      { participant_id: participantId, mentor_id: mentorId, ...patch },
      { onConflict: "participant_id,mentor_id" },
    );
  if (error) throw new Error("تعذر الحفظ؛ أعد المحاولة");
  // Keep the mentors page checkbox for this mentor and team on the same value.
  if (patch.done !== undefined && teamCode) {
    const synced = await supabase
      .from("mentor_assignments")
      .update({ done: patch.done })
      .eq("mentor_id", mentorId)
      .eq("team_code", teamCode);
    if (synced.error) throw new Error("تعذر الحفظ؛ أعد المحاولة");
  }
}
