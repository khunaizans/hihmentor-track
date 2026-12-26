import { beforeEach, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => {
  const ok = async () => ({ ok: true as const });
  return {
    getOrganizerState: vi.fn(), saveTeamFn: vi.fn(ok), saveAssignmentDoneFn: vi.fn(ok), saveTeamMentorFn: vi.fn(ok),
    setActiveFn: vi.fn(ok), savePersonFn: vi.fn(async () => ({ ok: true as const, id: "new" })),
  };
});
vi.mock("@/lib/state.functions", () => server);
import { saveTeam, teamLabel, saveAssignmentDone, saveTeamMentor, setPersonActive, LOCKED } from "../lib/organizer";

describe("team mentor selections", () => {
  beforeEach(() => vi.clearAllMocks());
  it("saves the chosen mentors on the team, skipping empty fields", async () => {
    await saveTeam("team", { mentor_ids: ["m1", "", "m2"] });
    expect(server.saveTeamFn).toHaveBeenCalledWith({ data: { id: "team", mentor_ids: ["m1", "m2"] } });
  });
  it("refuses the same mentor twice for one team", async () => {
    await expect(saveTeam("team", { mentor_ids: ["m1", "m1"] })).rejects.toThrow("مختار مسبقاً");
    expect(server.saveTeamFn).not.toHaveBeenCalled();
  });
  it("saves a status change without touching the mentors", async () => {
    await saveTeam("team", { status: "busy" });
    expect(server.saveTeamFn).toHaveBeenCalledWith({ data: { id: "team", status: "busy" } });
  });
  it("shows the stored team number with its participant", () => {
    expect(teamLabel({ name: "سارة", team_number: "12" })).toBe("الفريق 12 · سارة");
  });
  it("stores a team's follow-up checkmark for its mentor", async () => {
    await saveAssignmentDone("a1", true);
    expect(server.saveAssignmentDoneFn).toHaveBeenCalledWith({ data: { id: "a1", done: true } });
  });
  it("sends the team code so the mentors page checkbox follows the organizer's", async () => {
    await saveTeamMentor("team", "m1", { done: true }, "HIH-229");
    expect(server.saveTeamMentorFn).toHaveBeenCalledWith({ data: { participantId: "team", mentorId: "m1", done: true, teamCode: "HIH-229" } });
  });
  it("asks for the edit code when a save is refused as locked", async () => {
    server.setActiveFn.mockResolvedValueOnce({ ok: false, reason: "locked" } as never);
    const asked = vi.fn();
    window.addEventListener("edit-locked", asked);
    await expect(setPersonActive("mentors", "m1", false)).rejects.toThrow(LOCKED);
    expect(asked).toHaveBeenCalledTimes(1);
    window.removeEventListener("edit-locked", asked);
  });
});
