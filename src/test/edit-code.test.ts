import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const session = { data: {} as { codeHash?: string }, update: vi.fn(async (d: { codeHash?: string }) => { session.data = d; }), clear: vi.fn(async () => { session.data = {}; }) };
  const attempt = vi.fn(async () => ({ data: true as boolean, error: null }));
  const from = vi.fn(() => ({ delete: () => ({ eq: async () => ({ error: null }) }), update: vi.fn(() => ({ eq: async () => ({ error: null }) })) }));
  return { session, attempt, from, rpc: vi.fn((name: string) => name === "take_sign_in_attempt" ? attempt() : Promise.resolve({ data: null, error: null })) };
});
vi.mock("@tanstack/react-start/server", () => ({ useSession: async () => h.session, getRequestHeader: () => "203.0.113.5" }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: h.rpc, from: h.from } }));
import { editingState, unlockEditing, whenUnlocked } from "../lib/access.server";
import { writeTeam, writeTeamMentor } from "../lib/state.server";

const CODE = "hackathon-edit-2026";
beforeEach(() => {
  vi.clearAllMocks(); h.session.data = {};
  process.env["SESSION_SECRET"] = "x".repeat(64); process.env["EDIT_ACCESS_CODE"] = CODE;
});

describe("editing needs the shared code", () => {
  it("refuses every write until the code is entered", async () => {
    const write = vi.fn(async () => ({}));
    expect(await whenUnlocked(write)).toEqual({ ok: false, reason: "locked" });
    expect(write).not.toHaveBeenCalled();
  });
  it("rejects a wrong code and keeps editing locked", async () => {
    expect(await unlockEditing("wrong-code-000")).toBe("wrong");
    expect((await editingState()).unlocked).toBe(false);
  });
  it("opens editing after the right code and then lets writes through", async () => {
    expect(await unlockEditing(CODE)).toBe("ok");
    expect((await editingState()).unlocked).toBe(true);
    expect(await whenUnlocked(async () => ({ id: "a" }))).toEqual({ ok: true, id: "a" });
  });
  it("keeps editing locked when the configured code is shorter than 12 characters", async () => {
    process.env["EDIT_ACCESS_CODE"] = "short";
    expect(await unlockEditing("short")).toBe("unset");
    expect((await editingState()).configured).toBe(false);
  });
  it("stops checking codes once the attempt limit is used up", async () => {
    h.attempt.mockResolvedValueOnce({ data: false, error: null });
    expect(await unlockEditing(CODE)).toBe("blocked");
    expect(h.session.update).not.toHaveBeenCalled();
  });
  it("locks every device again when the code changes", async () => {
    await unlockEditing(CODE);
    process.env["EDIT_ACCESS_CODE"] = "a-new-code-2027";
    expect((await editingState()).unlocked).toBe(false);
  });
  it("refuses the same mentor twice for one team on the server too", async () => {
    expect(await writeTeam("team", { mentor_ids: ["m1", "m1"] })).toBeNull();
    expect(h.from).not.toHaveBeenCalled();
  });
  it("returns a mentor to not started without touching the mentors page", async () => {
    const upsert = vi.fn(async () => ({ error: null })); const update = vi.fn();
    h.from.mockReturnValue({ upsert, update } as never);
    await writeTeamMentor("team", "m1", { started: false }, "HIH-229");
    expect(upsert).toHaveBeenCalledWith({ participant_id: "team", mentor_id: "m1", started: false }, { onConflict: "participant_id,mentor_id" });
    expect(update).not.toHaveBeenCalled();
  });
});
