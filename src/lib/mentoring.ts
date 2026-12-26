export const ROOM_NUMBERS = [
  7, 8, 13, 14, 34, 35, 37, 38, 40, 55, 67, 68, 69, 70, 74, 82, 83, 86, 87,
];
export type Status = "available" | "busy" | "completed";
export const STATUS_LABELS: Record<Status, string> = {
  available: "متاح",
  busy: "مع فريق",
  completed: "انتهى من الإرشاد",
};
export const TEAM_STATUS_LABELS: Record<Status, string> = {
  available: "بانتظار الإرشاد",
  busy: "مع مرشد",
  completed: "انتهى الإرشاد",
};
export const DUPLICATE_MENTOR = "هذا المرشد مختار مسبقاً لهذا الفريق";
export function validateMentors(mentors: string[]) {
  if (new Set(mentors).size !== mentors.length) return DUPLICATE_MENTOR;
  if (mentors.length > 3) return "اختر حتى 3 مرشدين";
  return null;
}
// A mentor's state follows the teams that selected them.
export function mentorState(
  mentorId: string,
  teams: { active: boolean; status: Status; mentor_ids: string[] }[],
): Status {
  const mine = teams.filter((t) => t.active && t.mentor_ids.includes(mentorId));
  if (mine.some((t) => t.status === "busy")) return "busy";
  if (mine.some((t) => t.status === "completed")) return "completed";
  return "available";
}
export const MAX_MENTOR_TEAMS = 5;
// Mentors page search: by mentor name, mentor ID or an assigned team number.
export function matchMentor(
  mentor: { name: string; external_id: string | null },
  teams: string[],
  q: string,
) {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [mentor.name, mentor.external_id ?? "", ...teams].some((v) =>
    v.toLowerCase().includes(needle),
  );
}
export function validRoom(value: number) {
  return ROOM_NUMBERS.includes(value);
}
