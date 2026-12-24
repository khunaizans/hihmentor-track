import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
export type Mentor = Tables<"mentors">;
export type Participant = Tables<"participants">;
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
  table: "mentors" | "participants" | "mentoring_sessions" | "session_participants",
) {
  const rows: T[] = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(table === "session_participants" ? "session_id" : "id")
      .order(table === "session_participants" ? "participant_id" : "id")
      .range(offset, offset + 499);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...(data as T[]));
    offset += data.length;
  }
  return rows;
}
export const operationsOptions = queryOptions({
  queryKey: ["operations"],
  queryFn: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const base = {
      user,
      role: null as "admin" | "organizer" | null,
      mentors: [] as Mentor[],
      participants: [] as Participant[],
      sessions: [] as Session[],
      links: [] as Tables<"session_participants">[],
      stats: emptyStats,
    };
    if (!user) return base;
    const roleResult = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    if (roleResult.error) throw roleResult.error;
    const role = roleResult.data?.role ?? null;
    if (!role) return base;
    const [mentors, participants, sessions, links, stats] = await Promise.all([
      allRows<Mentor>("mentors"),
      allRows<Participant>("participants"),
      allRows<Session>("mentoring_sessions"),
      allRows<Tables<"session_participants">>("session_participants"),
      supabase.rpc("dashboard_stats"),
    ]);
    if (stats.error) throw stats.error;
    return {
      ...base,
      role,
      mentors,
      participants,
      sessions,
      links,
      stats: stats.data as unknown as Stats,
    };
  },
  staleTime: 10_000,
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
} {
  const result: { q?: string; room?: string; status?: string; date?: string } = {};
  for (const key of ["q", "room", "status", "date"] as const) {
    const value = raw[key];
    if (typeof value === "string" && value) result[key] = value;
  }
  return result;
}
