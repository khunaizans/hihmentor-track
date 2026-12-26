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

// Progress of one chosen mentor with one team.
export type TeamMentorRow = {
  participant_id: string;
  mentor_id: string;
  started: boolean;
  started_at: string | null;
  done: boolean;
};
type TeamRef = { id: string; mentor_ids: string[]; first_mentor_id: string | null };
export type MentorStep = "none" | "started" | "first" | "done";
export const MENTOR_STEP_LABELS: Record<MentorStep, string> = {
  none: "لم يبدأ",
  started: "بدأ",
  first: "بدأ أولًا",
  done: "أنهى مع الفريق",
};
// Only one mentor per team is "first": the one the organizer picked by hand,
// otherwise whoever started earliest among the team's chosen mentors.
export function firstStarter(team: TeamRef, rows: TeamMentorRow[]): string | null {
  const started = rows.filter(
    (r) => r.participant_id === team.id && r.started && team.mentor_ids.includes(r.mentor_id),
  );
  if (team.first_mentor_id && started.some((r) => r.mentor_id === team.first_mentor_id))
    return team.first_mentor_id;
  const time = (r: TeamMentorRow) => (r.started_at ? Date.parse(r.started_at) : Infinity);
  return [...started].sort((a, b) => time(a) - time(b))[0]?.mentor_id ?? null;
}
export function mentorStep(mentorId: string, team: TeamRef, rows: TeamMentorRow[]): MentorStep {
  const row = rows.find((r) => r.participant_id === team.id && r.mentor_id === mentorId);
  if (row?.done) return "done";
  if (!row?.started) return "none";
  return firstStarter(team, rows) === mentorId ? "first" : "started";
}
