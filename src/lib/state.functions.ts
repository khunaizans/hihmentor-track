import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { editingState, unlockEditing, lockEditing, whenUnlocked } from "./access.server";
import { readOperations, readOrganizer, writeTeam, writeAssignmentDone, writeTeamMentor, writeActive, writePerson, writeAttendance } from "./state.server";

const id = z.string().uuid();
const kind = z.enum(["mentors", "participants"]);
const text = z.string().trim().max(200);
export const saveAttendanceFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id, attendance_status: z.enum(["absent", "on_the_way", "present"]) }).parse(d))
  .handler(({ data }) => whenUnlocked(() => writeAttendance(data.id, data.attendance_status)));

export const getOperationsState = createServerFn({ method: "GET" }).handler(() => readOperations());
export const getOrganizerState = createServerFn({ method: "GET" }).handler(() => readOrganizer());
export const getEditing = createServerFn({ method: "GET" }).handler(() => editingState());
export const unlockEditingFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => ({ result: await unlockEditing(data.code) }));
export const lockEditingFn = createServerFn({ method: "POST" }).handler(async () => { await lockEditing(); return { ok: true }; });

export const saveTeamFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id, mentor_ids: z.array(z.union([id, z.literal("")])).max(3).optional(), status: z.enum(["available", "busy", "completed"]).optional() }).parse(d))
  .handler(({ data }) => whenUnlocked(() => writeTeam(data.id, { ...(data.mentor_ids ? { mentor_ids: data.mentor_ids } : {}), ...(data.status ? { status: data.status } : {}) })));
export const saveAssignmentDoneFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id, done: z.boolean() }).parse(d))
  .handler(({ data }) => whenUnlocked(() => writeAssignmentDone(data.id, data.done)));
export const saveTeamMentorFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ participantId: id, mentorId: id, started: z.boolean().optional(), done: z.boolean().optional(), teamCode: text.nullish() }).parse(d))
  .handler(({ data }) => whenUnlocked(() => writeTeamMentor(data.participantId, data.mentorId,
    { ...(data.started !== undefined ? { started: data.started } : {}), ...(data.done !== undefined ? { done: data.done } : {}) }, data.teamCode)));
export const setActiveFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ kind, id, active: z.boolean() }).parse(d))
  .handler(({ data }) => whenUnlocked(() => writeActive(data.kind, data.id, data.active)));
export const savePersonFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ kind, id: id.nullable(), name: text.min(1), external_id: text.nullable(), room_number: z.number().int().nullable(), floor: z.enum(["ground", "first"]).optional(), team_number: text.nullable() }).parse(d))
  .handler(({ data }) => whenUnlocked(() => writePerson(data.kind, data.id, { name: data.name, external_id: data.external_id, room_number: data.room_number, ...(data.floor ? { floor: data.floor } : {}), team_number: data.team_number })));
