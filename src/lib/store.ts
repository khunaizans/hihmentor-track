import { useEffect, useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { mentorState, attendanceSummary, type AttendanceStatus } from "./mentoring";
import type { Mentor, Participant, Assignment, TeamMentor, Stats } from "./operations";

export type LiveState = { mentors: Mentor[]; participants: Participant[]; progress: TeamMentor[]; assignments?: Assignment[]; stats?: Stats };
type Change = (state: LiveState) => LiveState;
const keys = [["operations"], ["organizer"]] as const;
type Journal = { base: Map<string, LiveState>; pending: Map<symbol, Change>; queue: Promise<unknown> };
const journals = new WeakMap<QueryClient, Journal>();
const notices = new WeakMap<QueryClient, () => void>();

export function hasPendingWrites(qc: QueryClient) { return !!journals.get(qc)?.pending.size; }
export function refreshState(qc: QueryClient) {
  if (hasPendingWrites(qc)) return;
  for (const queryKey of keys) {
    if (qc.getQueryState(queryKey)?.fetchStatus !== "fetching") void qc.invalidateQueries({ queryKey });
  }
}
function render(qc: QueryClient, journal: Journal) {
  for (const key of keys) {
    let state = journal.base.get(key[0]);
    if (!state) continue;
    for (const change of journal.pending.values()) state = change(state);
    if (state.stats) {
      const mentors = state.mentors.filter((m) => m.active);
      state = { ...state, stats: { ...state.stats, attendance: attendanceSummary(mentors).counts, mentors: mentors.length, participants: state.participants.filter((p) => p.active).length,
        available: mentors.filter((m) => mentorState(m.id, state!.participants) === "available").length,
        busy: mentors.filter((m) => mentorState(m.id, state!.participants) === "busy").length,
        completed: mentors.filter((m) => mentorState(m.id, state!.participants) === "completed").length } };
    }
    qc.setQueryData(key, state);
  }
}
// Layer pending edits over the last confirmed state. A failed older edit cannot erase a newer edit.
export async function optimisticWrite<T>(qc: QueryClient, change: Change, write: () => Promise<T>): Promise<T> {
  let journal = journals.get(qc);
  if (!journal) { journal = { base: new Map(), pending: new Map(), queue: Promise.resolve() }; journals.set(qc, journal); }
  const cancellations = keys.map((queryKey) => qc.cancelQueries({ queryKey }));
  if (!journal.pending.size) {
    journal.base.clear();
    for (const key of keys) { const state = qc.getQueryData<LiveState>(key); if (state) journal.base.set(key[0], state); }
  }
  const token = Symbol();
  journal.pending.set(token, change);
  render(qc, journal);
  const request = journal.queue.catch(() => {}).then(async () => { await Promise.all(cancellations); return write(); });
  journal.queue = request;
  try {
    const result = await request;
    for (const [key, state] of journal.base) journal.base.set(key, change(state));
    return result;
  } finally {
    journal.pending.delete(token);
    render(qc, journal);
    if (!journal.pending.size) { notices.get(qc)?.(); refreshState(qc); }
  }
}
export function changeTeam(id: string, patch: Partial<Participant>): Change {
  return (s) => ({ ...s, participants: s.participants.map((p) => p.id === id ? { ...p, ...patch } : p) });
}
export function changeProgress(teamId: string, mentorId: string, patch: { started?: boolean; done?: boolean }, code?: string | null): Change {
  return (s) => {
    const previous = s.progress.find((p) => p.participant_id === teamId && p.mentor_id === mentorId);
    const row: TeamMentor = { id: previous?.id ?? `pending-${teamId}-${mentorId}`, participant_id: teamId, mentor_id: mentorId, started: false, done: false, started_at: null, ...previous, ...patch };
    return { ...s, progress: [...s.progress.filter((p) => p !== previous), row], ...(s.assignments ? { assignments: s.assignments.map((a) => a.mentor_id === mentorId && a.team_code === code && patch.done !== undefined ? { ...a, done: patch.done } : a) } : {}) };
  };
}
export function changeAssignment(id: string, done: boolean, mentorId: string, teamId?: string): Change {
  return (s) => {
    const next = teamId ? changeProgress(teamId, mentorId, { done })(s) : s;
    return { ...next, ...(next.assignments ? { assignments: next.assignments.map((a) => a.id === id ? { ...a, done } : a) } : {}) };
  };
}
const put = <T extends { id: string }>(list: T[], item: T) =>
  list.some((p) => p.id === item.id) ? list.map((p) => (p.id === item.id ? item : p)) : [...list, item];
export function changePerson(kind: "mentors" | "participants", person: Mentor | Participant): Change {
  return (s) => kind === "mentors" ? { ...s, mentors: put(s.mentors, person as Mentor) } : { ...s, participants: put(s.participants, person as Participant) };
}
export function removePerson(kind: "mentors" | "participants", id: string): Change {
  return (s) => kind === "participants"
    ? { ...s, participants: s.participants.filter((p) => p.id !== id) }
    : { ...s, mentors: s.mentors.filter((m) => m.id !== id), participants: s.participants.map((p) => ({ ...p, mentor_ids: p.mentor_ids.filter((m) => m !== id) })) };
}
export function changeAttendance(id: string, attendance_status: AttendanceStatus): Change {
  return (s) => ({ ...s, mentors: s.mentors.map((m) => m.id === id ? { ...m, attendance_status } : m) });
}

// One doorbell channel per tab: the database rings it, with no row data, after every change.
const rings = new Set<() => void>();
const statuses = new Set<(up: boolean) => void>();
let bellUp = false;
let bellJoined = false;
function listenBell(ring: () => void, status: (up: boolean) => void) {
  rings.add(ring); statuses.add(status);
  if (!bellJoined) {
    bellJoined = true;
    supabase.channel("mentoring-state")
      .on("broadcast", { event: "changed" }, () => rings.forEach((f) => f()))
      .subscribe((state) => { bellUp = state === "SUBSCRIBED"; statuses.forEach((f) => f(bellUp)); });
  } else if (bellUp) status(true);
  return () => { rings.delete(ring); statuses.delete(status); };
}

// React Query remains the store. The doorbell is primary; visible-tab polling repairs missed rings.
export function useLiveSync() {
  const qc = useQueryClient();
  const [online, setOnline] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let broadcast: BroadcastChannel | undefined;
    try { broadcast = new BroadcastChannel("mentoring-state"); } catch { /* browser fallback below */ }
    const refresh = () => { if (!document.hidden) refreshState(qc); };
    const schedule = () => { clearTimeout(debounce); debounce = setTimeout(refresh, 50); };
    const notify = () => {
      broadcast?.postMessage("changed");
      try { localStorage.setItem("mentoring-state-signal", crypto.randomUUID()); } catch { /* storage may be blocked */ }
    };
    notices.set(qc, notify);
    if (broadcast) broadcast.onmessage = schedule;
    const storage = (e: StorageEvent) => { if (e.key === "mentoring-state-signal") schedule(); };
    const visibility = () => { clearInterval(timer); timer = undefined; if (!document.hidden) { refresh(); timer = setInterval(refresh, 2000); } };
    const stopBell = listenBell(schedule, (up) => { setOnline(up); if (up) refresh(); });
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      clearInterval(timer); clearTimeout(debounce); broadcast?.close(); notices.delete(qc);
      window.removeEventListener("focus", refresh); window.removeEventListener("online", refresh); window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visibility); stopBell();
    };
  }, [qc]);
  return online;
}
