import { describe, it, expect } from "vitest";
import { validateMentors, mentorState, validRoom, matchMentor, firstStarter, mentorStep } from "../lib/mentoring";
describe("mentoring operating rules", () => {
  it("allows zero to three different mentors per team", () => {
    for (const ids of [[], ["a"], ["a", "b"], ["a", "b", "c"]])
      expect(validateMentors(ids)).toBeNull();
  });
  it("rejects the same mentor twice", () => expect(validateMentors(["a", "a"])).not.toBeNull());
  it("rejects more than three mentors", () =>
    expect(validateMentors(["a", "b", "c", "d"])).not.toBeNull());
  it("marks a mentor busy while a team that chose them is being mentored", () => {
    const team = { active: true, status: "busy" as const, mentor_ids: ["m"] };
    expect(mentorState("m", [team])).toBe("busy");
    expect(mentorState("other", [team])).toBe("available");
    expect(mentorState("m", [{ ...team, status: "completed" }])).toBe("completed");
  });
  it("validates the fixed room list", () => {
    expect(validRoom(87)).toBe(true);
    expect(validRoom(9)).toBe(false);
  });
  it("finds a mentor by name, mentor ID or assigned team number", () => {
    const mentor = { name: "Dr. Eman Alshehri", external_id: "M001" };
    const teams = ["HIH-223", "HIH-112"];
    expect(matchMentor(mentor, teams, "eman")).toBe(true);
    expect(matchMentor(mentor, teams, "hih-223")).toBe(true);
    expect(matchMentor(mentor, teams, "M001")).toBe(true);
    expect(matchMentor(mentor, teams, "HIH-999")).toBe(false);
    expect(matchMentor(mentor, teams, "")).toBe(true);
  });
  const team = { id: "t", mentor_ids: ["a", "b", "c"], first_mentor_id: null as string | null };
  const row = (mentor_id: string, started_at: string | null, done = false) => ({
    participant_id: "t", mentor_id, started: started_at !== null, started_at, done,
  });
  it("marks the mentor who started earliest as the only first starter", () => {
    const rows = [row("a", "2026-12-26T10:05:00Z"), row("b", "2026-12-26T10:01:00Z"), row("c", null)];
    expect(firstStarter(team, rows)).toBe("b");
    expect(mentorStep("b", team, rows)).toBe("first");
    expect(mentorStep("a", team, rows)).toBe("started");
    expect(mentorStep("c", team, rows)).toBe("none");
  });
  it("lets the organizer pick the first starter by hand, only among mentors who started", () => {
    const rows = [row("a", "2026-12-26T10:05:00Z"), row("b", "2026-12-26T10:01:00Z")];
    expect(firstStarter({ ...team, first_mentor_id: "a" }, rows)).toBe("a");
    expect(firstStarter({ ...team, first_mentor_id: "c" }, rows)).toBe("b");
    expect(firstStarter(team, [])).toBeNull();
  });
  it("shows a mentor as finished once the done box is ticked", () => {
    expect(mentorStep("a", team, [row("a", "2026-12-26T10:05:00Z", true)])).toBe("done");
  });
});
