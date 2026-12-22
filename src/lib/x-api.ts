import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAccessToken } from "@/lib/x-oauth";

export type TrendingPost = { id: string; text: string; likes: number };

/** Popular recent posts that mention Marcus Aurelius. X bills per post returned. */
export async function findTrendingPosts(): Promise<TrendingPost[]> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) throw new Error("X_BEARER_TOKEN is not set.");
  const params = new URLSearchParams({
    query: '"Marcus Aurelius" lang:en -is:reply min_likes:20',
    sort_order: "relevancy",
    max_results: "20",
    "tweet.fields": "public_metrics,note_tweet",
  });
  const response = await fetch(
    `https://api.x.com/2/tweets/search/recent?${params}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!response.ok) throw new Error(await describeXError(response));
  const body: {
    data?: {
      id: string;
      text: string;
      note_tweet?: { text: string };
      public_metrics?: { like_count: number };
    }[];
  } = await response.json();
  return (body.data ?? [])
    .map((post) => ({
      id: post.id,
      text: post.note_tweet?.text ?? post.text,
      likes: post.public_metrics?.like_count ?? 0,
    }))
    .sort((a, b) => b.likes - a.likes);
}

async function describeXError(response: Response): Promise<string> {
  if (response.status === 401) return "X didn't accept the site's access. Connect the X account again.";
  if (response.status === 402) return "X says the account is out of API credits.";
  if (response.status === 429) return "X rate limit reached. Try again later.";
  const body = await response.json().catch(() => null);
  return `X returned ${response.status}: ${body?.detail ?? body?.title ?? "no details"}`;
}

export type PublishResult =
  | { status: "posted"; id: string }
  | { status: "rejected"; error: string } // Definitely not posted.
  | { status: "unknown"; error: string }; // It may have been posted.

export async function publishPost(
  db: SupabaseClient,
  text: string
): Promise<PublishResult> {
  let token: string;
  try {
    token = await getAccessToken(db);
  } catch (error) {
    return {
      status: "rejected",
      error: error instanceof Error ? error.message : "X is not connected.",
    };
  }
  try {
    const response = await fetch("https://api.x.com/2/tweets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (response.status >= 500) {
      return { status: "unknown", error: await describeXError(response) };
    }
    if (!response.ok) {
      return { status: "rejected", error: await describeXError(response) };
    }
    const body: { data: { id: string } } = await response.json();
    return { status: "posted", id: body.data.id };
  } catch {
    return { status: "unknown", error: "X did not answer." };
  }
}
