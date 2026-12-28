import { describe, it, expect } from "vitest";
import { validateMentors, mentorState, validRoom, matchMentor, mentorStep, parseRoomKey, ROOM_NUMBERS, ALL_ROOMS, teamRoom, FLOORS, attendanceSummary, mentorStatusSummary, matchParticipant } from "../lib/mentoring";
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
  it("keeps room 69 active only on the first floor and room 74 only on the first floor", () => {
    expect(validRoom(69, "first")).toBe(true);
    expect(validRoom(59, "first")).toBe(true);
    expect(validRoom(7, "first")).toBe(false);
    expect(validRoom(59)).toBe(false);
    expect(parseRoomKey("first-69")).toMatchObject({ floor: "first", number: 69 });
    expect(parseRoomKey("ground-69")).toBeNull();
    expect(parseRoomKey("ground-74")).toBeNull();
    expect(validRoom(74, "first")).toBe(true);
    expect(parseRoomKey("first-7")).toBeNull();
  });
  it("enables thirteen numbered ground-floor rooms plus Open Hall", () => {
    expect(ROOM_NUMBERS).toEqual([13, 14, 34, 35, 37, 38, 55, 67, 68, 70, 82, 86, 87]);
    for (const number of [7, 8, 40, 69, 74, 83]) expect(validRoom(number, "ground")).toBe(false);
    expect(FLOORS.ground.rooms).toHaveLength(14);
    expect(ALL_ROOMS).toHaveLength(21);
    expect(parseRoomKey("ground-open-hall")).toMatchObject({ number: "open-hall", floor: "ground" });
    expect(validRoom("open-hall", "ground")).toBe(true);
    expect(validRoom("open-hall", "first")).toBe(false);
    expect(teamRoom({ room_key: "ground-open-hall", room_number: null })).toBe("open-hall");
    expect(FLOORS.first.rooms).toEqual([59, 63, 69, 71, 72, 74, 75]);
    expect(validRoom(61, "first")).toBe(false);
  });
  it("counts attendance independently and excludes inactive mentors", () => {
    const rows = ["absent", "on_the_way", "present", "present"].map((attendance_status) => ({ active: true, attendance_status }));
    expect(attendanceSummary([...rows, { active: false, attendance_status: "present" }])).toEqual({ counts: { absent: 1, on_the_way: 1, present: 2 }, total: 4, percentage: 50 });
    expect(attendanceSummary([]).percentage).toBe(0);
  });
  it("counts operational states independently from attendance and calculates busy percentage", () => {
    const mentors = [
      { id: "a", active: true, attendance_status: "present" },
      { id: "b", active: true, attendance_status: "absent" },
      { id: "c", active: true, attendance_status: "on_the_way" },
      { id: "inactive", active: false, attendance_status: "present" },
    ];
    const teams = [
      { active: true, status: "busy" as const, mentor_ids: ["a", "inactive"] },
      { active: true, status: "completed" as const, mentor_ids: ["b"] },
    ];
    expect(mentorStatusSummary(mentors, teams)).toEqual({
      counts: { available: 1, busy: 1, completed: 1 },
      total: 3,
      percentage: 33,
    });
    expect(attendanceSummary(mentors).counts).toEqual({ absent: 1, on_the_way: 1, present: 1 });
  });
  it("matches HIH codes or bare numbers exactly while ignoring case and spaces", () => {
    const team = { name: "فريق الصحة", team_number: "HIH-229" };
    for (const q of ["HIH-229", "hih-229", " H I H - 2 2 9 ", "229", "الصحة"]) expect(matchParticipant(team, q)).toBe(true);
    expect(matchParticipant(team, "22")).toBe(false);
    expect(matchParticipant({ ...team, team_number: "HIH-10" }, "HIH-1")).toBe(false);
    expect(matchParticipant({ ...team, team_number: "HIH-1" }, "1")).toBe(true);
  });
});
