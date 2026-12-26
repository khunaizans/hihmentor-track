import { describe, it, expect } from "vitest";
import { validateMentors, mentorState, validRoom, matchMentor, mentorStep, parseRoomKey } from "../lib/mentoring";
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
  it("keeps each mentor's state with a team independent: not started, started, finished", () => {
    const row = (mentor_id: string, started: boolean, done: boolean) => ({ participant_id: "t", mentor_id, started, done });
    const rows = [row("a", true, false), row("b", true, true), row("d", false, true)];
    expect(mentorStep("a", { id: "t" }, rows)).toBe("started");
    expect(mentorStep("b", { id: "t" }, rows)).toBe("done");
    expect(mentorStep("d", { id: "t" }, rows)).toBe("done");
    expect(mentorStep("c", { id: "t" }, rows)).toBe("none");
    expect(mentorStep("a", { id: "other" }, rows)).toBe("none");
  });
  it("treats rooms 69 and 74 as different rooms on each floor", () => {
    expect(validRoom(69, "first")).toBe(true);
    expect(validRoom(59, "first")).toBe(true);
    expect(validRoom(7, "first")).toBe(false);
    expect(validRoom(59)).toBe(false);
    expect(parseRoomKey("first-69")).toMatchObject({ floor: "first", number: 69 });
    expect(parseRoomKey("ground-69")).toMatchObject({ floor: "ground", number: 69 });
    expect(parseRoomKey("first-7")).toBeNull();
  });
});
