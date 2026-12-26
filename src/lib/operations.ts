import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
export type Mentor = Tables<"mentors">;
export type Participant = Tables<"participants">;
export type Assignment = Tables<"mentor_assignments">;
export type TeamMentor = Tables<"team_mentors">;
export type Session = Tables<"mentoring_sessions">;
export type Stats = {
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
export async function allRows<T>(
  table: "mentors" | "participants" | "mentoring_sessions" | "session_participants" | "mentor_assignments" | "team_mentors",
) {
  const rows: T[] = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select(table === "mentoring_sessions" ? "id,mentor_id,mentor_name,room_number,started_at,ended_at,duration_seconds" : "*")
      .order(table === "session_participants" ? "session_id" : "id")
      .order(table === "session_participants" ? "participant_id" : "id")
      .range(offset, offset + 499);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...((data as unknown as Record<string, unknown>[]).map((row) => table === "mentoring_sessions" ? { ...row, organizer_id: "", organizer_email: "" } : row) as T[]));
    offset += data.length;
  }
  return rows;
}
export const operationsOptions = queryOptions({
  queryKey: ["operations"],
  queryFn: async ({ signal }) => {
    const [mentors, participants, sessions, links, assignments, progress, stats] = await Promise.all([
      allRows<Mentor>("mentors"),
      allRows<Participant>("participants"),
      allRows<Session>("mentoring_sessions"),
      allRows<Tables<"session_participants">>("session_participants"),
      allRows<Assignment>("mentor_assignments"),
      allRows<TeamMentor>("team_mentors"),
      supabase.rpc("dashboard_stats"),
    ]);
    signal.throwIfAborted();
    if (stats.error) throw stats.error;
    return {
      role: null as "admin" | "organizer" | null,
      mentors,
      participants,
      sessions,
      links,
      assignments,
      progress,
      stats: stats.data as unknown as Stats,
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
} {
  const result: { q?: string; room?: string; status?: string; date?: string; floor?: string } = {};
  for (const key of ["q", "room", "status", "date", "floor"] as const) {
    const value = raw[key];
    if (typeof value === "string" && value) result[key] = value;
  }
  return result;
}
