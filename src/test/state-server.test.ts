import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: h.from, rpc: vi.fn() } }));
import { attempt, writeDeleted, writePerson, writeTeam, writeTeamMentor } from "../lib/state.server";

const updates = () => {
  const update = vi.fn(() => ({ eq: () => ({ select: () => ({ single: async () => ({ data: { id: "x" }, error: null }) }) }) }));
  const remove = vi.fn();
  h.from.mockReturnValue({ update, delete: remove });
  return { update, remove };
};
beforeEach(() => vi.clearAllMocks());

describe("direct editing", () => {
  it("saves without any unlock step", async () => {
    expect(await attempt(async () => ({ id: "a" }))).toEqual({ ok: true, id: "a" });
  });
  it("hides a deleted mentor but keeps the stored record", async () => {
    const { update, remove } = updates();
    await writeDeleted("mentors", "m1");
    expect(h.from).toHaveBeenCalledWith("mentors");
    expect(update).toHaveBeenCalledWith({ active: false, deleted_at: expect.any(String) });
    expect(remove).not.toHaveBeenCalled();
  });
  it("keeps a team's stored room when only its name changes in a room that is no longer used", async () => {
    const { update } = updates();
    await writePerson("participants", "t", { name: "اسم", external_id: null, room_number: 7, floor: "ground", team_number: "HIH-229" });
    expect(update).toHaveBeenCalledWith({ name: "اسم", external_id: null, team_number: "HIH-229" });
  });
  it("saves Open Hall using its distinct key with no fabricated room number", async () => {
    const { update } = updates();
    await writePerson("participants", "t", { name: "اسم", external_id: null, room_number: null, room_key: "ground-open-hall", floor: "ground", team_number: "HIH-1" });
    expect(update).toHaveBeenCalledWith({ name: "اسم", external_id: null, team_number: "HIH-1", room_number: null, room_key: "ground-open-hall", floor: "ground" });
  });
  it("refuses a ground Open Hall key on the first floor", async () => {
    expect(await writePerson("participants", "t", { name: "اسم", external_id: null, room_number: null, room_key: "ground-open-hall", floor: "first", team_number: null })).toBeNull();
    expect(h.from).not.toHaveBeenCalled();
  });
  it("refuses the same mentor twice for one team on the server too", async () => {
    expect(await writeTeam("team", { mentor_ids: ["m1", "m1"] })).toBeNull();
    expect(h.from).not.toHaveBeenCalled();
  });
  it("returns a mentor to not started without touching the mentors page", async () => {
    const upsert = vi.fn(async () => ({ error: null })); const update = vi.fn();
    h.from.mockReturnValue({ upsert, update });
    await writeTeamMentor("team", "m1", { started: false }, "HIH-229");
    expect(upsert).toHaveBeenCalledWith({ participant_id: "team", mentor_id: "m1", started: false }, { onConflict: "participant_id,mentor_id" });
    expect(update).not.toHaveBeenCalled();
  });
});
