import { beforeEach, describe, expect, it, vi } from "vitest";

const backend = vi.hoisted(() => {
  const chain: { eq: ReturnType<typeof vi.fn>; then: (r: (v: { error: null }) => unknown) => unknown } = {
    eq: vi.fn(() => chain),
    then: (r) => r({ error: null }),
  };
  const eq = chain.eq;
  const update = vi.fn(() => ({ eq }));
  const upsert = vi.fn(async () => ({ error: null }));
  return { from: vi.fn(() => ({ update, upsert })), update, upsert, eq };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: backend }));
import { saveTeam, teamLabel, saveAssignmentDone, saveTeamMentor } from "../lib/organizer";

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
  it("stores that a mentor finished with a team, per mentor and team", async () => {
    await saveTeamMentor("team", "m1", { done: true });
    expect(backend.from).toHaveBeenCalledWith("team_mentors");
    expect(backend.upsert).toHaveBeenCalledWith(
      { participant_id: "team", mentor_id: "m1", done: true },
      { onConflict: "participant_id,mentor_id" },
    );
  });
  it("keeps the mentors page checkbox on the same value as the organizer's", async () => {
    await saveTeamMentor("team", "m1", { done: true }, "HIH-229");
    expect(backend.update).toHaveBeenCalledWith({ done: true });
    expect(backend.eq).toHaveBeenCalledWith("mentor_id", "m1");
    expect(backend.eq).toHaveBeenCalledWith("team_code", "HIH-229");
  });
  it("returns a mentor to not started without touching the mentors page", async () => {
    await saveTeamMentor("team", "m1", { started: false }, "HIH-229");
    expect(backend.update).not.toHaveBeenCalled();
  });
});
