export const ROOM_NUMBERS = [
  7, 8, 13, 14, 34, 35, 37, 38, 40, 55, 67, 68, 69, 70, 74, 82, 83, 86, 87,
];
export type Status = "available" | "busy" | "completed";
export const STATUS_LABELS: Record<Status, string> = {
  available: "متاح",
  busy: "مع مشارك",
  completed: "انتهى من الإرشاد",
};
export function validateSession(status: Status, participants: string[]) {
  if (participants.length > 3 || new Set(participants).size !== participants.length)
    return "اختر حتى 3 مشاركين مختلفين";
  if (status === "busy" && !participants.length) return "اختر مشاركاً واحداً على الأقل";
  return null;
}
export function timer(start: string | null, end: string | null, now: number) {
  const seconds = start
    ? Math.max(0, Math.floor(((end ? Date.parse(end) : now) - Date.parse(start)) / 1000))
    : 0;
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function validRoom(value: number) {
  return ROOM_NUMBERS.includes(value);
}
