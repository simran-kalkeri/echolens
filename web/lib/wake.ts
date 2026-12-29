"use client";
import { create } from "zustand";
import { API_URL, USING_MOCK } from "./env";

/**
 * The API runs on a free plan that shuts it down when nobody visits. The first request then
 * fails (502, or a network error because the error page has no CORS headers) or hangs until
 * the server is back, which takes about a minute. So: knock when the page opens, keep
 * knocking until it answers, and let every request wait for that instead of failing.
 */
const GIVE_UP_MS = 180_000;
const PAUSE_MS = 3_000;
const SHOW_AFTER_MS = 2_000;
const FRESH_MS = 5 * 60_000; // the plan sleeps after 15 idle minutes; check well before

type WakeState = "idle" | "waking" | "down";
export const useWake = create<{ state: WakeState }>()(() => ({ state: "idle" }));

let lastAnswer = 0;
let knocking: Promise<void> | null = null;

/** Note a successful answer, so the next request goes straight out. */
export function answered() {
  lastAnswer = Date.now();
}

async function knock(): Promise<void> {
  const show = setTimeout(() => useWake.setState({ state: "waking" }), SHOW_AFTER_MS);
  const end = Date.now() + GIVE_UP_MS;
  try {
    while (Date.now() < end) {
      try {
        const res = await fetch(`${API_URL}/api/ready`, { cache: "no-store", signal: AbortSignal.timeout(75_000) });
        if (res.ok) {
          answered();
          useWake.setState({ state: "idle" });
          return;
        }
      } catch {
        // asleep or still starting
      }
      await new Promise((r) => setTimeout(r, PAUSE_MS));
    }
    useWake.setState({ state: "down" });
    throw new Error("The server did not wake up. Please try again in a few minutes.");
  } finally {
    clearTimeout(show);
  }
}

/** Resolves once the server answers. Callers share one knock; `force` ignores a recent answer. */
export function awake(force = false): Promise<void> {
  if (USING_MOCK || (!force && Date.now() - lastAnswer < FRESH_MS)) return Promise.resolve();
  knocking ??= knock().finally(() => {
    knocking = null;
  });
  return knocking;
}
