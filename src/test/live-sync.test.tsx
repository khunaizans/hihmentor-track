import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; }, removeChannel: vi.fn() } }));
import { useLiveSync } from "../lib/store";
function mount() {
  const client = new QueryClient();
  const spy = vi.spyOn(client, "invalidateQueries");
  const result = renderHook(() => useLiveSync(), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  spy.mockClear();
  return { ...result, spy };
}
beforeEach(() => { vi.useFakeTimers(); Object.defineProperty(document, "hidden", { configurable: true, value: false }); });
afterEach(() => { cleanup(); vi.useRealTimers(); Object.defineProperty(document, "hidden", { configurable: true, value: false }); });
describe("automatic synchronization", () => {
  it("polls both caches every two seconds without a manual refresh", () => {
    const { spy } = mount(); act(() => vi.advanceTimersByTime(2000)); expect(spy).toHaveBeenCalledTimes(2);
  });
  it("pauses while hidden and refreshes immediately when the tab returns", () => {
    const { spy } = mount();
    act(() => { Object.defineProperty(document, "hidden", { configurable: true, value: true }); document.dispatchEvent(new Event("visibilitychange")); vi.advanceTimersByTime(6000); });
    expect(spy).not.toHaveBeenCalled();
    act(() => { Object.defineProperty(document, "hidden", { configurable: true, value: false }); document.dispatchEvent(new Event("visibilitychange")); });
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("refreshes on focus and on cross-tab storage signals", () => {
    const { spy } = mount(); act(() => window.dispatchEvent(new Event("focus"))); expect(spy).toHaveBeenCalledTimes(2);
    spy.mockClear(); act(() => { window.dispatchEvent(new StorageEvent("storage", { key: "mentoring-state-signal", newValue: "changed" })); vi.advanceTimersByTime(50); }); expect(spy).toHaveBeenCalledTimes(2);
  });
});
