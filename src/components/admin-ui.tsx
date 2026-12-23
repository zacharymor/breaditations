"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/auth";

export const primary =
  "rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50";
export const secondary =
  "rounded-lg border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50";
export const field =
  "w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100 disabled:opacity-60";

export function useAction() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});
  const run = (action: () => Promise<ActionResult>, onSuccess?: () => void) =>
    startTransition(async () => {
      setResult({});
      try {
        const next = await action();
        setResult(next);
        if (!next.error) onSuccess?.();
      } catch {
        setResult({ error: "The request failed. Reload before trying again." });
      }
    });
  return { pending, result, run };
}

export function Status({ result }: { result: ActionResult }) {
  return (
    <p
      role="status"
      className={`text-sm ${result.error ? "text-red-500" : "text-zinc-500"}`}
    >
      {result.error ?? result.message}
    </p>
  );
}
