export const ROOM_NUMBERS = [
  13, 14, 34, 35, 37, 38, 55, 67, 68, 70, 82, 86, 87,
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
export function mentorStatusSummary(
  mentors: { id: string; active: boolean }[],
  teams: { active: boolean; status: Status; mentor_ids: string[] }[],
) {
  const active = mentors.filter((m) => m.active);
  const counts: Record<Status, number> = { available: 0, busy: 0, completed: 0 };
  for (const mentor of active) counts[mentorState(mentor.id, teams)]++;
  return {
    counts,
    total: active.length,
    percentage: active.length ? Math.round((counts.busy / active.length) * 100) : 0,
  };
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
// Room numbers can repeat across floors; named rooms use a distinct floor-qualified key.
export type Floor = "ground" | "first";
export type RoomRef = number | "open-hall";
export const FLOORS: Record<Floor, { label: string; short: string; rooms: RoomRef[] }> = {
  ground: { label: "الدور الأرضي", short: "الأرضي", rooms: [...ROOM_NUMBERS, "open-hall"] },
  first: { label: "الدور الأول", short: "الأول", rooms: [59, 63, 69, 71, 72, 74, 75] },
};
export function asFloor(value: unknown): Floor {
  return value === "first" ? "first" : "ground";
}
export function validRoom(value: RoomRef, floor: Floor = "ground") {
  return FLOORS[floor].rooms.includes(value);
}
export const ALL_ROOMS = (["ground", "first"] as const).flatMap((floor) =>
  FLOORS[floor].rooms.map((number) => ({ floor, number, key: `${floor}-${number}` })),
);
export function parseRoomKey(key: string) {
  return ALL_ROOMS.find((r) => r.key === key) ?? null;
}
export function roomLabel(room: RoomRef, floor: Floor) {
  return `${room === "open-hall" ? "القاعة المفتوحة - Open Hall" : `القاعة ${room}`} · ${FLOORS[floor].label}`;
}
export function parseRoomRef(value: unknown): RoomRef {
  return value === "open-hall" ? "open-hall" : Number(value);
}
export function teamRoom(team: { room_number: number | null; room_key?: string | null }): RoomRef | null {
  return team.room_key === "ground-open-hall" ? "open-hall" : team.room_number;
}
export const ATTENDANCE_STATUSES = ["absent", "on_the_way", "present"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  absent: "لم يحضر", on_the_way: "في الطريق", present: "حاضر",
};
export function attendanceSummary(mentors: { active: boolean; attendance_status: string }[]) {
  const active = mentors.filter((m) => m.active);
  const counts = { absent: 0, on_the_way: 0, present: 0 };
  for (const m of active) {
    if (m.attendance_status === "present") counts.present++;
    else if (m.attendance_status === "on_the_way") counts.on_the_way++;
    else counts.absent++;
  }
  return { counts, total: active.length, percentage: active.length ? Math.round(counts.present / active.length * 100) : 0 };
}
export function matchParticipant(person: { name: string; team_number: string | null; external_id?: string | null }, q: string) {
  const normalize = (value: string) => value.toLowerCase().replace(/\s+/g, "");
  const needle = normalize(q);
  if (!needle) return true;
  if (/^(?:hih-?)?\d+$/.test(needle)) {
    const number = needle.replace(/^hih-?/, "");
    return [person.team_number, person.external_id].some((code) => code != null && normalize(code).replace(/^hih-?/, "") === number);
  }
  if (/^hih-?/.test(needle)) return normalize(person.team_number ?? "").startsWith(needle);
  return normalize(person.name).includes(needle);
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
