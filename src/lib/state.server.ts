import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Tables } from "@/integrations/supabase/types";
import { validateMentors, validRoom, type AttendanceStatus, type Floor, type Status } from "./mentoring";

type Table = "mentors" | "participants" | "mentor_assignments" | "team_mentors";
async function allRows<T extends Table>(table: T): Promise<Tables<T>[]> {
  const rows: Tables<T>[] = [];
  for (let offset = 0; ; ) {
    const query = supabaseAdmin.from(table).select("*").order("id").range(offset, offset + 999);
    const { data, error } = await (table === "mentors" || table === "participants" ? query.is("deleted_at", null) : query);
    if (error) throw new Error(`read ${table}: ${error.message}`);
    if (!data?.length) break;
    rows.push(...(data as unknown as Tables<T>[]));
    offset += data.length;
  }
  return rows;
}

// The pages are open to everyone who has the link, so these reads are public by design.
export async function readOrganizer() {
  const [mentors, teams, progress, assignments, rooms] = await Promise.all([allRows("mentors"), allRows("participants"), allRows("team_mentors"), allRows("mentor_assignments"), supabaseAdmin.from("rooms").select("number,ground_active,first_active").or("ground_active.eq.true,first_active.eq.true").order("number")]);
  if (rooms.error) throw new Error(`read rooms: ${rooms.error.message}`);
  const activeRooms = (rooms.data ?? []).flatMap((r) => [
    ...(r.ground_active ? [{ floor: "ground" as const, number: r.number }] : []),
    ...(r.first_active ? [{ floor: "first" as const, number: r.number }] : []),
  ]);
  // A deleted mentor stays on the stored team, so restoring the mentor restores the choice.
  const live = new Set(mentors.map((m) => m.id));
  const participants = teams.map((t) => ({ ...t, mentor_ids: t.mentor_ids.filter((id) => live.has(id)) }));
  return { mentors, participants, progress, assignments, activeRooms };
}
export async function readOperations() {
  const [base, stats] = await Promise.all([readOrganizer(), supabaseAdmin.rpc("dashboard_stats")]);
  if (stats.error) throw new Error(`read stats: ${stats.error.message}`);
  return { ...base, stats: stats.data };
}

export type WriteResult<T = object> = ({ ok: true } & T) | { ok: false };
// Every change goes through here, so a failure reaches the page as a plain "not saved".
export async function attempt<T extends object>(write: () => Promise<T | null>): Promise<WriteResult<T>> {
  try {
    const result = await write();
    return result ? { ok: true, ...result } : { ok: false };
  } catch (error) {
    console.error("[mentoring write]", error);
    return { ok: false };
  }
}

const done = (error: unknown) => { if (error) throw error; return {}; };

export async function writeTeam(id: string, patch: { mentor_ids?: string[]; status?: Status }) {
  const next = { ...patch };
  if (patch.mentor_ids) {
    const ids = patch.mentor_ids.filter(Boolean);
    if (validateMentors(ids)) return null;
    next.mentor_ids = ids;
  }
  return done((await supabaseAdmin.from("participants").update(next).eq("id", id)).error);
}
export async function writeAssignmentDone(id: string, value: boolean) {
  return done((await supabaseAdmin.from("mentor_assignments").update({ done: value }).eq("id", id)).error);
}
export async function writeAttendance(id: string, attendance_status: AttendanceStatus) {
  return done((await supabaseAdmin.from("mentors").update({ attendance_status }).eq("id", id).select("id").single()).error);
}
export async function writeTeamMentor(participantId: string, mentorId: string, patch: { started?: boolean; done?: boolean }, teamCode?: string | null) {
  done((await supabaseAdmin.from("team_mentors").upsert({ participant_id: participantId, mentor_id: mentorId, ...patch }, { onConflict: "participant_id,mentor_id" })).error);
  // Keep the mentors page checkbox for this mentor and team on the same value.
  if (patch.done !== undefined && teamCode)
    done((await supabaseAdmin.from("mentor_assignments").update({ done: patch.done }).eq("mentor_id", mentorId).eq("team_code", teamCode)).error);
  return {};
}
export async function writeActive(kind: "mentors" | "participants", id: string, active: boolean) {
  return done((await supabaseAdmin.from(kind).update({ active }).eq("id", id)).error);
}
// Hidden everywhere but kept in the database, so a mistaken delete can be undone.
export async function writeDeleted(kind: "mentors" | "participants", id: string) {
  return done((await supabaseAdmin.from(kind).update({ active: false, deleted_at: new Date().toISOString() }).eq("id", id).select("id").single()).error);
}
export type PersonRow = { name: string; external_id: string | null; room_number: number | null; floor?: Floor; team_number: string | null };
export async function writePerson(kind: "mentors" | "participants", id: string | null, row: PersonRow) {
  const name = row.name.trim();
  if (!name) return null;
  if (kind === "mentors") {
    const payload = { name, external_id: row.external_id, room_number: row.room_number && validRoom(row.room_number) ? row.room_number : null };
    const result = id ? await supabaseAdmin.from("mentors").update(payload).eq("id", id).select("id").single() : await supabaseAdmin.from("mentors").insert(payload).select("id").single();
    done(result.error);
    return { id: result.data!.id };
  }
  const floor = row.floor ?? "ground";
  // A team still stored in a room that is no longer used keeps it until another room is chosen.
  const keepsRoom = id !== null && row.room_number !== null && !validRoom(row.room_number, floor);
  const place: { room_number?: number | null; floor?: Floor } = keepsRoom ? {} : { room_number: row.room_number && validRoom(row.room_number, floor) ? row.room_number : null, floor };
  const payload = { name, external_id: row.external_id, team_number: row.team_number, ...place };
  const result = id ? await supabaseAdmin.from("participants").update(payload).eq("id", id).select("id").single() : await supabaseAdmin.from("participants").insert(payload).select("id").single();
  done(result.error);
  return { id: result.data!.id };
}
