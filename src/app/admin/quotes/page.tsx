import Link from "next/link";
import { PostQueuePanel, QuoteDesk } from "@/components/QuoteDesk";
import { getAuthorClient } from "@/lib/auth";
import { queueWaits } from "@/lib/queue";
import type { PostQueue, Quote, QueuedPost } from "@/types";
import { X_HANDLE } from "@/content/x-posts";

// Finding and breadifying a batch can take a minute or two.
export const maxDuration = 300;

const connectMessages: Record<string, string> = {
  connected: "X account connected.",
  cancelled: "The X account was not connected.",
  setup: "X_CLIENT_ID and X_CLIENT_SECRET need to be set first.",
  "wrong-account": `That was a different X account. Switch to @${X_HANDLE} on X and try again.`,
  failed: "X could not be connected. Try again, and check the site logs if it keeps failing.",
};

export default async function QuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ x?: string }>;
}) {
  const db = await getAuthorClient();
  if (!db) {
    return (
      <p className="text-zinc-500">
        This account isn&apos;t listed as an author, so it can&apos;t use this page.
      </p>
    );
  }

  const { data: quotes, error } = await db
    .from("quotes")
    .select(
      "id, text, source, attribution, trending_post_id, trending_likes, quote_drafts(id, quote_id, text, status, kind, target_post_id, x_post_id, created_at)"
    )
    .order("last_trending_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "quote_drafts", ascending: false })
    .limit(100)
    .returns<Quote[]>();

  const { data: connection } = await db
    .from("x_connection")
    .select("id")
    .maybeSingle();
  const { data: queue } = await db
    .from("post_queue")
    .select("interval_minutes, paused, pause_reason, last_attempt_at")
    .maybeSingle<PostQueue>();
  const { data: queued } = await db
    .from("quote_drafts")
    .select("id, text")
    .eq("status", "queued")
    .order("queued_at")
    .order("id")
    .returns<QueuedPost[]>();
  const { x } = await searchParams;

  return (
    <div>
      <Link
        href="/admin"
        className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
      >
        ← Admin
      </Link>
      <h1 className="text-2xl font-bold mt-2 mb-6">Quotes for X</h1>
      <form
        action="/admin/x/connect"
        method="post"
        className="flex flex-wrap items-center gap-3 mb-6 text-sm"
      >
        <span className="text-zinc-500">
          {connection
            ? `Posting as @${X_HANDLE}.`
            : `Connect @${X_HANDLE} to publish posts from here.`}
        </span>
        <button className="underline">
          {connection ? "Reconnect" : "Connect X account"}
        </button>
        {x && connectMessages[x] && <span role="status">{connectMessages[x]}</span>}
      </form>
      {queue && (
        <PostQueuePanel
          queue={queue}
          posts={queued ?? []}
          waits={queueWaits(queue, queued?.length ?? 0)}
        />
      )}
      {error ? (
        <p className="text-red-500 text-sm">Could not load quotes: {error.message}</p>
      ) : (
        <QuoteDesk quotes={quotes ?? []} />
      )}
    </div>
  );
}
