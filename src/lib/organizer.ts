import { queryOptions } from "@tanstack/react-query";
import type { Participant } from "./operations";
import { validateMentors, type AttendanceStatus, type Floor, type Status } from "./mentoring";
import { getOrganizerState, saveTeamFn, saveAssignmentDoneFn, saveTeamMentorFn, setActiveFn, savePersonFn, saveAttendanceFn } from "./state.functions";

export const organizerOptions = queryOptions({
  queryKey: ["organizer"],
  queryFn: async ({ signal }) => {
    const state = await getOrganizerState();
    signal.throwIfAborted();
    return state;
  },
  staleTime: 10_000,
  refetchOnWindowFocus: false,
});

export const LOCKED = "التعديل من الواجهة غير متاح";
// Editing stays protected on the server; the public UI has no unlock control.
function settle<T extends { ok: boolean; reason?: string }>(result: T) {
  if (result.ok) return result;
  if (result.reason === "locked") {
    throw new Error(LOCKED);
  }
  throw new Error("تعذر الحفظ؛ أعد المحاولة");
}

export function teamLabel(participant: Pick<Participant, "name" | "team_number">) {
  return participant.team_number
    ? `الفريق ${participant.team_number} · ${participant.name}`
    : participant.name;
}

export async function saveTeam(id: string, patch: { mentor_ids?: string[]; status?: Status }) {
  const next = { ...patch };
  if (patch.mentor_ids) {
    const ids = patch.mentor_ids.filter(Boolean);
    const problem = validateMentors(ids);
    if (problem) throw new Error(problem);
    next.mentor_ids = ids;
  }
  settle(await saveTeamFn({ data: { id, ...next } }));
}

export async function saveAssignmentDone(id: string, done: boolean) {
  settle(await saveAssignmentDoneFn({ data: { id, done } }));
}
export async function saveMentorAttendance(id: string, attendance_status: AttendanceStatus) {
  settle(await saveAttendanceFn({ data: { id, attendance_status } }));
}

// One mentor's progress with one team: whether they started and whether they finished.
export async function saveTeamMentor(
  participantId: string,
  mentorId: string,
  patch: { started?: boolean; done?: boolean },
  teamCode?: string | null,
) {
  settle(await saveTeamMentorFn({ data: { participantId, mentorId, ...patch, ...(teamCode ? { teamCode } : {}) } }));
}

export async function setPersonActive(kind: "mentors" | "participants", id: string, active: boolean) {
  settle(await setActiveFn({ data: { kind, id, active } }));
}

export async function savePersonRemote(
  kind: "mentors" | "participants",
  id: string | null,
  row: { name: string; external_id: string | null; room_number: number | null; floor?: Floor; team_number: string | null },
) {
  const result = settle(await savePersonFn({ data: { kind, id, ...row } }));
  return (result as { id: string }).id;
}
