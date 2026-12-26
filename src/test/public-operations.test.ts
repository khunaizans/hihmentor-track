import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

const server = vi.hoisted(() => {
  const mentor = { id: "mentor-1", name: "ريان", room_number: 7, active: true, status: "available", selected_participants: [] };
  const stats = { mentors: 1, available: 1, busy: 0, completed: 0, participants: 0, sessions: 0, mentored: 0, average: 0, per_room: [], durations: [] };
  return { getOperationsState: vi.fn(async () => ({ mentors: [mentor], participants: [], progress: [], assignments: [], stats })) };
});
vi.mock("@/lib/state.functions", () => server);
import { operationsOptions } from "../lib/operations";

describe("viewing without the edit code", () => {
  it("loads operational data without a session or user role", async () => {
    const result = await new QueryClient().fetchQuery(operationsOptions);
    expect(result.mentors.map((mentor) => mentor.name)).toEqual(["ريان"]);
    expect(result.role).toBeNull();
  });
  it("uses live dashboard statistics for the available mentor", async () => {
    const result = await new QueryClient().fetchQuery(operationsOptions);
    expect(result.stats.mentors).toBe(1);
    expect(result.stats.available).toBe(1);
  });
});
