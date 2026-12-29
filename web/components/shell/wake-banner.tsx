"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { awake, useWake } from "@/lib/wake";

/** Wakes the free server when the dashboard opens, and says so while it takes its minute. */
export function WakeBanner() {
  const state = useWake((s) => s.state);
  const client = useQueryClient();
  useEffect(() => {
    awake().catch(() => {});
  }, []);
  if (state === "idle") return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-raised px-4 py-2.5 text-[13px] text-fg-2 sm:px-6">
      {state === "waking" ? (
        <>
          <span className="size-1.5 shrink-0 animate-pulse-dot rounded-full bg-accent" aria-hidden />
          Waking the server. It sleeps when nobody is visiting, so this can take a minute.
        </>
      ) : (
        <>
          The server isn&apos;t answering.
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              useWake.setState({ state: "waking" });
              awake(true)
                .then(() => client.refetchQueries({ type: "active" }))
                .catch(() => {});
            }}
          >
            Try again
          </Button>
        </>
      )}
    </div>
  );
}
