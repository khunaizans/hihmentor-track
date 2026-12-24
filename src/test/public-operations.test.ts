import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

const backend = vi.hoisted(() => {
  const mentor = { id: "mentor-1", name: "ريان", room_number: 7, active: true, status: "available", selected_participants: [] };
  const stats = { mentors: 1, available: 1, busy: 0, completed: 0, participants: 0, sessions: 0, mentored: 0, average: 0, per_room: [], durations: [] };
  const from = vi.fn((table: string) => {
    const query = {
      select: vi.fn(() => query),
      order: vi.fn(() => query),
      range: vi.fn(async (offset: number) => ({ data: table === "mentors" && offset === 0 ? [mentor] : [], error: null })),
    };
    return query;
  });
  return { from, rpc: vi.fn(async () => ({ data: stats, error: null })) };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: backend }));
import { operationsOptions } from "../lib/operations";

describe("direct mentoring access", () => {
  it("loads operational data without a session or user role", async () => {
    const result = await new QueryClient().fetchQuery(operationsOptions);
    expect(result.mentors.map((mentor) => mentor.name)).toEqual(["ريان"]);
    expect(backend.from.mock.calls.some(([table]) => table === "user_roles")).toBe(false);
  });

  it("uses live dashboard statistics for the available mentor", async () => {
    const result = await new QueryClient().fetchQuery(operationsOptions);
    expect(backend.rpc).toHaveBeenCalledWith("dashboard_stats");
    expect(result.stats.mentors).toBe(1);
    expect(result.stats.available).toBe(1);
  });
});