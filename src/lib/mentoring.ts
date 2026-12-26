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
// Rooms 69 and 74 exist on both floors, so a room is always a floor plus a number.
export type Floor = "ground" | "first";
export const FLOORS: Record<Floor, { label: string; short: string; rooms: number[] }> = {
  ground: { label: "الدور الأرضي", short: "الأرضي", rooms: ROOM_NUMBERS },
  first: { label: "الدور الأول", short: "الأول", rooms: [59, 61, 63, 69, 71, 72, 74, 75] },
};
export function asFloor(value: unknown): Floor {
  return value === "first" ? "first" : "ground";
}
export function validRoom(value: number, floor: Floor = "ground") {
  return FLOORS[floor].rooms.includes(value);
}
export const ALL_ROOMS = (["ground", "first"] as const).flatMap((floor) =>
  FLOORS[floor].rooms.map((number) => ({ floor, number, key: `${floor}-${number}` })),
);
export function parseRoomKey(key: string) {
  return ALL_ROOMS.find((r) => r.key === key) ?? null;
}
export function roomLabel(room: number, floor: Floor) {
  return `القاعة ${room} · ${FLOORS[floor].label}`;
}
// Progress of one chosen mentor with one team: three independent states.
export type TeamMentorRow = {
  participant_id: string;
  mentor_id: string;
  started: boolean;
  done: boolean;
};
export type MentorStep = "none" | "started" | "done";
export const MENTOR_STEP_LABELS: Record<MentorStep, string> = {
  none: "لم يبدأ",
  started: "بدأ",
  done: "أنهى مع الفريق",
};
export function mentorStep(mentorId: string, team: { id: string }, rows: TeamMentorRow[]): MentorStep {
  const row = rows.find((r) => r.participant_id === team.id && r.mentor_id === mentorId);
  return row?.done ? "done" : row?.started ? "started" : "none";
}
