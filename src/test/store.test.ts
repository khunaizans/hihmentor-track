import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { changeTeam, changeProgress, changeAssignment, changeAttendance, removePerson, optimisticWrite, refreshState, hasPendingWrites, type LiveState } from "../lib/store";
import { emptyStats, type Participant, type Assignment, type Mentor } from "../lib/operations";
function fixture() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const state: LiveState = { mentors: [], participants: [{ id: "t", name: "الفريق", status: "available", mentor_ids: ["m"], active: true, floor: "first", room_key: "first-69", room_number: 69, team_number: "HIH-1", external_id: null, first_mentor_id: null, deleted_at: null } satisfies Participant], progress: [], assignments: [{ id: "a", mentor_id: "m", team_code: "HIH-1", done: false, slot: 1 } satisfies Assignment] };
  qc.setQueryData(["operations"], state); qc.setQueryData(["organizer"], state);
  return qc;
}
function deferred() { let resolve!: () => void; let reject!: (e: Error) => void; const promise = new Promise<void>((r, j) => { resolve = r; reject = j; }); return { promise, resolve, reject }; }
const state = (qc: QueryClient) => qc.getQueryData<LiveState>(["operations"])!;
describe("live store", () => {
  it("updates attendance counts and both views immediately and rolls back a failed save", async () => {
    const qc = fixture(), server = deferred();
    const mentor: Mentor = { id: "m", name: "مرشد", active: true, attendance_status: "absent", external_id: null, room_number: null, status: "busy", selected_participants: [], updated_at: "2026-12-27T00:00:00Z", expertise: null, expertise_detail: null, deleted_at: null };
    for (const key of [["operations"], ["organizer"]]) qc.setQueryData(key, { ...state(qc), mentors: [mentor], stats: { ...emptyStats, attendance: { absent: 1, on_the_way: 0, present: 0 } } });
    const write = optimisticWrite(qc, changeAttendance("m", "present"), () => server.promise);
    expect(state(qc).stats?.attendance.present).toBe(1);
    expect(qc.getQueryData<LiveState>(["organizer"])?.mentors[0]?.attendance_status).toBe("present");
    expect(state(qc).mentors[0]?.status).toBe("busy");
    const caught = write.catch(() => {}); server.reject(new Error("locked")); await caught;
    expect(state(qc).mentors[0]?.attendance_status).toBe("absent");
    expect(state(qc).stats?.attendance.present).toBe(0);
  });
  it("removes a deleted mentor from both pages and from the teams that chose them, and restores on failure", async () => {
    const qc = fixture(), server = deferred();
    const write = optimisticWrite(qc, removePerson("mentors", "m"), () => server.promise);
    expect(state(qc).participants[0]?.mentor_ids).toEqual([]);
    expect(qc.getQueryData<LiveState>(["organizer"])?.participants[0]?.mentor_ids).toEqual([]);
    const caught = write.catch(() => {}); server.reject(new Error("failed")); await caught;
    expect(state(qc).participants[0]?.mentor_ids).toEqual(["m"]);
  });
  it("changes both pages immediately before the server responds", async () => {
    const qc = fixture(), server = deferred();
    const write = optimisticWrite(qc, changeTeam("t", { status: "busy" }), () => server.promise);
    expect(state(qc).participants[0]?.status).toBe("busy");
    expect(qc.getQueryData<LiveState>(["organizer"])?.participants[0]?.status).toBe("busy");
    server.resolve(); await write;
  });
  it("rolls back a failed edit without erasing a newer successful edit", async () => {
    const qc = fixture(), first = deferred();
    const a = optimisticWrite(qc, changeTeam("t", { status: "busy" }), () => first.promise);
    const caught = a.catch(() => {});
    const b = optimisticWrite(qc, changeTeam("t", { name: "اسم جديد" }), async () => {});
    first.reject(new Error("failed")); await caught; await b;
    expect(state(qc).participants[0]?.status).toBe("available");
    expect(state(qc).participants[0]?.name).toBe("اسم جديد");
  });
  it("does not poll over a pending local edit", async () => {
    const qc = fixture(), server = deferred(); const spy = vi.spyOn(qc, "invalidateQueries");
    const write = optimisticWrite(qc, changeTeam("t", { status: "completed" }), () => server.promise);
    refreshState(qc); expect(spy).not.toHaveBeenCalled(); expect(hasPendingWrites(qc)).toBe(true);
    server.resolve(); await write; expect(spy).toHaveBeenCalled(); expect(hasPendingWrites(qc)).toBe(false);
  });
  it("finishing a mentor updates the same progress and assignment box without changing team state", async () => {
    const qc = fixture();
    await optimisticWrite(qc, changeProgress("t", "m", { done: true }, "HIH-1"), async () => {});
    expect(state(qc).progress[0]?.done).toBe(true); expect(state(qc).assignments?.[0]?.done).toBe(true);
    expect(state(qc).participants[0]?.status).toBe("available");
    await optimisticWrite(qc, changeAssignment("a", false, "m", "t"), async () => {});
    expect(state(qc).progress[0]?.done).toBe(false); expect(state(qc).assignments?.[0]?.done).toBe(false);
  });
});
