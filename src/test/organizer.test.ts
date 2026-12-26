import { beforeEach, describe, expect, it, vi } from "vitest";

const backend = vi.hoisted(() => {
  const eq = vi.fn(async () => ({ error: null }));
  const update = vi.fn(() => ({ eq }));
  return { from: vi.fn(() => ({ update })), update, eq };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: backend }));
import { saveTeam, teamLabel, saveAssignmentDone } from "../lib/organizer";

describe("team mentor selections", () => {
  beforeEach(() => vi.clearAllMocks());
  it("saves the chosen mentors on the team, skipping empty fields", async () => {
    await saveTeam("team", { mentor_ids: ["m1", "", "m2"] });
    expect(backend.from).toHaveBeenCalledWith("participants");
    expect(backend.update).toHaveBeenCalledWith({ mentor_ids: ["m1", "m2"] });
    expect(backend.eq).toHaveBeenCalledWith("id", "team");
  });
  it("refuses the same mentor twice for one team", async () => {
    await expect(saveTeam("team", { mentor_ids: ["m1", "m1"] })).rejects.toThrow("مختار مسبقاً");
    expect(backend.update).not.toHaveBeenCalled();
  });
  it("saves a status change without touching the mentors", async () => {
    await saveTeam("team", { status: "busy" });
    expect(backend.update).toHaveBeenCalledWith({ status: "busy" });
  });
  it("shows the stored team number with its participant", () => {
    expect(teamLabel({ name: "سارة", team_number: "12" })).toBe("الفريق 12 · سارة");
  });
  it("stores a team's follow-up checkmark for its mentor", async () => {
    await saveAssignmentDone("a1", true);
    expect(backend.from).toHaveBeenCalledWith("mentor_assignments");
    expect(backend.update).toHaveBeenCalledWith({ done: true });
    expect(backend.eq).toHaveBeenCalledWith("id", "a1");
  });
});
