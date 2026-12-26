import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { changeTeam, changeProgress, changeAssignment, optimisticWrite, refreshState, hasPendingWrites, type LiveState } from "../lib/store";
import type { Participant, Assignment } from "../lib/operations";
function fixture() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const state: LiveState = { mentors: [], participants: [{ id: "t", name: "الفريق", status: "available", mentor_ids: ["m"], active: true, floor: "first", room_number: 69, team_number: "HIH-1", external_id: null, first_mentor_id: null } satisfies Participant], progress: [], assignments: [{ id: "a", mentor_id: "m", team_code: "HIH-1", done: false, slot: 1 } satisfies Assignment] };
  qc.setQueryData(["operations"], state); qc.setQueryData(["organizer"], state);
  return qc;
}
function deferred() { let resolve!: () => void; let reject!: (e: Error) => void; const promise = new Promise<void>((r, j) => { resolve = r; reject = j; }); return { promise, resolve, reject }; }
const state = (qc: QueryClient) => qc.getQueryData<LiveState>(["operations"])!;
describe("live store", () => {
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
