import { describe, it, expect } from "vitest";
import { validateSession, timer, validRoom } from "../lib/mentoring";
describe("mentoring operating rules", () => {
  it("requires a participant before starting", () =>
    expect(validateSession("busy", [])).not.toBeNull());
  it("allows one to three participants", () => {
    for (const ids of [["a"], ["a", "b"], ["a", "b", "c"]])
      expect(validateSession("busy", ids)).toBeNull();
  });
  it("rejects duplicates", () => expect(validateSession("busy", ["a", "a"])).not.toBeNull());
  it("rejects more than three", () =>
    expect(validateSession("busy", ["a", "b", "c", "d"])).not.toBeNull());
  it("allows empty fields when available", () =>
    expect(validateSession("available", [])).toBeNull());
  it("calculates persistent elapsed time from timestamps", () =>
    expect(timer("2026-12-24T08:00:00Z", null, Date.parse("2026-12-24T08:15:05Z"))).toBe(
      "00:15:05",
    ));
  it("freezes a completed timer", () =>
    expect(
      timer("2026-12-24T08:00:00Z", "2026-12-24T08:12:10Z", Date.parse("2026-12-24T10:00:00Z")),
    ).toBe("00:12:10"));
  it("validates the fixed room list", () => {
    expect(validRoom(87)).toBe(true);
    expect(validRoom(9)).toBe(false);
  });
});
