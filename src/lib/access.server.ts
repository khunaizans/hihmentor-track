import { useSession, getRequestHeader } from "@tanstack/react-start/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type GateSession = { codeHash?: string };
export type WriteResult<T = object> = ({ ok: true } & T) | { ok: false; reason: "locked" | "failed" };

// Built per call: env is injected per request. The preview iframe needs None + partitioned.
function sessionConfig() {
  return {
    password: process.env["SESSION_SECRET"]!,
    name: "edit-unlock",
    maxAge: 60 * 60 * 24 * 7,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, partitioned: true, path: "/" },
  };
}
const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest();

// Null keeps editing locked: the code is missing or too short to resist guessing.
function codeHash() {
  const code = process.env["EDIT_ACCESS_CODE"];
  return code && code.length >= 12 ? sha256(code) : null;
}

export async function editingState() {
  const expected = codeHash();
  if (!expected || !process.env["SESSION_SECRET"]) return { configured: false, unlocked: false };
  const session = await useSession<GateSession>(sessionConfig());
  return { configured: true, unlocked: session.data.codeHash === expected.toString("hex") };
}

export async function unlockEditing(code: string): Promise<"ok" | "wrong" | "blocked" | "unset"> {
  const expected = codeHash();
  if (!expected || !process.env["SESSION_SECRET"]) return "unset";
  const address = getRequestHeader("cf-connecting-ip") ?? "none";
  const limits = [
    { key: `shared:edit:${address}`, limit: 30, window: "15 minutes" },
    { key: "shared:edit", limit: 3000, window: "1 hour" },
  ];
  // Take an attempt before looking at the code, so guesses are counted in one step.
  for (const { key, limit, window } of limits) {
    const { data, error } = await supabaseAdmin.rpc("take_sign_in_attempt", { _key: key, _limit: limit, _window: window });
    if (error || data !== true) return "blocked";
  }
  if (!timingSafeEqual(sha256(code), expected)) return "wrong";
  // Only wrong codes use up the limits.
  await supabaseAdmin.from("sign_in_attempts").delete().eq("key", limits[0]!.key);
  await supabaseAdmin.rpc("return_sign_in_attempt", { _key: "shared:edit" });
  const session = await useSession<GateSession>(sessionConfig());
  await session.update({ codeHash: expected.toString("hex") });
  return "ok";
}

export async function lockEditing() {
  if (!process.env["SESSION_SECRET"]) return;
  const session = await useSession<GateSession>(sessionConfig());
  await session.clear();
}

// Every change to mentoring data goes through here: no valid code, no write.
export async function whenUnlocked<T extends object>(write: () => Promise<T | null>): Promise<WriteResult<T>> {
  if (!(await editingState()).unlocked) return { ok: false, reason: "locked" };
  try {
    const result = await write();
    return result ? { ok: true, ...result } : { ok: false, reason: "failed" };
  } catch (error) {
    console.error("[mentoring write]", error);
    return { ok: false, reason: "failed" };
  }
}
