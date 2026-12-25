import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mentor } from "../lib/operations";

const backend = vi.hoisted(() => {
  const single = vi.fn(async () => ({ data: { updated_at: "after-close" }, error: null }));
  const query = { select: vi.fn(), eq: vi.fn(), single };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  return { rpc: vi.fn(async () => ({ error: null })), from: vi.fn(() => query), single };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: backend }));
import { saveOrganizerMentor, teamLabel } from "../lib/organizer";

const mentor: Mentor = { id: "mentor", name: "ريان", room_number: 7, active: true, status: "available", selected_participants: [], updated_at: "before", external_id: null };

describe("organizer automatic mentoring saves", () => {
  beforeEach(() => vi.clearAllMocks());
  it("saves team selections automatically through the existing atomic operation", async () => {
    await saveOrganizerMentor(mentor, "available", ["p1", "", "p2"]);
    expect(backend.rpc).toHaveBeenCalledWith("update_mentoring", { _mentor: "mentor", _status: "available", _participants: ["p1", "p2"], _expected: "before" });
  });
  it("requires a team before starting the timer", async () => {
    await expect(saveOrganizerMentor(mentor, "busy", [])).rejects.toThrow();
    expect(backend.rpc).not.toHaveBeenCalled();
  });
  it("starts a session when the status becomes busy", async () => {
    await saveOrganizerMentor(mentor, "busy", ["p1"]);
    expect(backend.rpc).toHaveBeenCalledWith("update_mentoring", expect.objectContaining({ _status: "busy", _participants: ["p1"] }));
  });
  it("stops an active timer through the completed status", async () => {
    await saveOrganizerMentor({ ...mentor, status: "busy", selected_participants: ["p1"] }, "completed", ["p1"]);
    expect(backend.rpc).toHaveBeenCalledWith("update_mentoring", expect.objectContaining({ _status: "completed" }));
  });
  it("closes history before making an active mentor available", async () => {
    await saveOrganizerMentor({ ...mentor, status: "busy", selected_participants: ["p1"] }, "available", ["p1"]);
    expect(backend.rpc.mock.calls.map((args) => args)).toEqual([
      ["update_mentoring", { _mentor: "mentor", _status: "completed", _participants: ["p1"], _expected: "before" }],
      ["update_mentoring", { _mentor: "mentor", _status: "available", _participants: [], _expected: "after-close" }],
    ]);
  });
  it("preserves the existing rule against changing teams during a running session", async () => {
    await expect(saveOrganizerMentor({ ...mentor, status: "busy", selected_participants: ["p1"] }, "busy", ["p2"])).rejects.toThrow("أنهِ الجلسة");
    expect(backend.rpc).not.toHaveBeenCalled();
  });
  it("rejects duplicate and excessive team selections", async () => {
    await expect(saveOrganizerMentor(mentor, "available", ["p1", "p1"])).rejects.toThrow();
    await expect(saveOrganizerMentor(mentor, "available", ["p1", "p2", "p3", "p4"])).rejects.toThrow();
    expect(backend.rpc).not.toHaveBeenCalled();
  });
  it("shows the stored team number with its participant", () => {
    expect(teamLabel({ name: "سارة", team_number: "12" })).toBe("الفريق 12 · سارة");
  });
});