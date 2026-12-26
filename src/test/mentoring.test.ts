import { describe, it, expect } from "vitest";
import { validateMentors, mentorState, validRoom, matchMentor } from "../lib/mentoring";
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
});
