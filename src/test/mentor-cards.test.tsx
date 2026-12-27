import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Mentor } from "../lib/operations";

const mocks = vi.hoisted(() => ({
  saveAssignmentDone: vi.fn(),
  saveTeamMentor: vi.fn(),
  saveMentorAttendance: vi.fn(async () => {}),
}));
vi.mock("@/lib/organizer", () => mocks);

import { MentorCards } from "../components/mentoring/mentors";

const mentor: Mentor = {
  id: "m1",
  name: "د. اختبار",
  active: true,
  attendance_status: "absent",
  external_id: "M-1",
  room_number: null,
  status: "available",
  selected_participants: [],
  updated_at: "2026-12-27T00:00:00Z",
  expertise: null,
  expertise_detail: null,
  deleted_at: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("mentor attendance cards", () => {
  it("saves a clicked attendance status without changing team progress", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MentorCards mentors={[mentor]} assignments={[]} participants={[]} progress={[]} actions={() => null} />
      </QueryClientProvider>,
    );
    const group = screen.getByRole("group", { name: "حالة حضور د. اختبار" });
    expect(within(group).getByRole("button", { name: "لم يحضر" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(group).getByRole("button", { name: "حاضر" }));
    await waitFor(() => expect(mocks.saveMentorAttendance).toHaveBeenCalledWith("m1", "present"));
    expect(mocks.saveTeamMentor).not.toHaveBeenCalled();
    expect(mocks.saveAssignmentDone).not.toHaveBeenCalled();
  });
});
