import { queryOptions } from "@tanstack/react-query";
import { getOperationsState } from "./state.functions";
import type { Tables } from "@/integrations/supabase/types";
import type { AttendanceStatus } from "./mentoring";
export type Mentor = Tables<"mentors">;
export type Participant = Tables<"participants">;
export type Assignment = Tables<"mentor_assignments">;
export type TeamMentor = Tables<"team_mentors">;
export type Session = Tables<"mentoring_sessions">;
export type Stats = {
  rooms: number;
  attendance: Record<AttendanceStatus, number>;
  mentors: number;
  participants: number;
  available: number;
  busy: number;
  completed: number;
  sessions: number;
  mentored: number;
  average: number;
  per_room: { number: number; sessions: number }[];
  durations: { label: string; total: number }[];
};
export const emptyStats: Stats = {
  rooms: 0,
  attendance: { absent: 0, on_the_way: 0, present: 0 },
  mentors: 0,
  participants: 0,
  available: 0,
  busy: 0,
  completed: 0,
  sessions: 0,
  mentored: 0,
  average: 0,
  per_room: [],
  durations: [],
};
export const operationsOptions = queryOptions({
  queryKey: ["operations"],
  queryFn: async ({ signal }) => {
    const state = await getOperationsState();
    signal.throwIfAborted();
    return {
      role: null as "admin" | "organizer" | null,
      ...state,
      // Retired session history: kept empty so older views keep rendering.
      sessions: [] as Session[],
      links: [] as Tables<"session_participants">[],
      stats: state.stats as unknown as Stats,
    };
  },
  staleTime: 10_000,
  refetchOnWindowFocus: false,
});
export function meta(title: string) {
  return {
    meta: [
      { title: `${title} | منصة الإرشاد` },
      { name: "description", content: "نظام إدارة ومتابعة الإرشاد في هاكاثون الابتكار الصحي" },
      { property: "og:title", content: `${title} | منصة الإرشاد` },
      {
        property: "og:description",
        content: "إدارة القاعات والمرشدين وجلسات الإرشاد في مكان واحد",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}

export function filterSearch(raw: Record<string, unknown>): {
  q?: string;
  room?: string;
  status?: string;
  date?: string;
  floor?: string;
  view?: string;
} {
  const result: { q?: string; room?: string; status?: string; date?: string; floor?: string; view?: string } = {};
  for (const key of ["q", "room", "status", "date", "floor", "view"] as const) {
    const value = raw[key];
    if (typeof value === "string" && value) result[key] = value;
  }
  return result;
}
