import "server-only";
import { getAccessToken, type TokenStore } from "@/lib/x-oauth";

export type TrendingPost = { id: string; text: string; likes: number };

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const X_QUERY_LENGTH = 512;

/** When a post was made. X's post IDs contain it. */
const postTime = (id: string) => Number(BigInt(id) >> BigInt(22)) + 1288834974657;

/** Popular recent posts that mention Marcus Aurelius. X bills per post returned,
 *  so this skips posts older than the last find and posts with known quotes.
 *  "lastFound" is the newest post used before; "known" has recent quotes first. */
export async function findTrendingPosts(
  lastFound: string | null,
  known: string[],
  limit = 20
): Promise<TrendingPost[]> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) throw new Error("X_BEARER_TOKEN is not set.");
  let query = '"Marcus Aurelius" lang:en -is:reply -is:retweet min_likes:20';
  for (const quote of known) {
    const words = quote.match(/[\p{L}\p{N}'’]+/gu)?.slice(0, 5) ?? [];
    if (words.length < 5) continue;
    const clause = ` -"${words.join(" ")}"`;
    if (query.length + clause.length > X_QUERY_LENGTH) break;
    query += clause;
  }
  // A day's overlap lets posts that were still new last time gather likes.
  // X only searches the last 7 days.
  const start = Math.max(
    lastFound ? postTime(lastFound) - WEEK_MS / 7 : 0,
    Date.now() - WEEK_MS + 60 * 60 * 1000
  );
  const params = new URLSearchParams({
    query,
    start_time: new Date(start).toISOString(),
    sort_order: "relevancy",
    max_results: String(limit),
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

export type XProfile = {
  id: string;
  username: string;
  name: string;
  bio: string;
  followers: number;
  lastPostAt: string | null;
  lastPost: string;
  alreadyFollowed: boolean;
};

type ApiUser = {
  id: string;
  username: string;
  name: string;
  description?: string;
  protected?: boolean;
  connection_status?: string[];
  public_metrics?: { followers_count: number };
};
type ApiPost = { id: string; text: string; created_at?: string; author_id?: string };

async function getJson(path: string, query: Record<string, string>, token: string) {
  const response = await fetch(
    `https://api.x.com/2/${path}?${new URLSearchParams(query)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!response.ok) throw new Error(await describeXError(response));
  return response.json();
}

/** Only the connected account's token can tell who is already followed. */
export async function getReadToken(tokens: TokenStore): Promise<string> {
  const token = await getAccessToken(tokens).catch(() => process.env.X_BEARER_TOKEN);
  if (!token) throw new Error("Connect the X account first.");
  return token;
}

export type XList = { id: string; name: string; description: string; members: number };

/** Public lists that people have put this account on. X bills per list returned. */
export async function findListsWith(
  userId: string,
  limit: number,
  token: string
): Promise<XList[]> {
  const body: {
    data?: { id: string; name: string; description?: string; member_count?: number }[];
  } = await getJson(
    `users/${userId}/list_memberships`,
    { max_results: String(limit), "list.fields": "description,member_count" },
    token
  );
  return (body.data ?? []).map((list) => ({
    id: list.id,
    name: list.name,
    description: list.description ?? "",
    members: list.member_count ?? 0,
  }));
}

/** Members of a list who posted about these words this week, so they are active.
 *  X bills per post and per person returned; "skip" avoids paying for known people. */
export async function activeListMembers(
  listId: string,
  words: string,
  skip: string[],
  limit: number,
  token: string
): Promise<XProfile[]> {
  let query = `list:${listId} (${words}) -is:retweet -is:reply`;
  for (const username of skip) {
    const clause = ` -from:${username}`;
    if (query.length + clause.length > X_QUERY_LENGTH) break;
    query += clause;
  }
  const body: { data?: ApiPost[]; includes?: { users?: ApiUser[] } } = await getJson(
    "tweets/search/recent",
    {
      query,
      sort_order: "relevancy",
      max_results: String(limit),
      expansions: "author_id",
      "tweet.fields": "created_at,author_id",
      "user.fields": "description,public_metrics,protected,connection_status",
    },
    token
  );
  return (body.includes?.users ?? [])
    .filter((user) => !user.protected)
    .map((user) => {
      const post = body.data?.find((item) => item.author_id === user.id);
      return {
        id: user.id,
        username: user.username,
        name: user.name,
        bio: user.description ?? "",
        followers: user.public_metrics?.followers_count ?? 0,
        lastPostAt: post?.created_at ?? null,
        lastPost: post?.text ?? "",
        alreadyFollowed: user.connection_status?.includes("following") ?? false,
      };
    });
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
  tokens: TokenStore,
  text: string
): Promise<PublishResult> {
  let token: string;
  try {
    token = await getAccessToken(tokens);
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
