import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Mentor, Participant } from "../lib/operations";

const mocks = vi.hoisted(() => ({
  saveTeam: vi.fn(async () => {}),
  saveTeamMentor: vi.fn(async () => {}),
  deletePerson: vi.fn(),
  savePersonRemote: vi.fn(),
  teamLabel: (team: { name: string }) => team.name,
}));
vi.mock("@/lib/organizer", () => mocks);

import { RoomTeams } from "../components/mentoring/teams";

const mentors = [{ id: "m1", name: "د. اختبار", active: true }] as Mentor[];
const teams = [
  { id: "t1", name: "فريق اختبار", team_number: "HIH-900", active: true, room_number: 34, floor: "ground", status: "available", mentor_ids: ["m1"] },
] as Participant[];

function show(manage: boolean) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RoomTeams manage={manage} room={34} participants={teams} mentors={mentors} progress={[]} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("room panel rights", () => {
  it("gives the organizer no add, edit, delete or mentor selection", () => {
    show(false);
    expect(screen.getByText("د. اختبار")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: /إضافة|تعديل|حذف/ })).toBeNull();
  });
  it("lets the organizer set the mentor's state and the team's status", async () => {
    show(false);
    const steps = screen.getByRole("group", { name: "متابعة د. اختبار" });
    fireEvent.click(within(steps).getByRole("button", { name: "بدأ" }));
    await waitFor(() => expect(mocks.saveTeamMentor).toHaveBeenCalledWith("t1", "m1", { started: true, done: false }, "HIH-900"));
    const status = screen.getByRole("button", { name: "مع مرشد" });
    await waitFor(() => expect(status).toBeEnabled());
    fireEvent.click(status);
    await waitFor(() => expect(mocks.saveTeam).toHaveBeenCalledWith("t1", { status: "busy" }));
  });
  it("shows a team assigned to Open Hall and lets the organizer save its status", async () => {
    render(<QueryClientProvider client={new QueryClient()}><RoomTeams room="open-hall" participants={[{ ...teams[0]!, room_number: null, room_key: "ground-open-hall" }]} mentors={mentors} progress={[]} /></QueryClientProvider>);
    expect(screen.getByRole("article", { name: "الفريق فريق اختبار" })).toBeInTheDocument();
    const status = screen.getByRole("button", { name: "مع مرشد" });
    await waitFor(() => expect(status).toBeEnabled());
    fireEvent.click(status);
    await waitFor(() => expect(mocks.saveTeam).toHaveBeenCalledWith("t1", { status: "busy" }));
  });
  it("keeps every management control on the admin room page", () => {
    show(true);
    expect(screen.getAllByRole("combobox")).toHaveLength(3);
    for (const name of ["إضافة فريق للقاعة", "تعديل فريق اختبار", "حذف فريق اختبار"])
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });
});
